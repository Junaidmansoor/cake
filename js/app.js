/* ------------------------------------------------------------------
   app.js: the room and the story.

   intro (tag, lights off) → entering (lights chase on, cake rises)
   → light (strike a match, drag over the wicks; room dims)
   → wish ("wish made") → blow (mic or press-and-hold / tap) → out (smoke)
   → celebrate (lights, neon, cannons) → song (karaoke) → courier
   balloon → note → free play (pop balloons, open gifts, light it again)
------------------------------------------------------------------- */
(function () {
  'use strict';
  const TAU = Math.PI * 2;
  const $ = (s) => document.querySelector(s);
  const stage = $('#stage'), cv = $('#scene'), ctx = cv.getContext('2d');
  const qs = new URLSearchParams(location.search);
  const DEBUG = qs.has('debug');
  const REDUCED = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const yieldUI = () => new Promise((r) => setTimeout(r, 0));
  const easeOutBack = (t) => { const c1 = 1.3, c3 = c1 + 1; return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); };
  const easeOutCubic = (t) => 1 - Math.pow(1 - t, 3);

  const G = {
    W: 0, H: 0, dpr: 1, t: 0, last: 0, state: 'boot', stateT: 0, ready: false, buildToken: 0,
    dark: 0.94, darkTarget: 0.94, darkRate: 2.2, flash: 0, shake: 0, rise: 0, riseT: -1,
    neonT: -1, neon: 0, bulbT: -1, beat: 0, beatIdx: 0,
    candles: [], balloons: [], confetti: [], glitter: [], drops: [], wisps: [], wind: [], sparks: [], strings: [],
    timers: [], match: null, courier: null, card: null, blow: null, micOn: false,
    pointer: { x: -999, y: -999, down: false, type: 'mouse', holding: false }, par: { x: 0, y: 0 }, lastPuff: 0,
  };

  const COPY = () => ({
    loading: 'painting your room…',
    tagFor: 'a birthday cake for',
    tagFrom: (n) => 'from ' + n,
    enter: 'tap to come in',
    sound: 'sound on. the mic is only used to blow out the candles — nothing is recorded.',
    notYet: (n) => 'not yet, ' + n + '.',
    sealed: 'sealed till your birthday',
    strike: 'strike a match',
    lightEm: 'now light them up',
    another: 'strike another one',
    wish: 'close your eyes.\nmake a wish.',
    wishBtn: 'wish made',
    wishSub: 'then blow, right into your mic',
    blow: 'now blow!',
    harder: 'harder!',
    courier: 'something for you',
    pop: 'pop it',
    again: 'light it again',
    defaultNote: "wish i was there to watch you do that. have the most wonderful birthday.",
  });

  function setState(s) { G.state = s; G.stateT = G.t; if (DEBUG) console.log('[state]', s); }
  function after(sec, fn) { G.timers.push({ at: G.t + sec, fn }); }
  function root0() { return document.documentElement.style; }

  /* ================= config from config.js and/or link ================= */
  function str(v, n) { return typeof v === 'string' ? v.trim().slice(0, n) : ''; }
  function int(v, a, b) { v = parseInt(v, 10); return isFinite(v) && v >= a ? Math.min(b, v) : 0; }
  function normalize(o) {
    const a = int(o.a || o.age, 1, 120);
    return {
      n: str(o.n || o.name, 24) || 'you',
      a,
      f: str(o.f || o.from, 24),
      m: str(o.m || o.note, 400),
      d: /^\d{4}-\d{2}-\d{2}$/.test(o.d || o.date || '') ? (o.d || o.date) : null,
      c: int(o.c || o.candles, 1, 16) || (a && a <= 12 ? a : 7),
    };
  }
  function readConfig() {
    const link = window.CAKE_LINK ? window.CAKE_LINK.read() : {};
    return normalize(Object.assign({}, window.CAKE_CONFIG || {}, link));
  }
  function unlockTime(d) { const p = d.split('-').map(Number); return new Date(p[0], p[1] - 1, p[2], 0, 0, 0).getTime(); }

  /* ================= layout ================= */
  function layout(W, H) {
    const portrait = H > W * 1.05;
    const m = Math.min(W, H);
    const u = P.clamp(m / 720, 0.5, 1.5);
    const L = { W, H, portrait, u };
    const rx = Math.min(W * (portrait ? 0.41 : 0.31), H * 0.34);
    const ry = rx * 0.24;
    const bodyH = Math.max(rx * 0.78, H * (portrait ? 0.21 : 0.235));
    const standVis = H * (portrait ? 0.085 : 0.09);
    const plateY = H - standVis, bot = plateY - ry * 0.18, topY = bot - bodyH;
    L.cake = { cx: W / 2, rx, ry, bodyH, standVis, topY, bot, plateY };
    L.tableY = H - standVis * 0.5;
    L.wainY = H * (portrait ? 0.6 : 0.62);
    L.candleH = P.clamp(rx * 0.44, 40, 130);
    L.candleW = Math.max(5, L.candleH * 0.09);
    L.flameH = L.candleH * 0.36;
    const nb = portrait ? 2 : 3, by = H * 0.012;
    L.bunting = [];
    for (let i = 0; i < nb; i++) L.bunting.push({ x0: (W * i) / nb - 10, y0: by, x1: (W * (i + 1)) / nb + 10, y1: by, sag: H * (portrait ? 0.045 : 0.065) });
    L.pennW = P.clamp(m * 0.06, 22, 54);
    const ly = H * (portrait ? 0.075 : 0.1);
    L.lights = portrait
      ? [{ x0: -10, y0: ly, x1: W * 0.56, y1: ly + H * 0.012, sag: H * 0.04 }, { x0: W * 0.44, y0: ly + H * 0.012, x1: W + 10, y1: ly, sag: H * 0.035 }]
      : [{ x0: -10, y0: ly, x1: W * 0.5, y1: ly, sag: H * 0.075 }, { x0: W * 0.5, y0: ly, x1: W + 10, y1: ly, sag: H * 0.065 }];
    L.bulbGap = P.clamp(m * 0.055, 24, 52);
    L.pennant = portrait ? { x: W * 0.07, y: H * 0.155, len: W * 0.48, rot: -0.07 } : { x: W * 0.06, y: H * 0.23, len: Math.min(W * 0.27, 440), rot: -0.06 };
    L.neon = portrait ? { cx: W * 0.72, cy: H * 0.21, w: W * 0.44 } : { cx: W * 0.76, cy: H * 0.27, w: Math.min(W * 0.2, 330) };
    L.rb = portrait ? P.clamp(W * 0.1, 26, 62) : P.clamp(H * 0.068, 28, 68);
    L.perCluster = portrait ? 5 : 6;
    L.clusters = portrait ? [{ x: W * 0.14, y: H * 0.43, side: -1 }, { x: W * 0.86, y: H * 0.44, side: 1 }] : [{ x: W * 0.1, y: H * 0.55, side: -1 }, { x: W * 0.9, y: H * 0.56, side: 1 }];
    L.lyrTop = portrait ? H * 0.27 : H * 0.345;
    L.flameTop = topY - ry * 0.56 - L.candleH - L.flameH * 1.15 - 6;
    L.textTop = H * (portrait ? 0.19 : 0.215);
    L.lyrBottom = topY - ry - 10 * u;
    L.textBottom = L.flameTop - 18 * u;
    L.hintY = Math.min(Math.max(portrait ? H * 0.36 : H * 0.3, L.textTop + 60 * u), L.flameTop - 40 * u);
    L.lyrY = portrait ? Math.min(H * 0.37, topY - ry - L.candleH * 0.4) : Math.max(H * 0.37, Math.min(H * 0.4, topY - ry - L.candleH * 0.55));
    const mw = P.clamp(m * 0.14, 58, 120), mh = mw * 0.62;
    L.mb = { w: mw, h: mh };
    L.matchbox = portrait ? { x: W * 0.03, y: H - mh - 10 } : { x: L.cake.cx - rx * 1.25 - mw * 1.35, y: H - mh - Math.max(8, (H - L.tableY) * 0.3) };
    const gw = portrait ? P.clamp(W * 0.17, 48, 90) : P.clamp(H * 0.14, 56, 140);
    L.gifts = portrait
      ? [{ x: W * 0.86, y: H - 4, w: gw, h: gw * 0.9 }]
      : [{ x: W * 0.08, y: H - 6, w: gw, h: gw * 0.95 }, { x: W * 0.9 - gw * 1.05, y: H - 4, w: gw * 0.62, h: gw * 0.62 }, { x: W * 0.9, y: H - 6, w: gw * 1.1, h: gw * 0.85 }];
    return L;
  }

  /* ================= build sprites ================= */
  const OFFS = [[0, -1.35], [-1.45, -0.35], [1.3, -0.2], [-0.3, 0.95], [1.1, 1.7], [-1.4, 1.85]];
  async function build() {
    const token = ++G.buildToken;
    const W = window.innerWidth, H = window.innerHeight;
    let dpr = Math.min(2, window.devicePixelRatio || 1);
    if (W * H * dpr * dpr > 4.2e6) dpr = 1.5;
    P.dpr = dpr;
    const L = layout(W, H), pal = G.pal, cfg = G.cfg;
    const B = { W, H, L, dpr };
    const step = async () => { await yieldUI(); return token === G.buildToken; };

    B.bg = ART.background(L, pal); if (!(await step())) return;
    B.neonS = ART.neon(cfg.a ? ['turning ' + cfg.a, cfg.n] : ['happy birthday', cfg.n], L, pal);
    B.table = ART.table(W, H - L.tableY + 60, pal);
    B.cake = ART.cake(L.cake, pal, cfg.n); if (!(await step())) return;
    B.candleSprites = pal.candles.map((c, i) => ART.candle(L.candleW, L.candleH, c, 50 + i));
    const specs = [];
    let ci = 0;
    P.seed(2024);
    L.clusters.forEach((c, k) => {
      const per = L.perCluster;
      for (let i = 0; i < per; i++) {
        const o = OFFS[i];
        const num = cfg.a && k === 1 && i === 0;
        specs.push({
          num, color: num ? pal.foil : pal.balloons[ci++ % pal.balloons.length],
          x: c.x + o[0] * L.rb * c.side, y: c.y + o[1] * L.rb * (num ? 1.15 : 1),
          r: L.rb * P.rr(0.9, 1.08), ax: c.x - c.side * L.rb * 1.2, ay: L.tableY + 6, seed: 300 + k * 50 + i,
        });
      }
    });
    B.bspr = [];
    for (let i = 0; i < specs.length; i++) {
      const s = specs[i];
      B.bspr.push(s.num ? ART.numberBalloon(String(cfg.a), L.rb * 2.3, pal) : ART.balloon(s.r, s.color, pal, s.seed));
      if (i % 3 === 2 && !(await step())) return;
    }
    B.courierS = ART.balloon(L.rb * 1.15, pal.accent, pal, 4242);
    B.env = ART.envelope(L.rb * 1.4, L.rb * 0.95, pal);
    const cu = P.clamp(L.u * 1.15, 0.7, 1.5);
    B.conf = ART.confetti(pal, cu);
    B.sparkles = ['#ffd98a', '#fff4ea', '#ffc9cf'].map((c) => ART.sparkle(Math.round(22 * cu + 6), c));
    B.shred = {};
    pal.balloons.concat([pal.foil, pal.accent]).forEach((c, i) => { if (!B.shred[c]) B.shred[c] = [ART.confettiPiece('dab', c, cu * 1.3, 700 + i), ART.confettiPiece('strip', c, cu * 1.1, 760 + i)]; });
    B.giftS = L.gifts.map((g, i) => ART.gift(g.w, g.h, pal.gifts[i % pal.gifts.length], pal, 900 + i));
    B.mbox = ART.matchbox(L.mb.w, L.mb.h, pal);
    B.arrow = ART.arrow(36 * L.u + 14, pal.cream);
    if (!(await step())) return;
    if (!G.glowWarm) {
      G.glowWarm = P.glow('#ffad55'); G.glowBulb = P.glow(pal.bulbGlow);
      G.glowNeon = P.glow(pal.neon); G.hole = P.glow('#ffffff');
    }
    B.splats = P.canvas(W, H); B.settled = P.canvas(W, H);
    const dk = document.createElement('canvas'); dk.width = Math.ceil(W / 2); dk.height = Math.ceil(H / 2);
    B.dk = { c: dk, ctx: dk.getContext('2d') };

    const prevCandles = G.candles, prevBalloons = G.balloons;
    Object.assign(G, B);
    G.bulbs = B.bg.bulbs.map((b, i) => Object.assign(b, { at: G.bulbT >= 0 ? 0 : 1e9, played: G.bulbT >= 0 }));
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    cv.style.width = W + 'px'; cv.style.height = H + 'px';
    makeCandles(prevCandles);
    G.balloons = specs.map((s, i) => {
      const prev = prevBalloons[i], sp = B.bspr[i][0];
      const kx = s.x, ky = s.y + (sp.oy - sp.cy);
      return {
        spr: B.bspr[i], num: s.num, color: s.color, r: s.num ? sp.r : s.r,
        ax: s.ax, ay: s.ay, len: Math.hypot(kx - s.ax, s.ay - ky), base: Math.atan2(kx - s.ax, s.ay - ky),
        ph: i * 1.7, kick: 0, kv: 0, popped: prev ? prev.popped : false, enterT: prev ? prev.enterT : -1, i,
      };
    });
    G.gifts = L.gifts.map((g, i) => Object.assign({}, g, { sp: B.giftS[i], lidY: 0, lidV: 0, lidR: 0, lidRV: 0 }));
    const r = document.documentElement.style;
    r.setProperty('--hint-y', L.hintY + 'px');
    r.setProperty('--lyr-y', L.lyrY + 'px');
    r.setProperty('--lyr-top', L.lyrTop + 'px');
    r.setProperty('--wish-bottom', Math.max(20, H - L.flameTop + 18 * L.u) + 'px');
    G.ready = true;
    placeTip(); placeWish(); fitLyrics();
  }

  function makeCandles(prev) {
    const N = G.cfg.c, c = G.L.cake, pos = [];
    if (N <= 3) for (let i = 0; i < N; i++) pos.push({ x: (i - (N - 1) / 2) * c.rx * 0.36, y: (i % 2 ? 0.12 : -0.08) * c.ry });
    else if (N <= 9) for (let i = 0; i < N; i++) { const a = (i / N) * TAU + Math.PI / 2 + Math.PI / N; pos.push({ x: Math.cos(a) * c.rx * 0.58, y: Math.sin(a) * c.ry * 0.55 }); }
    else {
      const outer = Math.ceil(N * 0.62), inner = N - outer;
      for (let i = 0; i < outer; i++) { const a = (i / outer) * TAU + Math.PI / 2 + Math.PI / outer; pos.push({ x: Math.cos(a) * c.rx * 0.66, y: Math.sin(a) * c.ry * 0.6 }); }
      for (let i = 0; i < inner; i++) { const a = (i / inner) * TAU + 0.3; pos.push({ x: Math.cos(a) * c.rx * 0.27, y: Math.sin(a) * c.ry * 0.24 }); }
    }
    pos.sort((a, b) => a.y - b.y);
    P.seed(99);
    G.candles = pos.map((p, i) => {
      const o = prev && prev[i] && prev.length === N ? prev[i] : null;
      const xn = p.x / c.rx;
      return Object.assign({ lit: false, flame: 0, heat: 0, dmg: 0, res: P.rr(0.24, 0.48), lean: 0, lv: 0, squash: 0, ember: 0, out: false }, o || {}, {
        i, lx: p.x, ly: p.y, sprite: G.candleSprites[i % G.candleSprites.length], seed: i * 13 + 1,
        dir: (xn >= 0 ? 1 : -1) * (0.45 + 0.55 * Math.abs(xn)) + P.rr(-0.15, 0.15),
      });
    });
  }

  /* ================= geometry ================= */
  function fg() {
    const e = easeOutBack(P.clamp(G.rise, 0, 1));
    return { x: -G.par.x * 5 * G.L.u, y: (1 - e) * G.H * 0.78 };
  }
  function candleBase(c, f) {
    const L = G.L;
    return { x: L.cake.cx + c.lx + f.x, y: L.cake.topY + c.ly + f.y + L.candleH * 0.06 };
  }
  function wickTip(c, f) {
    const b = candleBase(c, f), top = b.y - c.sprite.top, wl = Math.max(4, G.L.candleW * 0.9);
    return { x: b.x + c.lean * 1.5, y: top - wl, top, bx: b.x };
  }
  function mboxRect(f) {
    const L = G.L, s = G.mbox;
    return { x: L.matchbox.x + f.x, y: L.matchbox.y + f.y, w: s.w, h: s.h };
  }
  function litCount() { let n = 0; for (const c of G.candles) if (c.lit) n++; return n; }
  function balloonPose(b) {
    const enter = b.enterT >= 0 ? easeOutCubic(P.clamp((G.t - b.enterT) / 1.8, 0, 1)) : 1;
    const th = b.base + Math.sin(G.t * 0.55 + b.ph) * 0.045 + Math.sin(G.t * 1.3 + b.ph * 2) * 0.012 + b.kick;
    const kx = b.ax + Math.sin(th) * b.len - G.par.x * 9 * G.L.u;
    const ky = b.ay - Math.cos(th) * b.len + (1 - enter) * G.H;
    const sp = b.spr[0], rot = th * 0.8, dx = sp.cx - sp.ox, dy = sp.cy - sp.oy;
    return { kx, ky, rot, cx: kx + dx * Math.cos(rot) - dy * Math.sin(rot), cy: ky + dx * Math.sin(rot) + dy * Math.cos(rot) };
  }

  /* ================= particles ================= */
  function burst(x, y, ang, spread, n, speed, o) {
    o = o || {};
    for (let i = 0; i < n; i++) {
      const a = ang + (Math.random() - 0.5) * spread, sp = speed * P.rr(0.45, 1.1);
      G.confetti.push({
        x: x + P.rr(-8, 8), y: y + P.rr(-8, 8), vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
        rot: Math.random() * TAU, vr: P.rr(-12, 12), flip: Math.random() * TAU, vf: P.rr(5, 14),
        sp: o.sprites ? o.sprites[i % o.sprites.length] : G.conf[(Math.random() * G.conf.length) | 0],
        drag: P.rr(1.1, 2.4), sway: P.rr(0.6, 1.6), ph: Math.random() * TAU, s: P.rr(0.75, 1.25) * (o.scale || 1), depth: Math.random(), life: 0,
      });
    }
  }
  function glitter(x, y, n, speed, spreadAng, ang) {
    for (let i = 0; i < n; i++) {
      const a = (ang == null ? -Math.PI / 2 : ang) + (Math.random() - 0.5) * (spreadAng == null ? TAU : spreadAng);
      const sp = speed * P.rr(0.2, 1);
      G.glitter.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0, max: P.rr(2, 4.5), s: P.rr(0.5, 1.2), tw: P.rr(6, 14), ph: Math.random() * TAU, sp: G.sparkles[(Math.random() * G.sparkles.length) | 0] });
    }
  }
  function sparks(x, y, n, speed) {
    for (let i = 0; i < n; i++) { const a = Math.random() * TAU, s = speed * P.rr(0.3, 1); G.sparks.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - speed * 0.3, life: 0, max: P.rr(0.2, 0.6) }); }
  }
  function newWisp(c, strong) { G.wisps.push({ c, pts: [], t: 0, emit: strong ? 2.2 : 1.6, acc: 0, seed: (Math.random() * 999) | 0, drift: (Math.random() - 0.5) * 14 + (c ? c.dir * 8 : 0), vy: P.rr(34, 44) }); }
  function landY(p) {
    const L = G.L, c = L.cake, dx = (p.x - c.cx) / c.rx;
    if (Math.abs(dx) < 0.94 && G.rise >= 1) { const h = Math.sqrt(1 - dx * dx) * c.ry; return c.topY - h + p.depth * 2 * h * 0.85; }
    return L.tableY + p.depth * (G.H - L.tableY) * 0.85 + 2;
  }
  function settle(p) {
    const s = G.settled.ctx, sp = p.sp, d = G.dpr;
    const fx = Math.cos(p.flip), sx = Math.abs(fx) < 0.25 ? 0.25 * Math.sign(fx || 1) : fx;
    s.setTransform(d, 0, 0, d, 0, 0);
    s.translate(p.x, p.y); s.scale(1, 0.55); s.rotate(p.rot); s.scale(sx * p.s, p.s);
    s.globalAlpha = 0.95;
    s.drawImage(sp.c, -sp.w / 2, -sp.h / 2, sp.w, sp.h);
    s.globalAlpha = 1;
    s.setTransform(d, 0, 0, d, 0, 0);
  }
  function stampSplat(x, y, color, R) {
    const sp = ART.splat(color, R, (Math.random() * 9999) | 0), s = G.splats.ctx;
    s.save(); s.translate(x, y); s.rotate(Math.random() * TAU); s.globalAlpha = 0.93;
    s.drawImage(sp.c, -sp.ox, -sp.oy, sp.w, sp.h); s.restore();
  }

  /* ================= update ================= */
  function update(dt) {
    const t = G.t;
    for (let i = G.timers.length - 1; i >= 0; i--) if (G.timers[i].at <= t) { const fn = G.timers[i].fn; G.timers.splice(i, 1); fn(); }
    AUD.tick();
    G.dark += (G.darkTarget - G.dark) * Math.min(1, dt * G.darkRate);
    const spotOn = G.state === 'light' && (!G.match || G.match.out) ? 1 : 0;
    G.spot = (G.spot || 0) + (spotOn - (G.spot || 0)) * Math.min(1, dt * (spotOn ? 1.6 : 4));
    G.flash *= Math.exp(-dt * 5);
    G.shake *= Math.exp(-dt * 6);
    G.beat *= Math.exp(-dt * 6);
    if (G.riseT >= 0) G.rise = P.clamp((t - G.riseT) / 1.5, 0, 1);
    if (G.pointer.type === 'mouse' && !REDUCED) {
      const tx = G.pointer.x > -900 ? (G.pointer.x / G.W - 0.5) * 2 : 0, ty = G.pointer.y > -900 ? (G.pointer.y / G.H - 0.5) * 2 : 0;
      G.par.x += (tx - G.par.x) * Math.min(1, dt * 2); G.par.y += (ty - G.par.y) * Math.min(1, dt * 2);
    }
    if (G.bulbT >= 0) {
      for (const b of G.bulbs) {
        if (b.at > 1e8) b.at = G.bulbT + b.i * 0.045;
        if (!b.played && t >= b.at) { b.played = true; if (b.i % 2 === 0) AUD.bulbTick(b.i); }
      }
    }
    if (G.neonT >= 0) {
      const e = t - G.neonT;
      const seq = [[0, 1], [0.07, 0], [0.15, 1], [0.21, 0], [0.42, 0.6], [0.48, 0], [0.62, 1], [0.66, 0.3], [0.74, 1]];
      let v = 0;
      for (const s of seq) if (e >= s[0]) v = s[1];
      if (e < 0) v = 0;
      G.neon = v;
      if (e >= 0 && G.buzzedT !== G.neonT) { G.buzzedT = G.neonT; AUD.buzz(seq, 1.1); }
    }
    if (G.state === 'blow') updateBlow(dt);
    updateCandles(dt);
    updateMatch(dt);
    updateBalloons(dt);
    updateParticles(dt);
    if (G.song && G.state === 'song') updateSong();
    updateCourier(dt);
    for (const g of G.gifts) {
      if (g.lidV !== 0 || g.lidY < 0) {
        g.lidV += G.H * 2.6 * dt; g.lidY += g.lidV * dt; g.lidR += g.lidRV * dt;
        if (g.lidY >= 0 && g.lidV > 0) { g.lidY = 0; g.lidV = -g.lidV * 0.3; g.lidRV *= -0.4; if (Math.abs(g.lidV) < 60) { g.lidV = 0; g.lidRV = 0; g.lidR *= 0.4; } }
      }
    }
    if (DEBUG) {
      $('#debug').textContent = 'state ' + G.state + ' | mic ' + MIC.state + ' | s ' + (G.blow ? G.blow.s.toFixed(2) : '-');
    }
  }

  function updateBlow(dt) {
    const B = G.blow, ms = G.micOn ? MIC.update() : 0;
    if (B.tap > 0) B.tap -= dt;
    if (G.pointer.holding || B.tap > 0) B.hold += (0.95 - B.hold) * Math.min(1, dt * 3.5);
    else B.hold *= Math.exp(-dt * 7);
    const hs = B.hold * (0.88 + 0.12 * Math.sin(G.t * 17));
    B.ready = B.hold > 0.3 || (G.micOn && MIC.sustain >= MIC.SUSTAIN);
    blowUI(ms, B);
    if (B.hold > 0.02) AUD.gust(hs); else AUD.gustStop();
    const s = Math.max(ms, hs);
    B.s = s; B.peak = Math.max(B.peak, s);
    if (s > 0.28 && !B.first) B.first = G.t;
    if (B.hold > 0.3) B.usedHold = true;
    if (ms > 0.3) B.usedMic = true;
    document.documentElement.style.setProperty('--blow', s.toFixed(3));
    if (G.t - B.start > 9 && !B.nudged && G.state === 'blow') { B.nudged = true; hint(COPY().harder, 'blow steadily for a second, or tap the button'); }
    if (s > 0.15 && !REDUCED) {
      const c = G.L.cake, f = fg(), n = s * 70 * dt;
      for (let i = 0; i < n + (Math.random() < n % 1 ? 1 : 0); i++) {
        const x = c.cx + f.x + P.rr(-0.85, 0.85) * c.rx;
        G.wind.push({ x, y: c.topY + f.y + P.rr(-0.2, 1) * c.ry, vx: ((x - c.cx) / c.rx) * 160 * G.L.u + P.rr(-30, 30), vy: -P.rr(150, 280) * G.L.u * (0.5 + s), life: 0, max: P.rr(0.3, 0.55), s });
      }
    }
  }

  function updateCandles(dt) {
    const f = fg(), blowing = G.state === 'blow' && G.blow;
    let anyLit = false;
    for (const c of G.candles) {
      if (c.lit) {
        anyLit = true;
        c.flame += (1 - c.flame) * Math.min(1, dt * 5);
        let target = 0;
        if (blowing) {
          const eff = G.blow.s * (0.82 + 0.4 * P.noise(G.t * 2.5 + c.i * 3.1, 7));
          target = eff * c.dir * 1.6;
          c.squash += (eff - c.squash) * Math.min(1, dt * 12);
          if (eff > 0.17 && G.blow.ready) c.dmg += (eff - 0.17) * dt * 4.8;
          else c.dmg = Math.max(0, c.dmg - dt * 0.15);
          if (c.dmg >= c.res) extinguish(c);
        } else c.squash *= Math.exp(-dt * 6);
        const m = G.match;
        if (m && !m.out) { const w = wickTip(c, f), d = Math.hypot(m.x - w.x, m.y - w.y); if (d < 90 * G.L.u) target += -m.lean * 0.4 * (1 - d / (90 * G.L.u)); }
        c.lv += ((target - c.lean) * 60 - c.lv * 9) * dt;
        c.lean += c.lv * dt;
      } else {
        c.flame *= Math.exp(-dt * 9);
        c.lean += c.lv * dt; c.lv *= Math.exp(-dt * 4);
        c.ember *= Math.exp(-dt * 1.1);
      }
    }
    if (blowing && !anyLit && G.candles.length) onAllOut();
  }
  function extinguish(c) {
    c.lit = false; c.out = true; c.ember = 1; c.lv += c.dir * 6;
    AUD.pfft(); newWisp(c, G.blow && G.blow.s > 0.7);
  }

  function updateMatch(dt) {
    const m = G.match;
    if (!m) return;
    const u = G.L.u;
    if (!m.out) {
      const p = G.pointer;
      if (p.down || p.type === 'mouse') { m.tx = p.x + m.offX; m.ty = p.y + m.offY; }
      const ox = m.x, oy = m.y, k = Math.min(1, dt * 22);
      m.x += (m.tx - m.x) * k; m.y += (m.ty - m.y) * k;
      const vx = (m.x - ox) / Math.max(dt, 1e-3);
      m.vx += (vx - m.vx) * Math.min(1, dt * 10);
      const target = P.clamp(-m.vx * 0.004, -1.3, 1.3);
      m.lv += ((target - m.lean) * 70 - m.lv * 10) * dt;
      m.lean += m.lv * dt;
      m.life += dt;
      if (m.life > m.max) { matchOut(m, false); return; }
      if (G.state === 'light') {
        const f = fg(), fx = m.x + m.lean * 8 * u, fy = m.y - 10 * u;
        for (const c of G.candles) {
          if (c.lit) continue;
          const w = wickTip(c, f);
          if (Math.hypot(fx - w.x, fy - w.y) < Math.max(20 * u, G.L.candleW * 2.8)) {
            c.heat += dt;
            if (c.heat > 0.1) lightCandle(c);
          } else c.heat = Math.max(0, c.heat - dt * 0.5);
        }
      }
    } else {
      m.vy += G.H * 1.4 * dt; m.y += m.vy * dt; m.x += m.vx * dt * 0.1;
      m.alpha -= dt * 1.4;
      if (m.alpha <= 0) G.match = null;
    }
  }
  function strike(x, y, type) {
    const u = G.L.u, touch = type !== 'mouse';
    G.match = { x, y: y + (touch ? -70 * u : 0), tx: x, ty: y, offX: 0, offY: touch ? -72 * u : 0, vx: 0, vy: 0, lean: 0, lv: 0, life: 0, max: 26, out: false, alpha: 1 };
    G.match.ty = G.match.y;
    AUD.strike(); sparks(G.match.x, G.match.y, 16, 220 * u);
    tip(null);
    if (litCount() === 0) { hint(COPY().lightEm); G.darkTarget = 0.55; }
    stage.classList.toggle('nocursor', !touch);
  }
  function matchOut(m, shake) {
    if (!m || m.out) return;
    m.out = true; m.vy = shake ? -120 * G.L.u : 0;
    AUD.pfft();
    G.wisps.push({ fixed: { x: m.x, y: m.y - 4 }, pts: [], t: 0, emit: 0.9, acc: 0, seed: 7, drift: 0 });
    stage.classList.remove('nocursor');
    if (!shake && G.state === 'light') { hint(null); tip(COPY().another); }
  }
  function lightCandle(c) {
    c.lit = true; c.heat = 0; c.out = false;
    const n = litCount();
    AUD.light(n - 1);
    const w = wickTip(c, fg());
    sparks(w.x, w.y, 8, 120 * G.L.u);
    G.darkTarget = 0.55 + 0.2 * (n / G.candles.length);
    if (n === G.candles.length) allLit();
  }
  function allLit() {
    setState('lit');
    tip(null); hint(null);
    after(0.5, () => matchOut(G.match, true));
    G.darkTarget = 0.66;
    after(1.3, () => { setState('wish'); G.darkTarget = 0.8; showWish(); });
  }

  function updateBalloons(dt) {
    for (const b of G.balloons) {
      b.kv += (-b.kick * 6 - b.kv * 1.6) * dt;
      b.kick += b.kv * dt;
    }
    for (let i = G.strings.length - 1; i >= 0; i--) {
      const s = G.strings[i];
      s.vy += G.H * 1.2 * dt; s.y += s.vy * dt; s.a -= dt * 0.9;
      if (s.a <= 0 || s.y > s.ay) G.strings.splice(i, 1);
    }
  }

  function updateParticles(dt) {
    const W = G.W, H = G.H, u = G.L.u;
    const grav = H * 0.95, cap = H * 0.2, arr = G.confetti;
    for (let i = arr.length - 1; i >= 0; i--) {
      const p = arr[i]; p.life += dt;
      p.vx *= Math.max(0, 1 - p.drag * dt); p.vy *= Math.max(0, 1 - p.drag * dt * 0.6);
      p.vy += grav * dt;
      if (p.vy > cap) p.vy += (cap - p.vy) * Math.min(1, dt * 4);
      p.x += (p.vx + Math.sin(G.t * 3 * p.sway + p.ph) * 45 * u * Math.min(1, p.life)) * dt;
      p.y += p.vy * dt; p.rot += p.vr * dt; p.flip += p.vf * dt;
      if (p.vy > 0 && p.y > landY(p)) { settle(p); arr.splice(i, 1); continue; }
      if (p.x < -80 || p.x > W + 80 || p.y > H + 60) arr.splice(i, 1);
    }
    if (arr.length > 1400) arr.splice(0, arr.length - 1400);
    for (let i = G.glitter.length - 1; i >= 0; i--) {
      const p = G.glitter[i]; p.life += dt;
      p.vx *= Math.exp(-dt * 2.2); p.vy *= Math.exp(-dt * 2.2);
      p.vy += H * 0.06 * dt; p.x += p.vx * dt; p.y += p.vy * dt;
      if (p.life > p.max) G.glitter.splice(i, 1);
    }
    for (let i = G.sparks.length - 1; i >= 0; i--) {
      const p = G.sparks[i]; p.life += dt; p.vy += H * 0.8 * dt; p.x += p.vx * dt; p.y += p.vy * dt;
      if (p.life > p.max) G.sparks.splice(i, 1);
    }
    for (let i = G.drops.length - 1; i >= 0; i--) {
      const p = G.drops[i]; p.life += dt; p.vy += H * 0.5 * dt; p.x += p.vx * dt; p.y += p.vy * dt;
      if (p.life > p.max) {
        const s = G.splats.ctx;
        s.fillStyle = P.css(p.color, 0.92);
        s.beginPath(); s.ellipse(p.x, p.y, p.size * 1.3, p.size, Math.atan2(p.vy, p.vx), 0, TAU); s.fill();
        G.drops.splice(i, 1);
      }
    }
    for (let i = G.wind.length - 1; i >= 0; i--) {
      const p = G.wind[i]; p.life += dt; p.x += p.vx * dt; p.y += p.vy * dt;
      if (p.life > p.max) G.wind.splice(i, 1);
    }
    const f = fg();
    for (let i = G.wisps.length - 1; i >= 0; i--) {
      const w = G.wisps[i]; w.t += dt;
      if (w.t < w.emit) {
        w.acc += dt;
        while (w.acc > 0.028) {
          w.acc -= 0.028;
          const o = w.fixed || wickTip(w.c, f);
          w.pts.push({ x: o.x + (Math.random() - 0.5) * 0.8, y: o.y, vx: w.drift * u, vy: -((w.vy || 38) + Math.random() * 2) * u, age: 0, a: 1 - w.t / w.emit });
        }
      }
      for (let j = w.pts.length - 1; j >= 0; j--) {
        const p = w.pts[j]; p.age += dt; p.vy *= Math.exp(-dt * 0.25);
        p.x += (p.vx * Math.min(1, p.age) + (P.noise(p.age * 0.9 + w.seed, G.t * 0.35 + p.age * 0.3, w.seed) - 0.5) * 90 * u * Math.min(1, p.age * 1.2)) * dt;
        p.y += p.vy * dt;
        if (p.age > 3.4) w.pts.splice(j, 1);
      }
      if (w.t > w.emit && !w.pts.length) G.wisps.splice(i, 1);
    }
  }

  /* ================= render ================= */
  function render() {
    if (!G.ready) return;
    const W = G.W, H = G.H, L = G.L, d = G.dpr, pal = G.pal;
    const sx = (Math.random() - 0.5) * G.shake, sy = (Math.random() - 0.5) * G.shake;
    ctx.setTransform(d, 0, 0, d, sx * d, sy * d);
    ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
    ctx.drawImage(G.bg.S.c, 0, 0, W, H);
    ctx.drawImage(G.splats.c, 0, 0, W, H);
    // neon sign
    const N = G.neonS, nx = L.neon.cx - N.w / 2 - G.par.x * 2 * L.u, ny = L.neon.cy - N.h / 2;
    ctx.globalAlpha = 0.5 * (1 - G.neon);
    ctx.drawImage(N.off, nx, ny, N.w, N.h);
    ctx.globalAlpha = 1;
    if (G.neon > 0) { ctx.globalAlpha = G.neon; ctx.drawImage(N.on, nx, ny, N.w, N.h); ctx.globalAlpha = 1; }
    const f = fg();
    drawBalloons();
    ctx.drawImage(G.table.c, f.x - 10, L.tableY + f.y, G.table.w, G.table.h);
    const ck = G.cake, cvar = ck.variants[Math.floor(G.t * 3) % 2];
    ctx.drawImage(cvar, L.cake.cx - ck.ox + f.x, L.cake.topY - ck.oy + f.y, ck.w, ck.h);
    drawCandles(f);
    ctx.drawImage(G.settled.c, 0, 0, W, H);
    drawGifts(f);
    const mb = mboxRect(f);
    ctx.drawImage(G.mbox.c, mb.x, mb.y, G.mbox.w, G.mbox.h);
    if (G.state === 'light' && (!G.match || G.match.out)) {
      const a = G.arrow, bob = Math.sin(G.t * 4) * 6 * L.u;
      ctx.drawImage(a.c, mb.x + mb.w * 0.6 - a.ox, mb.y - 8 - a.oy + bob, a.w, a.h);
    }
    drawMatchStick();
    drawDarkness(f);
    drawWisps();
    drawGlows(f);
    for (const c of G.candles) { const w = wickTip(c, f); drawFlame(w.x, w.y + L.flameH * 0.08, L.flameH, c.lean, c.flame, c.seed, c.squash); }
    if (G.match && !G.match.out) { const m = G.match; drawFlame(m.x, m.y - 3 * L.u, L.flameH * 0.62 * (1 - P.smooth(m.max - 4, m.max, m.life) * 0.6), m.lean, 1, 31, 0); }
    drawWind(); drawSparks(); drawCourier(); drawConfetti(); drawGlitter(); drawDrops();
    if (G.flash > 0.01) { ctx.fillStyle = P.css('#fff4dc', G.flash * 0.6); ctx.fillRect(-20, -20, W + 40, H + 40); }
  }

  function drawBalloons() {
    const L = G.L, ink = G.pal.ink;
    ctx.lineCap = 'round';
    for (const s of G.strings) {
      ctx.strokeStyle = P.css(ink, 0.5 * s.a); ctx.lineWidth = 1.2 * L.u + 0.4;
      ctx.beginPath(); ctx.moveTo(s.x, s.y); ctx.quadraticCurveTo(s.x + Math.sin(G.t * 9 + s.x) * 12, (s.y + s.ay) / 2, s.ax, s.ay); ctx.stroke();
    }
    for (const b of G.balloons) {
      if (b.popped) continue;
      const p = balloonPose(b); b.pose = p;
      ctx.strokeStyle = P.css(ink, 0.55); ctx.lineWidth = 1.2 * L.u + 0.4;
      const mx = (p.kx + b.ax) / 2 + Math.sin(G.t * 0.9 + b.ph) * b.len * 0.05, my = (p.ky + b.ay) / 2;
      ctx.beginPath(); ctx.moveTo(p.kx, p.ky); ctx.quadraticCurveTo(mx, my, b.ax, b.ay); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,240,220,.18)'; ctx.lineWidth = 0.7 * L.u;
      ctx.beginPath(); ctx.moveTo(p.kx + 1, p.ky); ctx.quadraticCurveTo(mx + 1, my, b.ax + 1, b.ay); ctx.stroke();
      const sp = b.spr[(Math.floor(G.t * 8) + b.i) % b.spr.length], sc = 1 + 0.035 * G.beat;
      ctx.save(); ctx.translate(p.kx, p.ky); ctx.rotate(p.rot); ctx.scale(sc, sc);
      ctx.drawImage(sp.c, -sp.ox, -sp.oy, sp.w, sp.h); ctx.restore();
    }
  }
  function drawCandles(f) {
    const L = G.L;
    ctx.lineCap = 'round';
    for (const c of G.candles) {
      const b = candleBase(c, f), sp = c.sprite, w = wickTip(c, f);
      // little dollop of cream where the candle is planted in the cake
      ctx.fillStyle = G.pal.cake.cream;
      ctx.beginPath(); ctx.ellipse(b.x, b.y, L.candleW * 1.45, L.candleW * 0.52, 0, 0, TAU); ctx.fill();
      ctx.drawImage(sp.c, b.x - sp.ox, b.y - sp.oy, sp.w, sp.h);
      ctx.strokeStyle = '#1b1310'; ctx.lineWidth = Math.max(1.2, L.candleW * 0.22);
      ctx.beginPath(); ctx.moveTo(b.x, w.top + 1); ctx.quadraticCurveTo(b.x + 1, (w.top + w.y) / 2, w.x, w.y); ctx.stroke();
    }
  }
  function drawGifts(f) {
    for (const g of G.gifts) {
      const s = g.sp, x = g.x + f.x, y = g.y + f.y;
      ctx.drawImage(s.body.c, x - s.body.ox, y - s.body.oy, s.body.w, s.body.h);
      const ly = y - s.bodyH + s.lidH * 0.62 + g.lidY;
      ctx.save(); ctx.translate(x, ly); ctx.rotate(g.lidR);
      ctx.drawImage(s.lid.c, -s.lid.ox, -s.lid.oy, s.lid.w, s.lid.h); ctx.restore();
    }
  }
  function drawMatchStick() {
    const m = G.match;
    if (!m) return;
    const u = G.L.u, len = 64 * u, a = 0.45 + m.lean * 0.15;
    const ex = m.x + Math.sin(a) * len, ey = m.y + Math.cos(a) * len;
    const burn = Math.min(0.75, (m.life / m.max) * 0.8);
    ctx.globalAlpha = Math.max(0, m.alpha); ctx.lineCap = 'round';
    ctx.strokeStyle = '#e6cfa0'; ctx.lineWidth = 4.2 * u + 1;
    ctx.beginPath(); ctx.moveTo(m.x + Math.sin(a) * len * burn, m.y + Math.cos(a) * len * burn); ctx.lineTo(ex, ey); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,.3)'; ctx.lineWidth = 1.2 * u;
    ctx.beginPath(); ctx.moveTo(m.x + Math.sin(a) * len * burn - 1, m.y + Math.cos(a) * len * burn); ctx.lineTo(ex - 1, ey); ctx.stroke();
    ctx.strokeStyle = '#2a1a12'; ctx.lineWidth = 3.6 * u + 0.8;
    ctx.beginPath(); ctx.moveTo(m.x, m.y); ctx.lineTo(m.x + Math.sin(a) * len * burn, m.y + Math.cos(a) * len * burn); ctx.stroke();
    ctx.fillStyle = '#1a0f0b';
    ctx.beginPath(); ctx.ellipse(m.x, m.y, 4.4 * u + 1, 5.6 * u + 1, -a, 0, TAU); ctx.fill();
    if (!m.out) { ctx.fillStyle = 'rgba(255,120,40,.7)'; ctx.beginPath(); ctx.ellipse(m.x, m.y + 1, 2.4 * u + 0.6, 3 * u + 0.6, -a, 0, TAU); ctx.fill(); }
    ctx.globalAlpha = 1;
  }
  function bulbOn(b) { return G.t >= b.at ? 1 : 0; }
  function drawDarkness(f) {
    const spot = G.spot || 0, dark = Math.max(G.dark, 0.76 * spot);
    if (dark < 0.01) return;
    const o = G.dk, oc = o.ctx, L = G.L;
    oc.setTransform(1, 0, 0, 1, 0, 0);
    oc.globalCompositeOperation = 'source-over';
    oc.clearRect(0, 0, o.c.width, o.c.height);
    oc.fillStyle = P.css(G.pal.night, dark);
    oc.fillRect(0, 0, o.c.width, o.c.height);
    oc.setTransform(0.5, 0, 0, 0.5, 0, 0);
    oc.globalCompositeOperation = 'destination-out';
    const hole = (x, y, r, a) => { if (a <= 0.01) return; oc.globalAlpha = Math.min(1, a); oc.drawImage(G.hole, x - r, y - r, r * 2, r * 2); };
    for (const c of G.candles) {
      if (c.flame < 0.02) continue;
      const w = wickTip(c, f), fl = 0.9 + 0.1 * P.noise(G.t * 7, c.seed);
      hole(w.x, w.y, L.cake.rx * 1.25 * fl, 0.75 * c.flame);
      hole(w.x, w.y, L.flameH * 2.2, 0.9 * c.flame);
    }
    const m = G.match;
    if (m && !m.out) hole(m.x, m.y, 170 * L.u, 0.85);
    if (spot > 0.01) {
      const mb = mboxRect(f), pulse = 0.92 + 0.08 * Math.sin(G.t * 3);
      hole(mb.x + mb.w * 0.5, mb.y + mb.h * 0.2, Math.max(mb.w, mb.h) * 1.9 * pulse, spot);
      hole(mb.x + mb.w * 0.5, mb.y + mb.h * 0.5, Math.max(mb.w, mb.h) * 1.1, spot);
    }
    for (const b of G.bulbs) { const on = bulbOn(b); if (on > 0) hole(b.x, b.y, 30 * L.u, 0.5 * on); }
    if (G.neon > 0) hole(L.neon.cx, L.neon.cy, L.neon.w * 0.9, 0.7 * G.neon);
    oc.globalAlpha = 1;
    ctx.drawImage(o.c, 0, 0, G.W, G.H);
  }
  function drawGlows(f) {
    const L = G.L;
    ctx.globalCompositeOperation = 'lighter';
    let sum = 0;
    for (const c of G.candles) {
      if (c.flame < 0.02) {
        if (c.ember > 0.03) { const w = wickTip(c, f); ctx.globalAlpha = c.ember; ctx.fillStyle = '#ff7a2a'; ctx.beginPath(); ctx.arc(w.x, w.y, Math.max(1.3, L.candleW * 0.22), 0, TAU); ctx.fill(); ctx.globalAlpha = c.ember * 0.4; ctx.drawImage(G.glowWarm, w.x - 8, w.y - 8, 16, 16); }
        continue;
      }
      sum += c.flame;
      const w = wickTip(c, f), R = L.flameH * 3.4 * (0.92 + 0.12 * P.noise(G.t * 9, c.seed + 2));
      ctx.globalAlpha = 0.42 * c.flame;
      ctx.drawImage(G.glowWarm, w.x - R, w.y - L.flameH * 0.4 - R, R * 2, R * 2);
    }
    if (sum > 0) {
      const R = L.cake.rx * 1.7, k = Math.min(1, sum / Math.max(1, G.candles.length));
      ctx.globalAlpha = 0.16 * k * (0.5 + G.dark);
      ctx.drawImage(G.glowWarm, L.cake.cx + f.x - R, L.cake.topY + f.y - R * 0.75, R * 2, R * 2);
    }
    const m = G.match;
    if (m && !m.out) { const R = L.flameH * 2.6; ctx.globalAlpha = 0.45; ctx.drawImage(G.glowWarm, m.x - R, m.y - L.flameH * 0.3 - R, R * 2, R * 2); }
    if ((G.spot || 0) > 0.01) {
      const mb = mboxRect(f), R = Math.max(mb.w, mb.h) * 1.25 * (0.95 + 0.08 * Math.sin(G.t * 3));
      ctx.globalAlpha = 0.45 * G.spot * (0.75 + 0.25 * Math.sin(G.t * 3));
      ctx.drawImage(G.glowWarm, mb.x + mb.w * 0.5 - R, mb.y + mb.h * 0.5 - R, R * 2, R * 2);
    }
    for (const b of G.bulbs) {
      const on = bulbOn(b); if (!on) continue;
      const tw = 0.75 + 0.25 * Math.sin(G.t * 2.2 + b.ph) * (G.state === 'song' ? 1.6 : 1);
      const R = (16 + 10 * G.dark) * L.u + 6;
      ctx.globalAlpha = (0.32 + 0.4 * G.dark) * tw;
      ctx.drawImage(G.glowBulb, b.x - R, b.y - R, R * 2, R * 2);
      // bulb glass lights up
      ctx.globalCompositeOperation = 'source-over';
      ctx.fillStyle = P.css('#ffe9b8', 0.85 * tw);
      ctx.beginPath(); ctx.ellipse(b.x, b.y + 10 * L.u, 5 * L.u, 7 * L.u, 0, 0, TAU); ctx.fill();
      ctx.globalCompositeOperation = 'lighter';
    }
    if (G.neon > 0) {
      const R = L.neon.w * 0.85;
      ctx.globalAlpha = 0.2 * G.neon;
      ctx.drawImage(G.glowNeon, L.neon.cx - R, L.neon.cy - R * 0.8, R * 2, R * 1.6);
    }
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
  }
  function drawFlame(x, y, h, lean, k, seed, squash) {
    if (k < 0.02) return;
    const t = G.t, tq = Math.floor(t * 12) / 12;
    const fl = P.noise(t * 8, seed) - 0.5, fl2 = P.noise(tq * 6 + 3, seed + 7) - 0.5, fl3 = P.noise(t * 15, seed + 3) - 0.5;
    const hh = h * k * (1 + fl * 0.22 + fl3 * 0.08) * (1 - squash * 0.45);
    const ww = h * 0.2 * Math.sqrt(k) * (1 + squash * 0.3);
    const L2 = lean + fl2 * 0.25;
    const tipx = x + L2 * hh * 0.85, tipy = y - hh * (1 - Math.min(0.45, Math.abs(L2) * 0.25));
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const layers = [[1, 'rgba(255,105,30,.55)'], [0.8, 'rgba(255,165,65,.75)'], [0.58, 'rgba(255,220,140,.85)'], [0.34, 'rgba(255,250,228,.95)']];
    for (const ly of layers) {
      const s = ly[0], r = ww * s, bx = x + L2 * ww * 0.15, by = y - r * 0.25;
      const tx = P.lerp(bx, tipx, 0.25 + 0.75 * s), ty = P.lerp(by, tipy, 0.25 + 0.75 * s);
      ctx.fillStyle = ly[1];
      ctx.beginPath(); ctx.moveTo(tx, ty);
      ctx.bezierCurveTo(P.lerp(tx, bx, 0.45) + r * 1.25, P.lerp(ty, by, 0.5), bx + r * 1.15, by + r * 0.85, bx, by + r);
      ctx.bezierCurveTo(bx - r * 1.15, by + r * 0.85, P.lerp(tx, bx, 0.45) - r * 1.25, P.lerp(ty, by, 0.5), tx, ty);
      ctx.fill();
    }
    ctx.strokeStyle = 'rgba(255,245,215,.45)'; ctx.lineWidth = Math.max(0.8, ww * 0.18); ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(x - ww * 0.2, y); ctx.quadraticCurveTo(x + L2 * hh * 0.3 - ww * 0.3 + fl2 * ww, y - hh * 0.5, tipx, tipy + hh * 0.05); ctx.stroke();
    ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = 'rgba(170,40,20,.35)';
    ctx.beginPath(); ctx.ellipse(x, y + ww * 0.5, ww * 0.45, ww * 0.3, 0, 0, TAU); ctx.fill();
    ctx.restore();
  }
  function drawWisps() {
    const u = G.L.u, col = P.c(G.pal.smoke), vis = 1 - G.dark * 0.35;
    ctx.lineCap = 'round';
    for (const w of G.wisps) {
      const p = w.pts;
      for (let pass = 0; pass < 2; pass++) for (let j = 1; j < p.length; j++) {
        const a = p[j - 1], b = p[j], life = Math.pow(Math.max(0, 1 - b.age / 3.4), 1.4);
        ctx.strokeStyle = P.css(col, (pass ? 0.4 : 0.16) * life * b.a * vis);
        ctx.lineWidth = (pass ? 1 : 2.6) * (1 + b.age * 3.2) * u + 0.4;
        ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
      }
    }
  }
  function drawWind() {
    const u = G.L.u; ctx.lineCap = 'round';
    for (const p of G.wind) {
      const a = (1 - p.life / p.max) * 0.3 * p.s;
      ctx.strokeStyle = 'rgba(255,244,222,' + a.toFixed(3) + ')'; ctx.lineWidth = 2.2 * u;
      ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.quadraticCurveTo(p.x - p.vx * 0.03 + 4, p.y - p.vy * 0.03, p.x - p.vx * 0.07, p.y - p.vy * 0.07); ctx.stroke();
    }
  }
  function drawSparks() {
    if (!G.sparks.length) return;
    ctx.globalCompositeOperation = 'lighter';
    for (const p of G.sparks) {
      const a = 1 - p.life / p.max;
      ctx.fillStyle = 'rgba(255,200,110,' + a.toFixed(3) + ')';
      ctx.beginPath(); ctx.arc(p.x, p.y, 1.6 * G.L.u + 0.5, 0, TAU); ctx.fill();
    }
    ctx.globalCompositeOperation = 'source-over';
  }
  function drawConfetti() {
    const d = G.dpr;
    for (const p of G.confetti) {
      const sp = p.sp, fx = Math.cos(p.flip);
      const sx = (Math.abs(fx) < 0.12 ? 0.12 * Math.sign(fx || 1) : fx) * p.s, sy = p.s;
      const cs = Math.cos(p.rot), sn = Math.sin(p.rot);
      ctx.setTransform(d * cs * sx, d * sn * sx, -d * sn * sy, d * cs * sy, d * p.x, d * p.y);
      ctx.drawImage(sp.c, -sp.w / 2, -sp.h / 2, sp.w, sp.h);
    }
    ctx.setTransform(d, 0, 0, d, 0, 0);
  }
  function drawGlitter() {
    if (!G.glitter.length) return;
    ctx.globalCompositeOperation = 'lighter';
    for (const p of G.glitter) {
      const a = (0.55 + 0.45 * Math.sin(G.t * p.tw + p.ph)) * Math.min(1, (p.max - p.life) * 1.5);
      if (a <= 0.02) continue;
      ctx.globalAlpha = a;
      const s = p.sp.w * p.s;
      ctx.drawImage(p.sp.c, p.x - s / 2, p.y - s / 2, s, s);
    }
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
  }
  function drawDrops() {
    for (const p of G.drops) {
      ctx.fillStyle = P.css(p.color);
      ctx.beginPath(); ctx.ellipse(p.x, p.y, p.size * 1.6, p.size * 0.8, Math.atan2(p.vy, p.vx), 0, TAU); ctx.fill();
    }
  }

  /* ================= courier balloon & note ================= */
  function courierIn() {
    setState('courier');
    const L = G.L, len = L.rb * 1.7, sp = G.courierS[0], env = G.env;
    const candleTops = L.cake.topY - L.cake.ry * 0.6 - L.candleH;
    const minY = sp.oy + G.H * 0.03;
    const ty = Math.max(minY, Math.min(G.H * 0.24, candleTops - len - env.h - 20 * L.u));
    G.courier = { x: G.W / 2, y: -G.H * 0.35, ty, t: 0, len, popped: false };
    AUD.twinkle(4);
    after(2.2, () => {
      if (G.state !== 'courier' || !G.courier) return;
      const envBottom = ty + len + env.h;
      if (envBottom + 95 * L.u < candleTops) hint(COPY().courier, COPY().pop, envBottom + 42 * L.u, true);
      else hint(COPY().courier, COPY().pop, ty + len + env.h * 0.5, true, G.W / 2 + env.w * 0.75);
    });
  }
  function updateCourier(dt) {
    const c = G.courier;
    if (c && !c.popped) { c.t += dt; c.y += (c.ty - c.y) * Math.min(1, dt * 1.1); c.x = G.W / 2 + Math.sin(c.t * 0.8) * 18 * G.L.u; }
    const k = G.card;
    if (k) { k.t += dt; k.vy += G.H * 1.6 * dt; k.y += k.vy * dt; k.rot += k.vr * dt; }
  }
  function drawCourier() {
    const c = G.courier, L = G.L;
    if (c && !c.popped) {
      const sp = G.courierS[Math.floor(G.t * 8) % 3], env = G.env, sw = Math.sin(c.t * 1.3) * 0.08;
      const ex = c.x + Math.sin(sw) * c.len, ey = c.y + c.len;
      ctx.strokeStyle = P.css(G.pal.cream, 0.8); ctx.lineWidth = 1.3 * L.u + 0.4;
      ctx.beginPath(); ctx.moveTo(c.x, c.y); ctx.quadraticCurveTo(c.x + sw * 30, c.y + c.len * 0.5, ex, ey); ctx.stroke();
      ctx.save(); ctx.translate(ex, ey); ctx.rotate(-sw * 1.5); ctx.drawImage(env.c, -env.ox, -env.oy, env.w, env.h); ctx.restore();
      ctx.save(); ctx.translate(c.x, c.y); ctx.rotate(sw * 0.5); ctx.drawImage(sp.c, -sp.ox, -sp.oy, sp.w, sp.h); ctx.restore();
      c.hit = { bx: c.x, by: c.y - (sp.oy - sp.cy), r: sp.r * 1.25, ex, ey: ey + env.h / 2, ew: env.w, eh: env.h };
    }
    const k = G.card;
    if (k && k.t < 1.2) {
      const env = G.env;
      ctx.save(); ctx.globalAlpha = Math.max(0, 1 - k.t / 1.2);
      ctx.translate(k.x, k.y); ctx.rotate(k.rot); ctx.scale(1 + k.t * 0.6, 1 + k.t * 0.6);
      ctx.drawImage(env.c, -env.ox, -env.h / 2, env.w, env.h); ctx.restore();
    }
  }
  function popCourier() {
    const c = G.courier;
    if (!c || c.popped) return;
    c.popped = true; hint(null);
    const h = c.hit;
    AUD.pop();
    stampSplat(h.bx, h.by, G.pal.accent, G.L.rb * 1.5);
    burst(h.bx, h.by, -Math.PI / 2, TAU, 60, G.H * 0.9);
    glitter(h.bx, h.by, 40, G.H * 0.5);
    G.card = { x: h.ex, y: h.ey - G.env.h / 2, vy: -G.H * 0.35, vr: P.rr(-2, 2), rot: 0, t: 0 };
    after(0.55, showNote);
  }

  /* ================= free play ================= */
  function hitBalloon(x, y) {
    for (let i = G.balloons.length - 1; i >= 0; i--) {
      const b = G.balloons[i];
      if (b.popped || !b.pose) continue;
      if (Math.hypot(x - b.pose.cx, y - b.pose.cy) < b.r * 1.08) return b;
    }
    return null;
  }
  function popBalloon(b) {
    b.popped = true;
    const p = b.pose, R = b.r, u = G.L.u;
    AUD.pop(); stampSplat(p.cx, p.cy, b.color, R * 1.35);
    for (let i = 0; i < 16; i++) {
      const a = Math.random() * TAU, s = P.rr(200, 520) * u;
      G.drops.push({ x: p.cx, y: p.cy, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: 0, max: P.rr(0.12, 0.3), size: P.rr(2, 5) * u + 1, color: b.color });
    }
    burst(p.cx, p.cy, -Math.PI / 2, TAU, 6, G.H * 0.5, { sprites: G.shred[b.color] || G.shred[G.pal.accent], scale: 1.2 });
    burst(p.cx, p.cy, -Math.PI / 2, TAU, 34, G.H * 0.7);
    glitter(p.cx, p.cy, 16, G.H * 0.35);
    G.strings.push({ x: p.kx, y: p.ky, vy: 0, a: 1, ax: b.ax, ay: b.ay });
    G.shake = Math.max(G.shake, 4 * u);
  }
  function hitGift(x, y) {
    const f = fg();
    for (const g of G.gifts) {
      const top = g.y + f.y - g.sp.bodyH - g.sp.lidH * 1.6;
      if (x > g.x - g.w * 0.6 && x < g.x + g.w * 0.6 && y > top && y < g.y + f.y) return g;
    }
    return null;
  }
  function openGift(g) {
    if (g.lidV !== 0 || g.lidY < 0) return;
    g.lidV = -G.H * 1.1; g.lidRV = P.rr(-5, 5);
    AUD.boing();
    const top = g.y - g.sp.bodyH;
    burst(g.x, top, -Math.PI / 2, 0.9, 40, G.H * 1.3);
    glitter(g.x, top, 24, G.H * 0.8, 1, -Math.PI / 2);
  }
  function freeTap(x, y) {
    if (G.state === 'courier' && G.courier && G.courier.hit && !G.courier.popped) {
      const h = G.courier.hit;
      if (Math.hypot(x - h.bx, y - h.by) < h.r || (Math.abs(x - h.ex) < h.ew * 0.7 && Math.abs(y - h.ey) < h.eh * 0.8)) { popCourier(); return; }
    }
    const b = hitBalloon(x, y);
    if (b) { popBalloon(b); return; }
    const g = hitGift(x, y);
    if (g) { openGift(g); return; }
    if (G.t - G.lastPuff > 0.12) {
      G.lastPuff = G.t;
      burst(x, y, -Math.PI / 2, TAU, 14, G.H * 0.45);
      glitter(x, y, 8, G.H * 0.25);
      AUD.twinkle(2);
    }
  }

  /* ================= big moments ================= */
  function enter() {
    if (G.state !== 'intro' || !G.ready) return;
    AUD.init(); AUD.resume();
    setState('entering');
    hideIAB();
    // ask for the mic right here, on the tag tap, so nothing interrupts the moment later
    const hookMic = () => {
      if (MIC.supported() && AUD.ctx && MIC.state !== 'denied') MIC.start(AUD.ctx).then(() => { G.micOn = true; }).catch(() => { G.micOn = false; });
      else G.micOn = false;
    };
    hookMic();
    $('#tag').classList.add('gone');
    setTimeout(() => { $('#tag').hidden = true; }, 900);
    $('#mute').hidden = false;
    AUD.click();
    G.bulbT = G.t + 0.2;
    for (const b of G.bulbs) b.at = 1e9;
    after(0.9, () => { G.darkTarget = 0.76; G.darkRate = 1.2; });
    after(1.55, () => { AUD.whoosh(1.1); G.riseT = G.t; });
    after(3.3, () => { setState('light'); G.darkTarget = 0.76; G.darkRate = 2; tip(COPY().strike); });
  }
  function onAllOut() {
    setState('out');
    const B = G.blow;
    blowUI(0, null);
    if (B.round === 1) B.time = G.t - (B.first || B.start);
    hint(null);
    G.darkTarget = 0.86;
    G.pointer.holding = false;
    AUD.gustStop();
    document.documentElement.style.setProperty('--blow', '0');
    after(1.6, celebrate);
  }
  function celebrate() {
    setState('celebrate');
    blowUI(0, null); tip(null);
    MIC.stop(); G.micOn = false;
    AUD.playbackSession(); AUD.gustStop();
    hint(null); tip(null);
    G.flash = 1; G.dark = 0; G.darkTarget = 0;
    G.shake = REDUCED ? 0 : 16 * G.L.u;
    AUD.click(); AUD.cannon(); AUD.cannon(0.14); AUD.horns(0.2);
    const W = G.W, H = G.H, n = REDUCED ? 60 : 170;
    burst(-10, H * 0.92, -Math.PI * 0.34, 0.5, n, H * 2.2);
    burst(W + 10, H * 0.92, -Math.PI * 0.66, 0.5, n, H * 2.2);
    glitter(W * 0.1, H * 0.85, 60, H * 1.4, 0.6, -Math.PI * 0.35);
    glitter(W * 0.9, H * 0.85, 60, H * 1.4, 0.6, -Math.PI * 0.65);
    rain(REDUCED ? 40 : 140);
    G.neonT = G.t + 0.3;
    G.balloons.forEach((b) => { b.kv += P.rr(-0.6, 0.6); });
    after(1.5, startSong);
  }
  function rain(n) {
    for (let i = 0; i < n; i++) G.confetti.push({
      x: Math.random() * G.W, y: -20 - Math.random() * G.H * 0.5, vx: P.rr(-30, 30), vy: P.rr(0, 80),
      rot: Math.random() * TAU, vr: P.rr(-10, 10), flip: Math.random() * TAU, vf: P.rr(5, 12),
      sp: G.conf[(Math.random() * G.conf.length) | 0], drag: P.rr(1.2, 2.4), sway: P.rr(0.6, 1.6), ph: Math.random() * TAU,
      s: P.rr(0.75, 1.2), depth: Math.random(), life: 0,
    });
  }
  function startSong() {
    G.song = AUD.song({ bpm: 96 });
    G.songT0 = G.t; G.beatIdx = 0;
    buildLyrics(); setState('song');
  }
  function songClock() { return AUD.ctx ? AUD.now() - G.song.start : G.t - G.songT0; }
  function updateSong() {
    const st = songClock(), S = G.song;
    while (G.beatIdx < S.beats.length && S.beats[G.beatIdx] <= st) { G.beatIdx++; G.beat = 1; if (G.beatIdx % 3 === 1 && !REDUCED) rain(8); }
    let cur = -1;
    S.lines.forEach((ln, i) => { if (st >= ln.time) cur = i; });
    G.lyrEls.forEach((el, i) => {
      el.line.classList.toggle('cur', i === cur);
      el.line.classList.toggle('past', i < cur);
      el.words.forEach((w, j) => { if (st >= S.lines[i].words[j].time) w.classList.add('on'); });
    });
    if (!G.nameBurst && st >= S.lines[2].words[3].time) {
      G.nameBurst = true;
      rain(REDUCED ? 20 : 90);
      glitter(G.W / 2, G.L.lyrY, 70, G.H * 0.6);
      AUD.twinkle(5);
    }
    if (!G.endBurst && st >= S.endBeat) {
      G.endBurst = true; AUD.horns(); AUD.cannon();
      burst(-10, G.H * 0.9, -Math.PI * 0.3, 0.5, REDUCED ? 30 : 100, G.H * 2);
      burst(G.W + 10, G.H * 0.9, -Math.PI * 0.7, 0.5, REDUCED ? 30 : 100, G.H * 2);
      G.shake = REDUCED ? 0 : 8 * G.L.u;
    }
    if (st >= S.dur) { setState('after'); after(1.2, () => { $('#lyrics').classList.add('fade'); }); after(2.0, courierIn); }
  }
  function fitLyrics() {
    if (!G.lyrEls || !G.L) return;
    const avail = Math.max(60, G.L.lyrBottom - G.L.lyrTop);
    G.lyrEls.forEach((el) => {
      el.line.style.fontSize = '';
      let fs = parseFloat(getComputedStyle(el.line).fontSize);
      for (let i = 0; i < 12 && el.line.offsetHeight > avail && fs > 26; i++) { fs *= 0.9; el.line.style.fontSize = fs + 'px'; }
    });
  }
  function buildLyrics() {
    const box = $('#lyrics');
    box.textContent = ''; box.classList.remove('fade');
    G.nameBurst = false; G.endBurst = false;
    G.lyrEls = G.song.lines.map((ln) => {
      const line = document.createElement('div'); line.className = 'line';
      const words = ln.words.map((w) => {
        const s = document.createElement('span');
        s.className = 'w' + (w.w === '@NAME' ? ' nm' : '');
        s.textContent = w.w === '@NAME' ? G.cfg.n : w.w;
        line.appendChild(s); line.appendChild(document.createTextNode(' '));
        return s;
      });
      box.appendChild(line);
      return { line, words };
    });
    fitLyrics();
  }

  /* ================= DOM ================= */
  function hint(main, sub, y, small, x) {
    const el = $('#hint');
    if (!main) { el.classList.remove('on'); return; }
    el.querySelector('.h-main').textContent = main;
    el.querySelector('.h-sub').textContent = sub || '';
    el.style.top = y ? y + 'px' : '';
    el.style.left = x ? x + 'px' : '';
    el.classList.toggle('side', !!x);
    if (x) el.style.width = Math.max(140, G.W - x - 16) + 'px'; else el.style.width = '';
    el.classList.toggle('small', !!small);
    el.classList.remove('on'); void el.offsetWidth; el.classList.add('on');
  }
  function tip(text) {
    const el = $('#tip');
    if (!text) { el.classList.remove('on'); return; }
    el.textContent = text; placeTip(); el.classList.add('on');
  }
  function placeTip() {
    if (!G.ready) return;
    const el = $('#tip'), mb = mboxRect({ x: 0, y: 0 });
    el.style.left = (mb.x + mb.w * 0.6) + 'px';
    el.style.top = (mb.y - G.arrow.h - 12) + 'px';
  }
  function showWish() {
    const w = $('#wish'), wide = !G.L.portrait;
    w.classList.toggle('wide', wide);
    w.querySelector('.w-main').textContent = wide ? COPY().wish.replace(/\n/g, ' ') : COPY().wish;
    w.querySelector('.w-sub').textContent = COPY().wishSub;
    $('#wishBtn').textContent = COPY().wishBtn;
    w.hidden = false; placeWish();
    requestAnimationFrame(() => w.classList.add('on'));
    paintButtons();
  }
  function placeWish() {
    const w = $('#wish'), L = G.L;
    if (w.hidden || !L) return;
    const h = w.offsetHeight, band = L.textBottom - L.textTop;
    const k = Math.max(0.85, Math.min(1, band / Math.max(1, h)));
    w.style.top = Math.min(L.textTop + band / 2, L.textBottom - (h * k) / 2) + 'px';
    w.style.transform = 'translate(-50%, -50%) scale(' + k.toFixed(3) + ')';
  }
  function blowUI(ms, B) {
    const bar = $('#blowbar'), tb = $('#tapBlow');
    if (!B || G.state !== 'blow') { bar.classList.remove('on'); tb.classList.remove('on'); return; }
    const listening = G.micOn && MIC.calibrating();
    bar.classList.toggle('on', G.micOn);
    if (G.micOn) {
      const lv = Math.max(ms, MIC.level * 0.6);
      bar.style.setProperty('--lv', lv.toFixed(3));
      bar.style.setProperty('--sus', Math.min(1, MIC.sustain / MIC.SUSTAIN).toFixed(3));
      bar.classList.toggle('good', ms > 0.3);
      const txt = listening ? 'listening to the room…' : (B.ready ? 'yes! keep going' : (ms > 0.3 ? 'keep blowing…' : 'blow strength'));
      if (bar.dataset.t !== txt) { bar.dataset.t = txt; bar.querySelector('.bb-t').textContent = txt; }
    }
    tb.classList.toggle('on', !G.micOn || G.t - B.start > 8);
  }
  function tapBlow(e) {
    if (e) { e.preventDefault(); e.stopPropagation(); }
    if (G.state !== 'blow' || !G.blow) return;
    G.blow.tap = 1.3; G.blow.tapUsed = true;
  }
  async function startBlow() {
    const w = $('#wish');
    w.classList.remove('on');
    setTimeout(() => { w.hidden = true; }, 600);
    setState('blow'); tip(null);
    G.blow = { s: 0, hold: 0, tap: 0, first: 0, start: G.t, peak: 0, round: 1, time: 0 };
    hint(COPY().blow, MIC.supported() ? 'blow steadily into your mic' : 'tap the button below');
    G.darkTarget = 0.82;
    if (MIC.state === 'on') { MIC.recalibrate(); G.micOn = true; return; }
    if (MIC.state === 'denied' || MIC.state === 'unsupported' || MIC.state === 'asking') {
      G.micOn = false;
      if (MIC.state !== 'asking') hint(COPY().blow, 'no mic? tap the button below');
      return;
    }
    if (MIC.supported() && AUD.ctx) {
      try {
        await MIC.start(AUD.ctx);
        if (G.state !== 'blow' && G.state !== 'out') { MIC.stop(); return; }
        G.micOn = true;
      } catch (e) {
        G.micOn = false;
        if (G.state === 'blow') hint(COPY().blow, 'no mic? tap the button below');
      }
    }
  }
  function showNote() {
    setState('note');
    $('#againBtn').textContent = COPY().again;
    const n = $('#note'), cfg = G.cfg;
    n.hidden = false;
    const paper = n.querySelector('.n-paper');
    const text = cfg.m || COPY().defaultNote;
    const tEl = n.querySelector('.n-text'), sEl = n.querySelector('.n-sign');
    tEl.textContent = ''; sEl.textContent = cfg.f ? '— ' + cfg.f : '';
    n.classList.remove('done');
    paper.style.minHeight = '';
    tEl.textContent = text;
    const fullH = paper.offsetHeight;
    tEl.textContent = '';
    paper.style.minHeight = fullH + 'px';
    requestAnimationFrame(() => {
      const r = { width: paper.offsetWidth, height: paper.offsetHeight };
      paper.style.backgroundImage = 'url(' + ART.paperURL(r.width, r.height, G.pal, 21) + ')';
      n.classList.add('on'); paintButtons();
    });
    let i = 0;
    clearInterval(G.typeTimer);
    const chars = Array.from(text);
    G.typeTimer = setInterval(() => {
      i += 1 + (chars.length > 160 ? 1 : 0);
      tEl.textContent = chars.slice(0, i).join('');
      if (i >= chars.length) {
        clearInterval(G.typeTimer);
        n.classList.add('done');
        const r = paper.getBoundingClientRect();
        paper.style.backgroundImage = 'url(' + ART.paperURL(r.width, r.height, G.pal, 21) + ')';
      }
    }, 34);
  }
  function again() {
    const n = $('#note');
    n.classList.remove('on'); clearInterval(G.typeTimer);
    setTimeout(() => { n.hidden = true; }, 500);
    $('#lyrics').textContent = '';
    for (const c of G.candles) Object.assign(c, { lit: false, out: false, flame: 0, ember: 0, dmg: 0, heat: 0, res: P.rr(0.24, 0.48) });
    G.balloons.forEach((b) => { if (b.popped) { b.popped = false; b.enterT = G.t + Math.random() * 0.8; } });
    G.courier = null; G.card = null; G.blow = null; G.song = null;
    AUD.stopSong(); G.darkTarget = 0.76;
    setState('light'); tip(COPY().strike);
  }

  const painted = new WeakMap();
  function paintButtons() {
    document.querySelectorAll('.pbtn').forEach((b) => {
      const r = b.getBoundingClientRect();
      if (r.width < 4) return;
      const key = Math.round(r.width) + 'x' + Math.round(r.height);
      if (painted.get(b) === key) return;
      painted.set(b, key);
      const S = P.canvas(Math.round(r.width), Math.round(r.height));
      P.seed(key.length * 7);
      S.ctx.fillStyle = G.pal.accent3; S.ctx.fillRect(0, 0, S.w, S.h);
      P.dabs(S.ctx, 0, 0, S.w, S.h, G.pal.night, 25, 8, 0.09);
      b.style.backgroundImage = 'url(' + S.c.toDataURL('image/png') + ')';
    });
  }
  function setupTag(loading) {
    const tag = $('#tag');
    tag.querySelector('.t-for').textContent = COPY().tagFor;
    tag.querySelector('.t-name').textContent = G.cfg.n;
    tag.querySelector('.t-from').textContent = G.cfg.f ? COPY().tagFrom(G.cfg.f) : '';
    tag.querySelector('.t-cta').textContent = loading ? COPY().loading : COPY().enter;
    tag.querySelector('.t-sound').textContent = loading ? '' : COPY().sound;
    tag.classList.toggle('loading', !!loading);
    tag.hidden = false;
    requestAnimationFrame(() => {
      const r = tag.getBoundingClientRect();
      const key = Math.round(r.width) + 'x' + Math.round(r.height);
      if (tag.dataset.k !== key) { tag.dataset.k = key; tag.style.backgroundImage = 'url(' + ART.tagURL(r.width, r.height, G.pal, G.cfg) + ')'; }
    });
  }
  function countdown(unlock) {
    setState('countdown');
    const tag = $('#tag');
    tag.classList.remove('loading');
    tag.querySelector('.t-for').textContent = COPY().notYet(G.cfg.n);
    tag.querySelector('.t-name').textContent = '';
    tag.querySelector('.t-sound').textContent = COPY().sealed;
    const tick = () => {
      const ms = unlock - Date.now();
      if (ms <= 0) { clearInterval(G.cdTimer); setState('intro'); setupTag(false); return; }
      const s = Math.floor(ms / 1000), d = Math.floor(s / 86400), h = Math.floor((s % 86400) / 3600), m = Math.floor((s % 3600) / 60);
      tag.querySelector('.t-cta').textContent = (d ? d + 'd ' : '') + String(h).padStart(2, '0') + ':' + String(m).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0');
    };
    tick(); G.cdTimer = setInterval(tick, 1000);
  }

  /* ================= in-app browser notice ================= */
  const UA = navigator.userAgent || '';
  const IAB = /FBAN|FBAV|FB_IAB|FBIOS|Instagram|Snapchat|musical_ly|BytedanceWebview|TikTok|LinkedInApp|Line\/|MicroMessenger|Twitter|; wv\)/i.test(UA) || qs.has('iab');
  function showIAB() {
    if (!IAB) return;
    $('#iab').hidden = false;
    $('#iabCopy').onclick = async (e) => {
      e.stopPropagation();
      try { await navigator.clipboard.writeText(location.href); } catch (err) { /* fine */ }
      e.target.textContent = 'copied';
    };
    ['pointerdown', 'click', 'touchend'].forEach((t) => $('#iab').addEventListener(t, (e) => e.stopPropagation()));
    requestAnimationFrame(() => $('#iab').classList.add('on'));
  }
  function hideIAB() { const b = $('#iab'); b.classList.remove('on'); setTimeout(() => { b.hidden = true; }, 500); }

  /* ================= input ================= */
  function pos(e) { const r = stage.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; }
  function onDown(e) {
    if (e.target.closest('button, a, input, textarea, .n-paper')) return;
    const p = pos(e), pt = G.pointer;
    pt.x = p.x; pt.y = p.y; pt.down = true; pt.type = e.pointerType || 'mouse';
    try { stage.setPointerCapture(e.pointerId); } catch (err) { /* noop */ }
    AUD.resume();
    const s = G.state;
    if (s === 'intro') { enter(); return; }
    if (s === 'light') {
      const r = mboxRect(fg()), pad = 16 * G.L.u;
      if (p.x > r.x - pad && p.x < r.x + r.w + pad && p.y > r.y - pad && p.y < r.y + r.h + pad) { if (!G.match || G.match.out) strike(p.x, p.y, pt.type); return; }
      if (G.match && !G.match.out) { if (pt.type !== 'mouse') { G.match.tx = p.x + G.match.offX; G.match.ty = p.y + G.match.offY; } return; }
      if (!G.match || G.match.out) tip(COPY().strike);
      return;
    }
    if (s === 'blow') { pt.holding = true; return; }
    if (['song', 'after', 'courier', 'note', 'celebrate'].indexOf(s) >= 0) freeTap(p.x, p.y);
  }
  function onMove(e) {
    const p = pos(e);
    G.pointer.x = p.x; G.pointer.y = p.y;
    if (e.pointerType) G.pointer.type = e.pointerType;
  }
  function onUp() { G.pointer.down = false; G.pointer.holding = false; }
  function onHide() { if (document.hidden) { onUp(); AUD.gustStop(); } }

  function bindInput() {
    stage.addEventListener('pointerdown', onDown);
    $('#tapBlow').addEventListener('pointerdown', tapBlow);
    $('#tapBlow').addEventListener('click', (e) => e.preventDefault());
    stage.addEventListener('pointermove', onMove);
    stage.addEventListener('pointerup', onUp);
    stage.addEventListener('pointercancel', onUp);
    document.addEventListener('visibilitychange', onHide);
    stage.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') G.pointer.x = G.pointer.y = -999; });
    ['touchend', 'click'].forEach((t) => document.addEventListener(t, () => AUD.unlock(), { passive: true }));
    $('#tag').addEventListener('click', (e) => { e.stopPropagation(); enter(); });
    $('#wishBtn').addEventListener('click', startBlow);
    $('#againBtn').addEventListener('click', again);
    $('#mute').addEventListener('click', () => { AUD.setMuted(!AUD.muted); $('#mute').classList.toggle('off', AUD.muted); });
    document.addEventListener('keydown', (e) => {
      if (e.repeat) return;
      if (e.code === 'Space' || e.code === 'Enter') {
        if (G.state === 'intro') { e.preventDefault(); enter(); }
        else if (G.state === 'blow') { e.preventDefault(); G.pointer.holding = true; }
      }
      if (e.key === 'm') $('#mute').click();
    });
    document.addEventListener('keyup', (e) => { if (e.code === 'Space') G.pointer.holding = false; });
    let rt;
    window.addEventListener('resize', () => {
      clearTimeout(rt);
      rt = setTimeout(() => {
        const W = window.innerWidth, H = window.innerHeight;
        if (Math.abs(W - G.W) > 2 || Math.abs(H - G.H) > G.H * 0.15) build();
      }, 250);
    });
  }

  if (DEBUG) window.__CAKE = G;

  function frame(now) {
    const t = now / 1000, dt = Math.min(0.05, Math.max(0, t - (G.last || t)));
    G.last = t; G.t += dt;
    requestAnimationFrame(frame);
    if (!G.ready) return;
    try { update(dt); render(); } catch (e) { if (!G.errLogged) { G.errLogged = true; console.error(e); } }
  }

  /* ================= boot ================= */
  async function boot() {
    G.cfg = readConfig();
    G.pal = window.CAKE_PALETTE;
    const pal = G.pal, root = document.documentElement.style;
    root.setProperty('--night', pal.night); root.setProperty('--cream', pal.cream);
    root.setProperty('--paper-ink', pal.paperInk); root.setProperty('--accent', pal.accent);
    document.title = 'a birthday cake for ' + G.cfg.n;
    $('#grain').style.backgroundImage = 'url(' + P.paperDataURL(256) + ')';
    setupTag(true);
    await yieldUI();
    bindInput();
    await build();
    requestAnimationFrame(frame);
    if (G.cfg.d && Date.now() < unlockTime(G.cfg.d)) { setupTag(false); countdown(unlockTime(G.cfg.d)); return; }
    setState('intro');
    setupTag(false);
    showIAB();
    if (qs.has('auto')) setTimeout(enter, 300);
  }
  window.addEventListener('DOMContentLoaded', boot);
})();
