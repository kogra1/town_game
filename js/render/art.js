/*
 * Ironsand: art registry. Everything visible is drawn through
 * G.art.draw(ctx, id, x, y, opts). If assets/manifest.js maps `id` to an
 * image, the image is drawn; otherwise the placeholder shape below is used.
 * Replacing art never requires touching simulation or game logic.
 */
(function () {
  'use strict';
  const G = window.G;
  const U = G.util;
  const A = (G.art = { images: {}, shapes: {}, cache: {} });
  const SH = A.shapes;
  const MANIFEST = window.ART_MANIFEST || {};
  const INK = '#2a1d14';
  const EMOJI_FONT = '"Segoe UI Emoji","Apple Color Emoji","Noto Color Emoji",sans-serif';

  /* ================================================================ registry */
  A.load = function () {
    for (const id in MANIFEST) {
      const m = MANIFEST[id];
      if (!m || !m.src) continue;
      const img = new Image();
      img.onload = () => {
        A.images[id] = img;
        delete A.cache[id];
      };
      img.onerror = () => console.warn('[art] could not load', id, m.src);
      img.src = m.src;
    }
  };

  A.has = (id) => !!A.images[id];

  /**
   * Draw sprite `id` at (x, y). Common opts: scale, flip (mirror horizontally),
   * rot (radians), alpha, flash (0..1 hit flash), variant (e.g. house tier).
   * Shape-specific opts are passed through to the placeholder.
   */
  A.draw = function (ctx, id, x, y, o = {}) {
    ctx.save();
    ctx.translate(x, y);
    if (o.rot) ctx.rotate(o.rot);
    const sc = o.scale || 1;
    if (o.flip) ctx.scale(-sc, sc);
    else if (sc !== 1) ctx.scale(sc, sc);
    if (o.alpha != null) ctx.globalAlpha *= U.clamp(o.alpha, 0, 1);
    const key = o.variant != null && A.images[id + '_' + o.variant] ? id + '_' + o.variant : id;
    const img = A.images[key];
    if (img) {
      const m = MANIFEST[key] || {};
      const w = o.w || m.w || img.width;
      const h = o.h || m.h || img.height;
      if (o.flash) ctx.filter = `brightness(${1 + o.flash * 1.5})`;
      ctx.drawImage(img, -w * (m.ax != null ? m.ax : 0.5), -h * (m.ay != null ? m.ay : 0.5), w, h);
    } else if (SH[id]) {
      SH[id](ctx, o);
    } else {
      ctx.fillStyle = '#f0f';
      ctx.fillRect(-12, -12, 24, 24);
    }
    ctx.restore();
  };

  /** Full-screen backgrounds are rendered once into an offscreen canvas and reused. */
  A.drawBg = function (ctx, id) {
    if (A.images[id]) {
      ctx.drawImage(A.images[id], 0, 0, U.W, U.H);
      return;
    }
    let c = A.cache[id];
    if (!c) {
      c = document.createElement('canvas');
      c.width = U.W;
      c.height = U.H;
      const g = c.getContext('2d');
      if (SH[id]) SH[id](g, {});
      A.cache[id] = c;
    }
    ctx.drawImage(c, 0, 0);
  };

  /** Square icon for a skill / talent / consumable definition (needs def.id, def.icon, def.color). */
  A.drawIcon = function (ctx, def, x, y, size, o = {}) {
    const img = A.images['icon_' + def.id];
    ctx.save();
    if (o.alpha != null) ctx.globalAlpha *= o.alpha;
    if (img) ctx.drawImage(img, x, y, size, size);
    else {
      rr(ctx, x, y, size, size, size * 0.18);
      const g = ctx.createLinearGradient(x, y, x, y + size);
      g.addColorStop(0, shade(def.color, 0.25));
      g.addColorStop(1, shade(def.color, -0.35));
      ctx.fillStyle = g;
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = 'rgba(0,0,0,.55)';
      ctx.stroke();
      ctx.font = `${Math.round(size * 0.5)}px ${EMOJI_FONT}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#fff';
      ctx.fillText(def.icon, x + size / 2, y + size / 2 + size * 0.04);
    }
    ctx.restore();
  };

  /* ================================================================ helpers */
  function rr(ctx, x, y, w, h, r) {
    r = Math.max(0, Math.min(r, w / 2, h / 2));
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }
  function ell(ctx, x, y, rx, ry) {
    ctx.beginPath();
    ctx.ellipse(x, y, Math.abs(rx), Math.abs(ry), 0, 0, U.TAU);
  }
  function circ(ctx, x, y, r) {
    ctx.beginPath();
    ctx.arc(x, y, Math.max(0, r), 0, U.TAU);
  }
  function poly(ctx, pts) {
    ctx.beginPath();
    ctx.moveTo(pts[0], pts[1]);
    for (let i = 2; i < pts.length; i += 2) ctx.lineTo(pts[i], pts[i + 1]);
    ctx.closePath();
  }
  function fs(ctx, fill, stroke, lw) {
    if (fill) {
      ctx.fillStyle = fill;
      ctx.fill();
    }
    if (stroke) {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = lw || 2;
      ctx.stroke();
    }
  }
  function line(ctx, x1, y1, x2, y2, color, w) {
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.strokeStyle = color;
    ctx.lineWidth = w || 2;
    ctx.stroke();
  }
  /** Lighten (amt > 0) or darken (amt < 0) a hex color. */
  function shade(hex, amt) {
    let c = String(hex).replace('#', '');
    if (c.length === 3) c = c.split('').map((x) => x + x).join('');
    const n = parseInt(c, 16);
    let r = (n >> 16) & 255;
    let g = (n >> 8) & 255;
    let b = n & 255;
    const t = amt < 0 ? 0 : 255;
    const p = Math.abs(amt);
    r = Math.round(r + (t - r) * p);
    g = Math.round(g + (t - g) * p);
    b = Math.round(b + (t - b) * p);
    return `rgb(${r},${g},${b})`;
  }
  function text(ctx, str, x, y, o = {}) {
    ctx.font = o.font || 'bold 16px Georgia, serif';
    ctx.textAlign = o.align || 'center';
    ctx.textBaseline = o.base || 'middle';
    if (o.stroke) {
      ctx.lineWidth = o.lw || 4;
      ctx.strokeStyle = o.stroke;
      ctx.lineJoin = 'round';
      ctx.strokeText(str, x, y);
    }
    ctx.fillStyle = o.color || '#fff';
    ctx.fillText(str, x, y);
  }
  function star(ctx, x, y, r1, r2, n, rot) {
    ctx.beginPath();
    for (let i = 0; i < n * 2; i++) {
      const r = i % 2 ? r2 : r1;
      const a = rot + (i * Math.PI) / n - Math.PI / 2;
      ctx.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
    }
    ctx.closePath();
  }
  A.util = { rr, ell, circ, poly, fs, line, shade, text, star, INK, EMOJI_FONT };

  /* ================================================================ palettes by tier */
  A.METAL = ['#8d8478', '#a9adb2', '#c7ced6', '#c9954a', '#e2b84c', '#8fc6e8', '#b98ae6', '#ffd75e'];
  A.ARMOR = ['#d9c9a6', '#8a5a2e', '#6d4a2c', '#8e959e', '#7c8c6a', '#b07a3c', '#a9aebb', '#e2b94e'];
  A.SHIELD = [null, '#9a6a36', '#7a5434', '#b9853e', '#7d8590', '#aab3bd', '#8a3a2a', '#e8c35a'];
  A.BOW = ['#6b4a2a', '#8a5a2a', '#7a4a1a', '#5a3a1a', '#4a2a10', '#a06a2a', '#3a3a3a', '#5ab0e0'];

  /* ================================================================ fighters */
  function weapon(ctx, kind, metal, sc) {
    if (kind === 'axe') {
      ctx.fillStyle = '#6a4626';
      ctx.fillRect(-12, -2.5, 66 * sc, 5);
      poly(ctx, [40 * sc, -4, 54 * sc, -24 * sc, 66 * sc, -6, 66 * sc, 6, 54 * sc, 24 * sc, 40 * sc, 4]);
      fs(ctx, metal, INK, 2);
      return;
    }
    // sword
    ctx.fillStyle = '#5a3a1e';
    ctx.fillRect(-10, -2.5, 10, 5);
    ctx.fillStyle = '#c9a24a';
    ctx.fillRect(-1, -8, 5, 16);
    poly(ctx, [4, -3.5, 46 * sc, -3.5, 55 * sc, 0, 46 * sc, 3.5, 4, 3.5]);
    fs(ctx, metal, INK, 1.5);
    line(ctx, 8, -1, 44 * sc, -1, 'rgba(255,255,255,.55)', 1);
  }

  function bowShape(ctx, cx, cy, color, pull, withArrow) {
    const r = 30;
    ctx.beginPath();
    ctx.arc(cx, cy, r, -1.05, 1.05);
    ctx.strokeStyle = color;
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.stroke();
    const ex = cx + Math.cos(1.05) * r;
    const ey = Math.sin(1.05) * r;
    const sx = ex - pull * 16;
    ctx.beginPath();
    ctx.moveTo(ex, cy - ey);
    ctx.lineTo(sx, cy);
    ctx.lineTo(ex, cy + ey);
    ctx.strokeStyle = 'rgba(245,235,210,.9)';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    if (withArrow) {
      line(ctx, sx, cy, sx + 44, cy, '#7a5a32', 2.5);
      poly(ctx, [sx + 44, cy - 4, sx + 52, cy, sx + 44, cy + 4]);
      fs(ctx, '#ccc');
    }
  }

  /** Generic gladiator figure: feet at (0,0), facing right, about 135px tall. */
  function fighter(ctx, o) {
    const t = o.t || 0;
    const sw = U.clamp(o.swing || 0, 0, 1);
    const shoot = U.clamp(o.shoot || 0, 0, 1);
    const skin = o.skin || '#e0b088';

    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ell(ctx, 0, 0, 32, 7);
    ctx.fill();

    if (o.flash) ctx.filter = `brightness(${1 + o.flash * 1.6})`;
    const bob = o.still ? 0 : Math.sin(t * 5 + (o.phase || 0)) * 1.6;
    ctx.translate(0, bob);

    if (o.cape) {
      poly(ctx, [-8, -100, -38 - Math.sin(t * 3) * 4, -18, -6, -28, 6, -98]);
      fs(ctx, o.cape, INK, 1.5);
    }
    if (o.backFn) {
      if (shoot <= 0.05) o.backFn(ctx, t);
    } else if (o.bowBack && shoot <= 0.05) {
      ctx.beginPath();
      ctx.arc(-4, -74, 32, Math.PI * 0.62, Math.PI * 1.38);
      ctx.strokeStyle = o.bowColor || '#6b4a2a';
      ctx.lineWidth = 4;
      ctx.stroke();
    }

    // legs and sandals
    ctx.fillStyle = skin;
    ctx.fillRect(-13, -50, 10, 46);
    ctx.fillRect(3, -50, 10, 46);
    ctx.fillStyle = '#4a3220';
    ctx.fillRect(-15, -8, 14, 8);
    ctx.fillRect(2, -8, 15, 8);
    if (o.greaves) {
      ctx.fillStyle = o.greaves;
      ctx.fillRect(-14, -36, 12, 24);
      ctx.fillRect(2, -36, 12, 24);
    }

    // skirt
    poly(ctx, [-20, -58, 20, -58, 25, -34, -25, -34]);
    fs(ctx, o.skirt || '#8a2a1e');
    for (let i = -15; i <= 15; i += 7.5) line(ctx, i, -56, i * 1.2, -35, 'rgba(0,0,0,.3)', 1.5);

    // torso
    rr(ctx, -19, -102, 38, 50, 10);
    fs(ctx, o.armor || '#c9a', INK, 2);
    if (o.bands) for (let y = -92; y < -60; y += 8) line(ctx, -17, y, 17, y, 'rgba(0,0,0,.28)', 2);
    if (o.torsoFn) {
      ctx.save();
      rr(ctx, -19, -102, 38, 50, 10);
      ctx.clip();
      o.torsoFn(ctx, t);
      ctx.restore();
      rr(ctx, -19, -102, 38, 50, 10);
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(255,255,255,.18)';
    rr(ctx, -14, -98, 11, 30, 5);
    ctx.fill();
    ctx.fillStyle = o.belt || '#6a4a22';
    ctx.fillRect(-20, -60, 40, 6);
    ctx.fillStyle = o.buckle || '#d8b050';
    ctx.fillRect(-3, -60, 6, 6);

    // head
    const hx = 3;
    const hy = -116;
    circ(ctx, hx, hy, 14);
    fs(ctx, skin, INK, 2);
    if (o.helmet) {
      ctx.beginPath();
      ctx.arc(hx, hy - 1, 16, Math.PI, 0);
      ctx.closePath();
      fs(ctx, o.helmet, INK, 2);
      ctx.fillStyle = o.helmet;
      ctx.fillRect(hx - 16, hy - 2, 8, 13);
      ctx.fillStyle = shade(o.helmet, -0.35);
      ctx.fillRect(hx - 2, hy - 3, 18, 3);
      if (o.crest) {
        ell(ctx, hx - 3, hy - 20, 16, 6);
        fs(ctx, o.crest, INK, 1.5);
      }
    } else if (o.hood) {
      ctx.beginPath();
      ctx.arc(hx - 1, hy - 1, 17, Math.PI * 0.85, Math.PI * 2.05);
      ctx.lineTo(hx - 15, hy + 13);
      ctx.closePath();
      fs(ctx, o.hood, INK, 1.5);
    } else if (o.hair) {
      ctx.beginPath();
      ctx.arc(hx, hy - 2, 14.5, Math.PI * 1.02, Math.PI * 1.98);
      ctx.closePath();
      fs(ctx, o.hair);
    }
    if (o.beard) {
      ctx.beginPath();
      ctx.arc(hx + 3, hy + 5, 10, -0.1, Math.PI * 0.9);
      ctx.closePath();
      fs(ctx, o.beard);
    }
    ctx.fillStyle = INK;
    circ(ctx, hx + 8, hy - 1, 2);
    ctx.fill();
    if (o.angry) line(ctx, hx + 4, hy - 7, hx + 12, hy - 4, INK, 2);
    if (o.helmFn) o.helmFn(ctx, hx, hy, t);

    // shield (held in front)
    if (o.shieldFn) {
      ctx.save();
      ctx.translate(20, -72);
      o.shieldFn(ctx, t);
      ctx.restore();
    } else if (o.shield) {
      ctx.save();
      ctx.translate(20, -72);
      ell(ctx, 0, 0, 10, 27);
      fs(ctx, o.shield, INK, 2.5);
      ctx.fillStyle = 'rgba(255,255,255,.22)';
      ell(ctx, -2, -7, 4, 13);
      ctx.fill();
      ctx.fillStyle = '#e0c060';
      circ(ctx, 1, 0, 4);
      ctx.fill();
      ctx.restore();
    }

    if (o.weapon === 'bow') {
      // archer stance: arm forward, bow raised; `swing` acts as the release animation
      line(ctx, 2, -90, 26, -86, skin, 7);
      bowShape(ctx, 14, -86, o.bowColor || '#7a4f28', 1 - sw, sw < 0.5);
    } else {
      if (shoot > 0.05) {
        if (o.shootFn) o.shootFn(ctx, shoot, t);
        else bowShape(ctx, 16, -84, o.bowColor || '#6b4a2a', shoot, false);
      }
      const idle = -1.0;
      const strike = 0.55;
      const ang = U.lerp(idle, strike, sw);
      if (sw > 0.25) {
        ctx.beginPath();
        ctx.arc(4, -92, 66 * (o.weaponScale || 1), idle, ang);
        ctx.strokeStyle = `rgba(255,255,255,${sw * 0.45})`;
        ctx.lineWidth = 7;
        ctx.stroke();
      }
      ctx.save();
      ctx.translate(4, -92);
      ctx.rotate(ang);
      line(ctx, 0, 0, 22, 0, skin, 8);
      if (o.armFn) o.armFn(ctx);
      ctx.translate(24, 0);
      if (o.weaponFn) o.weaponFn(ctx, t);
      else weapon(ctx, o.weapon || 'sword', o.metal || '#bbb', o.weaponScale || 1);
      ctx.restore();
    }
    if (o.shoulderFn) o.shoulderFn(ctx, t);
    ctx.filter = 'none';
  }

  A.fighter = fighter; // js/render/gear.js dresses the player with it

  /** Fallback player look (js/render/gear.js replaces this with per-tier gear art). */
  SH.player = (ctx, o) => {
    const at = o.armorTier || 0;
    fighter(ctx, Object.assign({
      skin: '#e2b48c',
      armor: A.ARMOR[at],
      bands: at >= 3,
      greaves: at >= 5 ? shade(A.ARMOR[at], -0.15) : null,
      skirt: '#8b2a1e',
      helmet: at >= 1 ? A.METAL[at] : null,
      hair: '#4a2c18',
      crest: at >= 2 ? '#b8322a' : null,
      shield: A.SHIELD[o.shieldTier || 0],
      metal: A.METAL[o.meleeTier || 0],
      weapon: 'sword',
      weaponScale: 1 + (o.meleeTier || 0) * 0.05,
      bowBack: true,
      bowColor: A.BOW[o.rangedTier || 0],
    }, o));
  };

  const ENEMY_LOOK = {
    grunt: { skin: '#c99772', armor: '#7d5a3c', skirt: '#4a3a2a', helmet: '#8a8f96', shield: '#7a5530', metal: '#b8bcc2', weapon: 'sword', angry: true },
    archer: { skin: '#d8aa82', armor: '#4f6b3a', skirt: '#3a4a2a', hood: '#3f5530', weapon: 'bow', bowColor: '#7a4f28', angry: true },
    brute: { skin: '#b5835e', armor: '#5a3a5a', skirt: '#3a2a3a', beard: '#3a2a1a', weapon: 'axe', metal: '#9aa0a8', weaponScale: 1.15, angry: true, bands: true },
  };
  SH.enemy_grunt = (ctx, o) => fighter(ctx, Object.assign({}, ENEMY_LOOK.grunt, o));
  SH.enemy_archer = (ctx, o) => fighter(ctx, Object.assign({}, ENEMY_LOOK.archer, o));
  SH.enemy_brute = (ctx, o) => fighter(ctx, Object.assign({}, ENEMY_LOOK.brute, o));
  SH.enemy_boss = (ctx, o) =>
    fighter(ctx, Object.assign({ skin: '#c58f68', skirt: '#2a1a14', angry: true, bands: true, beard: '#2a1a10', weaponScale: 1.25 }, o.look || {}, o));

  /* ================================================================ projectiles (point right, rotated by caller) */
  function arrowShape(ctx, shaft, head, fletch, len) {
    line(ctx, -len, 0, len * 0.7, 0, shaft, 3);
    poly(ctx, [len * 0.7, -5, len, 0, len * 0.7, 5]);
    fs(ctx, head);
    poly(ctx, [-len, 0, -len - 7, -5, -len + 5, 0, -len - 7, 5]);
    fs(ctx, fletch);
  }
  SH.arrow = (ctx) => arrowShape(ctx, '#8a6236', '#d8d8d8', '#e8e0d0', 20);
  SH.enemyArrow = (ctx) => arrowShape(ctx, '#3a2a1a', '#7a7a7a', '#2a2a2a', 18);
  SH.skillArrow = (ctx) => {
    ctx.shadowColor = '#ffd75e';
    ctx.shadowBlur = 12;
    arrowShape(ctx, '#e8b64c', '#fff6c0', '#ffd75e', 22);
  };
  SH.rock = (ctx, o) => {
    const r = o.r || 12;
    circ(ctx, 0, 0, r);
    fs(ctx, '#8a8378', INK, 2);
    ctx.fillStyle = 'rgba(0,0,0,.25)';
    circ(ctx, r * 0.3, r * 0.2, r * 0.35);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.25)';
    circ(ctx, -r * 0.35, -r * 0.35, r * 0.3);
    ctx.fill();
  };
  SH.heavyBall = (ctx, o) => {
    const r = o.r || 17;
    star(ctx, 0, 0, r + 7, r - 2, 8, 0);
    fs(ctx, '#3a3a40', INK, 1.5);
    circ(ctx, 0, 0, r);
    fs(ctx, '#55565e', INK, 2);
    ctx.fillStyle = 'rgba(255,255,255,.3)';
    circ(ctx, -r * 0.35, -r * 0.35, r * 0.3);
    ctx.fill();
  };

  /* ================================================================ training props */
  /** Straw training dummy, base at (0,0). opts: wobble (radians), hitDir, hitT. */
  SH.dummy = (ctx, o) => {
    ctx.fillStyle = 'rgba(0,0,0,.28)';
    ell(ctx, 0, 0, 60, 10);
    ctx.fill();
    ctx.fillStyle = '#4a3220';
    ctx.fillRect(-46, -10, 92, 10);
    ctx.rotate(o.wobble || 0);
    ctx.fillStyle = '#6a4626';
    ctx.fillRect(-7, -330, 14, 322);
    rr(ctx, -96, -248, 192, 13, 5);
    fs(ctx, '#7a5230', INK, 2);
    // straw body
    ell(ctx, 0, -160, 62, 95);
    fs(ctx, '#d9b45a', INK, 3);
    ctx.strokeStyle = 'rgba(120,80,20,.45)';
    ctx.lineWidth = 2;
    for (let i = -50; i <= 50; i += 12) {
      ctx.beginPath();
      ctx.moveTo(i, -235);
      ctx.quadraticCurveTo(i * 1.15, -160, i, -85);
      ctx.stroke();
    }
    for (const y of [-205, -120]) {
      rr(ctx, -60, y - 4, 120, 8, 4);
      fs(ctx, '#8a5a2a');
    }
    // chest target
    circ(ctx, 0, -168, 24);
    fs(ctx, '#f4ead0', INK, 2);
    circ(ctx, 0, -168, 15);
    fs(ctx, '#c0392b');
    circ(ctx, 0, -168, 6);
    fs(ctx, '#f4ead0');
    // head
    circ(ctx, 0, -290, 34);
    fs(ctx, '#c9a066', INK, 3);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3;
    for (const ex of [-12, 12]) {
      line(ctx, ex - 5, -298, ex + 5, -288, INK, 3);
      line(ctx, ex + 5, -298, ex - 5, -288, INK, 3);
    }
    ctx.beginPath();
    ctx.moveTo(-12, -274);
    for (let i = -12; i <= 12; i += 6) ctx.lineTo(i, i % 12 === 0 ? -274 : -270);
    ctx.stroke();
    if (o.hitT > 0 && o.hitDir) {
      const pos = { left: [-70, -175], right: [70, -175], up: [0, -330] }[o.hitDir];
      if (pos) {
        ctx.globalAlpha = U.clamp(o.hitT / 0.25, 0, 1);
        star(ctx, pos[0], pos[1], 34, 14, 8, o.hitT * 5);
        fs(ctx, '#fff3b0', '#e8a030', 3);
        ctx.globalAlpha = 1;
      }
    }
  };

  SH.bonusStar = (ctx, o) => {
    const r = o.r || 26;
    const g = ctx.createRadialGradient(0, 0, 2, 0, 0, r * 2);
    g.addColorStop(0, 'rgba(255,240,150,.8)');
    g.addColorStop(1, 'rgba(255,200,60,0)');
    ctx.fillStyle = g;
    circ(ctx, 0, 0, r * 2);
    ctx.fill();
    star(ctx, 0, 0, r, r * 0.45, 5, o.spin || 0);
    fs(ctx, '#ffd84a', '#a8701a', 3);
  };

  SH.target = (ctx, o) => {
    const r = o.r || 32;
    if (!o.noShadow) {
      ctx.fillStyle = 'rgba(0,0,0,.25)';
      ell(ctx, 4, r + 10, r * 0.8, 6);
      ctx.fill();
    }
    const cols = ['#f4ead0', '#c0392b', '#f4ead0', '#c0392b'];
    for (let i = 0; i < 4; i++) {
      circ(ctx, 0, 0, r * (1 - i * 0.24));
      fs(ctx, cols[i], i === 0 ? INK : null, 2.5);
    }
    circ(ctx, 0, 0, r * 0.12);
    fs(ctx, '#ffd75e');
    if (o.formation) {
      ctx.strokeStyle = 'rgba(120,200,255,.9)';
      ctx.lineWidth = 3;
      circ(ctx, 0, 0, r + 5);
      ctx.stroke();
    }
  };

  SH.boulder = (ctx, o) => {
    const r = o.r || 40;
    ctx.rotate(o.roll || 0);
    circ(ctx, 0, 0, r);
    fs(ctx, '#8b8172', INK, 3);
    ctx.strokeStyle = 'rgba(40,30,20,.5)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-r * 0.6, -r * 0.2);
    ctx.lineTo(-r * 0.1, r * 0.1);
    ctx.lineTo(r * 0.3, -r * 0.4);
    ctx.moveTo(-r * 0.2, r * 0.5);
    ctx.lineTo(r * 0.5, r * 0.3);
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,.18)';
    circ(ctx, -r * 0.35, -r * 0.4, r * 0.25);
    ctx.fill();
  };

  /** Pendulum blade: crescent centered on the origin, edge pointing +x. */
  SH.pendulumBlade = (ctx, o) => {
    const r = o.r || 32;
    ctx.beginPath();
    ctx.arc(0, 0, r, -1.3, 1.3);
    ctx.arc(-r * 0.7, 0, r * 0.9, 0.95, -0.95, true);
    ctx.closePath();
    fs(ctx, '#c7ced6', INK, 2.5);
    circ(ctx, -r * 0.3, 0, 7);
    fs(ctx, '#6a6a70', INK, 2);
  };

  SH.spikes = (ctx, o) => {
    const r = o.r || 70;
    const up = U.clamp(o.up == null ? 1 : o.up, 0, 1);
    const rnd = U.seeded(Math.round(r * 100));
    for (let i = 0; i < 16; i++) {
      const a = rnd() * U.TAU;
      const d = Math.sqrt(rnd()) * r * 0.85;
      const x = Math.cos(a) * d;
      const y = Math.sin(a) * d * 0.7;
      const h = (18 + rnd() * 16) * up;
      poly(ctx, [x - 7, y, x, y - h, x + 7, y]);
      fs(ctx, '#d8dde3', INK, 1.5);
    }
  };

  /** Curved shield on its orbit. Origin = middle of the arc; +x points away from the wearer. opts: R, half. */
  SH.orbitShield = (ctx, o) => {
    const R = o.R || 104;
    const half = o.half || 0.5;
    ctx.beginPath();
    ctx.arc(-R, 0, R + 9, -half, half);
    ctx.arc(-R, 0, R - 9, half, -half, true);
    ctx.closePath();
    const g = ctx.createLinearGradient(-8, 0, 10, 0);
    g.addColorStop(0, '#8a5a22');
    g.addColorStop(1, '#e8b64c');
    fs(ctx, g, INK, 3);
    ctx.beginPath();
    ctx.arc(-R, 0, R + 3, -half * 0.85, half * 0.85);
    ctx.strokeStyle = 'rgba(255,240,190,.6)';
    ctx.lineWidth = 2;
    ctx.stroke();
    circ(ctx, 2, 0, 6);
    fs(ctx, '#ffd75e', INK, 2);
  };

  /* ================================================================ town buildings (base anchored) */
  SH.building_training = (ctx, o) => {
    ctx.fillStyle = 'rgba(0,0,0,.25)';
    ell(ctx, 0, 0, 160, 18);
    ctx.fill();
    // weapon rack
    ctx.fillStyle = '#5a3a1e';
    ctx.fillRect(-168, -70, 6, 70);
    ctx.fillRect(-128, -70, 6, 70);
    ctx.fillRect(-170, -62, 50, 6);
    for (let i = 0; i < 3; i++) line(ctx, -160 + i * 14, -86, -160 + i * 14, -6, '#c7ced6', 3);
    // walls
    ctx.fillStyle = '#9b6b3f';
    ctx.fillRect(-120, -122, 240, 122);
    for (let x = -120; x < 120; x += 16) line(ctx, x, -122, x, 0, 'rgba(60,35,15,.35)', 1.5);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3;
    ctx.strokeRect(-120, -122, 240, 122);
    // roof
    poly(ctx, [-142, -114, -96, -196, 96, -196, 142, -114]);
    fs(ctx, '#6a3a22', INK, 3);
    for (let y = -184; y < -116; y += 13) {
      const hw = 96 + (y + 196) * (46 / 82) - 3; // follow the roof's slanted edges
      line(ctx, -hw, y, hw, y, 'rgba(0,0,0,.25)', 2);
    }
    // door
    rr(ctx, -38, -92, 76, 92, 8);
    fs(ctx, '#2e1c10', INK, 3);
    ctx.fillStyle = '#7a4a26';
    ctx.fillRect(-38, -88, 12, 88);
    ctx.fillRect(26, -88, 12, 88);
    // sign
    rr(ctx, -66, -132, 132, 28, 5);
    fs(ctx, '#ecd8a8', INK, 2.5);
    text(ctx, 'TRAINING', 0, -117, { font: 'bold 16px Georgia, serif', color: '#4a2a14' });
    // crossed swords emblem on roof
    ctx.save();
    ctx.translate(0, -165);
    for (const r of [-0.7, 0.7]) {
      ctx.save();
      ctx.rotate(r);
      line(ctx, 0, -22, 0, 18, '#d8dde3', 5);
      line(ctx, -7, 10, 7, 10, '#c9a24a', 4);
      ctx.restore();
    }
    ctx.restore();
    // small dummy
    ctx.save();
    ctx.translate(150, 0);
    ctx.scale(0.3, 0.3);
    SH.dummy(ctx, { wobble: Math.sin((o.t || 0) * 2) * 0.05 });
    ctx.restore();
  };

  SH.building_arena = (ctx, o) => {
    const t = o.t || 0;
    const RX = 186;
    const RY = 38;
    const TOP = -196;
    const BOT = -30;
    ctx.fillStyle = 'rgba(0,0,0,.25)';
    ell(ctx, 0, -6, 214, 30);
    ctx.fill();
    // top rim and inside
    ell(ctx, 0, TOP, RX, RY);
    fs(ctx, '#d6c196', INK, 3);
    ell(ctx, 0, TOP + 4, RX - 22, RY - 8);
    fs(ctx, '#9a8664');
    const rnd = U.seeded(11);
    for (let i = 0; i < 90; i++) {
      const a = rnd() * U.TAU;
      const rr2 = 0.75 + rnd() * 0.2;
      ctx.fillStyle = ['#c0392b', '#e8d8b0', '#3a6aa0', '#d8a040', '#6a8a3a'][i % 5];
      ctx.fillRect(Math.cos(a) * (RX - 22) * rr2, TOP + 4 + Math.sin(a) * (RY - 8) * rr2, 3, 3);
    }
    ell(ctx, 0, TOP + 8, RX - 58, RY - 20);
    fs(ctx, '#e8cf98', 'rgba(0,0,0,.3)', 2);
    // facade band
    ctx.beginPath();
    ctx.ellipse(0, TOP, RX, RY, 0, Math.PI, 0, true);
    ctx.lineTo(RX, BOT);
    ctx.ellipse(0, BOT, RX, RY, 0, 0, Math.PI, false);
    ctx.closePath();
    const g = ctx.createLinearGradient(-RX, 0, RX, 0);
    g.addColorStop(0, '#b89a6a');
    g.addColorStop(0.45, '#dcc596');
    g.addColorStop(1, '#a88a5a');
    fs(ctx, g, INK, 3);
    // arches: two tiers following the curve
    const yAt = (x, base) => base + RY * Math.sqrt(Math.max(0, 1 - (x / RX) * (x / RX)));
    for (let tier = 0; tier < 2; tier++) {
      for (let x = -160; x <= 160; x += 32) {
        const y0 = yAt(x, TOP) + 14 + tier * 66;
        const wv = 18 * Math.sqrt(Math.max(0.15, 1 - (x / RX) * (x / RX)));
        ctx.beginPath();
        ctx.moveTo(x - wv / 2, y0 + 46);
        ctx.lineTo(x - wv / 2, y0 + 10);
        ctx.arc(x, y0 + 10, wv / 2, Math.PI, 0);
        ctx.lineTo(x + wv / 2, y0 + 46);
        ctx.closePath();
        fs(ctx, '#3a2a1a');
      }
      ctx.beginPath();
      ctx.ellipse(0, TOP + 8 + tier * 66, RX, RY, 0, Math.PI, 0, true);
      ctx.strokeStyle = 'rgba(80,60,30,.55)';
      ctx.lineWidth = 3;
      ctx.stroke();
    }
    // flags
    for (const fx of [-150, -60, 60, 150]) {
      const by = yAt(fx, TOP) - RY * 0.15 - 34;
      line(ctx, fx, by + 34, fx, by - 20, '#5a3a1e', 3);
      const wv = Math.sin(t * 4 + fx) * 4;
      ctx.beginPath();
      ctx.moveTo(fx, by - 20);
      ctx.quadraticCurveTo(fx + 14, by - 16 + wv, fx + 28, by - 14);
      ctx.lineTo(fx + 28, by - 2);
      ctx.quadraticCurveTo(fx + 14, by - 4 + wv, fx, by - 6);
      ctx.closePath();
      fs(ctx, fx < 0 ? '#c0392b' : '#e8b64c', INK, 1.5);
    }
    // gate
    ctx.beginPath();
    ctx.moveTo(-26, BOT + RY);
    ctx.lineTo(-26, BOT + RY - 50);
    ctx.arc(0, BOT + RY - 50, 26, Math.PI, 0);
    ctx.lineTo(26, BOT + RY);
    ctx.closePath();
    fs(ctx, '#1e140c', INK, 3);
    for (let x = -20; x <= 20; x += 8) line(ctx, x, BOT + RY - 70, x, BOT + RY, 'rgba(160,140,110,.7)', 2);
  };

  SH.building_shop = (ctx, o) => {
    const t = o.t || 0;
    ctx.fillStyle = 'rgba(0,0,0,.25)';
    ell(ctx, 0, 0, 150, 16);
    ctx.fill();
    // back tent wall
    ctx.fillStyle = '#b88a5a';
    ctx.fillRect(-112, -140, 224, 140);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.5;
    ctx.strokeRect(-112, -140, 224, 140);
    // shelves
    for (const y of [-112, -86]) {
      ctx.fillStyle = '#6a4626';
      ctx.fillRect(-100, y, 200, 5);
      for (let i = 0; i < 8; i++) {
        const cx = -88 + i * 25;
        ctx.fillStyle = ['#c0392b', '#3a72a8', '#6cc26a', '#e8b64c'][(i + (y > -100 ? 1 : 0)) % 4];
        rr(ctx, cx - 5, y - 14, 10, 14, 3);
        ctx.fill();
      }
    }
    // counter
    ctx.fillStyle = '#8a5a30';
    ctx.fillRect(-122, -64, 244, 64);
    for (let x = -122; x < 122; x += 20) line(ctx, x, -64, x, 0, 'rgba(50,25,10,.35)', 1.5);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3;
    ctx.strokeRect(-122, -64, 244, 64);
    ctx.fillStyle = '#a8743e';
    ctx.fillRect(-128, -70, 256, 8);
    // goods on counter
    ctx.save();
    ctx.translate(-70, -78);
    ctx.rotate(-0.15);
    weapon(ctx, 'sword', '#c7ced6', 0.9);
    ctx.restore();
    ell(ctx, 40, -84, 14, 15);
    fs(ctx, '#b9853e', INK, 2);
    for (const [bx, col] of [[78, '#c0392b'], [96, '#3a72a8']]) {
      circ(ctx, bx, -80, 8);
      fs(ctx, col, INK, 1.5);
      ctx.fillStyle = '#e8e0d0';
      ctx.fillRect(bx - 2, -94, 4, 7);
    }
    // posts
    ctx.fillStyle = '#5a3a1e';
    ctx.fillRect(-126, -168, 10, 168);
    ctx.fillRect(116, -168, 10, 168);
    // striped awning
    const n = 9;
    for (let i = 0; i < n; i++) {
      const x0 = -136 + (272 / n) * i;
      const x1 = x0 + 272 / n;
      poly(ctx, [x0 + 8, -176, x1 + 8, -176, x1, -134, x0, -134]);
      fs(ctx, i % 2 ? '#f2e6cc' : '#c0392b');
      ctx.beginPath();
      ctx.arc((x0 + x1) / 2, -134, (x1 - x0) / 2, 0, Math.PI);
      fs(ctx, i % 2 ? '#f2e6cc' : '#c0392b', INK, 1.5);
    }
    poly(ctx, [-128, -176, 144, -176, 136, -134, -136, -134]);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.5;
    ctx.stroke();
    // hanging sign
    const sw = Math.sin(t * 2) * 0.05;
    ctx.save();
    ctx.translate(0, -176);
    ctx.rotate(sw);
    line(ctx, -30, 0, -30, -16, '#3a2a1a', 2);
    line(ctx, 30, 0, 30, -16, '#3a2a1a', 2);
    rr(ctx, -50, -44, 100, 30, 6);
    fs(ctx, '#ecd8a8', INK, 2.5);
    text(ctx, 'SHOP', 0, -29, { font: 'bold 18px Georgia, serif', color: '#4a2a14' });
    ctx.restore();
    // crates and barrel
    rr(ctx, 132, -40, 40, 40, 3);
    fs(ctx, '#9a6a36', INK, 2);
    line(ctx, 132, -40, 172, 0, 'rgba(0,0,0,.35)', 2);
    ell(ctx, -150, -24, 18, 26);
    fs(ctx, '#7a5230', INK, 2);
    line(ctx, -168, -32, -132, -32, '#3a3a3a', 2);
    line(ctx, -168, -14, -132, -14, '#3a3a3a', 2);
  };

  /* ================================================================ house (6 tiers, base anchored) */
  function windowBox(ctx, x, y, w, h, arched, shutter) {
    if (shutter) {
      ctx.fillStyle = shutter;
      ctx.fillRect(x - w * 0.45, y, w * 0.4, h);
      ctx.fillRect(x + w * 1.05, y, w * 0.4, h);
    }
    ctx.beginPath();
    if (arched) {
      ctx.moveTo(x, y + h);
      ctx.lineTo(x, y + w / 2);
      ctx.arc(x + w / 2, y + w / 2, w / 2, Math.PI, 0);
      ctx.lineTo(x + w, y + h);
      ctx.closePath();
    } else ctx.rect(x, y, w, h);
    fs(ctx, '#bfe0f0', INK, 2.5);
    line(ctx, x + w / 2, y + (arched ? 2 : 0), x + w / 2, y + h, INK, 2);
    line(ctx, x, y + h * 0.55, x + w, y + h * 0.55, INK, 2);
  }
  function column(ctx, x, top, bottom, w, color) {
    ctx.fillStyle = color;
    ctx.fillRect(x - w / 2, top + 8, w, bottom - top - 8);
    for (let i = -1; i <= 1; i++) line(ctx, x + (i * w) / 4, top + 10, x + (i * w) / 4, bottom - 6, 'rgba(0,0,0,.12)', 1.5);
    rr(ctx, x - w / 2 - 5, top, w + 10, 9, 2);
    fs(ctx, color, INK, 1.5);
    rr(ctx, x - w / 2 - 4, bottom - 7, w + 8, 7, 2);
    fs(ctx, color, INK, 1.5);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.5;
    ctx.strokeRect(x - w / 2, top + 8, w, bottom - top - 15);
  }
  function bush(ctx, x, y, s) {
    for (const [dx, dy, r] of [[-14, -10, 16], [12, -12, 17], [0, -24, 17]]) {
      circ(ctx, x + dx * s, y + dy * s, r * s);
      fs(ctx, '#4f8a3a', INK, 1.5);
    }
    ctx.fillStyle = 'rgba(255,255,255,.15)';
    circ(ctx, x - 4 * s, y - 28 * s, 6 * s);
    ctx.fill();
  }
  function bricks(ctx, x, y, w, h, color) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(x, y, w, h);
    ctx.clip();
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.5;
    for (let row = 0, yy = y; yy < y + h; yy += 14, row++) {
      line(ctx, x, yy, x + w, yy, color, 1.5);
      for (let xx = x + (row % 2) * 14; xx < x + w; xx += 28) line(ctx, xx, yy, xx, yy + 14, color, 1.5);
    }
    ctx.restore();
  }
  function banner(ctx, x, y, h, t, color) {
    const wv = Math.sin(t * 3 + x) * 3;
    ctx.beginPath();
    ctx.moveTo(x - 12, y);
    ctx.lineTo(x + 12, y);
    ctx.lineTo(x + 12 + wv, y + h);
    ctx.lineTo(x + wv, y + h - 10);
    ctx.lineTo(x - 12 + wv, y + h);
    ctx.closePath();
    fs(ctx, color, INK, 1.5);
    circ(ctx, x + wv * 0.5, y + h * 0.4, 5);
    fs(ctx, '#ffd75e');
  }

  const HOUSES = [
    // 0: straw hut
    (ctx) => {
      poly(ctx, [-95, 0, -90, -104, 92, -100, 96, 0]);
      fs(ctx, '#8d6b45', INK, 3);
      ctx.strokeStyle = 'rgba(40,25,10,.5)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-70, -80);
      ctx.lineTo(-62, -60);
      ctx.lineTo(-72, -44);
      ctx.moveTo(60, -30);
      ctx.lineTo(70, -12);
      ctx.stroke();
      rr(ctx, 44, -46, 30, 22, 3);
      fs(ctx, '#a5824f');
      ctx.save();
      ctx.translate(-28, 0);
      ctx.rotate(-0.05);
      rr(ctx, -22, -72, 44, 72, 4);
      fs(ctx, '#4a321e', INK, 2.5);
      ctx.restore();
      rr(ctx, 26, -84, 34, 26, 3);
      fs(ctx, '#2a1a10', INK, 2);
      line(ctx, 43, -84, 43, -58, '#8a6a40', 2);
      poly(ctx, [-126, -90, 0, -200, 126, -90, 108, -82, -108, -82]);
      fs(ctx, '#cfae55', INK, 3);
      for (let i = -110; i <= 110; i += 14) line(ctx, i * 0.15, -190, i, -86, 'rgba(120,90,20,.5)', 1.5);
      rr(ctx, -40, -150, 34, 20, 4);
      fs(ctx, '#b8963e');
    },
    // 1: timber cottage
    (ctx) => {
      ctx.fillStyle = '#8a6a50';
      ctx.fillRect(58, -216, 24, 70);
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2;
      ctx.strokeRect(58, -216, 24, 70);
      ctx.fillStyle = '#a87440';
      ctx.fillRect(-120, -132, 240, 132);
      for (let x = -120; x < 120; x += 15) line(ctx, x, -132, x, 0, 'rgba(60,35,15,.35)', 1.5);
      ctx.strokeRect(-120, -132, 240, 132);
      windowBox(ctx, -90, -104, 34, 30, false, '#4f7a3a');
      windowBox(ctx, 58, -104, 34, 30, false, '#4f7a3a');
      rr(ctx, -22, -84, 44, 84, 4);
      fs(ctx, '#5a3a1e', INK, 2.5);
      circ(ctx, 12, -42, 3);
      fs(ctx, '#e8c060');
      poly(ctx, [-146, -124, 0, -226, 146, -124]);
      fs(ctx, '#7a4a2a', INK, 3);
      for (let y = -206; y < -128; y += 14) {
        const half = ((y + 226) / 102) * 146;
        line(ctx, -half, y, half, y, 'rgba(0,0,0,.22)', 2);
      }
    },
    // 2: stone house
    (ctx) => {
      ctx.fillStyle = '#7a756c';
      ctx.fillRect(-100, -246, 26, 70);
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2;
      ctx.strokeRect(-100, -246, 26, 70);
      ctx.fillStyle = '#a39d93';
      ctx.fillRect(-142, -152, 284, 152);
      bricks(ctx, -142, -152, 284, 152, 'rgba(60,55,50,.35)');
      ctx.strokeRect(-142, -152, 284, 152);
      for (const wx of [-108, 70]) {
        windowBox(ctx, wx, -118, 38, 40, false, null);
        rr(ctx, wx - 6, -76, 50, 10, 2);
        fs(ctx, '#7a4a26', INK, 1.5);
        for (let i = 0; i < 4; i++) {
          circ(ctx, wx + 2 + i * 11, -80, 5);
          fs(ctx, i % 2 ? '#e05a8a' : '#f0c040');
        }
      }
      ctx.beginPath();
      ctx.moveTo(-26, 0);
      ctx.lineTo(-26, -70);
      ctx.arc(0, -70, 26, Math.PI, 0);
      ctx.lineTo(26, 0);
      ctx.closePath();
      fs(ctx, '#5a3a1e', INK, 2.5);
      poly(ctx, [-162, -144, -112, -238, 112, -238, 162, -144]);
      fs(ctx, '#a5432e', INK, 3);
      for (let y = -226; y < -148; y += 12) {
        const k = (y + 238) / 94;
        line(ctx, -112 - 50 * k, y, 112 + 50 * k, y, 'rgba(0,0,0,.2)', 2);
      }
    },
    // 3: courtyard villa
    (ctx, t) => {
      ctx.fillStyle = '#b8a888';
      ctx.fillRect(-236, -34, 90, 34);
      ctx.fillRect(146, -34, 90, 34);
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2;
      ctx.strokeRect(-236, -34, 90, 34);
      ctx.strokeRect(146, -34, 90, 34);
      ctx.fillStyle = '#ecdfc6';
      ctx.fillRect(-172, -162, 344, 162);
      ctx.strokeRect(-172, -162, 344, 162);
      ctx.fillStyle = '#c9b48c';
      ctx.fillRect(-172, -22, 344, 22);
      for (const wx of [-150, -96, 66, 120]) windowBox(ctx, wx, -128, 30, 48, true, null);
      rr(ctx, -34, -104, 68, 104, 3);
      fs(ctx, '#6a3a1e', INK, 2.5);
      line(ctx, 0, -104, 0, 0, INK, 2);
      column(ctx, -50, -128, 0, 14, '#f6f0e2');
      column(ctx, 50, -128, 0, 14, '#f6f0e2');
      poly(ctx, [-192, -154, -150, -216, 150, -216, 192, -154]);
      fs(ctx, '#b5543a', INK, 3);
      line(ctx, -150, -216, 150, -216, '#7a3020', 4);
      bush(ctx, -212, -34, 1);
      bush(ctx, 212, -34, 1);
      banner(ctx, 0, -150, 34, t || 0, '#3a6aa0');
    },
    // 4: columned manor
    (ctx, t) => {
      ctx.fillStyle = '#e8dcc4';
      ctx.fillRect(-152, -252, 304, 112);
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.5;
      ctx.strokeRect(-152, -252, 304, 112);
      for (const wx of [-136, -88, 62, 110]) windowBox(ctx, wx, -228, 26, 44, true, null);
      ctx.fillStyle = '#f0e6d2';
      ctx.fillRect(-192, -142, 384, 142);
      ctx.strokeRect(-192, -142, 384, 142);
      for (const wx of [-176, -132, 102, 146]) windowBox(ctx, wx, -114, 30, 46, true, null);
      poly(ctx, [-182, -246, -128, -302, 128, -302, 182, -246]);
      fs(ctx, '#b0503a', INK, 3);
      rr(ctx, -30, -96, 60, 96, 3);
      fs(ctx, '#5a2e16', INK, 2.5);
      for (const cx of [-78, -40, 40, 78]) column(ctx, cx, -150, 0, 15, '#faf6ec');
      poly(ctx, [-98, -150, 0, -206, 98, -150]);
      fs(ctx, '#faf6ec', INK, 2.5);
      poly(ctx, [-72, -158, 0, -196, 72, -158]);
      fs(ctx, '#e0d4b8');
      rr(ctx, -104, -156, 208, 10, 2);
      fs(ctx, '#faf6ec', INK, 2);
      banner(ctx, -120, -138, 52, t || 0, '#a02a2a');
      banner(ctx, 120, -138, 52, t || 0, '#a02a2a');
      bush(ctx, -222, 0, 1.1);
      bush(ctx, 222, 0, 1.1);
    },
    // 5: champion's domus
    (ctx, t) => {
      t = t || 0;
      for (const sx of [-1, 1]) {
        ctx.fillStyle = '#efe7d6';
        ctx.fillRect(sx > 0 ? 150 : -262, -132, 112, 132);
        ctx.strokeStyle = INK;
        ctx.lineWidth = 2.5;
        ctx.strokeRect(sx > 0 ? 150 : -262, -132, 112, 132);
        poly(ctx, sx > 0 ? [142, -128, 162, -168, 260, -168, 272, -128] : [-272, -128, -260, -168, -162, -168, -142, -128]);
        fs(ctx, '#b0503a', INK, 2.5);
        windowBox(ctx, sx > 0 ? 190 : -222, -104, 30, 48, true, null);
      }
      // dome
      ctx.fillStyle = '#f4eee2';
      ctx.fillRect(-92, -260, 184, 40);
      ctx.strokeRect(-92, -260, 184, 40);
      ctx.beginPath();
      ctx.ellipse(0, -258, 96, 86, 0, Math.PI, 0);
      ctx.closePath();
      const g = ctx.createLinearGradient(-96, -340, 96, -258);
      g.addColorStop(0, '#fff1a8');
      g.addColorStop(0.5, '#e8b64c');
      g.addColorStop(1, '#a8741a');
      fs(ctx, g, INK, 3);
      for (const k of [-0.6, -0.2, 0.2, 0.6]) {
        ctx.beginPath();
        ctx.ellipse(0, -258, 96 * Math.abs(k), 86, 0, Math.PI, 0);
        ctx.strokeStyle = 'rgba(120,80,10,.45)';
        ctx.lineWidth = 2;
        if (k < 0) {
          ctx.beginPath();
          ctx.ellipse(0, -258, 96 * -k, 86, 0, Math.PI, Math.PI * 1.5);
        } else {
          ctx.beginPath();
          ctx.ellipse(0, -258, 96 * k, 86, 0, Math.PI * 1.5, 0);
        }
        ctx.stroke();
      }
      line(ctx, 0, -344, 0, -372, '#a8741a', 4);
      star(ctx, 0, -380, 12, 5, 5, t);
      fs(ctx, '#ffd75e', INK, 1.5);
      // main hall
      ctx.fillStyle = '#f8f3e8';
      ctx.fillRect(-152, -222, 304, 222);
      ctx.strokeRect(-152, -222, 304, 222);
      line(ctx, -152, -222, 152, -222, '#d8a840', 5);
      for (const wx of [-136, 106]) windowBox(ctx, wx, -196, 30, 50, true, null);
      rr(ctx, -34, -118, 68, 118, 4);
      fs(ctx, '#6a3a12', INK, 2.5);
      rr(ctx, -34, -118, 68, 118, 4);
      ctx.strokeStyle = '#e8b64c';
      ctx.lineWidth = 3;
      ctx.stroke();
      for (const cx of [-116, -80, -46, 46, 80, 116]) column(ctx, cx, -164, -14, 16, '#fffaf0');
      poly(ctx, [-136, -164, 0, -218, 136, -164]);
      fs(ctx, '#fffaf0', INK, 2.5);
      poly(ctx, [-108, -170, 0, -208, 108, -170]);
      fs(ctx, '#f0dca0');
      star(ctx, 0, -184, 12, 6, 5, 0);
      fs(ctx, '#e8b64c', INK, 1.5);
      rr(ctx, -142, -170, 284, 10, 2);
      fs(ctx, '#e8b64c', INK, 2);
      for (let i = 0; i < 3; i++) {
        ctx.fillStyle = i % 2 ? '#e8e0cc' : '#f4eee2';
        ctx.fillRect(-150 + i * 8, -14 + i * 5, 300 - i * 16, 5);
      }
      banner(ctx, -168, -128, 70, t, '#8a1a1a');
      banner(ctx, 168, -128, 70, t, '#8a1a1a');
      for (const sx of [-292, 292]) {
        rr(ctx, sx - 16, -40, 32, 40, 2);
        fs(ctx, '#d8d0bc', INK, 2);
        ctx.save();
        ctx.translate(sx, -40);
        ctx.scale(0.42, 0.42);
        fighter(ctx, { still: true, skin: '#e8b64c', armor: '#e8b64c', skirt: '#d8a640', helmet: '#e8b64c', crest: '#e8b64c', shield: '#e8b64c', metal: '#e8b64c', weapon: 'sword' });
        ctx.restore();
      }
    },
  ];
  /** Chimney tops (for smoke) per tier, relative to the house base. */
  A.HOUSE_SMOKE = [null, { x: 70, y: -216 }, { x: -87, y: -246 }, null, null, null];

  SH.house = (ctx, o) => {
    const tier = U.clamp(o.tier || 0, 0, HOUSES.length - 1);
    ctx.fillStyle = 'rgba(0,0,0,.22)';
    ell(ctx, 0, 0, [130, 150, 170, 250, 250, 320][tier], 16);
    ctx.fill();
    HOUSES[tier](ctx, o.t);
  };

  /* ================================================================ backgrounds */
  function tree(ctx, x, y, s, rnd) {
    ctx.fillStyle = 'rgba(0,0,0,.2)';
    ell(ctx, x + 6 * s, y, 26 * s, 7 * s);
    ctx.fill();
    ctx.fillStyle = '#6a4626';
    ctx.fillRect(x - 5 * s, y - 34 * s, 10 * s, 34 * s);
    const greens = ['#3f7a34', '#4a8a3c', '#5a9a44'];
    for (let i = 0; i < 4; i++) {
      circ(ctx, x + (rnd() - 0.5) * 30 * s, y - (44 + rnd() * 26) * s, (18 + rnd() * 8) * s);
      fs(ctx, greens[i % 3], 'rgba(20,40,10,.5)', 1.5);
    }
  }
  function cypress(ctx, x, y, s) {
    ctx.fillStyle = 'rgba(0,0,0,.2)';
    ell(ctx, x + 4 * s, y, 14 * s, 5 * s);
    ctx.fill();
    ell(ctx, x, y - 40 * s, 13 * s, 42 * s);
    fs(ctx, '#2f5f2a', 'rgba(10,30,10,.6)', 1.5);
  }

  SH.bg_town = (ctx) => {
    const W = U.W;
    const H = U.H;
    const rnd = U.seeded(7);
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#87b45e');
    g.addColorStop(1, '#5d8c42');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
    for (let i = 0; i < 70; i++) {
      ctx.fillStyle = `rgba(${rnd() < 0.5 ? '255,255,200' : '30,60,20'},${0.04 + rnd() * 0.05})`;
      ell(ctx, rnd() * W, rnd() * H, 30 + rnd() * 70, 12 + rnd() * 26);
      ctx.fill();
    }
    for (let i = 0; i < 520; i++) {
      const x = rnd() * W;
      const y = 60 + rnd() * (H - 60);
      line(ctx, x, y, x - 2, y - 6, `rgba(30,60,15,${0.18 + rnd() * 0.2})`, 1.5);
      line(ctx, x, y, x + 2, y - 6, `rgba(30,60,15,${0.18 + rnd() * 0.2})`, 1.5);
    }
    // dirt roads
    const DOORS = [[280, 345], [990, 345], [290, 655], [990, 668], [640, 740], [640, 60]];
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (const [w, col] of [[64, '#b8945e'], [50, '#d2b483']]) {
      ctx.strokeStyle = col;
      ctx.lineWidth = w;
      for (const [x, y] of DOORS) {
        ctx.beginPath();
        ctx.moveTo(640, 470);
        ctx.quadraticCurveTo((640 + x) / 2, y < 470 ? 470 : y, x, y);
        ctx.stroke();
      }
    }
    for (let i = 0; i < 160; i++) {
      const [x, y] = DOORS[i % DOORS.length];
      const k = rnd();
      const px = U.lerp(640, x, k) + (rnd() - 0.5) * 30;
      const py = U.lerp(470, y, k) + (rnd() - 0.5) * 30;
      ctx.fillStyle = 'rgba(120,90,50,.25)';
      circ(ctx, px, py, 1.5 + rnd() * 2);
      ctx.fill();
    }
    // plaza
    circ(ctx, 640, 470, 128);
    fs(ctx, '#cbb08a', 'rgba(90,70,40,.6)', 4);
    ctx.save();
    circ(ctx, 640, 470, 126);
    ctx.clip();
    for (let r = 30; r < 130; r += 22) {
      circ(ctx, 640, 470, r);
      ctx.strokeStyle = 'rgba(100,80,50,.35)';
      ctx.lineWidth = 2;
      ctx.stroke();
      const n = Math.floor(r / 5);
      for (let i = 0; i < n; i++) {
        const a = (i / n) * U.TAU + r;
        line(ctx, 640 + Math.cos(a) * r, 470 + Math.sin(a) * r, 640 + Math.cos(a) * (r + 22), 470 + Math.sin(a) * (r + 22), 'rgba(100,80,50,.25)', 1.5);
      }
    }
    ctx.restore();
    // city wall along the top
    ctx.fillStyle = '#b5a17e';
    ctx.fillRect(0, 0, W, 44);
    for (let x = 0; x < W; x += 34) {
      ctx.fillRect(x, 44, 20, 12);
      line(ctx, x, 0, x, 44, 'rgba(80,60,40,.3)', 1.5);
    }
    line(ctx, 0, 22, W, 22, 'rgba(80,60,40,.3)', 1.5);
    ctx.fillStyle = 'rgba(0,0,0,.18)';
    ctx.fillRect(0, 56, W, 6);
    // gate
    rr(ctx, 590, 0, 100, 62, 6);
    fs(ctx, '#9a8664', '#5a4a30', 3);
    ctx.beginPath();
    ctx.moveTo(612, 62);
    ctx.lineTo(612, 30);
    ctx.arc(640, 30, 28, Math.PI, 0);
    ctx.lineTo(668, 62);
    ctx.closePath();
    fs(ctx, '#3a2a1a');
    // trees and shrubs
    const trees = [
      [60, 160], [110, 120], [70, 420], [40, 560], [120, 700], [470, 160], [520, 120], [800, 140], [1220, 160], [1250, 330],
      [1230, 470], [1250, 640], [780, 300], [500, 590], [780, 600], [1150, 720], [430, 715], [1200, 90],
    ];
    trees.sort((a, b) => a[1] - b[1]);
    for (const [x, y] of trees) {
      if (rnd() < 0.35) cypress(ctx, x, y, 0.9 + rnd() * 0.4);
      else tree(ctx, x, y, 0.8 + rnd() * 0.4, rnd);
    }
    // flowers
    for (let i = 0; i < 120; i++) {
      const x = rnd() * W;
      const y = 70 + rnd() * (H - 70);
      if (U.dist(x, y, 640, 470) < 140) continue;
      ctx.fillStyle = ['#f4e04a', '#f08ab0', '#ffffff', '#c08af0'][i % 4];
      circ(ctx, x, y, 2.2);
      ctx.fill();
    }
  };

  SH.bg_training = (ctx) => {
    const W = U.W;
    const H = U.H;
    const g = ctx.createLinearGradient(0, 0, 0, 440);
    g.addColorStop(0, '#3a281a');
    g.addColorStop(1, '#5a3d26');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, 440);
    for (let x = 0; x < W; x += 160) {
      ctx.fillStyle = '#2e1e12';
      ctx.fillRect(x, 0, 22, 440);
    }
    ctx.fillStyle = '#2a1a10';
    ctx.fillRect(0, 60, W, 18);
    for (const x of [260, 620, 980]) {
      rr(ctx, x, 120, 90, 120, 6);
      fs(ctx, '#ffe6a0', '#2a1a10', 6);
      line(ctx, x + 45, 120, x + 45, 240, '#2a1a10', 5);
      line(ctx, x, 180, x + 90, 180, '#2a1a10', 5);
    }
    for (const x of [140, 500, 860, 1220]) {
      ctx.beginPath();
      ctx.moveTo(x - 30, 90);
      ctx.lineTo(x + 30, 90);
      ctx.lineTo(x + 30, 230);
      ctx.lineTo(x, 210);
      ctx.lineTo(x - 30, 230);
      ctx.closePath();
      fs(ctx, '#8a2a1e', '#2a1a10', 2);
      circ(ctx, x, 140, 12);
      fs(ctx, '#e8b64c');
    }
    const fg = ctx.createLinearGradient(0, 440, 0, H);
    fg.addColorStop(0, '#9a6e40');
    fg.addColorStop(1, '#6e4a28');
    ctx.fillStyle = fg;
    ctx.fillRect(0, 440, W, H - 440);
    for (let y = 440; y < H; y += 26) line(ctx, 0, y, W, y, 'rgba(40,25,10,.35)', 2);
    const rnd = U.seeded(3);
    for (let y = 440; y < H; y += 26) for (let x = rnd() * 120; x < W; x += 120 + rnd() * 80) line(ctx, x, y, x, y + 26, 'rgba(40,25,10,.3)', 2);
    ctx.fillStyle = 'rgba(0,0,0,.25)';
    ctx.fillRect(0, 436, W, 8);
  };

  SH.bg_drill = (ctx) => {
    const W = U.W;
    const H = U.H;
    SH.bg_training(ctx);
    const g = ctx.createRadialGradient(W / 2, H * 0.62, 60, W / 2, H * 0.62, 760);
    g.addColorStop(0, 'rgba(255,230,170,.18)');
    g.addColorStop(1, 'rgba(0,0,0,.55)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
  };

  SH.bg_range_fp = (ctx) => {
    const W = U.W;
    const H = U.H;
    const HZ = 300;
    const F = 620;
    const CAM = 1.7;
    const sky = ctx.createLinearGradient(0, 0, 0, HZ);
    sky.addColorStop(0, '#7fb2e0');
    sky.addColorStop(1, '#dfe9e6');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, HZ);
    // far hills and a city wall on the horizon
    ctx.fillStyle = '#9ab48a';
    ctx.beginPath();
    ctx.moveTo(0, HZ);
    for (let x = 0; x <= W; x += 40) ctx.lineTo(x, HZ - 30 - Math.sin(x * 0.006) * 16 - Math.sin(x * 0.017) * 8);
    ctx.lineTo(W, HZ);
    ctx.fill();
    ctx.fillStyle = '#c8b89a';
    ctx.fillRect(0, HZ - 12, W, 12);
    for (let x = 0; x < W; x += 18) ctx.fillRect(x, HZ - 17, 10, 5);
    // ground
    const gr = ctx.createLinearGradient(0, HZ, 0, H);
    gr.addColorStop(0, '#8cae5e');
    gr.addColorStop(1, '#5d8a3a');
    ctx.fillStyle = gr;
    ctx.fillRect(0, HZ, W, H - HZ);
    const sy = (Z) => HZ + (CAM * F) / Z;
    const sx = (X, Z) => 640 + (X * F) / Z;
    // mown lanes converging on the vanishing point
    for (let i = -6; i <= 6; i++) {
      ctx.fillStyle = i % 2 ? 'rgba(255,255,255,.05)' : 'rgba(0,0,0,.04)';
      poly(ctx, [sx(i * 3, 1), sy(1), sx((i + 1) * 3, 1), sy(1), 640, HZ]);
      ctx.fill();
    }
    // distance lines
    for (const Z of [5, 10, 15, 20, 25]) {
      line(ctx, 0, sy(Z), W, sy(Z), 'rgba(255,255,255,.35)', Math.max(1, 6 / Z * 3));
      text(ctx, `${Z}m`, sx(-8.5, Z), sy(Z) - 3, { font: `bold ${Math.round(Math.max(9, 120 / Z))}px "Segoe UI", sans-serif`, color: 'rgba(255,255,255,.7)' });
    }
    // hay-bale wall at the far end (Z 34)
    const wy = sy(34);
    const top = HZ + ((CAM - 1.4) * F) / 34;
    for (let x = -10; x < W; x += 34) {
      rr(ctx, x, top, 32, wy - top, 3);
      fs(ctx, '#d8b45a', '#8a6a2a', 1);
    }
    // fences down both sides
    for (const side of [-1, 1]) {
      for (let Z = 3.5; Z <= 34; Z += 2.5) {
        const x = sx(side * 7.5, Z);
        if (x < -40 || x > W + 40) continue;
        const gy = sy(Z);
        const ty = HZ + ((CAM - 1.2) * F) / Z;
        line(ctx, x, gy, x, ty, '#6a4a2a', Math.max(1.5, 24 / Z));
      }
      for (const h of [0.6, 1.1]) {
        ctx.beginPath();
        for (let Z = 3.5; Z <= 34; Z += 0.5) {
          const x = sx(side * 7.5, Z);
          const y = HZ + ((CAM - h) * F) / Z;
          if (Z === 3.5) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.strokeStyle = '#7a5a32';
        ctx.lineWidth = 3;
        ctx.stroke();
      }
    }
    // the shooting-line ledge in front of you
    const ledge = ctx.createLinearGradient(0, H - 46, 0, H);
    ledge.addColorStop(0, '#8a5a2e');
    ledge.addColorStop(1, '#5a3a1e');
    ctx.fillStyle = ledge;
    ctx.fillRect(0, H - 46, W, 46);
    line(ctx, 0, H - 46, W, H - 46, '#3a2412', 3);
  };

  SH.bg_courtyard = (ctx) => {
    const W = U.W;
    const H = U.H;
    ctx.fillStyle = '#5a4a3a';
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#4a3a2a';
    ctx.fillRect(0, 0, W, 120);
    for (let x = 0; x < W; x += 64) {
      rr(ctx, x + 4, 66, 56, 40, 4);
      fs(ctx, '#6a5a48', 'rgba(0,0,0,.4)', 2);
    }
    ctx.fillStyle = '#3a2a1c';
    ctx.fillRect(0, 70, W, 14);
    const rnd = U.seeded(9);
    for (let y = 130; y < H; y += 40) {
      for (let x = ((y / 40) % 2) * 30; x < W; x += 60) {
        ctx.fillStyle = `rgb(${150 + rnd() * 20},${132 + rnd() * 18},${108 + rnd() * 16})`;
        ctx.fillRect(x + 1, y + 1, 58, 38);
      }
    }
    const g = ctx.createRadialGradient(W / 2, H / 2, 200, W / 2, H / 2, 760);
    g.addColorStop(0, 'rgba(0,0,0,0)');
    g.addColorStop(1, 'rgba(0,0,0,.5)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
  };

  SH.bg_battle = (ctx) => {
    const W = U.W;
    const H = U.H;
    const sky = ctx.createLinearGradient(0, 0, 0, 120);
    sky.addColorStop(0, '#7fb3dc');
    sky.addColorStop(1, '#f0d9a8');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, 120);
    const rnd = U.seeded(21);
    const crowd = ['#c0392b', '#e8d8b0', '#3a6aa0', '#d8a040', '#6a8a3a', '#8a5a9a', '#f0f0e0', '#a0522d'];
    for (let tier = 0; tier < 4; tier++) {
      const y0 = 40 + tier * 88;
      ctx.fillStyle = ['#b9a27a', '#c7b088', '#d4bd94', '#cbb38a'][tier];
      ctx.fillRect(0, y0, W, 88);
      line(ctx, 0, y0, W, y0, 'rgba(70,50,30,.5)', 3);
      for (let row = 0; row < 3; row++) {
        for (let x = 6 + (row % 2) * 7; x < W; x += 14) {
          if (rnd() < 0.12) continue;
          const cy = y0 + 16 + row * 24;
          ctx.fillStyle = crowd[Math.floor(rnd() * crowd.length)];
          ctx.fillRect(x - 5, cy, 10, 14);
          ctx.fillStyle = ['#e0b088', '#c99772', '#8a5a3a', '#f0c8a0'][Math.floor(rnd() * 4)];
          circ(ctx, x, cy - 3, 4.5);
          ctx.fill();
        }
      }
    }
    // imperial box
    rr(ctx, 540, 30, 200, 84, 6);
    fs(ctx, '#8a2a1e', '#3a1a10', 3);
    for (let i = 0; i < 8; i++) {
      ctx.beginPath();
      ctx.arc(552 + i * 25, 30, 12.5, 0, Math.PI);
      fs(ctx, i % 2 ? '#e8b64c' : '#a83a2a');
    }
    // arena wall with banners
    ctx.fillStyle = '#8a7556';
    ctx.fillRect(0, 392, W, 56);
    for (let x = 0; x < W; x += 80) line(ctx, x, 392, x, 448, 'rgba(40,30,20,.4)', 2);
    line(ctx, 0, 392, W, 392, '#4a3a2a', 4);
    for (let x = 60; x < W; x += 200) {
      poly(ctx, [x, 392, x + 50, 392, x + 50, 440, x + 25, 428, x, 440]);
      fs(ctx, (x / 200) % 2 < 1 ? '#a02a2a' : '#2a4a8a', 'rgba(0,0,0,.5)', 1.5);
      circ(ctx, x + 25, 410, 7);
      fs(ctx, '#e8b64c');
    }
    // sand floor
    const sand = ctx.createLinearGradient(0, 448, 0, H);
    sand.addColorStop(0, '#d9bb82');
    sand.addColorStop(1, '#c49a5e');
    ctx.fillStyle = sand;
    ctx.fillRect(0, 448, W, H - 448);
    ctx.fillStyle = 'rgba(0,0,0,.2)';
    ctx.fillRect(0, 448, W, 10);
    for (let i = 0; i < 900; i++) {
      ctx.fillStyle = rnd() < 0.5 ? 'rgba(120,85,40,.25)' : 'rgba(255,240,200,.25)';
      ctx.fillRect(rnd() * W, 452 + rnd() * (H - 452), 2, 2);
    }
    for (let i = 0; i < 8; i++) {
      const y = 480 + i * 30;
      ctx.beginPath();
      ctx.moveTo(0, y);
      for (let x = 0; x <= W; x += 40) ctx.lineTo(x, y + Math.sin(x * 0.01 + i) * 4);
      ctx.strokeStyle = 'rgba(140,100,50,.15)';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  };

  SH.bg_shop = (ctx) => {
    const W = U.W;
    const H = U.H;
    ctx.fillStyle = '#4a3220';
    ctx.fillRect(0, 0, W, H);
    for (let x = 0; x < W; x += 22) line(ctx, x, 0, x, H, 'rgba(0,0,0,.2)', 2);
    const rnd = U.seeded(13);
    for (let y = 80; y < H; y += 130) {
      ctx.fillStyle = '#6a4626';
      ctx.fillRect(0, y, W, 12);
      for (let x = 20; x < W; x += 34) {
        if (rnd() < 0.3) continue;
        const col = ['#c0392b', '#3a72a8', '#6cc26a', '#e8b64c', '#9a6ac0'][Math.floor(rnd() * 5)];
        rr(ctx, x, y - 30, 16, 30, 5);
        fs(ctx, col, 'rgba(0,0,0,.4)', 1.5);
        ctx.fillStyle = '#d8d0bc';
        ctx.fillRect(x + 5, y - 38, 6, 9);
      }
    }
    const g = ctx.createRadialGradient(W / 2, H / 2, 200, W / 2, H / 2, 800);
    g.addColorStop(0, 'rgba(255,200,120,.12)');
    g.addColorStop(1, 'rgba(0,0,0,.6)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
  };

  SH.bg_house = (ctx) => {
    const W = U.W;
    const H = U.H;
    const sky = ctx.createLinearGradient(0, 0, 0, 520);
    sky.addColorStop(0, '#6fa8d8');
    sky.addColorStop(1, '#f2dcae');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, H);
    const sun = ctx.createRadialGradient(150, 110, 10, 150, 110, 120);
    sun.addColorStop(0, 'rgba(255,250,210,1)');
    sun.addColorStop(0.3, 'rgba(255,230,150,.7)');
    sun.addColorStop(1, 'rgba(255,220,150,0)');
    ctx.fillStyle = sun;
    ctx.fillRect(0, 0, 400, 300);
    ctx.fillStyle = '#8fb06a';
    ell(ctx, 200, 560, 520, 140);
    ctx.fill();
    ctx.fillStyle = '#7ea25a';
    ell(ctx, 900, 580, 640, 150);
    ctx.fill();
    const grass = ctx.createLinearGradient(0, 560, 0, H);
    grass.addColorStop(0, '#6e9a48');
    grass.addColorStop(1, '#4f7a34');
    ctx.fillStyle = grass;
    ctx.fillRect(0, 580, W, H - 580);
    ctx.fillStyle = '#d2b483';
    poly(ctx, [400, 600, 460, 600, 560, H, 300, H]);
    ctx.fill();
    const rnd = U.seeded(17);
    for (let i = 0; i < 260; i++) {
      const x = rnd() * W;
      const y = 590 + rnd() * 130;
      line(ctx, x, y, x + 1, y - 6, 'rgba(30,60,15,.3)', 1.5);
    }
    for (let x = 20; x < 360; x += 34) {
      ctx.fillStyle = '#e8dcc0';
      ctx.fillRect(x, 610, 8, 40);
    }
    line(ctx, 20, 622, 360, 622, '#d8ccb0', 5);
    for (let x = 560; x < 780; x += 34) {
      ctx.fillStyle = '#e8dcc0';
      ctx.fillRect(x, 610, 8, 40);
    }
    line(ctx, 560, 622, 780, 622, '#d8ccb0', 5);
  };
})();
