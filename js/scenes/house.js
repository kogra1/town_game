/*
 * Ironsand: House: five renovation tiers (each +10% gold and training XP),
 * and Old Ossa, the Shard Collector, who trades shards for random rewards.
 */
(function () {
  'use strict';
  const G = window.G;
  const D = G.data;
  const U = G.util;
  const h = U.h;
  const S = () => G.save.state;

  // Canvas positions, left of the House panel (which covers x > 844).
  const PLAYER = { x: 566, y: 676 };
  const COLLECTOR = { x: 700, y: 664 };
  const COLLECTOR_HIT = { x: COLLECTOR.x - 50, y: COLLECTOR.y - 180, w: 190, h: 196 };
  const BULK = 10; // the middle trade button

  G.scenes.house = {
    label: 'Your House',
    busy: false,

    enter() {
      this.t = 0;
      this.hover = false;
      this.trading = false;
      this.lastTrade = null; // { rewards, levels } from the most recent trade
      G.main.setCursor('default');
      G.fx.clear();
      this.render();
      this.off = G.bus.on('change', () => {
        if (this.trading) return; // one refresh after the whole trade, not one per reward
        this.render();
        if (G.ui.modal.is('collector')) G.ui.modal.setBody(this.collectorBody());
      });
      const m = G.input.mouse;
      this.onMouseMove(m.x, m.y);
    },
    exit() {
      if (this.off) this.off();
    },
    update(dt) {
      this.t += dt;
      G.fx.update(dt);
    },
    draw(ctx) {
      const eq = S().gear.equipped;
      G.render.houseScene.draw(ctx, {
        tier: S().house,
        t: this.t,
        player: { x: PLAYER.x, y: PLAYER.y, gear: { armorTier: eq.armor, meleeTier: eq.melee, shieldTier: eq.shield, rangedTier: eq.ranged } },
        collector: { x: COLLECTOR.x, y: COLLECTOR.y, hover: this.hover, shards: S().shards },
      });
    },

    onMouseMove(x, y) {
      const over = U.inRect(x, y, COLLECTOR_HIT);
      if (over !== this.hover) {
        this.hover = over;
        G.main.setCursor(over ? 'pointer' : 'default');
      }
    },
    onMouseDown(x, y, btn) {
      if (btn === 0 && U.inRect(x, y, COLLECTOR_HIT)) this.openCollector();
    },

    renovate() {
      const res = G.ui.report(G.prog.upgradeHouse(), 'levelup');
      if (res.ok) {
        const fx = G.fx;
        fx.flash('#fff3c0', 0.5);
        for (let i = 0; i < 6; i++) fx.burst(420 + U.rand(-200, 200), U.rand(320, 600), U.pick(['#ffd75e', '#ffffff', '#e8b64c']), 14, 260, { gravity: 200 });
        fx.text(420, 260, D.HOUSE[S().house].name + '!', { color: '#ffd77a', size: 40, dur: 2, vy: -20 });
      }
    },

    render() {
      const s = S();
      const tier = s.house;
      const max = D.HOUSE.length - 1;
      const cur = D.HOUSE[tier];
      const next = tier < max ? D.HOUSE[tier + 1] : null;
      const bonus = Math.round(tier * D.HOUSE_BONUS * 100);
      const list = h('div', { class: 'house-tier-list', 'data-keep-scroll': '' }, D.HOUSE.map((t, i) =>
        h('div', { class: `house-tier ${i < tier ? 'done' : ''} ${i === tier ? 'current' : ''}` },
          h('span', { class: 'num' }, i < tier ? '✓' : i),
          h('div', { style: 'flex:1' }, h('b', null, t.name), h('div', { class: 'muted', style: 'font-size:12px' }, i === 0 ? 'Where every legend starts' : `+${i * 10}% gold & training XP`)),
          i === 0 ? null : h('span', { class: i <= tier ? 'muted' : 'gold' }, i <= tier ? 'Owned' : `${U.fmt(t.cost)}g`))));
      const collector = h('div', { class: 'collector-box' },
        h('div', { class: 'row' },
          h('h3', null, 'The Collector'),
          h('div', { class: 'spacer' }),
          h('div', { class: 'shard-count', title: 'Your shards' }, h('span', { class: 'shard-ico' }), U.fmt(s.shards))),
        h('div', { class: 'muted', style: 'font-size:12.5px;line-height:1.35' },
          'Old Ossa trades one random reward per shard: a purse of gold or a tome of XP, from Common to Legendary.'),
        h('button', { class: 'btn btn-shard', onclick: () => this.openCollector() }, s.shards ? `Trade shards (${U.fmt(s.shards)})` : 'Visit the Collector'));
      G.ui.setOverlay(h('div', { class: 'panel panel-house' },
        h('div', null,
          h('h1', null, 'Your House'),
          h('div', { class: 'muted' }, `Renovation ${tier} of ${max}`)),
        h('div', null,
          h('div', { style: 'font-size:20px;font-weight:700;font-family:var(--serif)' }, cur.name),
          h('div', { class: 'muted', style: 'font-size:13.5px' }, cur.desc)),
        h('div', { class: 'row', style: 'background:rgba(0,0,0,.25);border:1px solid var(--line);border-radius:10px;padding:10px 14px' },
          h('div', { class: 'bonus-big' }, `+${bonus}%`),
          h('div', { class: 'muted', style: 'font-size:13px;line-height:1.35' }, 'bonus to all gold earned in the Arena and all XP earned in the Training Room')),
        next
          ? h('div', { style: 'display:flex;flex-direction:column;gap:8px' },
            h('div', null, 'Next: ', h('b', null, next.name), h('span', { class: 'muted' }, ` (+${(tier + 1) * 10}% total)`)),
            h('button', { class: 'btn btn-gold big', disabled: s.gold < next.cost, onclick: () => this.renovate() }, `Renovate · ${U.fmt(next.cost)}g`),
            s.gold < next.cost ? h('div', { class: 'muted', style: 'font-size:12.5px' }, `You need ${U.fmt(next.cost - s.gold)} more gold. Win arena stages to earn it.`) : null)
          : h('div', { class: 'callout' }, '🏛 Fully renovated. This is the finest home in the city.'),
        collector,
        list));
    },

    /* ------------------------------------------------------------ the Collector */
    openCollector() {
      G.sfx.play('click');
      this.lastTrade = null;
      G.ui.modal.open({ id: 'collector', title: D.COLLECTOR_NAME, cls: 'mid', body: this.collectorBody() });
    },

    trade(n) {
      this.trading = true;
      let res;
      try {
        res = G.prog.tradeShards(n);
      } finally {
        this.trading = false;
      }
      if (!res.ok) {
        G.ui.report(res);
        return;
      }
      this.lastTrade = res;
      const best = Math.max(...res.rewards.map((r) => r.rarity));
      G.sfx.play(best >= 4 ? 'victory' : best >= 3 ? 'star' : best >= 2 ? 'sparkle' : 'coin');
      if (best >= 4) G.ui.toast('A Legendary find! Even Old Ossa looks impressed.', 'level', 3200);
      // celebrate on the canvas behind the window too
      const fx = G.fx;
      const col = D.RARITIES[best].color;
      fx.burst(COLLECTOR.x, COLLECTOR.y - 140, col, 10 + best * 6, 220 + best * 40, { gravity: -60 });
      fx.ring(COLLECTOR.x, COLLECTOR.y - 140, col, 10, 60 + best * 20, 0.45, 4);
      G.save.touch(); // the single refresh for the whole trade
    },

    collectorBody() {
      const s = S();
      const total = D.RARITIES.reduce((a, r) => a + r.weight, 0);
      const n = s.shards;
      const portrait = h('canvas', { width: 300, height: 300, class: 'collector-portrait', style: 'width:150px;height:150px' });
      const pc = portrait.getContext('2d');
      pc.setTransform(2, 0, 0, 2, 0, 0);
      const g = pc.createRadialGradient(75, 85, 10, 75, 85, 110);
      g.addColorStop(0, '#4a3270');
      g.addColorStop(1, '#160d24');
      pc.fillStyle = g;
      pc.fillRect(0, 0, 150, 150);
      G.art.draw(pc, 'collector', 42, 143, { t: 0.6, scale: 0.84 });

      const quote = n === 0
        ? '"No shards? Then we have nothing to talk about, child. Long streaks in the Training Room and hard blows in the Arena shake them loose. Bring me some."'
        : this.lastTrade
          ? '"Ah, a fine trade. You have more? Old Ossa always has more in the cart."'
          : `"Shards! I can smell them on you. One for one: hand them over and I dig something out of the cart. Could be copper, could be a king's ransom."`;

      const btn = (count, label) => h('button', {
        class: 'btn btn-shard',
        disabled: n < 1,
        onclick: () => this.trade(count),
      }, label);

      const last = this.lastTrade;
      let results;
      if (!last) {
        results = h('div', { class: 'empty-note' }, 'Trade a shard to see what Ossa pulls out of the cart.');
      } else {
        const shown = last.rewards.slice(0, 100);
        const gold = last.rewards.filter((r) => r.kind === 'gold').reduce((a, r) => a + r.amount, 0);
        const xp = last.rewards.filter((r) => r.kind === 'xp').reduce((a, r) => a + r.amount, 0);
        results = h('div', null,
          h('div', { class: 'reward-list' }, shown.map((r, i) =>
            h('div', { class: 'reward', style: `--c:${r.color};animation-delay:${Math.min(i, 20) * 45}ms` },
              h('span', { class: 'ic' }, r.icon),
              h('div', null,
                h('div', { class: 'rn' }, r.name),
                h('div', { class: 'rv' }, `${r.rarityName} · +${U.fmt(r.amount)} ${r.kind === 'gold' ? 'gold' : 'XP'}`))))),
          last.rewards.length > shown.length ? h('div', { class: 'muted', style: 'font-size:12px;margin-top:4px' }, `…and ${last.rewards.length - shown.length} more.`) : null,
          h('div', { class: 'reward-sum' },
            h('span', null, `${last.rewards.length} shard${last.rewards.length > 1 ? 's' : ''} traded`),
            h('span', null, 'Gold ', h('b', null, `+${U.fmt(gold)}`)),
            h('span', null, 'XP ', h('b', null, `+${U.fmt(xp)}`)),
            last.levels ? h('span', null, 'Levels ', h('b', null, `+${last.levels}`)) : null));
      }

      const best = s.collector.bestRarity;
      return h('div', null,
        h('div', { class: 'collector-head' },
          portrait,
          h('div', null,
            h('p', { class: 'collector-quote' }, quote),
            h('div', { class: 'row', style: 'gap:14px;margin-bottom:10px' },
              h('div', { class: 'shard-count' }, h('span', { class: 'shard-ico' }), U.fmt(n)),
              h('div', { class: 'muted', style: 'font-size:12.5px;line-height:1.35' },
                `shard${n === 1 ? '' : 's'} to trade. Your Luck multiplies shard find chance (×${G.prog.shardMult().toFixed(2)}).`)),
            h('div', { class: 'collector-actions' },
              btn(1, 'Trade 1 shard'),
              n >= BULK ? btn(BULK, `Trade ${BULK}`) : null,
              n > 1 ? btn(n, `Trade all (${U.fmt(n)})`) : null))),
        h('div', { class: 'section-title', style: 'font-size:16px;margin:0 0 6px' }, 'What one shard can bring'),
        h('div', { class: 'odds' }, D.RARITIES.map((r) =>
          h('span', { style: `--c:${r.color}`, title: `Gold ×${r.mult} · XP ${Math.round(r.xp * 100)}% of a level` }, `${r.name} ${Math.round((r.weight / total) * 100)}%`))),
        h('p', { class: 'hint', style: 'margin:0 0 10px' }, 'Gold rewards grow with your Arena progress, and XP rewards grow with your level. Half are gold, half are XP.'),
        results,
        h('div', { class: 'muted', style: 'font-size:12px;margin-top:10px' },
          `Trades so far: ${U.fmt(s.collector.trades)}${best >= 0 ? ` · best find: ${D.RARITIES[best].name}` : ''}`));
    },
  };
})();
