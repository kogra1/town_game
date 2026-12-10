/* Ironsand: Training Room menu and the drill scene that runs a minigame. */
(function () {
  'use strict';
  const G = window.G;
  const D = G.data;
  const U = G.util;
  const h = U.h;
  const S = () => G.save.state;

  /* ================================================================ Training Room menu */
  G.scenes.training = {
    label: 'Training Room',
    busy: false,

    enter() {
      G.main.setCursor('default');
      this.render();
      this.off = G.bus.on('change', () => this.render());
    },
    exit() {
      if (this.off) this.off();
    },
    update() {},
    draw(ctx) {
      G.art.drawBg(ctx, 'bg_training');
    },

    render() {
      const s = S();
      const house = G.prog.houseMult();
      const cards = D.STATIONS.map((st) => {
        const tier = s.training[st.id];
        const maxed = tier >= D.STATION_MAX_TIER;
        const cost = maxed ? 0 : D.stationCost(tier);
        const skills = st.trains.map((id) => {
          const m = s.mastery[id];
          const need = D.skillXpToNext(m.level);
          return h('div', { class: 'sc-skill', title: D.TSKILL[id].desc },
            h('div', { class: 'row' }, h('b', null, D.TSKILL[id].name), h('div', { class: 'spacer' }), h('span', null, `Lv ${m.level}`)),
            h('div', { class: 'mini-bar' }, h('i', { style: `width:${U.clamp((m.xp / need) * 100, 0, 100)}%` })));
        });
        return h('div', { class: 'station-card', style: `--accent:${st.color}` },
          h('div', { class: 'sc-icon' }, st.icon),
          h('h3', null, st.name),
          h('p', { class: 'sc-blurb' }, st.blurb),
          h('div', { class: 'sc-skills' }, h('div', { class: 'sc-label' }, 'Trains'), skills),
          h('p', { class: 'sc-controls' }, h('b', null, 'Controls: '), st.controls),
          h('div', { class: 'sc-tier' }, D.STATION_TIERS[tier], h('span', null, `  tier ${tier}/${D.STATION_MAX_TIER}`)),
          h('div', { class: 'pips' }, Array.from({ length: D.STATION_MAX_TIER }, (_, i) => h('span', { class: 'pip' + (i < tier ? ' on' : '') }))),
          h('div', { class: 'sc-mult' }, `XP ×${D.stationMult(tier).toFixed(2)} station · ×${house.toFixed(1)} house`),
          h('div', { class: 'sc-best' }, `Best run: ${U.fmt(s.trainingBest[st.id])} XP`),
          h('button', {
            class: 'btn btn-gold',
            disabled: maxed || s.gold < cost,
            title: maxed ? '' : `Next: ${D.STATION_TIERS[tier + 1]} (XP ×${D.stationMult(tier + 1).toFixed(2)})`,
            onclick: () => G.ui.report(G.prog.upgradeStation(st.id)),
          }, maxed ? 'Fully upgraded' : `Upgrade · ${U.fmt(cost)}g`),
          h('button', { class: 'btn btn-primary', onclick: () => { G.sfx.play('click'); G.main.go('drill', { station: st.id }); } }, '▶  Start drill'));
      });
      G.ui.setOverlay(h('div', { class: 'panel panel-training' },
        h('div', { class: 'panel-head' },
          h('h1', null, 'Training Room'),
          h('p', null,
            `Drills have no time limit: a run ends after ${D.DRILL_MISSES} strikes. Every success in a row raises your combo (up to ×${D.COMBO_MAX}) and slowly speeds the drill up; a strike resets both. `,
            'XP from a drill raises the skill it trains and your overall level. Long streaks can turn up shards for the Collector at your house.')),
        h('div', { class: 'station-grid' }, cards)));
    },
  };

  /* ================================================================ Drill (a running minigame) */
  G.scenes.drill = {
    label: 'Training',
    busy: true,

    enter(params) {
      this.station = params.station;
      this.drill = new G.drills[this.station]();
      this.label = 'Training · ' + this.drill.station.name;
      this.done = false;
      this.endT = 0;
      this.lastCount = 0;
      G.fx.clear();
      G.main.setCursor(this.station === 'acc' ? 'none' : 'default');
      const m = G.input.mouse;
      this.drill.mouseMove(m.x, m.y);
      // carry over keys already held (e.g. agility movement) so they don't stick
      for (const k in G.input.keys) if (G.input.keys[k]) this.drill.keyDown(k);
    },
    exit() {
      G.main.setCursor('default');
    },

    update(dt) {
      if (G.ui.modal.isOpen()) return; // paused
      const d = this.drill;
      d.update(dt);
      if (d.phase === 'countdown') {
        const n = Math.ceil(d.countdown / 0.84);
        if (n !== this.lastCount) {
          this.lastCount = n;
          G.sfx.play('count');
        }
      }
      this.drain();
      G.fx.update(dt);
      if (d.phase === 'done' && !this.done) {
        this.endT += dt;
        if (this.endT > 0.9) {
          this.done = true;
          this.showResults();
        }
      }
    },

    drain() {
      const fx = G.fx;
      for (const ev of this.drill.events) {
        switch (ev.type) {
          case 'success':
            fx.text(ev.x, ev.y - 10, `+${Math.max(1, Math.round(ev.xp))} XP`, { color: '#8fd0ff', size: 20 });
            if (ev.label) fx.text(ev.x, ev.y - 42, ev.label, { color: '#ffd77a', size: 24, dur: 1.1 });
            fx.burst(ev.x, ev.y, '#ffd75e', 10, 240);
            G.sfx.play('success', { pitch: 1 + Math.min(ev.streak, 25) * 0.03 });
            if (ev.streak > 0 && ev.streak % 10 === 0) {
              fx.text(U.W / 2, 140, `${ev.streak} STREAK!`, { color: '#ff9a50', size: 40, dur: 1.2, vy: -20 });
              fx.ring(U.W / 2, 140, '#ffd75e', 20, 160, 0.5, 5);
            }
            break;
          case 'miss':
            fx.text(ev.x, ev.y, ev.label || 'Miss!', { color: '#ff5a4a', size: 28, dur: 1.1 });
            fx.text(ev.x, ev.y + 30, `Strike ${ev.misses}`, { color: '#ffb0a0', size: 16, dur: 1.1 });
            fx.burst(ev.x, ev.y, '#ff5a4a', 8, 200);
            fx.shake(7);
            fx.flash('#c0392b', 0.18);
            G.sfx.play('miss');
            break;
          case 'break':
            fx.text(ev.x, ev.y, ev.label, { color: '#d8c8a8', size: 22, dur: 0.9 });
            if (ev.had >= 5) fx.text(ev.x, ev.y + 26, 'combo lost', { color: '#a8988a', size: 14, dur: 0.9 });
            G.sfx.play('error');
            break;
          case 'whiff':
            fx.burst(ev.x, ev.y, '#c8b890', 6, 90);
            break;
          case 'shard':
            fx.text(ev.x, ev.y - 70, '+1 Shard!', { color: '#d8b8ff', size: 24, dur: 1.4, vy: -30 });
            fx.burst(ev.x, ev.y, '#c8a8ff', 16, 260);
            fx.ring(ev.x, ev.y, '#e8d8ff', 10, 70, 0.4, 4);
            G.sfx.play('shard');
            break;
          case 'signal':
            G.sfx.play(ev.kind === 'skull' ? 'skull' : ev.kind === 'gold' ? 'sparkle' : 'tick');
            break;
          case 'curse':
            fx.burst(ev.x, ev.y, '#8a4ab8', 22, 220, { gravity: -80 });
            fx.ring(ev.x, ev.y, '#b073e0', 10, 90, 0.45, 5);
            break;
          case 'go':
            fx.text(U.W / 2, U.H / 2, 'GO!', { color: '#ffd77a', size: 96, dur: 0.8, vy: -30 });
            G.sfx.play('go');
            break;
          case 'end':
            fx.text(U.W / 2, U.H / 2, ev.reason === 'misses' ? 'THREE STRIKES!' : 'DRILL ENDED', { color: ev.reason === 'misses' ? '#ff7a6a' : '#ffd77a', size: 72, dur: 1.2, vy: -20 });
            G.sfx.play(ev.reason === 'misses' ? 'defeat' : 'victory');
            break;
          case 'block':
            fx.ring(ev.x, ev.y, ev.heavy ? '#ffd75e' : '#fff', 6, 40, 0.3, 3);
            G.sfx.play('block');
            break;
          case 'pop':
            fx.burst(ev.x, ev.y, '#f4ead0', 14, 260);
            fx.burst(ev.x, ev.y, '#c0392b', 8, 200);
            fx.ring(ev.x, ev.y, ev.hits > 1 ? '#8fd0ff' : '#fff', ev.r * 0.5, ev.r * 1.8, 0.35, 4);
            G.sfx.play('hit');
            break;
          case 'crit':
            fx.burst(ev.x, ev.y, ev.golden ? '#ffd75e' : '#ff7a50', ev.fast ? 22 : 14, 300);
            fx.ring(ev.x, ev.y, ev.golden ? '#ffd75e' : '#fff', 8, ev.fast ? 80 : 55, 0.3, 4);
            fx.text(ev.x + 90, ev.y + 40, `${ev.rt.toFixed(2)}s`, { color: ev.fast ? '#ffd77a' : '#e8dcc4', size: 16, dur: 0.8 });
            if (ev.fast || ev.golden) fx.shake(5);
            G.sfx.play(ev.golden ? 'star' : ev.fast ? 'crit' : 'punch');
            break;
          case 'shift':
            fx.ring(ev.x, ev.y, 'rgba(255,255,255,.6)', 30, 6, 0.25, 2);
            break;
          case 'sfx':
            G.sfx.play(ev.id);
            break;
        }
      }
      this.drill.events.length = 0;
    },

    draw(ctx) {
      G.render.drill.draw(ctx, this.drill, G.input.mouse);
    },

    onKeyDown(e) {
      if (e.code === 'Escape') return this.requestPause();
      this.drill.keyDown(e.code);
    },
    onKeyUp(e) {
      this.drill.keyUp(e.code);
    },
    onMouseMove(x, y) {
      this.drill.mouseMove(x, y);
    },
    onMouseDown(x, y, btn) {
      this.drill.mouseDown(x, y, btn);
    },
    onBlur() {
      if (this.drill.phase === 'play' && !G.ui.modal.isOpen()) this.requestPause();
    },

    requestPause() {
      if (this.done || G.ui.modal.isOpen()) return;
      const d = this.drill;
      G.ui.modal.open({
        id: 'pause',
        title: 'Drill paused',
        body: h('p', null, `${d.station.name}: ${U.fmt(Math.round(d.xp))} XP${d.shards ? ` and ${d.shards} shard${d.shards > 1 ? 's' : ''}` : ''} earned so far, ${d.misses} of ${d.maxMisses} strikes taken. Ending now keeps everything.`),
        buttons: [
          { label: 'End drill', cls: 'btn-danger', onClick: () => d.phase !== 'done' && d.end('quit') },
          { label: 'Resume', cls: 'btn-primary' },
        ],
      });
    },

    debugWin() {
      const d = this.drill;
      if (d.phase === 'done') return;
      d.phase = 'play';
      for (let i = 0; i < 20; i++) d.success(U.W / 2, U.H / 2, 1);
      d.end('quit');
    },

    showResults() {
      const d = this.drill;
      const s = S();
      const xp = Math.round(d.xp);
      const before = s.level;
      const res = G.prog.addXp(xp);
      const gains = d.station.trains.map((id) => G.prog.addSkillXp(id, xp));
      if (d.shards) G.prog.addShards(d.shards);
      const best = G.prog.recordDrill(this.station, xp);
      const secs = Math.floor(d.elapsed);
      const title = d.endReason === 'misses' ? 'Three strikes: drill over' : 'Drill ended';
      const body = h('div', null,
        h('div', { class: 'result-hero' },
          h('div', { class: 'big' }, `+${U.fmt(xp)} XP`),
          h('div', { class: 'sub' }, `${d.station.name} · station ×${G.prog.stationMult(this.station).toFixed(2)} · house ×${G.prog.houseMult().toFixed(1)}`)),
        h('div', { class: 'skill-gains' }, gains.map((g) => {
          const t = D.TSKILL[g.id];
          return h('div', { class: 'skill-gain' + (g.levels ? ' up' : ''), style: `--c:${t.color}` },
            h('b', null, t.name),
            h('span', null, `+${U.fmt(g.amount)} skill XP`),
            h('div', { class: 'spacer' }),
            g.levels ? h('span', { class: 'lvup' }, `Lv ${g.from} → ${g.level}`) : h('span', { class: 'muted' }, `Lv ${g.level}`));
        })),
        h('div', { class: 'result-grid' },
          h('div', null, h('b', null, d.successes), h('span', null, 'successes')),
          h('div', null, h('b', null, d.bestStreak), h('span', null, `best streak (×${D.comboMult(d.bestStreak).toFixed(2)})`)),
          h('div', null, h('b', null, `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}`), h('span', null, 'run time'))),
        d.shards ? h('div', { class: 'callout shard' }, `◆ ${d.shards} shard${d.shards > 1 ? 's' : ''} found! Trade them to the Collector at your house.`) : null,
        best && xp > 0 ? h('div', { class: 'callout' }, '🏆 New personal best for this drill!') : null,
        res.levels
          ? h('div', { class: 'callout lvl' }, `⬆ Level up! ${before} → ${s.level}. You have ${s.statPoints} attribute points to spend in the Stats window.`)
          : h('div', { class: 'muted', style: 'margin-top:8px' }, `Level ${s.level}: ${U.fmt(s.xp)} / ${U.fmt(G.prog.xpNeeded())} XP to the next level.`));
      const buttons = [
        { label: 'Training Room', onClick: () => G.main.go('training') },
        { label: '↻ Train again', cls: 'btn-primary', onClick: () => G.main.go('drill', { station: this.station }) },
      ];
      if (res.levels) buttons.unshift({ label: 'Spend points', cls: 'btn-gold', onClick: () => { G.main.go('training'); G.ui.stats.open(); } });
      G.ui.modal.open({ id: 'drillResult', title, body, closable: false, buttons });
    },
  };
})();
