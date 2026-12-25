/* ------------------------------------------------------------------
   audio.js: every sound is synthesised live with Web Audio.
   Match strike, candle light, pfft, balloons, cannons, horns, breath,
   and a jazzy "Happy Birthday" with word-by-word lyric timings.
   No audio files, nothing to download.
   ------------------------------------------------------------------ */
(function (global) {
  'use strict';
  const AUD = { ctx: null, muted: false };
  let ctx, master, sfx, music, verbIn, noiseBuf, gust = null, queue = [];
  const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);

  AUD.init = function () {
    if (ctx) return true;
    const AC = global.AudioContext || global.webkitAudioContext;
    if (!AC) return false;
    try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) { /* older Safari */ }
    ctx = AUD.ctx = new AC();
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -16; comp.knee.value = 12; comp.ratio.value = 4;
    comp.attack.value = 0.004; comp.release.value = 0.2;
    master = ctx.createGain(); master.gain.value = 0.9;
    master.connect(comp); comp.connect(ctx.destination);
    sfx = gain(0.9, master); music = gain(0.8, master);
    const verb = ctx.createConvolver(); verb.buffer = impulse(2.2, 3);
    verbIn = gain(0.3, master); verbIn.connect(verb);
    noiseBuf = makeNoise(2.5);
    // silent buffer to unlock iOS audio
    const b = ctx.createBuffer(1, 1, 22050), s = ctx.createBufferSource();
    s.buffer = b; s.connect(ctx.destination); s.start(0);
    return true;
  };
  AUD.resume = () => { if (ctx && ctx.state !== 'running') ctx.resume(); };
  AUD.unlock = () => {
    AUD.resume();
    if (!ctx) return;
    const b = ctx.createBuffer(1, 1, 22050), s = ctx.createBufferSource();
    s.buffer = b; s.connect(ctx.destination); s.start(0);
  };
  AUD.now = () => (ctx ? ctx.currentTime : 0);
  AUD.setMuted = (m) => { AUD.muted = m; if (master) master.gain.setTargetAtTime(m ? 0 : 0.9, ctx.currentTime, 0.05); };
  AUD.playbackSession = () => { try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) { /* noop */ } };
  AUD.tick = function () {
    if (!ctx || !queue.length) return;
    const horizon = ctx.currentTime + 0.3;
    while (queue.length && queue[0].t < horizon) { const e = queue.shift(); e.fn(e.t); }
  };

  function gain(v, dest) { const g = ctx.createGain(); g.gain.value = v; if (dest) g.connect(dest); return g; }
  function filt(type, f, q, dest) { const b = ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; if (q != null) b.Q.value = q; if (dest) b.connect(dest); return b; }
  function noise(t, dur, dest) { const s = ctx.createBufferSource(); s.buffer = noiseBuf; s.loop = true; s.connect(dest); s.start(t, Math.random() * 2); s.stop(t + dur); return s; }
  function osc(type, f, t, dur, dest) { const o = ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, t); o.connect(dest); o.start(t); o.stop(t + dur); return o; }
  function makeNoise(sec) { const b = ctx.createBuffer(1, Math.floor(ctx.sampleRate * sec), ctx.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; return b; }
  function impulse(sec, decay) {
    const len = Math.floor(ctx.sampleRate * sec), b = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) { const d = b.getChannelData(ch); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, decay); }
    return b;
  }
  function send(node, amt) { const g = gain(amt, verbIn); node.connect(g); }
  function T() { return ctx.currentTime + 0.005; }

  function tickSfx(t, f, v) {
    const g = gain(0, sfx), b = filt('bandpass', f, 2, g);
    noise(t, 0.04, b);
    g.gain.setValueAtTime(v, t); g.gain.setTargetAtTime(0, t + 0.002, 0.006);
  }
  function bell(t, midi, v, dest) {
    const f = mtof(midi), out = gain(1, dest || sfx);
    send(out, 0.6);
    [[1, 1, 0.9], [2.76, 0.35, 0.35], [5.4, 0.12, 0.15]].forEach((p) => {
      const g = gain(0, out);
      osc('sine', f * p[0], t, 2.4, g);
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v * p[1], t + 0.004); g.gain.setTargetAtTime(0, t + 0.01, p[2]);
    });
  }
  const PENTA = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24, 26, 28, 31, 33, 36];

  AUD.strike = function () {
    if (!ctx) return;
    const t = T();
    const g1 = gain(0, sfx), f1 = filt('bandpass', 2600, 0.9, g1);
    noise(t, 0.3, f1);
    g1.gain.setValueAtTime(0, t); g1.gain.linearRampToValueAtTime(0.55, t + 0.012); g1.gain.setTargetAtTime(0, t + 0.06, 0.045);
    for (let i = 0; i < 9; i++) tickSfx(t + 0.02 + Math.random() * 0.3, 2500 + Math.random() * 4000, 0.08 + Math.random() * 0.18);
    const g2 = gain(0, sfx), f2 = filt('lowpass', 400, 0.7, g2);
    noise(t + 0.05, 1.2, f2);
    f2.frequency.setValueAtTime(300, t + 0.05); f2.frequency.linearRampToValueAtTime(2200, t + 0.16); f2.frequency.setTargetAtTime(700, t + 0.2, 0.25);
    g2.gain.setValueAtTime(0, t + 0.05); g2.gain.linearRampToValueAtTime(0.42, t + 0.15); g2.gain.setTargetAtTime(0, t + 0.22, 0.3);
    send(g2, 0.4);
  };
  AUD.light = function (i) {
    if (!ctx) return;
    const t = T();
    const g = gain(0, sfx), f = filt('lowpass', 300, 0.8, g);
    noise(t, 0.7, f);
    f.frequency.setValueAtTime(250, t); f.frequency.linearRampToValueAtTime(1500, t + 0.08); f.frequency.setTargetAtTime(400, t + 0.1, 0.15);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.32, t + 0.05); g.gain.setTargetAtTime(0, t + 0.08, 0.12);
    bell(t + 0.03, 67 + PENTA[Math.min(i || 0, PENTA.length - 1)], 0.11);
  };
  AUD.pfft = function () {
    if (!ctx) return;
    const t = T() + Math.random() * 0.03;
    const g = gain(0, sfx), f = filt('bandpass', 900 + Math.random() * 700, 0.7, g);
    noise(t, 0.35, f);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.2, t + 0.012); g.gain.setTargetAtTime(0, t + 0.03, 0.06);
  };
  AUD.click = function () {
    if (!ctx) return;
    const t = T();
    tickSfx(t, 3200, 0.55); tickSfx(t + 0.045, 1800, 0.4);
    const g = gain(0, sfx), o = osc('sine', 110, t, 0.2, g);
    o.frequency.exponentialRampToValueAtTime(50, t + 0.08);
    g.gain.setValueAtTime(0.3, t); g.gain.setTargetAtTime(0, t + 0.005, 0.03);
  };
  AUD.bulbTick = function (i) { if (ctx) tickSfx(T(), 4000 + (i || 0) * 90, 0.06); };
  AUD.buzz = function (seq, dur) {
    if (!ctx) return;
    const t = T(), end = t + dur;
    const g = gain(0, sfx), lp = filt('lowpass', 1400, 0.8, g);
    osc('sawtooth', 110, t, dur + 1, lp);
    osc('square', 220.6, t, dur + 1, gain(0.25, lp));
    seq.forEach((s) => g.gain.setTargetAtTime(s[1] * 0.06, t + s[0], 0.01));
    g.gain.setTargetAtTime(0, end, 0.12);
  };
  AUD.whoosh = function (dur) {
    if (!ctx) return;
    dur = dur || 1;
    const t = T(), g = gain(0, sfx), f = filt('bandpass', 200, 1.2, g);
    noise(t, dur + 0.3, f);
    f.frequency.setValueAtTime(180, t); f.frequency.exponentialRampToValueAtTime(1600, t + dur);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.24, t + dur * 0.6); g.gain.linearRampToValueAtTime(0, t + dur + 0.2);
    send(g, 0.3);
  };
  AUD.cannon = function (delay) {
    if (!ctx) return;
    const t = T() + (delay || 0);
    const g = gain(0, sfx), o = osc('sine', 150, t, 0.5, g);
    o.frequency.exponentialRampToValueAtTime(38, t + 0.25);
    g.gain.setValueAtTime(0.6, t); g.gain.setTargetAtTime(0, t + 0.01, 0.1);
    const g2 = gain(0, sfx), f2 = filt('lowpass', 1000, 0.7, g2);
    noise(t, 0.4, f2); g2.gain.setValueAtTime(0.6, t); g2.gain.setTargetAtTime(0, t + 0.005, 0.07);
    const g3 = gain(0, sfx), f3 = filt('highpass', 2600, 0.5, g3);
    noise(t, 2.5, f3); g3.gain.setValueAtTime(0, t); g3.gain.linearRampToValueAtTime(0.12, t + 0.08); g3.gain.setTargetAtTime(0, t + 0.15, 0.5);
    send(g2, 0.3);
  };
  function horn(t, f, dur) {
    const g = gain(0, sfx), bp = filt('bandpass', f * 2.4, 1.1, g), lp = filt('lowpass', 3400, 0.5, bp);
    const lfo = ctx.createOscillator(); lfo.frequency.value = 6.5;
    const lg = ctx.createGain(); lg.gain.value = f * 0.018; lfo.connect(lg);
    [['sawtooth', 1], ['square', 1.006]].forEach((d) => {
      const o = ctx.createOscillator(); o.type = d[0];
      o.frequency.setValueAtTime(f * 0.72 * d[1], t); o.frequency.linearRampToValueAtTime(f * d[1], t + 0.09);
      o.frequency.setValueAtTime(f * d[1], t + dur - 0.12); o.frequency.linearRampToValueAtTime(f * 0.92 * d[1], t + dur);
      lg.connect(o.frequency);
      const og = gain(d[1] > 1 ? 0.5 : 1, lp); o.connect(og);
      o.start(t); o.stop(t + dur + 0.05);
    });
    lfo.start(t); lfo.stop(t + dur + 0.05);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.17, t + 0.04);
    g.gain.setValueAtTime(0.15, t + dur - 0.1); g.gain.linearRampToValueAtTime(0, t + dur);
    send(g, 0.25);
  }
  AUD.horns = function (delay) {
    if (!ctx) return;
    const t = T() + (delay || 0);
    horn(t, 440, 0.8); horn(t + 0.12, 523, 0.7); horn(t + 0.3, 349, 0.95);
  };
  AUD.pop = function () {
    if (!ctx) return;
    const t = T();
    const g = gain(0, sfx), f = filt('highpass', 900, 0.6, g);
    noise(t, 0.2, f); g.gain.setValueAtTime(0.95, t); g.gain.setTargetAtTime(0, t + 0.002, 0.02);
    const g2 = gain(0, sfx), o = osc('sine', 170, t, 0.2, g2);
    o.frequency.exponentialRampToValueAtTime(50, t + 0.08);
    g2.gain.setValueAtTime(0.5, t); g2.gain.setTargetAtTime(0, t + 0.005, 0.04);
    send(g, 0.35);
  };
  AUD.boing = function () {
    if (!ctx) return;
    const t = T(), g = gain(0, sfx), o = osc('triangle', 150, t, 0.9, g);
    o.frequency.linearRampToValueAtTime(330, t + 0.12);
    const lfo = ctx.createOscillator(); lfo.frequency.value = 13;
    const lg = ctx.createGain(); lg.gain.setValueAtTime(60, t); lg.gain.setTargetAtTime(0, t + 0.1, 0.2);
    lfo.connect(lg); lg.connect(o.frequency); lfo.start(t); lfo.stop(t + 0.9);
    g.gain.setValueAtTime(0.28, t); g.gain.setTargetAtTime(0, t + 0.05, 0.22);
  };
  AUD.twinkle = function (n) {
    if (!ctx) return;
    const t = T();
    for (let i = 0; i < (n || 3); i++) bell(t + i * 0.07 + Math.random() * 0.04, 86 + PENTA[Math.floor(Math.random() * 6)], 0.035);
  };
  AUD.gust = function (level) {
    if (!ctx) return;
    if (!gust) {
      const g = gain(0, sfx), f = filt('lowpass', 400, 0.6, g), hp = filt('highpass', 140, 0.5, f);
      const s = ctx.createBufferSource(); s.buffer = noiseBuf; s.loop = true; s.connect(hp); s.start();
      gust = { g, f, s };
    }
    const t = ctx.currentTime;
    gust.g.gain.setTargetAtTime(level * 0.34, t, 0.05);
    gust.f.frequency.setTargetAtTime(300 + level * 1800, t, 0.05);
  };
  AUD.gustStop = function () {
    if (!gust) return;
    const s = gust.s;
    gust.g.gain.setTargetAtTime(0, ctx.currentTime, 0.08);
    setTimeout(() => { try { s.stop(); } catch (e) { /* noop */ } }, 700);
    gust = null;
  };

  /* ---------------- Happy Birthday (public domain) ---------------- */
  function ep(t, m, dur, v, lead) {
    const f = mtof(m), out = gain(0, music);
    send(out, lead ? 0.35 : 0.22);
    const car = ctx.createOscillator(), car2 = ctx.createOscillator(), mod = ctx.createOscillator(), tine = ctx.createOscillator();
    car.frequency.value = f; car2.frequency.value = f * 1.003; mod.frequency.value = f; tine.frequency.value = f * 7.02;
    const mg = ctx.createGain();
    mg.gain.setValueAtTime(f * (lead ? 2.2 : 1.4) * v, t); mg.gain.setTargetAtTime(f * 0.25, t, 0.25);
    mod.connect(mg); mg.connect(car.frequency); mg.connect(car2.frequency);
    const cg = gain(0.5, out); car.connect(cg); car2.connect(cg);
    const tg = gain(0, out); tine.connect(tg);
    tg.gain.setValueAtTime(v * 0.07, t); tg.gain.setTargetAtTime(0, t, 0.04);
    out.gain.setValueAtTime(0, t); out.gain.linearRampToValueAtTime(v * 0.22, t + 0.006);
    out.gain.setTargetAtTime(v * 0.09, t + 0.01, 0.5);
    out.gain.setTargetAtTime(0, t + Math.max(0.02, dur), 0.15);
    const end = t + dur + 1;
    [car, car2, mod, tine].forEach((o) => { o.start(t); o.stop(end); });
  }
  function bass(t, m, dur, v) {
    const f = mtof(m), g = gain(0, music), lp = filt('lowpass', 650, 0.7, g);
    osc('triangle', f, t, dur + 0.6, lp);
    const sg = gain(0.6, lp); osc('sine', f, t, dur + 0.6, sg);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v * 0.34, t + 0.008);
    g.gain.setTargetAtTime(v * 0.15, t + 0.01, 0.2); g.gain.setTargetAtTime(0, t + dur, 0.08);
  }
  function kick(t) {
    const g = gain(0, music), o = osc('sine', 120, t, 0.4, g);
    o.frequency.exponentialRampToValueAtTime(45, t + 0.12);
    g.gain.setValueAtTime(0.45, t); g.gain.setTargetAtTime(0, t + 0.01, 0.07);
  }
  function shaker(t, v) {
    const g = gain(0, music), f = filt('highpass', 6500, 0.7, g);
    noise(t, 0.1, f);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v * 0.09, t + 0.008); g.gain.setTargetAtTime(0, t + 0.01, 0.022);
  }
  function cymbal(t, d) {
    const g = gain(0, music), f = filt('highpass', 5000, 0.6, g);
    noise(t, d + 0.5, f);
    g.gain.setValueAtTime(0.14, t); g.gain.setTargetAtTime(0, t + 0.02, d / 3);
    send(g, 0.5);
  }

  const MEL = [
    [0, 0.75, 62], [0.75, 0.25, 62], [1, 1, 64], [2, 1, 62], [3, 1, 67], [4, 2, 66],
    [6, 0.75, 62], [6.75, 0.25, 62], [7, 1, 64], [8, 1, 62], [9, 1, 69], [10, 2, 67],
    [12, 0.75, 62], [12.75, 0.25, 62], [13, 1, 74], [14, 1, 71], [15, 1, 67], [16, 1, 66], [17, 3, 64],
    [20, 0.75, 72], [20.75, 0.25, 72], [21, 1, 71], [22, 1, 67], [23, 1, 69], [24, 3.5, 67],
  ];
  const CH = { G: [55, 59, 62], D: [54, 57, 62], D7: [54, 57, 60], C: [52, 55, 60], G7: [53, 59, 62] };
  const BASS = { G: 43, D: 38, D7: 38, C: 36, G7: 43 };
  const BARS = [[1, 3, 'G'], [4, 3, 'D'], [7, 3, 'D'], [10, 3, 'G'], [13, 3, 'G7'], [16, 4, 'C', true], [20, 1, 'D7', true], [21, 2, 'G'], [23, 1, 'D7'], [24, 4, 'G', true]];
  const LYR = [
    { at: -0.6, words: [['happy', 0], ['birthday', 1], ['to', 3], ['you', 4]] },
    { at: 5.4, words: [['happy', 6], ['birthday', 7], ['to', 9], ['you', 10]] },
    { at: 11.4, words: [['happy', 12], ['birthday', 13], ['dear', 15], ['@NAME', 16]] },
    { at: 19.4, words: [['happy', 20], ['birthday', 21], ['to', 23], ['you', 24]] },
  ];
  function beatClock(spb) {
    const fac = (b) => (b >= 24 ? 1.35 : b >= 21 ? 1.06 : b >= 20 ? 1.3 : b >= 15.5 ? 1.18 : 1);
    return (b) => { let t = 0, x = -3; const st = 0.05; while (x + st <= b) { t += fac(x) * spb * st; x += st; } return t + fac(x) * spb * (b - x); };
  }
  AUD.song = function (opts) {
    const spb = 60 / ((opts && opts.bpm) || 96), Tb = beatClock(spb), lead = 0.25;
    const start = ctx ? ctx.currentTime : 0, t0 = start + lead;
    const at = (b) => t0 + Tb(b), q = [];
    const add = (t, fn) => q.push({ t, fn });
    if (ctx) {
      [55, 59, 62, 67].forEach((m, i) => add(at(-3) + i * 0.06, (t) => ep(t, m, spb * 2.6, 0.5)));
      [79, 83, 86, 91].forEach((m, i) => add(at(-3) + 0.3 + i * 0.11, (t) => bell(t, m, 0.07, music)));
      MEL.forEach((n) => {
        const d = Tb(n[0] + n[1]) - Tb(n[0]);
        add(at(n[0]), (t) => ep(t, n[2], d, 0.85, true));
        if (n[0] >= 20) add(at(n[0]), (t) => bell(t, n[2] + 12, 0.05, music));
      });
      BARS.forEach((bar) => {
        const b = bar[0], len = bar[1], notes = CH[bar[2]], sus = bar[3];
        const d = Tb(b + len) - Tb(b);
        add(at(b), (t) => bass(t, BASS[bar[2]], sus ? d : spb * 0.9, 0.8));
        if (sus) notes.forEach((m, i) => add(at(b) + i * 0.035, (t) => ep(t, m, d, 0.36)));
        else {
          add(at(b), (t) => kick(t));
          for (let k = 1; k < len; k++) notes.forEach((m) => add(at(b + k), (t) => ep(t, m, spb * 0.7, 0.28)));
          for (let k = 0; k < len; k++) { add(at(b + k), (t) => shaker(t, 0.7)); add(at(b + k + 0.5), (t) => shaker(t, 0.35)); }
        }
      });
      const end = at(24);
      add(end, (t) => cymbal(t, 2.5));
      [67, 71, 74, 79, 83].forEach((m, i) => add(end + 0.45 + i * 0.09, (t) => bell(t, m + 12, 0.05, music)));
      q.sort((a, b) => a.t - b.t);
      queue = q;
    }
    const rel = (b) => lead + Tb(b);
    return {
      start, dur: rel(28),
      lines: LYR.map((ln) => ({ time: rel(ln.at), words: ln.words.map((w) => ({ w: w[0], time: rel(w[1]) })) })),
      beats: Array.from({ length: 26 }, (_, i) => rel(i + 1)),
      endBeat: rel(24),
    };
  };
  AUD.stopSong = () => { queue = []; };

  global.AUD = AUD;
})(window);
