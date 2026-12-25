/* ------------------------------------------------------------------
   mic.js: blow detection.

   Blowing into a phone/laptop mic is loud, noisy and low-heavy: a jump
   in level over the room's background, a flat spectrum, and most energy
   below ~600 Hz. Speech is quieter and tonal. So we:
     1. turn OFF noise suppression / echo cancellation / auto gain,
     2. measure the room for ~1s to learn its noise floor,
     3. score each frame on level above floor, weighted by how breathy
        (flat + low-heavy) it is,
     4. require a steady ~0.7s blow so a cough or a word can't do it.

   Audio is analysed locally in the browser. Nothing is recorded or sent.
   Output: MIC.strength in 0..1, MIC.sustain in seconds.
   ------------------------------------------------------------------ */
(function (global) {
  'use strict';
  const P = global.P;
  const MIC = { state: 'idle', strength: 0, peak: 0, sustain: 0, level: 0 };
  let stream, src, an, td, fd, actx, started = 0, floorDb = -55, noisePeak = -80, pre = null, lastT = 0;
  const CAL_MS = 1000, SUSTAIN = 0.7;
  const CONSTRAINTS = { audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false, channelCount: 1 } };

  MIC.SUSTAIN = SUSTAIN;
  MIC.supported = () => !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia && global.isSecureContext !== false);

  /* Ask for the mic on the first tap ("tap to come in") so the browser
     prompt never interrupts the moment later. */
  MIC.prefetch = async function () {
    if (!MIC.supported() || pre || MIC.state === 'on' || MIC.state === 'asking') return;
    MIC.state = 'asking';
    try { pre = await navigator.mediaDevices.getUserMedia(CONSTRAINTS); MIC.state = 'granted'; }
    catch (e) { MIC.state = e && e.name === 'NotAllowedError' ? 'denied' : 'error'; }
  };

  MIC.start = async function (audioCtx) {
    if (MIC.state === 'on') return;
    if (MIC.state === 'denied') throw new Error('denied');
    if (!MIC.supported() || !audioCtx) { MIC.state = 'unsupported'; throw new Error('unsupported'); }
    MIC.state = 'asking';
    try { if (navigator.audioSession) navigator.audioSession.type = 'play-and-record'; } catch (e) { /* noop */ }
    try {
      stream = pre || await navigator.mediaDevices.getUserMedia(CONSTRAINTS);
      pre = null;
    } catch (e) {
      MIC.state = e && e.name === 'NotAllowedError' ? 'denied' : 'error';
      try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e2) { /* noop */ }
      throw e;
    }
    actx = audioCtx;
    if (actx.state !== 'running') { try { await actx.resume(); } catch (e) { /* noop */ } }
    src = actx.createMediaStreamSource(stream);
    an = actx.createAnalyser();
    an.fftSize = 1024;
    an.smoothingTimeConstant = 0.25;
    src.connect(an);
    td = new Float32Array(an.fftSize);
    fd = new Float32Array(an.frequencyBinCount);
    started = performance.now(); floorDb = -55; noisePeak = -80; lastT = 0;
    MIC.strength = 0; MIC.sustain = 0; MIC.level = 0; MIC.peak = 0;
    MIC.state = 'on';
  };

  MIC.recalibrate = function () {
    started = performance.now(); floorDb = -55; noisePeak = -80; lastT = 0;
    MIC.strength = 0; MIC.sustain = 0; MIC.level = 0; MIC.peak = 0;
  };
  MIC.calibrating = () => MIC.state === 'on' && performance.now() - started < CAL_MS;

  MIC.update = function () {
    if (MIC.state !== 'on') return 0;
    an.getFloatTimeDomainData(td);
    let sum = 0;
    for (let i = 0; i < td.length; i++) sum += td[i] * td[i];
    const db = 20 * Math.log10(Math.sqrt(sum / td.length) + 1e-9);

    an.getFloatFrequencyData(fd);
    const binHz = actx.sampleRate / an.fftSize;
    let low = 0, tot = 0, logSum = 0, linSum = 0, cnt = 0;
    for (let i = 1; i < fd.length; i++) {
      const hz = i * binHz;
      if (hz > 8000) break;
      const p = Math.pow(10, fd[i] / 10);
      tot += p;
      if (hz < 600) low += p;
      if (hz > 150 && hz < 6000) { logSum += Math.log(p + 1e-14); linSum += p; cnt++; }
    }
    const flat = cnt ? Math.exp(logSum / cnt) / (linSum / cnt + 1e-14) : 0;
    const lowR = low / (tot + 1e-14);

    const now = performance.now(), el = now - started;
    const dt = Math.min(0.1, Math.max(0, (now - (lastT || now)) / 1000)); lastT = now;
    if (el < CAL_MS) {
      floorDb = P.clamp(floorDb * 0.85 + db * 0.15, -80, -25);
      if (el > 150) noisePeak = Math.max(noisePeak, db);
      MIC.level = 0;
      return 0;
    }
    if (db < floorDb + 6) floorDb += (db - floorDb) * 0.01;

    const start = Math.max(floorDb + 18, noisePeak + 7, -46), full = start + 14;
    const lvl = P.clamp((db - start) / (full - start), 0, 1);
    const breathy = Math.max(P.smooth(0.1, 0.32, flat), P.smooth(0.5, 0.82, lowR));
    const target = lvl * (0.25 + 0.75 * breathy);
    MIC.strength += (target - MIC.strength) * (target > MIC.strength ? 0.45 : 0.2);
    if (MIC.strength > 0.3) MIC.sustain += dt; else MIC.sustain = Math.max(0, MIC.sustain - dt * 2.5);
    MIC.level = P.clamp((db - floorDb) / (start + 14 - floorDb), 0, 1);
    MIC.peak = Math.max(MIC.peak, MIC.strength);
    return MIC.strength;
  };

  MIC.stop = function () {
    if (stream) stream.getTracks().forEach((t) => t.stop());
    try { if (src) src.disconnect(); } catch (e) { /* noop */ }
    stream = src = an = null;
    if (MIC.state === 'on' || MIC.state === 'asking') MIC.state = 'stopped';
    MIC.strength = 0; MIC.sustain = 0; MIC.level = 0;
    try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) { /* noop */ }
  };

  global.MIC = MIC;
})(window);
