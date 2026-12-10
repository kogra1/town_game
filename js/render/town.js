/* Ironsand: town hub and house scene rendering. Reads state, draws, changes nothing. */
(function () {
  'use strict';
  const G = window.G;
  const U = G.util;
  const A = G.art;
  const { rr, circ, ell, fs, text, poly, line } = A.util;
  const SH = A.shapes;

  function drawFountain(ctx, x, y, t) {
    ell(ctx, x, y + 6, 70, 26);
    fs(ctx, '#9a8a70', '#5a4a30', 3);
    ell(ctx, x, y, 66, 22);
    fs(ctx, '#bcae92', '#5a4a30', 3);
    ell(ctx, x, y + 2, 56, 16);
    fs(ctx, '#4a8ac0');
    ctx.fillStyle = 'rgba(255,255,255,.35)';
    for (let i = 0; i < 6; i++) {
      const a = t * 0.8 + i;
      ell(ctx, x + Math.cos(a) * 36, y + 2 + Math.sin(a) * 9, 8, 2);
      ctx.fill();
    }
    ctx.fillStyle = '#bcae92';
    ctx.fillRect(x - 7, y - 44, 14, 46);
    ell(ctx, x, y - 44, 20, 7);
    fs(ctx, '#bcae92', '#5a4a30', 2);
    for (let i = 0; i < 14; i++) {
      const k = (t * 0.9 + i / 14) % 1;
      const side = i % 2 ? 1 : -1;
      const dx = side * (8 + k * 34) * (0.6 + (i % 3) * 0.2);
      const dy = -44 - 30 * Math.sin(k * Math.PI) + k * 44;
      ctx.fillStyle = `rgba(190,225,255,${0.9 - k * 0.6})`;
      circ(ctx, x + dx, y + dy, 3 - k * 1.5);
      ctx.fill();
    }
  }

  function plate(ctx, x, y, title, sub, hover) {
    ctx.font = 'bold 17px Georgia, serif';
    const w = Math.max(ctx.measureText(title).width + 30, 120);
    const h = hover ? 46 : 30;
    rr(ctx, x - w / 2, y, w, h, 8);
    fs(ctx, hover ? 'rgba(60,40,18,.95)' : 'rgba(35,24,14,.85)', hover ? '#ffd77a' : '#8a6a42', 2);
    text(ctx, title, x, y + 15, { font: 'bold 17px Georgia, serif', color: hover ? '#ffd77a' : '#f3e8d4' });
    if (hover) text(ctx, sub, x, y + 34, { font: '12px "Segoe UI", sans-serif', color: '#d8c8a8' });
  }

  function clouds(ctx, t) {
    ctx.fillStyle = 'rgba(20,40,10,.09)';
    for (let i = 0; i < 4; i++) {
      const x = ((t * 14 + i * 420) % 1700) - 220;
      const y = 120 + i * 150;
      ell(ctx, x, y, 140, 48);
      ctx.fill();
      ell(ctx, x + 90, y + 14, 90, 36);
      ctx.fill();
    }
  }

  function birds(ctx, t) {
    ctx.strokeStyle = 'rgba(40,30,20,.7)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 3; i++) {
      const x = ((t * 40 + i * 70) % 1500) - 100;
      const y = 90 + i * 16 + Math.sin(t * 2 + i) * 6;
      const f = Math.sin(t * 10 + i) * 4;
      ctx.beginPath();
      ctx.moveTo(x - 8, y - f);
      ctx.quadraticCurveTo(x - 3, y - 4, x, y);
      ctx.quadraticCurveTo(x + 3, y - 4, x + 8, y - f);
      ctx.stroke();
    }
  }

  function smoke(ctx, x, y, t, scale) {
    for (let i = 0; i < 5; i++) {
      const k = (t * 0.35 + i / 5) % 1;
      ctx.fillStyle = `rgba(230,230,230,${0.5 * (1 - k)})`;
      circ(ctx, x + Math.sin(k * 6 + i) * 8 * scale + k * 20 * scale, y - k * 70 * scale, (6 + k * 14) * scale);
      ctx.fill();
    }
  }


  /* ================================================================ the Collector */
  /** One glowing shard crystal, centered on (x, y). */
  function crystal(ctx, x, y, s, rot, glow) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot || 0);
    ctx.shadowColor = `rgba(200,150,255,${0.8 * (glow == null ? 1 : glow)})`;
    ctx.shadowBlur = 14 * s;
    poly(ctx, [0, -14 * s, 5 * s, -3 * s, 3.5 * s, 9 * s, -3.5 * s, 9 * s, -5 * s, -3 * s]);
    const g = ctx.createLinearGradient(-5 * s, -14 * s, 5 * s, 9 * s);
    g.addColorStop(0, '#f6eaff');
    g.addColorStop(0.45, '#b886f2');
    g.addColorStop(1, '#5a2c96');
    fs(ctx, g, '#2e1250', 1.2);
    ctx.shadowBlur = 0;
    poly(ctx, [0, -14 * s, 1.5 * s, -3 * s, 0, 8 * s, -2 * s, -3 * s]);
    ctx.fillStyle = 'rgba(255,255,255,.45)';
    ctx.fill();
    ctx.restore();
  }
  A.crystal = crystal;

  /**
   * Old Ossa, the Shard Collector: a hunched, hooded trader leaning on a
   * crystal-topped staff, with a hand cart of glowing shards behind. Feet
   * anchor, facing left. Register a `collector` image to replace it.
   */
  SH.collector = (ctx, o) => {
    const t = o.t || 0;
    const pulse = 0.6 + 0.4 * Math.sin(t * 2.3);
    const breathe = Math.sin(t * 1.6) * 1.2;
    ctx.fillStyle = 'rgba(0,0,0,.25)';
    ell(ctx, 34, 0, 96, 11);
    ctx.fill();

    // hand cart, behind and to the right
    ctx.save();
    ctx.translate(70, 0);
    line(ctx, -40, -46, -70, -30, '#5a3a1e', 5);
    rr(ctx, -40, -70, 96, 44, 5);
    fs(ctx, '#7a5430', '#3a2412', 2.5);
    for (const x of [-16, 8, 32]) line(ctx, x, -68, x, -28, 'rgba(40,20,8,.45)', 2);
    const heap = [[-28, -74, 1.1, -0.3], [-10, -80, 1.4, 0.15], [10, -76, 1.2, -0.1], [30, -82, 1.5, 0.3], [46, -73, 1, 0.5], [0, -86, 1, -0.5], [22, -90, 0.9, 0.2]];
    heap.forEach(([x, y, sc, r], i) => crystal(ctx, x, y, sc, r, 0.5 + 0.5 * Math.sin(t * 2 + i)));
    for (const x of [-22, 38]) {
      circ(ctx, x, -18, 17);
      fs(ctx, '#5a3a1e', '#2a180a', 3);
      circ(ctx, x, -18, 4);
      fs(ctx, '#2a180a');
      for (let k = 0; k < 4; k++) {
        const a = k * Math.PI / 4 + x;
        line(ctx, x + Math.cos(a) * 15, -18 + Math.sin(a) * 15, x - Math.cos(a) * 15, -18 - Math.sin(a) * 15, '#3a2412', 2);
      }
    }
    ctx.restore();

    // staff with a crystal head (held in the forward hand)
    line(ctx, -36, 0, -32, -124, '#6a4a28', 5);
    line(ctx, -36, 0, -32, -124, 'rgba(0,0,0,.35)', 1);
    ctx.globalAlpha = 0.35 * pulse;
    circ(ctx, -32, -136, 22);
    ctx.fillStyle = '#c69cff';
    ctx.fill();
    ctx.globalAlpha = 1;
    crystal(ctx, -32, -134, 1.3, 0, pulse);

    // robe
    ctx.save();
    ctx.translate(0, breathe * 0.4);
    poly(ctx, [-30, 0, 28, 0, 20, -60, 12, -84, -16, -84, -24, -60]);
    const robe = ctx.createLinearGradient(-30, -84, 28, 0);
    robe.addColorStop(0, '#5a3d80');
    robe.addColorStop(1, '#2e1d46');
    fs(ctx, robe, '#1a0f2a', 2.5);
    line(ctx, -2, -80, -6, 0, 'rgba(0,0,0,.25)', 2);
    // rope belt + pouch
    line(ctx, -22, -46, 20, -44, '#c8a46a', 3);
    rr(ctx, 6, -44, 12, 14, 3);
    fs(ctx, '#8a6a3a', '#3a2412', 1.5);
    crystal(ctx, 12, -48, 0.45, 0.2, pulse);
    // hem trim
    poly(ctx, [-30, 0, 28, 0, 27, -6, -29, -6]);
    fs(ctx, '#c8a46a');
    // arm reaching to the staff
    poly(ctx, [-10, -78, -36, -58, -38, -48, -28, -50, -6, -64]);
    fs(ctx, '#4a3270', '#1a0f2a', 2);
    circ(ctx, -34, -54, 6);
    fs(ctx, '#c8a88a', '#5a4030', 1.5);
    // hood, hunched forward
    ctx.beginPath();
    ctx.moveTo(-26, -82);
    ctx.quadraticCurveTo(-30, -118, 2, -118);
    ctx.quadraticCurveTo(22, -116, 18, -84);
    ctx.closePath();
    fs(ctx, '#4a3270', '#1a0f2a', 2.5);
    ell(ctx, -12, -96, 10, 13);
    fs(ctx, '#140a20');
    // eyes and beard
    ctx.fillStyle = `rgba(230,200,255,${0.7 + 0.3 * pulse})`;
    circ(ctx, -17, -99, 1.8);
    ctx.fill();
    circ(ctx, -10, -99, 1.8);
    ctx.fill();
    poly(ctx, [-20, -90, -4, -90, -8, -72, -14, -66, -18, -76]);
    fs(ctx, '#d8d2c8', '#8a8478', 1);
    ctx.restore();
  };

  G.render.town = {
    /** st: { spots, hover, t, house } */
    draw(ctx, st) {
      A.drawBg(ctx, 'bg_town');
      drawFountain(ctx, 640, 470, st.t);
      const sorted = st.spots.slice().sort((a, b) => a.y - b.y);
      for (const s of sorted) {
        const hov = st.hover === s;
        ctx.save();
        if (hov) {
          ctx.shadowColor = 'rgba(255,215,110,.95)';
          ctx.shadowBlur = 26;
        }
        A.draw(ctx, s.art, s.x, s.y - (hov ? 4 : 0), { t: st.t, tier: st.house, variant: s.art === 'house' ? st.house : null, scale: s.scale || 1 });
        ctx.restore();
        if (s.art === 'house') {
          const sm = A.HOUSE_SMOKE[st.house];
          if (sm) smoke(ctx, s.x + sm.x * s.scale, s.y + sm.y * s.scale, st.t, s.scale);
        }
      }
      clouds(ctx, st.t);
      birds(ctx, st.t);
      for (const s of st.spots) plate(ctx, s.x, s.y + 14, s.name, s.sub, st.hover === s);
      rr(ctx, 440, 678, 400, 30, 15);
      fs(ctx, 'rgba(25,17,10,.7)');
      text(ctx, 'Click a building to enter  ·  ~ toggles the debug panel', 640, 693, { font: '14px "Segoe UI", sans-serif', color: '#e8dcc4' });
    },
  };

  G.render.houseScene = {
    /** st: { tier, t, celebrate } */
    draw(ctx, st) {
      A.drawBg(ctx, 'bg_house');
      const x = 420;
      const y = 650;
      const scale = [1.5, 1.4, 1.3, 1.2, 1.15, 1.05][st.tier];
      A.draw(ctx, 'house', x, y, { tier: st.tier, variant: st.tier, t: st.t, scale });
      const sm = A.HOUSE_SMOKE[st.tier];
      if (sm) smoke(ctx, x + sm.x * scale, y + sm.y * scale, st.t, scale);
      birds(ctx, st.t + 3);
      // the gladiator, in their current gear, and the Collector at the gate
      if (st.player) A.draw(ctx, 'player', st.player.x, st.player.y, Object.assign({ t: st.t, scale: 0.95 }, st.player.gear));
      const c = st.collector;
      if (c) {
        ctx.save();
        if (c.hover) {
          ctx.shadowColor = 'rgba(200,150,255,.95)';
          ctx.shadowBlur = 24;
        }
        A.draw(ctx, 'collector', c.x, c.y - (c.hover ? 3 : 0), { t: st.t });
        ctx.restore();
        if (c.shards > 0) {
          const bob = Math.sin(st.t * 3) * 3;
          rr(ctx, c.x - 32, c.y - 176 + bob, 64, 26, 13);
          fs(ctx, 'rgba(40,20,64,.92)', '#b48ae8', 2);
          crystal(ctx, c.x - 15, c.y - 161 + bob, 0.55, 0.3, 1);
          text(ctx, String(c.shards), c.x + 6, c.y - 163 + bob, { font: 'bold 15px "Segoe UI", sans-serif', color: '#f0e2ff' });
        }
        plate(ctx, c.x + 20, c.y + 6, 'The Collector', c.shards > 0 ? 'Trade your shards' : 'Bring shards to trade', c.hover);
      }
      if (st.tier >= 5) {
        for (let i = 0; i < 6; i++) {
          const a = st.t * 1.5 + i;
          ctx.globalAlpha = 0.5 + 0.5 * Math.sin(st.t * 4 + i);
          A.util.star(ctx, x + Math.cos(a) * 200, y - 300 + Math.sin(a * 1.3) * 60, 7, 3, 4, a);
          fs(ctx, '#fff3a0');
          ctx.globalAlpha = 1;
        }
      }
      G.fx.draw(ctx);
      G.fx.drawFlash(ctx);
    },
  };
})();
