/* ------------------------------------------------------------------
   paint.js: small procedural painting toolkit (no external images).
   Everything in the room is drawn with canvas primitives, textured
   brush strokes and seeded noise so it feels hand-painted.
   ------------------------------------------------------------------ */
(function (global) {
  'use strict';
  const TAU = Math.PI * 2;
  let seed = 2024;
  const P = { dpr: 1, TAU };

  P.seed = (s) => { seed = (s | 0) || 1; };
  P.rand = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  P.rr = (a, b) => a + (b - a) * P.rand();
  P.clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  P.lerp = (a, b, t) => a + (b - a) * t;
  P.smooth = (a, b, x) => { const t = P.clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  function hash(n) { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453123; return x - Math.floor(x); }
  P.noise = function (x, y, z) {
    z = z || 0;
    const ix = Math.floor(x), iy = Math.floor(y), iz = Math.floor(z);
    const fx = x - ix, fy = y - iy, fz = z - iz;
    const ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy), uz = fz * fz * (3 - 2 * fz);
    const h = (a, b, c) => hash(a * 1.13 + b * 57.17 + c * 113.31);
    const n000 = h(ix, iy, iz), n100 = h(ix + 1, iy, iz);
    const n010 = h(ix, iy + 1, iz), n110 = h(ix + 1, iy + 1, iz);
    const n001 = h(ix, iy, iz + 1), n101 = h(ix + 1, iy, iz + 1);
    const n011 = h(ix, iy + 1, iz + 1), n111 = h(ix + 1, iy + 1, iz + 1);
    const x00 = P.lerp(n000, n100, ux), x10 = P.lerp(n010, n110, ux);
    const x01 = P.lerp(n001, n101, ux), x11 = P.lerp(n011, n111, ux);
    return P.lerp(P.lerp(x00, x10, uy), P.lerp(x01, x11, uy), uz);
  };

  P.c = function (s) {
    if (Array.isArray(s)) return s;
    s = String(s || '#000').replace('#', '');
    if (s.length === 3) s = s[0] + s[0] + s[1] + s[1] + s[2] + s[2];
    const n = parseInt(s, 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  };
  P.css = (s, a) => { const c = P.c(s); return a == null ? `rgb(${c[0]},${c[1]},${c[2]})` : `rgba(${c[0]},${c[1]},${c[2]},${a})`; };
  P.mix = function (a, b, t) {
    const x = P.c(a), y = P.c(b);
    return [Math.round(P.lerp(x[0], y[0], t)), Math.round(P.lerp(x[1], y[1], t)), Math.round(P.lerp(x[2], y[2], t))];
  };
  P.vary = function (col, amt, k) {
    const c = P.c(col), d = (P.noise(k || 0, seed * 0.01, 3.7) - 0.5) * 2 * amt;
    return [P.clamp(Math.round(c[0] + d), 0, 255), P.clamp(Math.round(c[1] + d), 0, 255), P.clamp(Math.round(c[2] + d), 0, 255)];
  };

  P.canvas = function (w, h) {
    const c = document.createElement('canvas');
    const d = P.dpr || 1;
    c.width = Math.max(1, Math.round(w * d));
    c.height = Math.max(1, Math.round(h * d));
    const ctx = c.getContext('2d');
    ctx.setTransform(d, 0, 0, d, 0, 0);
    return { c, ctx, w, h };
  };

  /* A soft, slightly irregular brush stroke across a list of points. */
  P.stroke = function (ctx, pts, o) {
    o = o || {};
    const w = o.w || 4, color = o.color || '#fff';
    ctx.save();
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.strokeStyle = Array.isArray(color) ? P.css(color, o.alpha == null ? 1 : o.alpha) : (o.alpha == null ? color : P.css(color, o.alpha));
    ctx.lineWidth = w;
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length - 1; i++) ctx.quadraticCurveTo(pts[i].x, pts[i].y, (pts[i].x + pts[i + 1].x) / 2, (pts[i].y + pts[i + 1].y) / 2);
    ctx.lineTo(pts[pts.length - 1].x, pts[pts.length - 1].y);
    ctx.stroke();
    if (o.dry) {
      ctx.globalAlpha = (o.alpha == null ? 1 : o.alpha) * o.dry;
      for (let i = 0; i < pts.length - 1; i++) {
        const a = pts[i], b = pts[i + 1], len = Math.hypot(b.x - a.x, b.y - a.y);
        const n = Math.max(1, Math.floor(len / (w * 1.4)));
        for (let j = 0; j < n; j++) {
          const t = (j + P.rand()) / n;
          ctx.fillStyle = ctx.strokeStyle;
          ctx.beginPath();
          ctx.arc(P.lerp(a.x, b.x, t) + P.rr(-w * 0.45, w * 0.45), P.lerp(a.y, b.y, t) + P.rr(-w * 0.45, w * 0.45), P.rr(0.3, w * 0.16), 0, TAU);
          ctx.fill();
        }
      }
    }
    ctx.restore();
  };

  /* Painterly dabs of colour inside a clipping path. */
  P.dabs = function (ctx, x, y, w, h, color, n, size, alpha) {
    ctx.save();
    for (let i = 0; i < n; i++) {
      const px = x + P.rand() * w, py = y + P.rand() * h;
      ctx.fillStyle = P.css(P.vary(color, 18, i + px * 0.03), alpha == null ? 0.14 : alpha);
      ctx.beginPath();
      ctx.ellipse(px, py, size * P.rr(0.5, 1.6), size * P.rr(0.25, 0.8), P.rr(-0.7, 0.7), 0, TAU);
      ctx.fill();
    }
    ctx.restore();
  };

  /* Radial glow sprite used additively for flames, bulbs and neon. */
  P.glow = function (color, size) {
    size = size || 128;
    const S = P.canvas(size, size), g = S.ctx, r = size / 2;
    const grd = g.createRadialGradient(r, r, 0, r, r, r);
    grd.addColorStop(0, P.css(color, 0.95));
    grd.addColorStop(0.22, P.css(color, 0.45));
    grd.addColorStop(0.55, P.css(color, 0.12));
    grd.addColorStop(1, P.css(color, 0));
    g.fillStyle = grd; g.fillRect(0, 0, size, size);
    return S.c;
  };

  /* Fine film/paper grain tile. */
  P.paperDataURL = function (size) {
    size = size || 128;
    const c = document.createElement('canvas'); c.width = c.height = size;
    const ctx = c.getContext('2d'), img = ctx.createImageData(size, size), d = img.data;
    for (let i = 0; i < d.length; i += 4) {
      const v = 110 + Math.floor(Math.random() * 90);
      d[i] = d[i + 1] = d[i + 2] = v; d[i + 3] = 42;
    }
    ctx.putImageData(img, 0, 0);
    return c.toDataURL();
  };

  global.P = P;
})(window);
