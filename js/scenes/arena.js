/* Ironsand: Arena menu (stage select, Survival) and the battle scene. */
(function () {
  'use strict';
  const G = window.G;
  const D = G.data;
  const U = G.util;
  const h = U.h;
  const S = () => G.save.state;

  function loadoutStrip() {
    const s = S();
    const skills = h('div', { class: 'mini-icons' }, s.skills.slots.map((id, i) =>
      id ? h('span', { class: 'mini-slot' }, G.ui.icon(D.SKILLS[id], 40), h('span', { class: 'k' }, i + 1)) : h('span', { class: 'mini-empty' })));
    const items = h('div', { class: 'mini-icons' }, D.CONSUMABLE_ORDER.map((id, i) => {
      const el = h('span', { class: 'mini-slot', style: s.consumables[id] ? '' : 'opacity:.35' }, G.ui.icon(D.CONSUMABLES[id], 40), h('span', { class: 'k' }, '⇧' + (i + 1)), h('span', { class: 'n' }, s.consumables[id]));
      return el;
    }));
    return h('div', { style: 'display:flex;gap:18px;flex-wrap:wrap' },
      h('div', null, h('div', { class: 'muted', style: 'font-size:12px;margin-bottom:4px' }, 'Skills (keys 1–6)'), skills),
      h('div', null, h('div', { class: 'muted', style: 'font-size:12px;margin-bottom:4px' }, 'Items (Shift + 1–6, max 4 each)'), items));
  }

  /* ================================================================ Arena menu */
  G.scenes.arena = {
    label: 'Arena',
    busy: false,

    enter(params) {
      const s = S();
      this.sel = (params && params.stage) || Math.min(s.arena.cleared + 1, D.STAGE_COUNT);
      G.main.setCursor('default');
      this.render();
      this.off = G.bus.on('change', () => this.render());
    },
    exit() {
      if (this.off) this.off();
    },
    update() {},
    draw(ctx) {
      G.art.drawBg(ctx, 'bg_battle');
      ctx.fillStyle = 'rgba(10,6,3,.5)';
      ctx.fillRect(0, 0, U.W, U.H);
    },

    render() {
      const s = S();
      const maxOpen = Math.min(s.arena.cleared + 1, D.STAGE_COUNT);
      if (this.sel > maxOpen) this.sel = maxOpen;
      const grid = h('div', { class: 'stage-grid' }, Array.from({ length: D.STAGE_COUNT }, (_, i) => {
        const n = i + 1;
        const cleared = n <= s.arena.cleared;
        const locked = n > maxOpen;
        const boss = D.isBossStage(n);
        const cls = ['stage-btn', cleared ? 'cleared' : '', !cleared && !locked ? 'next' : '', boss ? 'boss' : '', this.sel === n ? 'sel' : ''].join(' ');
        return h('button', {
          class: cls,
          disabled: locked,
          onclick: () => {
            this.sel = n;
            G.sfx.play('click');
            this.render();
          },
        }, n, h('small', null, boss ? (cleared ? '✓ BOSS' : 'BOSS') : cleared ? '✓ CLEARED' : locked ? 'LOCKED' : 'NEXT'));
      }));

      const unlocked = s.arena.cleared >= D.STAGE_COUNT;
      const survival = h('div', { class: 'survival-card' },
        h('div', { style: 'font-size:34px;font-family:var(--emoji)' }, unlocked ? '💀' : '🔒'),
        h('div', { style: 'flex:1' },
          h('h3', null, 'Survival Mode'),
          h('p', null, unlocked
            ? `Endless waves that keep getting harder. Each cleared wave pays gold, heals ${Math.round(D.SURVIVAL_HEAL * 100)}% and resets item limits. Best: wave ${s.arena.bestWave}.`
            : `Clear all ${D.STAGE_COUNT} stages to unlock endless waves. Progress: ${s.arena.cleared}/${D.STAGE_COUNT}.`)),
        h('button', { class: 'btn btn-danger big', disabled: !unlocked, onclick: () => G.main.go('battle', { mode: 'survival' }) }, 'Enter Survival'));

      G.ui.setOverlay(h('div', { class: 'panel panel-arena' },
        h('div', { class: 'panel-head' },
          h('h1', null, 'The Arena'),
          h('p', null, 'Your gladiator fights on their own: melee dashes and ranged shots run on separate timers. You fire skills (1–6) and items (Shift + 1–6). Every fifth stage is a boss whose heavy slam can be interrupted by a stun.')),
        grid,
        this.detail(this.sel),
        survival));
    },

    detail(n) {
      const s = S();
      const spec = D.stageSpec(n);
      const d = G.prog.derived();
      const first = n > s.arena.cleared;
      const reward = Math.round(spec.reward * (first ? 1 : D.REPLAY_FACTOR) * G.prog.arenaGoldMult());
      const enemies = h('div', { class: 'enemy-list' }, spec.enemies.map((e) =>
        h('div', { class: 'enemy-row' },
          h('span', { class: 'dot', style: `background:${e.look ? e.look.crest : D.ENEMY_TYPES[e.type].color}` }),
          h('b', null, e.name),
          h('span', { class: 'muted' }, D.ENEMY_TYPES[e.type].kind),
          h('span', { class: 'stat' }, `HP ${U.fmt(e.hp)} · Hit ${Math.round(e.dmg)}`))));
      return h('div', { class: 'stage-detail' },
        h('div', { class: 'row' },
          h('h2', null, `Stage ${n}`),
          spec.boss ? h('span', { class: 'boss-tag' }, '☠ BOSS STAGE') : null,
          h('div', { class: 'spacer' }),
          h('span', null, 'Reward: ', G.ui.gold(reward), h('span', { class: 'muted', style: 'font-size:12px' }, first ? '  first clear' : '  replay (50%)'))),
        enemies,
        h('div', { class: 'kv', style: 'grid-template-columns:auto 1fr auto 1fr' },
          h('span', null, 'Your HP'), h('span', null, d.maxHp),
          h('span', null, 'Reduction'), h('span', null, U.pct(d.mitigation)),
          h('span', null, 'Melee'), h('span', null, `${Math.round(d.meleeDmg)} / ${d.meleeCd.toFixed(2)}s`),
          h('span', null, 'Ranged'), h('span', null, `${Math.round(d.rangedDmg)} / ${d.rangedCd.toFixed(2)}s`),
          h('span', null, 'Crit'), h('span', null, U.pct(d.critChance, 1)),
          h('span', null, 'Evasion'), h('span', null, U.pct(d.evasion))),
        loadoutStrip(),
        h('div', { class: 'row' },
          h('button', { class: 'btn', onclick: () => G.ui.loadout.open('skills') }, 'Edit loadout'),
          h('div', { class: 'spacer' }),
          h('button', { class: 'btn btn-primary big', onclick: () => G.main.go('battle', { mode: 'stage', stage: n }) }, first ? '⚔  Fight!' : '⚔  Replay')));
    },
  };

  const shardNote = (r) => (r.shards ? h('div', { class: 'callout shard' }, `◆ ${r.shards} shard${r.shards > 1 ? 's' : ''} found in this fight. Trade them to the Collector at your house.`) : null);

  /* ================================================================ Battle */
  G.scenes.battle = {
    label: 'Arena',
    busy: true,

    enter(params) {
      this.params = params;
      this.battle = new G.Battle(params);
      this.label = params.mode === 'survival' ? 'Arena · Survival' : `Arena · Stage ${params.stage}`;
      this.hover = null;
      this.resultShown = false;
      this.endT = 0;
      G.fx.clear();
      G.main.setCursor('default');
    },
    exit() {
      G.main.setCursor('default');
    },

    update(dt) {
      if (G.ui.modal.isOpen()) return; // paused
      const b = this.battle;
      b.update(dt);
      this.drain();
      G.fx.update(dt);
      if ((b.state === 'victory' || b.state === 'defeat') && !this.resultShown) {
        this.endT += dt;
        if (this.endT > 1.6) {
          this.resultShown = true;
          this.showResult();
        }
      }
    },

    draw(ctx) {
      G.render.battle.draw(ctx, this.battle, { hover: this.hover });
    },

    drain() {
      const fx = G.fx;
      const b = this.battle;
      for (const ev of b.events) {
        switch (ev.type) {
          case 'damage': {
            const dot = ev.source === 'bleed' || ev.source === 'poison';
            let color = ev.toPlayer ? '#ff6b5a' : ev.crit ? '#ffd23f' : '#ffffff';
            if (ev.source === 'bleed') color = '#ff8a8a';
            else if (ev.source === 'poison') color = '#a6e05a';
            else if (ev.source === 'fire') color = '#ffa040';
            else if (ev.source === 'lightning') color = '#a8dcff';
            fx.text(ev.x + U.rand(-16, 16), ev.y, ev.crit ? `${ev.amount}!` : ev.amount, { color, size: ev.crit ? 32 : dot ? 16 : 22, dur: ev.crit ? 1.1 : 0.85 });
            if (!dot) fx.burst(ev.x, ev.y + 55, ev.toPlayer ? '#c0392b' : ev.crit ? '#ffd23f' : '#f3e8d4', ev.crit ? 14 : 6, ev.crit ? 300 : 180);
            if (ev.crit) {
              fx.shake(6);
              fx.text(ev.x, ev.y - 30, 'CRITICAL', { color: '#ffd23f', size: 15, dur: 0.8 });
              G.sfx.play('crit');
            }
            if (ev.toPlayer) {
              fx.shake(ev.heavy ? 12 : 3);
              if (ev.heavy) fx.flash('#c0392b', 0.25);
            }
            break;
          }
          case 'evade':
            fx.text(ev.x, ev.y, 'Evade!', { color: '#7fe0ff', size: 22 });
            G.sfx.play('dash');
            break;
          case 'rangedMiss':
            fx.text(ev.x + U.rand(-12, 12), ev.y, 'Miss', { color: '#c8c0b0', size: 18, dur: 0.7 });
            break;
          case 'shard':
            fx.text(ev.x, ev.y - 40, '+1 Shard!', { color: '#d8b8ff', size: 22, dur: 1.4, vy: -30 });
            fx.burst(ev.x, ev.y, '#c8a8ff', 16, 240);
            fx.ring(ev.x, ev.y, '#e8d8ff', 8, 60, 0.4, 4);
            G.sfx.play('shard');
            break;
          case 'heal':
            fx.text(ev.x, ev.y, `+${ev.amount}`, { color: '#7aea6a', size: 24 });
            fx.burst(ev.x, ev.y + 70, '#7aea6a', 12, 140, { gravity: -120 });
            G.sfx.play('heal');
            break;
          case 'death':
            fx.burst(ev.x, ev.y, '#d9bb82', 22, 260);
            fx.ring(ev.x, ev.y + 40, '#ffffff', 10, 80, 0.4, 4);
            if (ev.boss) {
              fx.shake(14);
              fx.flash('#fff3c0', 0.3);
              G.sfx.play('boom');
            }
            break;
          case 'stun':
            fx.text(ev.x, ev.y, ev.interrupted ? 'Interrupted!' : 'Stunned!', { color: '#ffe066', size: ev.interrupted ? 24 : 18 });
            break;
          case 'telegraph':
            fx.text(ev.x, ev.y, 'HEAVY SLAM!', { color: '#ff5a4a', size: 24, dur: 1.1, vy: -20 });
            G.sfx.play('error');
            break;
          case 'slam':
            fx.ring(ev.x, ev.y - 10, '#ffb070', 10, 150, 0.45, 6);
            fx.burst(ev.x, ev.y - 10, '#c49a5e', 20, 300);
            G.sfx.play('slam');
            break;
          case 'skill':
            fx.text(ev.x, ev.y, D.SKILLS[ev.id].name + '!', { color: '#ffd77a', size: 20, dur: 0.9 });
            if (ev.id === 'ironSkin') fx.ring(ev.x, ev.y + 110, '#dde4ee', 20, 110, 0.45, 5);
            G.sfx.play(ev.id === 'ironSkin' ? 'block' : 'dash');
            break;
          case 'consumable':
            this.consumableFx(ev);
            break;
          case 'secondChance':
            fx.text(ev.x, ev.y, 'LAST STAND!', { color: '#ffd77a', size: 30, dur: 1.4 });
            fx.flash('#ffd77a', 0.3);
            G.sfx.play('star');
            break;
          case 'fight':
            fx.text(U.W / 2, 320, 'FIGHT!', { color: '#ffd77a', size: 72, dur: 0.8, vy: -20 });
            G.sfx.play('go');
            break;
          case 'wave':
            G.sfx.play('count');
            break;
          case 'waveClear':
            fx.text(U.W / 2, 420, `+${U.fmt(ev.gold)} gold`, { color: '#ffd77a', size: 30, dur: 1.8, vy: -20 });
            G.sfx.play('coin');
            break;
          case 'victory':
            G.sfx.play('victory');
            break;
          case 'defeat':
            G.sfx.play('defeat');
            break;
          case 'sfx':
            G.sfx.play(ev.id);
            break;
        }
      }
      b.events.length = 0;
    },

    consumableFx(ev) {
      const fx = G.fx;
      switch (ev.id) {
        case 'hpPotion':
          fx.ring(ev.x, ev.y, '#7aea6a', 10, 100, 0.45, 5);
          break;
        case 'chrono':
          fx.ring(ev.x, ev.y, '#8fd0ff', 10, 130, 0.5, 5);
          fx.text(ev.x, ev.y - 80, 'Cooldowns reset!', { color: '#8fd0ff', size: 20 });
          G.sfx.play('zap');
          break;
        case 'rage':
          fx.ring(ev.x, ev.y, '#ff7040', 10, 130, 0.5, 6);
          fx.text(ev.x, ev.y - 80, 'RAGE!', { color: '#ff7040', size: 28 });
          G.sfx.play('boom');
          break;
        case 'fireScroll':
          for (const t of ev.targets) {
            fx.burst(t.x, t.y, '#ff8a3a', 26, 320, { gravity: -200 });
            fx.burst(t.x, t.y, '#ffd23f', 12, 200, { gravity: -250 });
            fx.ring(t.x, t.y, '#ff8a3a', 10, 95, 0.4, 6);
          }
          fx.flash('#ff7a2a', 0.25);
          fx.shake(8);
          G.sfx.play('fire');
          break;
        case 'venomFlask':
          for (const t of ev.targets) {
            fx.burst(t.x, t.y, '#8fd14f', 22, 200, { gravity: -60 });
            fx.ring(t.x, t.y, '#6aa83a', 10, 80, 0.5, 4);
          }
          G.sfx.play('poison');
          break;
        case 'lightning':
          for (const t of ev.targets) {
            fx.bolt(t.x + U.rand(-40, 40), 0, t.x, t.y);
            fx.ring(t.x, t.y, '#cfe8ff', 6, 75, 0.3, 4);
          }
          fx.flash('#e8f4ff', 0.45);
          fx.shake(10);
          G.sfx.play('zap');
          break;
      }
    },

    /* ------------------------------------------------------------ input */
    onKeyDown(e) {
      if (e.code === 'Escape') return this.requestPause();
      const m = /^(?:Digit|Numpad)([1-6])$/.exec(e.code);
      if (!m) return;
      const i = Number(m[1]) - 1;
      if (e.shiftKey) this.useConsumable(i);
      else this.useSkill(i);
    },

    useSkill(i) {
      const r = this.battle.useSkill(i);
      if (!r.ok) this.denied(G.render.battle.skillRect(i), r.msg);
    },
    useConsumable(i) {
      const r = this.battle.useConsumable(i);
      if (!r.ok) this.denied(G.render.battle.consRect(i), r.msg);
    },
    denied(rect, msg) {
      G.fx.text(U.clamp(rect.x + rect.w / 2, 150, U.W - 150), rect.y - 34, msg, { color: '#ffb0a0', size: 15, dur: 1.1, vy: -30 });
      G.sfx.play('error');
    },

    hitTest(x, y) {
      const R = G.render.battle;
      if (U.inRect(x, y, R.pauseRect)) return { kind: 'pause' };
      for (let i = 0; i < 6; i++) {
        if (U.inRect(x, y, R.skillRect(i))) return { kind: 'skill', i };
        if (U.inRect(x, y, R.consRect(i))) return { kind: 'cons', i };
      }
      return null;
    },
    onMouseMove(x, y) {
      this.hover = this.hitTest(x, y);
      G.main.setCursor(this.hover ? 'pointer' : 'default');
    },
    onMouseDown(x, y, btn) {
      if (btn !== 0) return;
      const hv = this.hitTest(x, y);
      if (!hv) return;
      if (hv.kind === 'pause') this.requestPause();
      else if (hv.kind === 'skill') this.useSkill(hv.i);
      else this.useConsumable(hv.i);
    },
    onBlur() {
      if (this.battle.state === 'fight') this.requestPause();
    },

    requestPause() {
      const b = this.battle;
      if (this.resultShown || G.ui.modal.isOpen() || b.state === 'victory' || b.state === 'defeat') return;
      const survival = b.mode === 'survival';
      G.ui.modal.open({
        id: 'pause',
        title: 'Battle paused',
        body: h('p', null, survival
          ? `Wave ${b.wave}. Leaving ends the run; gold from cleared waves (${U.fmt(b.goldEarned)}g) is kept.`
          : `Stage ${b.stage}. Forfeiting returns you to the Arena with no reward. Items already used stay used.`),
        buttons: [
          { label: survival ? 'End run' : 'Forfeit', cls: 'btn-danger', onClick: () => this.forfeit() },
          { label: 'Resume', cls: 'btn-primary' },
        ],
      });
    },

    forfeit() {
      const b = this.battle;
      if (b.mode === 'survival') {
        b.finish(false);
        this.endT = 1.6;
      } else G.main.go('arena', { stage: b.stage });
    },

    debugWin() {
      this.battle.debugKillAll();
    },

    showResult() {
      const b = this.battle;
      const r = b.result;
      const s = S();
      let title;
      let body;
      let buttons;
      if (b.mode === 'survival') {
        title = 'Survival run over';
        body = h('div', null,
          h('div', { class: 'result-hero' },
            h('div', { class: 'big' }, `${r.waves} ${r.waves === 1 ? 'wave' : 'waves'} cleared`),
            h('div', { class: 'sub' }, `Gold earned this run: ${U.fmt(r.gold)}g · best ever: wave ${s.arena.bestWave}`)),
          r.newBest ? h('div', { class: 'callout' }, '🏆 New Survival record!') : null,
          shardNote(r));
        buttons = [
          { label: 'Arena', onClick: () => G.main.go('arena') },
          { label: '↻ Run again', cls: 'btn-primary', onClick: () => G.main.go('battle', { mode: 'survival' }) },
        ];
      } else if (r.win) {
        title = `Stage ${r.stage} cleared!`;
        body = h('div', null,
          h('div', { class: 'result-hero' },
            h('div', { class: 'big' }, `+${U.fmt(r.gold)} gold`),
            h('div', { class: 'sub' }, r.firstClear ? 'First-clear reward' : `Replay reward (${Math.round(D.REPLAY_FACTOR * 100)}%)`)),
          b.spec.boss ? h('div', { class: 'callout' }, `☠ You defeated ${b.spec.subtitle}!`) : null,
          r.firstClear && r.stage === D.STAGE_COUNT ? h('div', { class: 'callout lvl' }, '💀 Every stage conquered. Survival Mode is now unlocked!') : null,
          r.firstClear && r.stage < D.STAGE_COUNT ? h('p', { class: 'muted' }, `Stage ${r.stage + 1} is now open.`) : null,
          shardNote(r));
        buttons = [
          { label: 'Arena', onClick: () => G.main.go('arena', { stage: r.stage }) },
          { label: '↻ Replay', onClick: () => G.main.go('battle', { mode: 'stage', stage: r.stage }) },
        ];
        if (r.stage < D.STAGE_COUNT) buttons.push({ label: `Stage ${r.stage + 1} ▶`, cls: 'btn-primary', onClick: () => G.main.go('battle', { mode: 'stage', stage: r.stage + 1 }) });
        else buttons.push({ label: 'Survival ▶', cls: 'btn-primary', onClick: () => G.main.go('battle', { mode: 'survival' }) });
      } else {
        title = 'Defeated';
        body = h('div', null,
          shardNote(r),
          h('p', null, `Stage ${r.stage} was too much this time. Ways to get stronger:`),
          h('ul', { class: 'muted', style: 'line-height:1.6' },
            h('li', null, 'Train in the Training Room: each drill raises its own skill and your overall level.'),
            h('li', null, 'Buy better weapons, armor and a shield at the Shop.'),
            h('li', null, 'Bring Health Potions (Shift+1) and slot more skills (keys 1–6).'),
            h('li', null, 'Stun a boss (Shield Bash, Lightning Scroll) to interrupt its heavy slam.'),
            h('li', null, 'Replay earlier stages for gold, and renovate your house for +10% per tier.')));
        buttons = [
          { label: 'Town', onClick: () => G.main.go('town') },
          { label: 'Arena', onClick: () => G.main.go('arena', { stage: r.stage }) },
          { label: '↻ Retry', cls: 'btn-primary', onClick: () => G.main.go('battle', { mode: 'stage', stage: r.stage }) },
        ];
      }
      G.ui.modal.open({ id: 'battleResult', title, body, closable: false, buttons });
    },
  };
})();
