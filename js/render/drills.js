/* Ironsand: Training Room drill rendering. Reads drill state, draws, changes nothing. */
(function () {
  'use strict';
  const G = window.G;
  const D = G.data;
  const U = G.util;
  const A = G.art;
  const { rr, circ, ell, fs, line, text, poly } = A.util;

  function ringTimer(ctx, x, y, r, k, color) {
    circ(ctx, x, y, r);
    fs(ctx, 'rgba(20,12,6,.65)');
    ctx.beginPath();
    ctx.arc(x, y, r - 4, -Math.PI / 2, -Math.PI / 2 + U.TAU * U.clamp(k, 0, 1));
    ctx.strokeStyle = color;
    ctx.lineWidth = 7;
    ctx.lineCap = 'round';
    ctx.stroke();
    ctx.lineCap = 'butt';
  }

  function timerColor(k) {
    return k > 0.55 ? '#6cd35a' : k > 0.28 ? '#f2c94c' : '#ff5a4a';
  }

  /** Big arrow glyph pointing in `dir` ('left' | 'right' | 'up' | 'down'). */
  function arrowGlyph(ctx, x, y, dir, s, color) {
    const rot = { right: 0, down: Math.PI / 2, left: Math.PI, up: -Math.PI / 2 }[dir];
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    poly(ctx, [-s * 0.55, -s * 0.2, s * 0.05, -s * 0.2, s * 0.05, -s * 0.5, s * 0.6, 0, s * 0.05, s * 0.5, s * 0.05, s * 0.2, -s * 0.55, s * 0.2]);
    fs(ctx, color, '#2a1d14', 3);
    ctx.restore();
  }

  /* ------------------------------------------------------------ Strength */
  const KEY_HINT = { left: '← / A', right: '→ / D', up: '↑ / W' };
  function drawStrength(ctx, d) {
    A.drawBg(ctx, 'bg_drill');
    const dm = d.dummy;
    A.draw(ctx, 'dummy', dm.x, dm.y, { scale: dm.scale, wobble: dm.wobble, hitDir: dm.hitDir, hitT: dm.hitT });
    for (const dir in d.targets) {
      const p = d.targets[dir];
      if (d.prompt && d.prompt.dir === dir) continue;
      ctx.globalAlpha = 0.18;
      arrowGlyph(ctx, p.x, p.y, dir, 44, '#f3e8d4');
      ctx.globalAlpha = 1;
    }
    if (d.prompt) {
      const p = d.targets[d.prompt.dir];
      const k = d.prompt.t / d.prompt.max;
      const pulse = 1 + Math.sin(d.time * 18) * 0.05;
      ringTimer(ctx, p.x, p.y, 50 * pulse, k, timerColor(k));
      arrowGlyph(ctx, p.x, p.y, d.prompt.dir, 56 * pulse, '#ffd75e');
      text(ctx, KEY_HINT[d.prompt.dir], p.x, p.y + 70, { font: 'bold 18px "Segoe UI", sans-serif', color: '#fff', stroke: '#000', lw: 4 });
    }
    if (d.star) {
      const s = d.star;
      const k = s.t / s.max;
      ringTimer(ctx, s.x, s.y, 44, k, '#ffd75e');
      A.draw(ctx, 'bonusStar', s.x, s.y, { r: 26, spin: d.time * 3 });
      text(ctx, '↓ / S or click', s.x, s.y + 62, { font: 'bold 15px "Segoe UI", sans-serif', color: '#ffe9a0', stroke: '#000', lw: 4 });
    }
  }

  /* ------------------------------------------------------------ Defense */
  function drawDefense(ctx, d) {
    A.drawBg(ctx, 'bg_drill');
    const c = d.c;
    ell(ctx, c.x, c.y + 64, 170, 42);
    fs(ctx, 'rgba(0,0,0,.18)', 'rgba(255,230,180,.2)', 2);
    ctx.setLineDash([8, 10]);
    circ(ctx, c.x, c.y, d.R);
    ctx.strokeStyle = 'rgba(255,230,180,.25)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.setLineDash([]);
    const eq = G.save.state.gear.equipped;
    const behind = Math.sin(d.aim) < -0.2; // shield above the head is drawn behind the body
    const shield = () => A.draw(ctx, 'orbitShield', c.x + Math.cos(d.aim) * d.R, c.y + Math.sin(d.aim) * d.R, { rot: d.aim, R: d.R, half: d.half });
    if (behind) shield();
    A.draw(ctx, 'player', c.x, c.y + 62, { scale: 0.85, flip: Math.cos(d.aim) < 0, t: d.time, armorTier: eq.armor, meleeTier: eq.melee, shieldTier: 0, rangedTier: eq.ranged });
    if (!behind) shield();
    for (const s of d.shots) {
      const alpha = s.state === 'fly' ? 1 : 1 - s.t / 0.7;
      if (s.kind === 'arrow') A.draw(ctx, 'arrow', s.x, s.y, { rot: Math.atan2(s.vy, s.vx), alpha });
      else A.draw(ctx, s.kind === 'heavy' ? 'heavyBall' : 'rock', s.x, s.y, { rot: s.rot, r: s.r, alpha });
    }
  }

  /* ------------------------------------------------------------ Accuracy (first person) */
  const LAUNCH = { x: 760, y: 720 }; // where arrows appear to leave the bow, on screen
  function drawAccuracy(ctx, d, mouse) {
    A.drawBg(ctx, 'bg_range_fp');
    // targets, far to near so nearer ones overlap farther ones
    const list = d.targets.slice().sort((a, b) => b.Z - a.Z);
    for (const t of list) {
      const rise = U.easeOut(Math.min(1, t.age / 0.25));
      let squash = 1;
      let alpha = 1;
      if (t.gone) squash = Math.max(0, 1 - t.fade / 0.4); // tips over backwards
      if (t.hit) alpha = Math.max(0, 1 - t.fade / 0.2);
      if (squash <= 0 || alpha <= 0) continue;
      const lift = (1 - rise) * (t.gy - t.sy + t.sr);
      ctx.globalAlpha = alpha;
      const k = t.sr / (t.R || 0.5); // pixels per metre at this depth
      line(ctx, t.sx, t.gy, t.sx, t.sy + lift, '#6a4a2a', Math.max(2, 0.09 * k));
      ctx.save();
      ctx.translate(t.sx, t.sy + lift + t.sr * (1 - squash));
      ctx.scale(1, squash);
      A.draw(ctx, 'target', 0, 0, { r: t.sr, formation: t.pair, noShadow: true });
      ctx.restore();
      // time left: a thin ring that drains and turns red
      if (!t.hit && !t.gone && rise >= 1) {
        const left = U.clamp(1 - t.age / t.life, 0, 1);
        ctx.beginPath();
        ctx.arc(t.sx, t.sy, t.sr + 6, -Math.PI / 2, -Math.PI / 2 + U.TAU * left);
        ctx.strokeStyle = left > 0.5 ? 'rgba(255,255,255,.75)' : left > 0.25 ? '#f2c94c' : '#ff5a4a';
        ctx.lineWidth = 3;
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    }
    // arrows in flight converge on the point they were aimed at
    const Z0 = 0.6;
    for (const a of d.arrows) {
      const at = (z) => ({ x: a.ax + (LAUNCH.x - a.ax) * (Z0 / z), y: a.ay + (LAUNCH.y - a.ay) * (Z0 / z) });
      const head = at(a.z);
      const tail = at(Math.max(Z0, a.z - 1.6));
      const w = U.clamp(16 / a.z, 1.2, 9);
      line(ctx, tail.x, tail.y, head.x, head.y, '#7a5a32', w);
      circ(ctx, head.x, head.y, w * 0.7);
      fs(ctx, '#d0d4da');
      line(ctx, tail.x, tail.y, tail.x + (tail.x - head.x) * 0.2, tail.y + (tail.y - head.y) * 0.2, '#d84a3a', w * 1.4);
    }
    // the bow in your hands
    const eq = G.save.state.gear.equipped;
    const reload = U.clamp(1 - d.cool / d.constructor.FP.RELOAD, 0, 1);
    const mx = mouse ? mouse.x : 640;
    A.draw(ctx, 'fpBow', 420 + (mx - 640) * 0.04 - d.recoil * 16, 650 + d.recoil * 12, {
      tier: eq.ranged, pull: d.cool > 0 ? U.easeIn(reload) : 1, loaded: d.cool <= 0, t: d.time,
      sleeve: A.ARMOR[eq.armor], rot: (mx - 640) * 0.00012,
    });
    // crosshair with a reload ring
    if (mouse) {
      const ready = d.cool <= 0;
      circ(ctx, mouse.x, mouse.y, 15);
      ctx.strokeStyle = ready ? 'rgba(255,255,255,.95)' : 'rgba(255,255,255,.4)';
      ctx.lineWidth = 2;
      ctx.stroke();
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) line(ctx, mouse.x + dx * 8, mouse.y + dy * 8, mouse.x + dx * 22, mouse.y + dy * 22, ready ? '#fff' : 'rgba(255,255,255,.4)', 2);
      circ(ctx, mouse.x, mouse.y, 2);
      fs(ctx, '#ff5a4a');
      if (!ready) {
        ctx.beginPath();
        ctx.arc(mouse.x, mouse.y, 20, -Math.PI / 2, -Math.PI / 2 + U.TAU * reload);
        ctx.strokeStyle = '#ffd75e';
        ctx.lineWidth = 3;
        ctx.stroke();
      }
    }
    text(ctx, 'Blue-ringed pairs are lined up: hit where they overlap to pierce both.', 1262, 704, { align: 'right', font: '13px "Segoe UI", sans-serif', color: '#f3e8d4', stroke: '#000', lw: 3 });
  }

  /* ------------------------------------------------------------ Agility */
  function drawAgility(ctx, d) {
    A.drawBg(ctx, 'bg_courtyard');
    const a = d.area;
    rr(ctx, a.x, a.y, a.w, a.h, 8);
    ctx.strokeStyle = 'rgba(255,230,180,.35)';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.fillStyle = '#5a3a1e';
    ctx.fillRect(a.x - 20, a.y - 70, a.w + 40, 12);
    ctx.strokeStyle = '#2a1a10';
    ctx.lineWidth = 2;
    ctx.strokeRect(a.x - 20, a.y - 70, a.w + 40, 12);

    // danger zones first, then the objects that cause them
    for (const hz of d.hazards) {
      const k = U.clamp(hz.t / hz.warn, 0, 1);
      const fade = hz.done ? 1 - hz.fade / 0.45 : 1;
      const active = hz.t >= hz.warn;
      ctx.globalAlpha = fade;
      if (hz.type === 'spikes') {
        circ(ctx, hz.x, hz.y, hz.r);
        fs(ctx, `rgba(220,40,30,${active ? 0.4 : 0.14 + 0.16 * k})`, 'rgba(255,80,60,.8)', 2.5);
        if (!active) {
          circ(ctx, hz.x, hz.y, hz.r * k);
          fs(ctx, 'rgba(255,70,50,.3)');
        }
      } else if (hz.type === 'boulder') {
        const h = hz.orient === 'h';
        const rx = h ? a.x : hz.lane - 44;
        const ry = h ? hz.lane - 44 : a.y;
        const rw = h ? a.w : 88;
        const rh = h ? 88 : a.h;
        ctx.fillStyle = `rgba(220,40,30,${active ? 0.22 : 0.12 + 0.14 * k})`;
        ctx.fillRect(rx, ry, rw, rh);
        if (!active) {
          ctx.fillStyle = 'rgba(255,70,50,.25)';
          if (h) ctx.fillRect(hz.dir > 0 ? rx : rx + rw * (1 - k), ry, rw * k, rh);
          else ctx.fillRect(rx, hz.dir > 0 ? ry : ry + rh * (1 - k), rw, rh * k);
          const n = h ? 8 : 5;
          for (let i = 0; i < n; i++) {
            const f = (i + 0.5) / n;
            const dir = h ? (hz.dir > 0 ? 'right' : 'left') : hz.dir > 0 ? 'down' : 'up';
            arrowGlyph(ctx, h ? rx + rw * f : hz.lane, h ? hz.lane : ry + rh * f, dir, 26, 'rgba(255,120,100,.55)');
          }
        }
      } else if (hz.type === 'pendulum') {
        const p0 = Math.PI / 2 - hz.a0;
        const p1 = Math.PI / 2 - hz.a1;
        ctx.beginPath();
        ctx.arc(hz.ax, hz.ay, hz.L, Math.min(p0, p1), Math.max(p0, p1));
        ctx.strokeStyle = `rgba(220,40,30,${active ? 0.2 : 0.12 + 0.14 * k})`;
        ctx.lineWidth = hz.br * 2.2;
        ctx.stroke();
        if (!active) {
          ctx.beginPath();
          ctx.arc(hz.ax, hz.ay, hz.L, p0, p0 + (p1 - p0) * k, p1 < p0);
          ctx.strokeStyle = 'rgba(255,70,50,.3)';
          ctx.stroke();
        }
      }
      ctx.globalAlpha = 1;
    }

    for (const hz of d.hazards) {
      const fade = hz.done ? 1 - hz.fade / 0.45 : 1;
      const active = hz.t >= hz.warn;
      if (hz.type === 'spikes' && active) {
        A.draw(ctx, 'spikes', hz.x, hz.y + 10, { r: hz.r, up: Math.min(1, (hz.t - hz.warn) / 0.08), alpha: fade });
      } else if (hz.type === 'boulder' && active && !hz.done) {
        A.draw(ctx, 'boulder', hz.bx, hz.by, { r: hz.br, roll: hz.roll });
      } else if (hz.type === 'pendulum') {
        const ang = active ? hz.ang : hz.a0;
        const bx = hz.ax + Math.sin(ang) * hz.L;
        const by = hz.ay + Math.cos(ang) * hz.L;
        ctx.globalAlpha = active ? fade : 0.35 + 0.3 * U.clamp(hz.t / hz.warn, 0, 1);
        line(ctx, hz.ax, hz.ay, bx, by, '#6a6a70', 4);
        circ(ctx, hz.ax, hz.ay, 7);
        fs(ctx, '#3a3a40', '#1a1a1a', 2);
        A.draw(ctx, 'pendulumBlade', bx, by, { r: hz.br, rot: Math.atan2(by - hz.ay, bx - hz.ax) });
        ctx.globalAlpha = 1;
      }
    }

    const p = d.p;
    const eq = G.save.state.gear.equipped;
    const blink = p.inv > 0 && Math.floor(p.inv * 12) % 2 === 0;
    circ(ctx, p.x, p.y, p.r);
    fs(ctx, 'rgba(255,255,255,.12)', 'rgba(255,255,255,.4)', 1.5);
    A.draw(ctx, 'player', p.x, p.y + 16, { scale: 0.5, flip: p.face < 0, t: p.moving ? d.time * 3 : d.time, alpha: blink ? 0.35 : 1, armorTier: eq.armor, meleeTier: eq.melee, shieldTier: eq.shield, rangedTier: eq.ranged });
  }

  /* ------------------------------------------------------------ Luck (strike on command) */
  function skullGlyph(ctx, x, y, s, color) {
    ctx.fillStyle = color;
    circ(ctx, x, y - s * 0.1, s * 0.5);
    ctx.fill();
    rr(ctx, x - s * 0.28, y + s * 0.2, s * 0.56, s * 0.3, s * 0.08);
    ctx.fill();
    ctx.fillStyle = '#1a0f20';
    circ(ctx, x - s * 0.2, y - s * 0.08, s * 0.13);
    ctx.fill();
    circ(ctx, x + s * 0.2, y - s * 0.08, s * 0.13);
    ctx.fill();
    poly(ctx, [x, y + s * 0.06, x - s * 0.07, y + s * 0.18, x + s * 0.07, y + s * 0.18]);
    ctx.fill();
    for (const dx of [-0.14, 0, 0.14]) line(ctx, x + dx * s, y + s * 0.26, x + dx * s, y + s * 0.46, '#1a0f20', 2);
  }

  function drawLuck(ctx, d) {
    A.drawBg(ctx, 'bg_drill');
    const sg = d.sign;
    const s = d.sig;
    // the signboard hangs from the rafters
    const sway = Math.sin(d.time * 1.6) * 2;
    line(ctx, sg.x - 70, 78, sg.x - 70 + sway, sg.y - 72, '#6a6a70', 3);
    line(ctx, sg.x + 70, 78, sg.x + 70 + sway, sg.y - 72, '#6a6a70', 3);
    ctx.save();
    ctx.translate(sg.x + sway, sg.y);
    rr(ctx, -100, -76, 200, 150, 12);
    fs(ctx, '#7a5230', '#2a1a10', 4);
    rr(ctx, -86, -62, 172, 122, 8);
    let face = '#e9dcc0';
    if (s && s.kind === 'skull') face = '#2a1830';
    else if (s && s.kind === 'gold') face = '#ffe08a';
    else if (s) face = '#fff1dc';
    fs(ctx, face, 'rgba(0,0,0,.3)', 2);
    if (!s) {
      text(ctx, 'READY', 0, 0, { font: 'bold 26px Georgia, serif', color: 'rgba(80,55,30,.45)' });
    } else {
      const pop = 1 + Math.max(0, 0.25 - s.age) * 1.6;
      ctx.save();
      ctx.scale(pop, pop);
      if (s.kind === 'skull') skullGlyph(ctx, 0, -2, 92, '#e8e0f0');
      else {
        if (s.kind === 'gold') {
          for (let i = 0; i < 8; i++) {
            const a = d.time * 2 + (i * Math.PI) / 4;
            A.util.star(ctx, Math.cos(a) * 66, Math.sin(a) * 46, 6, 2.5, 4, a);
            fs(ctx, '#fff8c0');
          }
        }
        text(ctx, '!', 0, 4, { font: 'bold 112px Georgia, serif', color: s.kind === 'gold' ? '#d08a10' : '#d6452f', stroke: '#2a1a10', lw: 6 });
      }
      ctx.restore();
      // time left to act (or to hold out, for a skull)
      const left = U.clamp(1 - s.age / s.life, 0, 1);
      rr(ctx, -86, 64, 172 * left, 8, 4);
      fs(ctx, s.kind === 'skull' ? '#b073e0' : left > 0.4 ? '#6cd35a' : '#ff5a4a');
    }
    ctx.restore();
    if (s && s.kind === 'skull') text(ctx, 'HOLD!', sg.x, sg.y + 104, { font: 'bold 22px "Segoe UI", sans-serif', color: '#d8b8ff', stroke: '#000', lw: 4 });
    else if (s) text(ctx, 'STRIKE!', sg.x, sg.y + 104, { font: 'bold 22px "Segoe UI", sans-serif', color: '#ffd77a', stroke: '#000', lw: 4 });

    const dm = d.dummy;
    const shake = Math.sin(d.time * 70) * 7 * dm.shake;
    A.draw(ctx, 'dummy', dm.x + shake, dm.y, { scale: dm.scale });
    const eq = G.save.state.gear.equipped;
    const h = d.hero;
    A.draw(ctx, 'player', h.x, h.y, { scale: 1.55, t: d.time, swing: h.swing, armorTier: eq.armor, meleeTier: eq.melee, shieldTier: eq.shield, rangedTier: eq.ranged });
    if (d.lastRt != null) text(ctx, `last reaction ${d.lastRt.toFixed(2)}s`, 1262, 704, { align: 'right', font: '13px "Segoe UI", sans-serif', color: '#e8dcc4', stroke: '#000', lw: 3 });
  }

  const DRAW = { str: drawStrength, def: drawDefense, acc: drawAccuracy, agi: drawAgility, crit: drawLuck };

  /* ------------------------------------------------------------ HUD */
  function paceColor(k) {
    return k < 0.4 ? '#6cd35a' : k < 0.75 ? '#f2c94c' : '#ff7a3a';
  }

  function hud(ctx, d) {
    const W = U.W;
    const g = ctx.createLinearGradient(0, 0, 0, 78);
    g.addColorStop(0, 'rgba(20,13,8,.92)');
    g.addColorStop(1, 'rgba(20,13,8,.6)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, 78);
    line(ctx, 0, 78, W, 78, 'rgba(232,182,76,.5)', 2);

    text(ctx, d.station.name.toUpperCase(), 24, 26, { align: 'left', font: 'bold 20px Georgia, serif', color: '#ffd77a' });
    const m = G.save.state.mastery;
    const trains = d.station.trains.map((id) => `${D.TSKILL[id].name} Lv ${m[id].level}`).join(' & ');
    text(ctx, `Trains ${trains}  ·  XP ×${d.mult.toFixed(2)}`, 24, 52, { align: 'left', font: '13px "Segoe UI", sans-serif', color: '#b9a689' });

    // pace: rises with the combo, drops back on a strike
    const bx = 440;
    const bw = 400;
    const k = d.pace;
    rr(ctx, bx, 14, bw, 22, 11);
    fs(ctx, '#120c08', '#5e4730', 2);
    if (k > 0) {
      rr(ctx, bx + 3, 17, Math.max(16, (bw - 6) * k), 16, 8);
      fs(ctx, paceColor(k));
    }
    text(ctx, k >= 1 ? 'PACE  MAX' : `PACE  ${Math.round(k * 100)}%`, bx + bw / 2, 25, { font: 'bold 13px "Segoe UI", sans-serif', color: '#fff', stroke: '#000', lw: 3 });

    // combo
    const mult = d.comboMult;
    const hot = Math.min(1, (mult - 1) / (D.COMBO_MAX - 1));
    const col = `rgb(255,${Math.round(230 - 140 * hot)},${Math.round(140 - 110 * hot)})`;
    text(ctx, `COMBO ×${mult.toFixed(2)}`, bx + bw / 2 - 8, 56, { align: 'right', font: `bold ${18 + Math.round(hot * 6)}px "Segoe UI", sans-serif`, color: col, stroke: '#000', lw: 4 });
    text(ctx, `streak ${d.streak}`, bx + bw / 2 + 8, 57, { align: 'left', font: '14px "Segoe UI", sans-serif', color: '#d8c8a8' });

    // strikes
    text(ctx, 'STRIKES', 905, 26, { font: 'bold 12px "Segoe UI", sans-serif', color: '#b9a689' });
    for (let i = 0; i < d.maxMisses; i++) {
      const x = 880 + i * 26;
      const used = i < d.misses;
      circ(ctx, x, 52, 10);
      fs(ctx, used ? '#c0392b' : 'rgba(255,255,255,.08)', used ? '#ff8a70' : '#5e4730', 2);
      if (used) {
        line(ctx, x - 5, 47, x + 5, 57, '#fff', 2.5);
        line(ctx, x + 5, 47, x - 5, 57, '#fff', 2.5);
      }
    }
    text(ctx, `+${U.fmt(Math.round(d.xp))} XP`, W - 24, 34, { align: 'right', font: 'bold 26px "Segoe UI", sans-serif', color: '#8fd0ff', stroke: '#000', lw: 4 });
    text(ctx, `${d.shards ? `◆ ${d.shards} shard${d.shards > 1 ? 's' : ''}  ·  ` : ''}Esc to pause`, W - 24, 60, { align: 'right', font: '12px "Segoe UI", sans-serif', color: d.shards ? '#c8a8ff' : '#8a7a64' });
  }

  function countdown(ctx, d) {
    ctx.fillStyle = 'rgba(10,6,3,.6)';
    ctx.fillRect(0, 79, U.W, U.H - 79);
    const n = Math.max(1, Math.ceil(d.countdown / 0.84));
    const frac = (d.countdown / 0.84) % 1;
    text(ctx, String(n), U.W / 2, 290, { font: `bold ${Math.round(110 + frac * 40)}px Georgia, serif`, color: '#ffd77a', stroke: '#000', lw: 8 });
    text(ctx, d.station.blurb, U.W / 2, 410, { font: '20px "Segoe UI", sans-serif', color: '#f3e8d4', stroke: '#000', lw: 4 });
    text(ctx, d.station.controls, U.W / 2, 446, { font: 'bold 17px "Segoe UI", sans-serif', color: '#ffd77a', stroke: '#000', lw: 4 });
    text(ctx, `No time limit: ${D.DRILL_MISSES} strikes and the run ends. The pace rises with your combo and resets on a strike.`, U.W / 2, 490, { font: '15px "Segoe UI", sans-serif', color: '#d8c8a8', stroke: '#000', lw: 3 });
    const names = d.station.trains.map((id) => D.TSKILL[id].name).join(' and ');
    text(ctx, `Trains ${names}, and every point of XP also counts toward your overall level.`, U.W / 2, 518, { font: '15px "Segoe UI", sans-serif', color: '#d8c8a8', stroke: '#000', lw: 3 });
  }

  G.render.drill = {
    draw(ctx, d, mouse) {
      ctx.save();
      G.fx.applyShake(ctx);
      DRAW[d.id](ctx, d, mouse);
      G.fx.draw(ctx);
      ctx.restore();
      hud(ctx, d);
      if (d.phase === 'countdown') countdown(ctx, d);
      G.fx.drawFlash(ctx);
    },
  };
})();
