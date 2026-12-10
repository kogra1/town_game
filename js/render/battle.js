/* Ironsand: arena battle rendering. Reads the Battle state, draws, changes nothing. */
(function () {
  'use strict';
  const G = window.G;
  const D = G.data;
  const U = G.util;
  const A = G.art;
  const { rr, circ, ell, fs, line, text, star } = A.util;

  const ICON = 58;
  const GAP = 8;

  function wrap(ctx, str, maxW) {
    const words = str.split(' ');
    const lines = [];
    let cur = '';
    for (const w of words) {
      const test = cur ? cur + ' ' + w : w;
      if (ctx.measureText(test).width > maxW && cur) {
        lines.push(cur);
        cur = w;
      } else cur = test;
    }
    if (cur) lines.push(cur);
    return lines;
  }

  function bar(ctx, x, y, w, h, k, color, back) {
    rr(ctx, x, y, w, h, h / 2);
    fs(ctx, back || 'rgba(15,10,6,.85)', 'rgba(0,0,0,.8)', 2);
    if (k > 0) {
      rr(ctx, x + 2, y + 2, Math.max(h - 4, (w - 4) * U.clamp(k, 0, 1)), h - 4, (h - 4) / 2);
      fs(ctx, color);
      ctx.fillStyle = 'rgba(255,255,255,.18)';
      ctx.fillRect(x + 4, y + 3, (w - 8) * U.clamp(k, 0, 1), (h - 6) / 3);
    }
  }

  function cdPie(ctx, x, y, s, k) {
    if (k <= 0) return;
    ctx.save();
    rr(ctx, x, y, s, s, s * 0.18);
    ctx.clip();
    ctx.beginPath();
    ctx.moveTo(x + s / 2, y + s / 2);
    ctx.arc(x + s / 2, y + s / 2, s, -Math.PI / 2, -Math.PI / 2 + U.TAU * k);
    ctx.closePath();
    ctx.fillStyle = 'rgba(0,0,0,.65)';
    ctx.fill();
    ctx.restore();
  }

  function keyBadge(ctx, x, y, label) {
    ctx.font = 'bold 12px "Segoe UI", sans-serif';
    const w = Math.max(18, ctx.measureText(label).width + 8);
    rr(ctx, x - 4, y - 6, w, 18, 5);
    fs(ctx, 'rgba(20,12,6,.9)', '#e8b64c', 1.5);
    text(ctx, label, x - 4 + w / 2, y + 3, { font: 'bold 12px "Segoe UI", sans-serif', color: '#ffd77a' });
  }

  /* ------------------------------------------------------------ entities */
  function drawPlayer(ctx, b, eq) {
    const p = b.player;
    if (p.buffs.ironSkin > 0) {
      ell(ctx, p.x, p.y - 66, 52, 82);
      ctx.globalAlpha = 0.35 + 0.12 * Math.sin(b.time * 8);
      fs(ctx, 'rgba(170,180,200,.45)', '#dde4ee', 3);
      ctx.globalAlpha = 1;
    }
    if (p.buffs.rage > 0) {
      const g = ctx.createRadialGradient(p.x, p.y - 60, 10, p.x, p.y - 60, 90);
      g.addColorStop(0, 'rgba(255,80,30,.35)');
      g.addColorStop(1, 'rgba(255,80,30,0)');
      ctx.fillStyle = g;
      circ(ctx, p.x, p.y - 60, 90);
      ctx.fill();
    }
    A.draw(ctx, 'player', p.x, p.y, {
      t: b.time,
      swing: p.swing,
      shoot: p.shoot,
      flash: p.hurt,
      rot: p.dead ? -1.3 : 0,
      alpha: p.dead ? 0.6 : 1,
      still: p.dead,
      armorTier: eq.armor,
      meleeTier: eq.melee,
      shieldTier: eq.shield,
      rangedTier: eq.ranged,
    });
  }

  function drawEnemy(ctx, b, e) {
    let alpha = 1;
    let rot = 0;
    if (e.dead) {
      rot = 1.3 * U.easeOut(Math.min(1, e.deathT / 0.5));
      alpha = 1 - Math.max(0, (e.deathT - 0.6) / 0.6);
      if (alpha <= 0) return;
    }
    if (e.windup > 0) {
      const k = 1 - e.windup / 1.1;
      ell(ctx, e.x, e.y, 70 * e.scale, 16 * e.scale);
      fs(ctx, `rgba(255,40,30,${0.2 + 0.4 * k})`, '#ff5a4a', 2);
    }
    A.draw(ctx, 'enemy_' + e.type, e.x, e.y, {
      flip: true,
      scale: e.scale,
      t: b.time,
      phase: e.id,
      swing: e.windup > 0 ? 0 : e.swing,
      flash: e.hurt,
      look: e.look,
      alpha,
      rot,
      still: e.dead,
    });
    if (e.windup > 0) {
      const k = 1 - e.windup / 1.1;
      text(ctx, '!', e.x, e.y - 175 * e.scale - k * 10, { font: `bold ${30 + k * 16}px Georgia, serif`, color: '#ff5a4a', stroke: '#000', lw: 5 });
    }
    if (e.stun > 0 && !e.dead) {
      for (let i = 0; i < 3; i++) {
        const a = b.time * 5 + i * 2.09;
        star(ctx, e.x + Math.cos(a) * 22 * e.scale, e.y - 150 * e.scale + Math.sin(a) * 6, 7, 3, 5, a);
        fs(ctx, '#ffe066', '#7a5a10', 1);
      }
    }
  }

  function drawEnemyBar(ctx, e) {
    if (e.boss) return;
    const w = 86;
    const x = e.x - w / 2;
    const y = e.y - 168 * e.scale;
    text(ctx, e.name, e.x, y - 10, { font: 'bold 12px "Segoe UI", sans-serif', color: '#f3e8d4', stroke: '#000', lw: 3 });
    bar(ctx, x, y, w, 11, e.hp / e.maxHp, '#d6452f');
    e.dots.forEach((d, i) => {
      circ(ctx, x + w + 9 + i * 12, y + 5, 5);
      fs(ctx, d.kind === 'poison' ? '#8fd14f' : '#e05050', '#000', 1);
    });
  }

  /* ------------------------------------------------------------ HUD */
  function drawHud(ctx, b, ui) {
    const p = b.player;
    const s = G.save.state;

    // player panel
    rr(ctx, 14, 12, 392, 80, 10);
    fs(ctx, 'rgba(20,13,8,.78)', 'rgba(232,182,76,.55)', 2);
    text(ctx, `GLADIATOR  ·  Lv ${s.level}`, 28, 30, { align: 'left', font: 'bold 15px Georgia, serif', color: '#ffd77a' });
    bar(ctx, 26, 42, 368, 24, p.hp / p.maxHp, p.hp / p.maxHp > 0.3 ? '#4fb04a' : '#d6452f');
    text(ctx, `${Math.ceil(p.hp)} / ${p.maxHp}`, 210, 55, { font: 'bold 14px "Segoe UI", sans-serif', color: '#fff', stroke: '#000', lw: 3 });
    let bx = 28;
    const buff = (label, t, color) => {
      ctx.font = 'bold 12px "Segoe UI", sans-serif';
      const str = t != null ? `${label} ${t.toFixed(1)}s` : label;
      const w = ctx.measureText(str).width + 14;
      rr(ctx, bx, 72, w, 16, 8);
      fs(ctx, color);
      text(ctx, str, bx + w / 2, 80, { font: 'bold 12px "Segoe UI", sans-serif', color: '#fff' });
      bx += w + 6;
    };
    if (p.buffs.ironSkin > 0) buff('Iron Skin', p.buffs.ironSkin, '#5a6676');
    if (p.buffs.rage > 0) buff('Rage', p.buffs.rage, '#b8442a');
    if (p.secondChance) buff('Last Stand ready', null, '#8a7428');
    if (bx === 28) text(ctx, `Mitigation ${U.pct(b.d.mitigation)} · Evasion ${U.pct(b.d.evasion)} · Crit ${U.pct(b.d.critChance)} · Ranged hit ${U.pct(b.d.rangedHit)}`, 28, 81, { align: 'left', font: '12px "Segoe UI", sans-serif', color: '#b9a689' });
    if (b.shards) text(ctx, `◆ ${b.shards}`, 392, 30, { align: 'right', font: 'bold 14px "Segoe UI", sans-serif', color: '#d8b8ff' });

    // title
    const title = b.mode === 'survival' ? `SURVIVAL · WAVE ${b.wave}` : `STAGE ${b.stage}`;
    text(ctx, title, U.W / 2, 30, { font: 'bold 26px Georgia, serif', color: '#ffd77a', stroke: '#000', lw: 5 });
    if (b.mode === 'survival') text(ctx, `Best ${Math.max(s.arena.bestWave, b.wavesCleared)} · Earned ${U.fmt(b.goldEarned)}g`, U.W / 2, 56, { font: 'bold 13px "Segoe UI", sans-serif', color: '#f3e8d4', stroke: '#000', lw: 3 });

    // boss bar
    const boss = b.boss;
    if (boss) {
      const w = 520;
      const x = U.W / 2 - w / 2;
      text(ctx, boss.name, U.W / 2, 82, { font: 'bold 17px Georgia, serif', color: '#ffb0a0', stroke: '#000', lw: 4 });
      bar(ctx, x, 94, w, 18, boss.hp / boss.maxHp, '#c0392b');
      text(ctx, `${Math.ceil(boss.hp)} / ${boss.maxHp}`, U.W / 2, 103, { font: 'bold 12px "Segoe UI", sans-serif', color: '#fff', stroke: '#000', lw: 3 });
    }

    // pause
    const pr = G.render.battle.pauseRect;
    rr(ctx, pr.x, pr.y, pr.w, pr.h, 8);
    fs(ctx, ui && ui.hover && ui.hover.kind === 'pause' ? 'rgba(80,55,30,.95)' : 'rgba(20,13,8,.78)', 'rgba(232,182,76,.55)', 2);
    ctx.fillStyle = '#f3e8d4';
    ctx.fillRect(pr.x + 15, pr.y + 11, 5, 18);
    ctx.fillRect(pr.x + 26, pr.y + 11, 5, 18);

    // skills
    text(ctx, 'SKILLS  1-6', 24, U.H - ICON - 38, { align: 'left', font: 'bold 12px "Segoe UI", sans-serif', color: '#ffd77a', stroke: '#000', lw: 3 });
    b.skills.forEach((sk, i) => {
      const r = G.render.battle.skillRect(i);
      const hov = ui && ui.hover && ui.hover.kind === 'skill' && ui.hover.i === i;
      if (!sk) {
        rr(ctx, r.x, r.y, r.w, r.h, 10);
        ctx.setLineDash([5, 5]);
        fs(ctx, 'rgba(20,13,8,.5)', 'rgba(232,182,76,.35)', 2);
        ctx.setLineDash([]);
      } else {
        const def = D.SKILLS[sk.id];
        A.drawIcon(ctx, def, r.x, r.y, r.w);
        cdPie(ctx, r.x, r.y, r.w, sk.cd / sk.max);
        if (sk.cd > 0) text(ctx, sk.cd >= 10 ? Math.ceil(sk.cd) : sk.cd.toFixed(1), r.x + r.w / 2, r.y + r.h / 2, { font: 'bold 18px "Segoe UI", sans-serif', color: '#fff', stroke: '#000', lw: 4 });
        else if (b.state === 'fight') {
          rr(ctx, r.x - 1, r.y - 1, r.w + 2, r.h + 2, 11);
          ctx.strokeStyle = `rgba(255,215,122,${0.5 + 0.3 * Math.sin(b.time * 5)})`;
          ctx.lineWidth = 2;
          ctx.stroke();
        }
      }
      if (hov) {
        rr(ctx, r.x - 2, r.y - 2, r.w + 4, r.h + 4, 12);
        ctx.strokeStyle = '#fff';
        ctx.lineWidth = 2.5;
        ctx.stroke();
      }
      keyBadge(ctx, r.x + 2, r.y + 2, String(i + 1));
    });

    // consumables
    text(ctx, 'ITEMS  SHIFT + 1-6', U.W - 24, U.H - ICON - 38, { align: 'right', font: 'bold 12px "Segoe UI", sans-serif', color: '#ffd77a', stroke: '#000', lw: 3 });
    D.CONSUMABLE_ORDER.forEach((id, i) => {
      const r = G.render.battle.consRect(i);
      const def = D.CONSUMABLES[id];
      const owned = s.consumables[id];
      const used = b.consUsed[id];
      const usable = owned > 0 && used < D.CONSUMABLE_CAP;
      A.drawIcon(ctx, def, r.x, r.y, r.w, { alpha: usable ? 1 : 0.35 });
      if (ui && ui.hover && ui.hover.kind === 'cons' && ui.hover.i === i) {
        rr(ctx, r.x - 2, r.y - 2, r.w + 4, r.h + 4, 12);
        ctx.strokeStyle = '#fff';
        ctx.lineWidth = 2.5;
        ctx.stroke();
      }
      text(ctx, `×${owned}`, r.x + r.w - 4, r.y + r.h - 9, { align: 'right', font: 'bold 13px "Segoe UI", sans-serif', color: '#fff', stroke: '#000', lw: 3 });
      for (let k = 0; k < D.CONSUMABLE_CAP; k++) {
        circ(ctx, r.x + 9 + k * 13, r.y + r.h + 9, 4);
        fs(ctx, k < D.CONSUMABLE_CAP - used ? '#ffd77a' : 'rgba(255,255,255,.15)', '#000', 1);
      }
      keyBadge(ctx, r.x + 2, r.y + 2, `⇧${i + 1}`);
    });

    if (ui && ui.hover && (ui.hover.kind === 'skill' || ui.hover.kind === 'cons')) tooltip(ctx, b, ui.hover);
  }

  function tooltip(ctx, b, hv) {
    const s = G.save.state;
    let def;
    let rect;
    let extra;
    if (hv.kind === 'skill') {
      const sk = b.skills[hv.i];
      rect = G.render.battle.skillRect(hv.i);
      if (!sk) {
        def = { name: `Empty slot ${hv.i + 1}`, desc: 'Buy skills at the Shop and slot them from the Loadout menu.' };
        extra = '';
      } else {
        def = D.SKILLS[sk.id];
        extra = `Key ${hv.i + 1} · cooldown ${sk.max.toFixed(1)}s`;
      }
    } else {
      const id = D.CONSUMABLE_ORDER[hv.i];
      def = D.CONSUMABLES[id];
      rect = G.render.battle.consRect(hv.i);
      extra = `Shift+${hv.i + 1} · owned ${s.consumables[id]} · used ${b.consUsed[id]}/${D.CONSUMABLE_CAP} this battle`;
    }
    const w = 300;
    ctx.font = '13px "Segoe UI", sans-serif';
    const lines = wrap(ctx, def.desc, w - 24);
    const h = 44 + lines.length * 17 + (extra ? 20 : 0);
    const x = U.clamp(rect.x + rect.w / 2 - w / 2, 10, U.W - w - 10);
    const y = rect.y - h - 22;
    rr(ctx, x, y, w, h, 10);
    fs(ctx, 'rgba(24,16,10,.96)', '#e8b64c', 2);
    text(ctx, def.name, x + 12, y + 20, { align: 'left', font: 'bold 16px Georgia, serif', color: '#ffd77a' });
    lines.forEach((l, i) => text(ctx, l, x + 12, y + 42 + i * 17, { align: 'left', font: '13px "Segoe UI", sans-serif', color: '#f3e8d4' }));
    if (extra) text(ctx, extra, x + 12, y + 46 + lines.length * 17, { align: 'left', font: 'bold 12px "Segoe UI", sans-serif', color: '#b9a689' });
  }

  function drawBanner(ctx, b) {
    let big = null;
    let small = '';
    let color = '#ffd77a';
    if (b.state === 'intro') {
      big = b.mode === 'survival' ? `WAVE ${b.wave}` : `STAGE ${b.stage}`;
      small = b.spec.boss ? `BOSS · ${b.spec.subtitle}` : `${b.enemies.length} ${b.enemies.length === 1 ? 'opponent' : 'opponents'}`;
      if (b.spec.boss) color = '#ff9a80';
    } else if (b.state === 'waveClear') {
      big = `WAVE ${b.wave} CLEARED`;
      small = 'Catch your breath: +15% HP, item limits reset';
    } else if (b.state === 'victory') big = 'VICTORY!';
    else if (b.state === 'defeat') {
      big = b.mode === 'survival' ? 'YOU HAVE FALLEN' : 'DEFEATED';
      color = '#ff7a6a';
    }
    if (!big) return;
    ctx.fillStyle = 'rgba(10,6,3,.45)';
    ctx.fillRect(0, 250, U.W, 130);
    text(ctx, big, U.W / 2, 305, { font: 'bold 64px Georgia, serif', color, stroke: '#000', lw: 8 });
    if (small) text(ctx, small, U.W / 2, 354, { font: 'bold 20px "Segoe UI", sans-serif', color: '#f3e8d4', stroke: '#000', lw: 4 });
  }

  G.render.battle = {
    skillRect: (i) => ({ x: 22 + i * (ICON + GAP), y: U.H - ICON - 26, w: ICON, h: ICON }),
    consRect: (i) => ({ x: U.W - 22 - (6 - i) * (ICON + GAP) + GAP, y: U.H - ICON - 26, w: ICON, h: ICON }),
    pauseRect: { x: U.W - 64, y: 14, w: 46, h: 40 },

    /** ui: { hover: { kind: 'skill'|'cons'|'pause', i } } */
    draw(ctx, b, ui) {
      const eq = G.save.state.gear.equipped;
      ctx.save();
      G.fx.applyShake(ctx);
      A.drawBg(ctx, 'bg_battle');
      const ents = b.enemies.slice();
      ents.push(b.player);
      ents.sort((a, c) => a.y - c.y);
      for (const e of ents) {
        if (e === b.player) drawPlayer(ctx, b, eq);
        else drawEnemy(ctx, b, e);
      }
      for (const pr of b.projectiles) if (pr.delay <= 0) A.draw(ctx, pr.kind, pr.x, pr.y, { rot: pr.angle });
      for (const e of b.enemies) if (!e.dead) drawEnemyBar(ctx, e);
      G.fx.draw(ctx);
      ctx.restore();
      drawHud(ctx, b, ui);
      drawBanner(ctx, b);
      G.fx.drawFlash(ctx);
    },
  };
})();
