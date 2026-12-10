/*
 * Ironsand: purely cosmetic effects (floating text, particles, rings,
 * lightning bolts, screen shake). Scenes spawn these from simulation
 * events; nothing here affects gameplay.
 */
(function () {
  'use strict';
  const G = window.G;
  const U = G.util;

  const FX = (G.fx = {
    texts: [],
    parts: [],
    rings: [],
    bolts: [],
    shakeAmt: 0,
    flashA: 0,
    flashColor: '#fff',
  });

  FX.clear = function () {
    FX.texts.length = 0;
    FX.parts.length = 0;
    FX.rings.length = 0;
    FX.bolts.length = 0;
    FX.shakeAmt = 0;
    FX.flashA = 0;
  };

  /** Floating text. opts: color, size, dur, vy, font */
  FX.text = function (x, y, str, o = {}) {
    FX.texts.push({ x, y, str: String(str), color: o.color || '#fff', size: o.size || 22, dur: o.dur || 1, vy: o.vy == null ? -60 : o.vy, t: 0, font: o.font || 'bold' });
    if (FX.texts.length > 60) FX.texts.shift();
  };

  FX.burst = function (x, y, color, n = 10, speed = 220, o = {}) {
    for (let i = 0; i < n; i++) {
      const a = U.rand(0, U.TAU);
      const s = U.rand(0.3, 1) * speed;
      FX.parts.push({
        x, y,
        vx: Math.cos(a) * s,
        vy: Math.sin(a) * s - (o.up || 0),
        life: U.rand(0.35, 0.7) * (o.life || 1),
        t: 0,
        size: U.rand(2, 5) * (o.size || 1),
        color,
        g: o.gravity == null ? 500 : o.gravity,
      });
    }
    if (FX.parts.length > 500) FX.parts.splice(0, FX.parts.length - 500);
  };

  FX.ring = function (x, y, color, r0 = 10, r1 = 70, dur = 0.4, width = 4) {
    FX.rings.push({ x, y, color, r0, r1, dur, t: 0, width });
  };

  FX.bolt = function (x1, y1, x2, y2, color = '#cfe8ff', dur = 0.3) {
    const pts = [];
    const n = 9;
    for (let i = 0; i <= n; i++) {
      const k = i / n;
      const j = i === 0 || i === n ? 0 : U.rand(-22, 22);
      pts.push([U.lerp(x1, x2, k) + j, U.lerp(y1, y2, k)]);
    }
    FX.bolts.push({ pts, color, dur, t: 0 });
  };

  FX.shake = function (amt) {
    FX.shakeAmt = Math.max(FX.shakeAmt, amt);
  };

  FX.flash = function (color, a = 0.35) {
    FX.flashColor = color;
    FX.flashA = Math.max(FX.flashA, a);
  };

  FX.update = function (dt) {
    for (const t of FX.texts) {
      t.t += dt;
      t.y += t.vy * dt;
      t.vy *= 1 - 1.5 * dt;
    }
    FX.texts = FX.texts.filter((t) => t.t < t.dur);
    for (const p of FX.parts) {
      p.t += dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += p.g * dt;
      p.vx *= 1 - 2 * dt;
    }
    FX.parts = FX.parts.filter((p) => p.t < p.life);
    for (const r of FX.rings) r.t += dt;
    FX.rings = FX.rings.filter((r) => r.t < r.dur);
    for (const b of FX.bolts) b.t += dt;
    FX.bolts = FX.bolts.filter((b) => b.t < b.dur);
    FX.shakeAmt = Math.max(0, FX.shakeAmt - dt * 30);
    FX.flashA = Math.max(0, FX.flashA - dt * 1.6);
  };

  /** Translate the context by the current screen shake (call inside save/restore). */
  FX.applyShake = function (ctx) {
    if (FX.shakeAmt > 0.1) ctx.translate(U.rand(-1, 1) * FX.shakeAmt, U.rand(-1, 1) * FX.shakeAmt);
  };

  FX.draw = function (ctx) {
    for (const r of FX.rings) {
      const k = r.t / r.dur;
      ctx.globalAlpha = 1 - k;
      ctx.beginPath();
      ctx.arc(r.x, r.y, U.lerp(r.r0, r.r1, U.easeOut(k)), 0, U.TAU);
      ctx.strokeStyle = r.color;
      ctx.lineWidth = r.width;
      ctx.stroke();
    }
    for (const p of FX.parts) {
      ctx.globalAlpha = 1 - p.t / p.life;
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
    }
    for (const b of FX.bolts) {
      ctx.globalAlpha = 1 - b.t / b.dur;
      for (const [w, c] of [[9, 'rgba(120,180,255,.5)'], [3, b.color]]) {
        ctx.beginPath();
        b.pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
        ctx.strokeStyle = c;
        ctx.lineWidth = w;
        ctx.lineJoin = 'round';
        ctx.stroke();
      }
    }
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    for (const t of FX.texts) {
      const k = t.t / t.dur;
      ctx.globalAlpha = k < 0.7 ? 1 : 1 - (k - 0.7) / 0.3;
      const pop = t.t < 0.1 ? 0.6 + 4 * t.t : 1;
      ctx.font = `${t.font} ${Math.round(t.size * pop)}px 'Segoe UI', system-ui, sans-serif`;
      ctx.lineWidth = Math.max(3, t.size / 6);
      ctx.strokeStyle = 'rgba(0,0,0,.85)';
      ctx.strokeText(t.str, t.x, t.y);
      ctx.fillStyle = t.color;
      ctx.fillText(t.str, t.x, t.y);
    }
    ctx.globalAlpha = 1;
  };

  /** Full-screen flash overlay; draw last. */
  FX.drawFlash = function (ctx) {
    if (FX.flashA <= 0.01) return;
    ctx.globalAlpha = FX.flashA;
    ctx.fillStyle = FX.flashColor;
    ctx.fillRect(0, 0, U.W, U.H);
    ctx.globalAlpha = 1;
  };
})();
