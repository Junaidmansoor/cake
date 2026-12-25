/* ------------------------------------------------------------------
   art.js: pre-painted sprites and the birthday room.
   Everything is generated on a canvas at startup — no image assets.
   ------------------------------------------------------------------ */
(function (global) {
  'use strict';
  const P = global.P, TAU = Math.PI * 2;
  const ART = {};

  function roundRect(ctx, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  /* Painterly paper with a deckled / torn edge. */
  ART.paperURL = function (w, h, pal, seed) {
    w = Math.max(40, Math.round(w)); h = Math.max(40, Math.round(h));
    const S = P.canvas(w, h), ctx = S.ctx;
    P.seed(seed || 21);
    ctx.save();
    ctx.beginPath();
    const step = 9, j = Math.max(2, Math.min(6, w * 0.012));
    ctx.moveTo(0, j);
    for (let x = 0; x <= w; x += step) ctx.lineTo(x, P.rr(0, j));
    for (let y = 0; y <= h; y += step) ctx.lineTo(w - P.rr(0, j), y);
    for (let x = w; x >= 0; x -= step) ctx.lineTo(x, h - P.rr(0, j));
    for (let y = h; y >= 0; y -= step) ctx.lineTo(P.rr(0, j), y);
    ctx.closePath();
    ctx.clip();
    const grd = ctx.createLinearGradient(0, 0, w, h);
    grd.addColorStop(0, pal.paper);
    grd.addColorStop(1, P.css(P.mix(pal.paper, pal.table, 0.16)));
    ctx.fillStyle = grd; ctx.fillRect(0, 0, w, h);
    P.dabs(ctx, 0, 0, w, h, pal.tableDark, Math.round(w * h / 900), 14, 0.045);
    ctx.strokeStyle = P.css(pal.accent3, 0.35); ctx.lineWidth = 2;
    roundRect(ctx, 10, 10, w - 20, h - 20, 4); ctx.stroke();
    ctx.restore();
    return S.c.toDataURL('image/jpeg', 0.88);
  };

  /* The swinging paper gift tag the recipient taps to come in. */
  ART.tagURL = function (w, h, pal, cfg) {
    w = Math.max(220, Math.round(w)); h = Math.max(180, Math.round(h));
    const S = P.canvas(w, h), ctx = S.ctx;
    P.seed(41);
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(18, 16);
    ctx.lineTo(w - 18, 10); ctx.quadraticCurveTo(w - 4, 8, w - 6, 24);
    ctx.lineTo(w - 10, h - 16); ctx.quadraticCurveTo(w - 10, h - 4, w - 24, h - 6);
    ctx.lineTo(16, h - 10); ctx.quadraticCurveTo(4, h - 10, 6, h - 24);
    ctx.lineTo(10, 22); ctx.quadraticCurveTo(10, 14, 18, 16);
    ctx.closePath();
    const grd = ctx.createLinearGradient(0, 0, w, h);
    grd.addColorStop(0, '#fff6eb'); grd.addColorStop(1, pal.paper);
    ctx.fillStyle = grd; ctx.fill();
    ctx.clip();
    P.dabs(ctx, 0, 0, w, h, pal.table, 110, 12, 0.045);
    ctx.strokeStyle = P.css(pal.accent3, 0.28); ctx.lineWidth = 2;
    roundRect(ctx, 11, 11, w - 22, h - 22, 4); ctx.stroke();
    ctx.restore();
    // punch hole + twine
    ctx.fillStyle = P.css(pal.wallDark, 0.9);
    ctx.beginPath(); ctx.arc(28, h / 2, 7, 0, TAU); ctx.fill();
    ctx.strokeStyle = P.css(pal.trim, 0.9); ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(28, h / 2, 9, -1.2, 1.2); ctx.stroke();
    // painted hearts in the corner
    ctx.fillStyle = P.css(pal.accent, 0.7);
    for (let i = 0; i < 3; i++) {
      const x = w - 34 - i * 13, y = 28 + (i % 2) * 8;
      ctx.save(); ctx.translate(x, y); ctx.rotate(P.rr(-0.3, 0.3));
      ctx.beginPath(); ctx.moveTo(0, 4);
      ctx.bezierCurveTo(-7, -3, -3, -9, 0, -4);
      ctx.bezierCurveTo(3, -9, 7, -3, 0, 4);
      ctx.fill(); ctx.restore();
    }
    return S.c.toDataURL('image/png');
  };

  /* ---------------- the painted room ---------------- */
  ART.background = function (L, pal) {
    const W = L.W, H = L.H, S = P.canvas(W, H), ctx = S.ctx;
    P.seed(2024);
    // warm rosewood wall with a soft vignette
    const grd = ctx.createLinearGradient(0, 0, 0, H);
    grd.addColorStop(0, pal.wallDark);
    grd.addColorStop(0.22, pal.wallLight);
    grd.addColorStop(0.62, pal.wall);
    grd.addColorStop(1, pal.wallDark);
    ctx.fillStyle = grd; ctx.fillRect(0, 0, W, H);
    const rad = ctx.createRadialGradient(W * 0.5, H * 0.42, Math.min(W, H) * 0.1, W * 0.5, H * 0.45, Math.max(W, H) * 0.8);
    rad.addColorStop(0, P.css(pal.wallLight, 0.35));
    rad.addColorStop(1, P.css(pal.night, 0.5));
    ctx.fillStyle = rad; ctx.fillRect(0, 0, W, H);
    P.dabs(ctx, 0, 0, W, H, pal.wallLight, Math.min(600, Math.round(W * H / 1400)), 34, 0.07);
    P.dabs(ctx, 0, 0, W, H, pal.wallDark, Math.min(300, Math.round(W * H / 2600)), 46, 0.05);

    // wainscot panelling
    const wy = L.wainY;
    ctx.fillStyle = pal.wainscot; ctx.fillRect(0, wy, W, H - wy);
    ctx.fillStyle = P.css(pal.trim, 0.55); ctx.fillRect(0, wy - 4, W, 5);
    ctx.fillStyle = P.css(pal.night, 0.25); ctx.fillRect(0, wy + 1, W, 8);
    const panelW = Math.max(90, W / (L.portrait ? 3 : 6));
    ctx.strokeStyle = P.css(pal.trim, 0.16); ctx.lineWidth = 2;
    for (let x = 0; x < W; x += panelW) {
      ctx.strokeRect(x + 14, wy + 20, panelW - 28, Math.max(30, H - wy - 40));
    }

    // bunting along the very top
    L.bunting.forEach((seg) => {
      const n = Math.max(4, Math.round((seg.x1 - seg.x0) / (L.pennW * 0.95)));
      ctx.strokeStyle = P.css(pal.trim, 0.65); ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(seg.x0, seg.y0);
      ctx.quadraticCurveTo((seg.x0 + seg.x1) / 2, (seg.y0 + seg.y1) / 2 + seg.sag * 2, seg.x1, seg.y1);
      ctx.stroke();
      for (let i = 0; i < n; i++) {
        const t = (i + 0.5) / n;
        const x = P.lerp(seg.x0, seg.x1, t);
        const sag = 4 * t * (1 - t) * seg.sag * 2;
        const y = P.lerp(seg.y0, seg.y1, t) + sag;
        const col = pal.bunting[i % pal.bunting.length];
        const pw = L.pennW * 0.82, ph = L.pennW * 1.15;
        ctx.save(); ctx.translate(x, y); ctx.rotate(P.rr(-0.09, 0.09));
        ctx.fillStyle = col;
        ctx.beginPath(); ctx.moveTo(-pw / 2, 0); ctx.lineTo(pw / 2, 0); ctx.lineTo(0, ph); ctx.closePath(); ctx.fill();
        ctx.fillStyle = P.css('#ffffff', 0.12);
        ctx.beginPath(); ctx.moveTo(-pw / 2, 0); ctx.lineTo(0, 0); ctx.lineTo(0, ph); ctx.closePath(); ctx.fill();
        ctx.restore();
      }
    });

    // pennant banner (felt) with "happy birthday"
    const pn = L.pennant;
    ctx.save();
    ctx.translate(pn.x, pn.y); ctx.rotate(pn.rot);
    const pw = pn.len, ph = L.u * 62;
    ctx.fillStyle = pal.accent;
    ctx.beginPath();
    ctx.moveTo(0, 0); ctx.lineTo(pw, -ph * 0.08);
    ctx.lineTo(pw - ph * 0.2, ph * 0.72); ctx.lineTo(0, ph); ctx.closePath(); ctx.fill();
    P.dabs(ctx, 0, 0, pw, ph, pal.accent3, 45, 12, 0.1);
    ctx.strokeStyle = P.css(pal.cream, 0.8); ctx.lineWidth = Math.max(1.5, 2.5 * L.u);
    ctx.beginPath(); ctx.moveTo(6, 7); ctx.lineTo(pw - 12, ph * 0.72 - 7); ctx.stroke();
    ctx.fillStyle = pal.cream;
    ctx.font = `700 ${Math.round(ph * 0.46)}px "Caveat Brush", cursive`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('happy birthday', pw * 0.5, ph * 0.45);
    ctx.restore();

    // string light wires + bulb positions
    const bulbs = [];
    L.lights.forEach((s, si) => {
      ctx.strokeStyle = P.css(pal.ink, 0.65); ctx.lineWidth = Math.max(1.4, 2.2 * L.u);
      ctx.beginPath(); ctx.moveTo(s.x0, s.y0);
      ctx.quadraticCurveTo((s.x0 + s.x1) / 2, (s.y0 + s.y1) / 2 + s.sag * 2, s.x1, s.y1);
      ctx.stroke();
      const n = Math.max(5, Math.round((s.x1 - s.x0) / L.bulbGap));
      for (let i = 0; i <= n; i++) {
        const t = i / n, x = P.lerp(s.x0, s.x1, t);
        const y = P.lerp(s.y0, s.y1, t) + 4 * t * (1 - t) * s.sag * 2;
        bulbs.push({ x, y, i: bulbs.length, ph: bulbs.length * 1.13, at: 1e9 });
        // unlit bulb glass
        ctx.fillStyle = P.css(pal.ink, 0.75); ctx.fillRect(x - 3 * L.u, y - 1, 6 * L.u, 7 * L.u);
        ctx.fillStyle = P.css(pal.cream, 0.35);
        ctx.beginPath(); ctx.ellipse(x, y + 10 * L.u, 5 * L.u, 7 * L.u, 0, 0, TAU); ctx.fill();
      }
    });
    return { S, bulbs };
  };

  /* Glowing neon sign with her name. */
  ART.neon = function (lines, L, pal) {
    const w = L.neon.w, h = w * 0.46;
    const build = (on) => {
      const S = P.canvas(w, h), ctx = S.ctx;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      const fs1 = w * 0.13, fs2 = w * 0.19;
      const draw = (txt, y, fs, col, width, blur) => {
        ctx.save();
        ctx.font = `${fs}px "Caveat Brush", cursive`;
        if (on) { ctx.shadowColor = pal.neon; ctx.shadowBlur = blur; }
        ctx.strokeStyle = col; ctx.lineWidth = width; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
        ctx.strokeText(txt, w / 2, y);
        if (on) { ctx.fillStyle = pal.cream; ctx.shadowBlur = blur * 0.4; ctx.fillText(txt, w / 2, y); }
        ctx.restore();
      };
      const col = on ? pal.neon : P.css(pal.accent3, 0.35);
      draw(lines[0], h * 0.32, fs1, col, Math.max(1.5, w * 0.008), w * 0.05);
      draw(lines[1], h * 0.68, fs2, col, Math.max(2, w * 0.01), w * 0.06);
      return S.c;
    };
    return { off: build(false), on: build(true), w, h };
  };

  /* Table surface. */
  ART.table = function (W, h, pal) {
    const S = P.canvas(W + 24, h + 24), ctx = S.ctx;
    const grd = ctx.createLinearGradient(0, 0, 0, h);
    grd.addColorStop(0, pal.tableLight);
    grd.addColorStop(0.22, pal.table);
    grd.addColorStop(1, pal.tableDark);
    ctx.fillStyle = grd; ctx.fillRect(0, 0, W + 24, h + 24);
    ctx.fillStyle = P.css('#ffffff', 0.32); ctx.fillRect(0, 0, W + 24, 4);
    P.dabs(ctx, 0, 0, W + 24, h, pal.tableDark, 90, 22, 0.055);
    return S;
  };

  /* The cake, painted on a pedestal stand. */
  ART.cake = function (c, pal, name) {
    const pad = Math.max(40, c.rx * 0.45);
    const totalW = Math.round(c.rx * 2 + pad * 2);
    const bodyTop = Math.round(c.ry * 1.2);
    const standH = Math.round(c.standVis * 0.8 + 24);
    const totalH = Math.round(bodyTop + c.bodyH + c.ry * 1.5 + standH);
    const ox = totalW / 2, oy = bodyTop;

    const paint = (variant) => {
      const S = P.canvas(totalW, totalH), ctx = S.ctx;
      P.seed(700 + variant * 7);
      const cx = ox, top = bodyTop, ry = c.ry, rx = c.rx, bh = c.bodyH;
      const bot = top + bh;

      // pedestal stand
      const plateY = bot + ry * 0.18;
      ctx.fillStyle = P.css(pal.night, 0.35);
      ctx.beginPath(); ctx.ellipse(cx, plateY + standH * 0.8, rx * 0.72, ry * 0.5, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = pal.cake.standShade;
      ctx.beginPath(); ctx.moveTo(cx - rx * 0.18, plateY);
      ctx.lineTo(cx + rx * 0.18, plateY);
      ctx.lineTo(cx + rx * 0.42, plateY + standH * 0.7);
      ctx.lineTo(cx - rx * 0.42, plateY + standH * 0.7); ctx.closePath(); ctx.fill();
      ctx.fillStyle = pal.cake.stand;
      ctx.beginPath(); ctx.moveTo(cx - rx * 0.2, plateY);
      ctx.lineTo(cx + rx * 0.08, plateY);
      ctx.lineTo(cx + rx * 0.3, plateY + standH * 0.7);
      ctx.lineTo(cx - rx * 0.42, plateY + standH * 0.7); ctx.closePath(); ctx.fill();
      // plate
      ctx.fillStyle = pal.cake.standShade;
      ctx.beginPath(); ctx.ellipse(cx, plateY + 5, rx * 1.16, ry * 0.95, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = pal.cake.stand;
      ctx.beginPath(); ctx.ellipse(cx, plateY, rx * 1.16, ry * 0.92, 0, 0, TAU); ctx.fill();
      ctx.strokeStyle = P.css(pal.cake.standLight, 0.9); ctx.lineWidth = 3;
      ctx.beginPath(); ctx.ellipse(cx, plateY - 2, rx * 1.06, ry * 0.78, 0, Math.PI * 0.1, Math.PI * 0.9); ctx.stroke();
      ctx.fillStyle = pal.cake.standLight;
      ctx.beginPath(); ctx.ellipse(cx, plateY - 1, rx * 0.98, ry * 0.58, 0, 0, TAU); ctx.fill();

      // cake body (cylinder)
      const bg = ctx.createLinearGradient(cx - rx, 0, cx + rx, 0);
      bg.addColorStop(0, pal.cake.bodyShade);
      bg.addColorStop(0.22, pal.cake.body);
      bg.addColorStop(0.5, pal.cake.bodyLight);
      bg.addColorStop(0.82, pal.cake.body);
      bg.addColorStop(1, pal.cake.bodyShade);
      ctx.fillStyle = bg;
      ctx.beginPath();
      ctx.moveTo(cx - rx, top);
      ctx.lineTo(cx - rx, bot);
      ctx.ellipse(cx, bot, rx, ry, 0, Math.PI, 0, true);
      ctx.lineTo(cx + rx, top);
      ctx.closePath(); ctx.fill();
      // decorative horizontal cream stripe
      ctx.strokeStyle = P.css(pal.cake.cream, 0.75); ctx.lineWidth = Math.max(3, bh * 0.045);
      ctx.beginPath(); ctx.ellipse(cx, bot - bh * 0.15, rx * 0.98, ry * 0.9, 0, 0.08, Math.PI - 0.08); ctx.stroke();
      P.dabs(ctx, cx - rx, top, rx * 2, bh, pal.cake.bodyLight, 90, 8, 0.09);

      // raspberry ganache drips around the top edge
      ctx.fillStyle = pal.cake.drip;
      ctx.beginPath();
      ctx.moveTo(cx - rx, top);
      ctx.ellipse(cx, top, rx, ry, 0, Math.PI, 0, true);
      const steps = 16;
      for (let i = steps; i >= 0; i--) {
        const t = i / steps, x = cx - rx + t * rx * 2;
        const d = (0.16 + 0.12 * Math.sin(i * 2.1 + variant) + 0.07 * Math.cos(i * 3.7)) * bh;
        ctx.lineTo(x, top + Math.max(bh * 0.07, d));
      }
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = P.css(pal.cake.dripLight, 0.55);
      for (let i = 0; i < steps; i += 2) {
        const t = i / steps, x = cx - rx + t * rx * 2;
        const d = (0.16 + 0.12 * Math.sin(i * 2.1 + variant)) * bh;
        ctx.beginPath(); ctx.ellipse(x, top + d * 0.65, rx * 0.06, d * 0.36, 0, 0, TAU); ctx.fill();
      }

      // top surface
      const tg = ctx.createRadialGradient(cx - rx * 0.25, top - ry * 0.3, ry * 0.1, cx, top, rx);
      tg.addColorStop(0, pal.cake.topLight); tg.addColorStop(1, pal.cake.top);
      ctx.fillStyle = tg;
      ctx.beginPath(); ctx.ellipse(cx, top, rx, ry, 0, 0, TAU); ctx.fill();
      ctx.strokeStyle = P.css(pal.cake.dripShade, 0.4); ctx.lineWidth = 2;
      ctx.beginPath(); ctx.ellipse(cx, top, rx * 0.96, ry * 0.88, 0, 0, TAU); ctx.stroke();

      // piped cream rosettes + cherries around the rim
      const rosettes = Math.max(8, Math.round(rx / 14));
      for (let i = 0; i < rosettes; i++) {
        const a = (i / rosettes) * TAU;
        const x = cx + Math.cos(a) * rx * 0.78, y = top + Math.sin(a) * ry * 0.78;
        ctx.fillStyle = pal.cake.cream;
        ctx.beginPath(); ctx.ellipse(x, y, rx * 0.085, ry * 0.34, 0, 0, TAU); ctx.fill();
        ctx.fillStyle = pal.cake.creamShade;
        ctx.beginPath(); ctx.ellipse(x + 1, y + 2, rx * 0.05, ry * 0.18, 0, 0, TAU); ctx.fill();
        if (i % 3 === 0) {
          ctx.fillStyle = pal.cake.cherry;
          ctx.beginPath(); ctx.arc(x, y - ry * 0.22, Math.max(3, rx * 0.045), 0, TAU); ctx.fill();
          ctx.fillStyle = 'rgba(255,255,255,.55)';
          ctx.beginPath(); ctx.arc(x - 1, y - ry * 0.25, Math.max(1, rx * 0.015), 0, TAU); ctx.fill();
        }
      }

      // sprinkles on the top
      for (let i = 0; i < 55; i++) {
        const a = P.rand() * TAU, rr = Math.sqrt(P.rand()) * 0.72;
        const x = cx + Math.cos(a) * rx * rr, y = top + Math.sin(a) * ry * rr;
        ctx.save(); ctx.translate(x, y); ctx.rotate(P.rr(0, TAU));
        ctx.fillStyle = pal.cake.sprinkles[i % pal.cake.sprinkles.length];
        ctx.fillRect(-rx * 0.018, -1.5, rx * 0.036, 3); ctx.restore();
      }

      // handwritten name in icing on the cake front
      if (name) {
        const fs = Math.min(rx * 0.36, bh * 0.42, 74);
        ctx.save();
        ctx.font = `${fs}px "Caveat Brush", cursive`;
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillStyle = P.css(pal.cake.bodyShade, 0.45);
        ctx.fillText(name, cx + 2, top + bh * 0.56 + 2);
        ctx.fillStyle = pal.cake.cream;
        ctx.fillText(name, cx, top + bh * 0.56);
        ctx.restore();
      }
      return S.c;
    };
    return { variants: [paint(0), paint(1)], w: totalW, h: totalH, ox, oy };
  };

  /* Striped candle with a wick (the wick is drawn dynamically so it can bend).
     Origin (ox, oy) is the BOTTOM centre, so the candle stands up out of the
     cake; `top` is its visible height above that point. */
  ART.candle = function (w, h, style, seed) {
    const pad = Math.max(8, w * 1.4);
    const S = P.canvas(w + pad * 2, h + pad * 2), ctx = S.ctx;
    P.seed(seed);
    const x = pad, top = pad * 0.5, bot = h + pad * 0.5;
    ctx.save();
    roundRect(ctx, x, top, w, bot - top, Math.min(3, w * 0.3));
    ctx.clip();
    ctx.fillStyle = style.body; ctx.fillRect(x, top, w, bot - top);
    ctx.fillStyle = P.css('#ffffff', 0.3); ctx.fillRect(x, top, w * 0.25, bot - top);
    ctx.fillStyle = P.css('#000000', 0.14); ctx.fillRect(x + w * 0.78, top, w * 0.22, bot - top);
    // diagonal stripes
    ctx.strokeStyle = style.stripe; ctx.lineWidth = Math.max(3, w * 0.34);
    for (let y = top - w; y < bot + w; y += w * 2.4) {
      ctx.beginPath(); ctx.moveTo(x - w, y); ctx.lineTo(x + w * 2, y - w * 1.5); ctx.stroke();
    }
    ctx.restore();
    // rounded wax top
    ctx.fillStyle = P.css(P.mix(style.body, '#ffffff', 0.35));
    ctx.beginPath(); ctx.ellipse(x + w / 2, top + 1, w / 2, Math.max(2, w * 0.24), 0, 0, TAU); ctx.fill();
    return { c: S.c, w: S.w, h: S.h, ox: pad + w / 2, oy: bot, top: bot - top };
  };

  /* Balloon sprite (3 slightly different highlight frames for a gentle shimmer). */
  function balloonShape(r, pal, seed, numText, numColor) {
    const pad = r * 0.45;
    const w = r * 2.35 + pad * 2, h = r * 2.7 + pad * 2;
    const S = P.canvas(w, h), ctx = S.ctx;
    P.seed(seed);
    const cx = w / 2, cy = r * 1.15 + pad;
    const col = numText ? (numColor || pal.foil) : (typeof numColor === 'string' ? numColor : pal.balloons[seed % pal.balloons.length]);
    // knot
    ctx.fillStyle = col;
    ctx.beginPath(); ctx.moveTo(cx - r * 0.12, cy + r * 1.03);
    ctx.lineTo(cx + r * 0.12, cy + r * 1.03); ctx.lineTo(cx, cy + r * 1.18); ctx.closePath(); ctx.fill();
    // body
    const grd = ctx.createRadialGradient(cx - r * 0.35, cy - r * 0.4, r * 0.08, cx, cy, r * 1.35);
    grd.addColorStop(0, P.css(P.mix(col, '#ffffff', 0.45)));
    grd.addColorStop(0.45, col);
    grd.addColorStop(1, P.css(P.mix(col, pal.night, 0.35)));
    ctx.fillStyle = grd;
    ctx.beginPath();
    ctx.moveTo(cx, cy - r * 1.05);
    ctx.bezierCurveTo(cx + r * 1.15, cy - r * 1.05, cx + r * 1.18, cy + r * 0.65, cx, cy + r * 1.06);
    ctx.bezierCurveTo(cx - r * 1.18, cy + r * 0.65, cx - r * 1.15, cy - r * 1.05, cx, cy - r * 1.05);
    ctx.fill();
    // shine
    ctx.fillStyle = P.css(pal.balloonHi, 0.55);
    ctx.beginPath(); ctx.ellipse(cx - r * 0.4, cy - r * 0.42, r * 0.13, r * 0.3, -0.45, 0, TAU); ctx.fill();
    ctx.fillStyle = P.css(pal.balloonHi, 0.25);
    ctx.beginPath(); ctx.arc(cx - r * 0.2, cy - r * 0.72, r * 0.06, 0, TAU); ctx.fill();
    if (numText) {
      ctx.fillStyle = P.css(pal.wallDark, 0.72);
      ctx.font = `700 ${Math.round(r * 1.15)}px "Bowlby One SC", sans-serif`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(numText, cx + 2, cy + 2);
      ctx.fillStyle = '#fff8e8';
      ctx.fillText(numText, cx, cy);
    }
    return { c: S.c, w: S.w, h: S.h, ox: cx, oy: cy, cx, cy, r };
  }
  ART.balloon = function (r, color, pal, seed) {
    return [0, 1, 2].map((i) => balloonShape(r * (1 + (i - 1) * 0.008), pal, seed + i, null, color));
  };
  ART.numberBalloon = function (text, r, pal) {
    const sp = balloonShape(r, pal, 888, text, pal.foil);
    return [sp, sp, sp];
  };

  ART.gift = function (w, h, style, pal, seed) {
    P.seed(seed);
    const lidH = h * 0.24, bodyH = h * 0.76;
    const pad = 16;
    const body = P.canvas(w + pad * 2, bodyH + pad * 2), bc = body.ctx;
    bc.fillStyle = style.box;
    roundRect(bc, pad, pad, w, bodyH, 3); bc.fill();
    P.dabs(bc, pad, pad, w, bodyH, pal.night, 35, 6, 0.06);
    bc.fillStyle = style.ribbon;
    bc.fillRect(pad + w * 0.44, pad, w * 0.12, bodyH);
    // lid
    const lid = P.canvas(w + pad * 2 + 8, lidH + pad * 2), lc = lid.ctx;
    lc.fillStyle = P.css(P.mix(style.box, '#ffffff', 0.12));
    roundRect(lc, pad - 4, pad, w + 8, lidH, 3); lc.fill();
    lc.fillStyle = style.ribbon;
    lc.fillRect(pad + w * 0.44, pad, w * 0.12, lidH);
    // bow
    lc.strokeStyle = style.ribbon; lc.lineWidth = Math.max(3, w * 0.06);
    for (const s of [-1, 1]) {
      lc.beginPath(); lc.ellipse(pad + w / 2 + s * w * 0.12, pad - 2, w * 0.13, lidH * 0.25, s * 0.45, 0, TAU); lc.stroke();
    }
    return {
      body: { c: body.c, w: body.w, h: body.h, ox: pad + w / 2, oy: pad + bodyH },
      lid: { c: lid.c, w: lid.w, h: lid.h, ox: pad + w / 2, oy: pad + lidH },
      bodyH, lidH, w, h,
    };
  };

  ART.matchbox = function (w, h, pal) {
    const S = P.canvas(w + 10, h + 10), ctx = S.ctx;
    P.seed(55);
    ctx.fillStyle = P.css(pal.night, 0.45); ctx.fillRect(7, 8, w, h);
    ctx.fillStyle = pal.matchbox; ctx.fillRect(2, 2, w, h);
    ctx.fillStyle = pal.cream; ctx.fillRect(8, 8, w - 12, h * 0.52);
    ctx.fillStyle = pal.accent2;
    ctx.beginPath(); ctx.arc(w * 0.5, 8 + h * 0.26, Math.min(w, h) * 0.13, 0, TAU); ctx.fill();
    ctx.strokeStyle = pal.matchbox; ctx.lineWidth = 2;
    ctx.strokeRect(7, 7, w - 10, h - 10);
    // striker strip
    ctx.fillStyle = P.css(pal.night, 0.45); ctx.fillRect(6, h * 0.68, w - 8, h * 0.16);
    P.dabs(ctx, 2, 2, w, h, pal.night, 40, 4, 0.07);
    return S;
  };

  ART.confetti = function (pal, scale) {
    const out = [];
    pal.confetti.forEach((col, i) => {
      out.push(ART.confettiPiece('strip', col, scale, 700 + i));
      out.push(ART.confettiPiece('dab', col, scale, 800 + i));
    });
    return out;
  };
  ART.confettiPiece = function (type, color, scale, seed) {
    scale = scale || 1;
    const w = Math.max(5, Math.round(16 * scale)), h = Math.max(4, Math.round(9 * scale));
    const S = P.canvas(w + 4, h + 4), ctx = S.ctx;
    P.seed(seed || 1);
    ctx.fillStyle = color;
    ctx.save(); ctx.translate((w + 4) / 2, (h + 4) / 2); ctx.rotate(P.rr(-0.3, 0.3));
    if (type === 'dab') { ctx.beginPath(); ctx.ellipse(0, 0, w * 0.38, h * 0.42, 0, 0, TAU); ctx.fill(); }
    else ctx.fillRect(-w / 2, -h / 2, w, h);
    ctx.fillStyle = 'rgba(255,255,255,.28)'; ctx.fillRect(-w / 2, -h / 2, w, h * 0.25);
    ctx.restore();
    return { c: S.c, w: S.w, h: S.h };
  };
  ART.sparkle = function (size, color) {
    const S = P.canvas(size, size), ctx = S.ctx, c = size / 2;
    const g = ctx.createRadialGradient(c, c, 0, c, c, c);
    g.addColorStop(0, P.css(color, 1)); g.addColorStop(0.3, P.css(color, 0.45)); g.addColorStop(1, P.css(color, 0));
    ctx.fillStyle = g; ctx.fillRect(0, 0, size, size);
    return { c: S.c, w: size, h: size };
  };

  ART.arrow = function (size, color) {
    const w = size, h = size * 0.7;
    const S = P.canvas(w, h + 10), ctx = S.ctx;
    ctx.strokeStyle = color; ctx.lineWidth = Math.max(2, size * 0.055); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.beginPath(); ctx.moveTo(w * 0.9, 4);
    ctx.quadraticCurveTo(w * 0.35, 2, w * 0.25, h * 0.75); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(w * 0.05, h * 0.55);
    ctx.lineTo(w * 0.25, h * 0.8); ctx.lineTo(w * 0.45, h * 0.55); ctx.stroke();
    return { c: S.c, w: S.w, h: S.h, ox: w * 0.25, oy: h * 0.8 };
  };

  ART.envelope = function (w, h, pal) {
    const pad = 8;
    const S = P.canvas(w + pad * 2, h + pad * 2), ctx = S.ctx;
    ctx.fillStyle = pal.paper;
    roundRect(ctx, pad, pad, w, h, 3); ctx.fill();
    ctx.strokeStyle = P.css(pal.accent3, 0.6); ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(pad, pad); ctx.lineTo(pad + w / 2, pad + h * 0.6); ctx.lineTo(pad + w, pad); ctx.stroke();
    ctx.strokeStyle = P.css(pal.paperInk, 0.15); ctx.lineWidth = 1.5;
    ctx.strokeRect(pad, pad, w, h);
    // wax seal
    ctx.fillStyle = pal.accent3;
    ctx.beginPath(); ctx.arc(pad + w / 2, pad + h * 0.6, Math.min(w, h) * 0.12, 0, TAU); ctx.fill();
    ctx.fillStyle = P.css(pal.cream, 0.8);
    ctx.beginPath(); ctx.arc(pad + w / 2, pad + h * 0.6, Math.min(w, h) * 0.05, 0, TAU); ctx.fill();
    return { c: S.c, w: S.w, h: S.h, ox: pad + w / 2, oy: pad + h / 2 };
  };

  ART.splat = function (color, R, seed) {
    const w = Math.round(R * 3.2), h = Math.round(R * 3.2);
    const S = P.canvas(w, h), ctx = S.ctx;
    P.seed(seed || 9);
    const cx = w / 2, cy = h / 2;
    ctx.fillStyle = color;
    ctx.beginPath();
    for (let i = 0; i <= 26; i++) {
      const a = (i / 26) * TAU, r = R * P.rr(0.62, 1.05);
      const x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r;
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.closePath(); ctx.fill();
    for (let i = 0; i < 12; i++) {
      const a = P.rand() * TAU, d = R * P.rr(1.0, 1.45);
      ctx.beginPath(); ctx.arc(cx + Math.cos(a) * d, cy + Math.sin(a) * d, R * P.rr(0.04, 0.14), 0, TAU); ctx.fill();
    }
    return { c: S.c, w: S.w, h: S.h, ox: cx, oy: cy };
  };

  global.ART = ART;
})(window);
