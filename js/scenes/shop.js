/* Ironsand: Shop: equipment tiers, skills & talents, and battle consumables. */
(function () {
  'use strict';
  const G = window.G;
  const D = G.data;
  const U = G.util;
  const h = U.h;
  const S = () => G.save.state;

  G.scenes.shop = {
    label: 'Shop',
    busy: false,
    tab: 'gear',

    enter(params) {
      if (params && params.tab) this.tab = params.tab;
      G.main.setCursor('default');
      this.render();
      this.off = G.bus.on('change', () => this.render());
    },
    exit() {
      if (this.off) this.off();
    },
    update() {},
    draw(ctx) {
      G.art.drawBg(ctx, 'bg_shop');
    },

    render() {
      let content;
      if (this.tab === 'gear') content = this.gearTab();
      else if (this.tab === 'skills') content = this.skillsTab();
      else content = this.consumablesTab();
      G.ui.setOverlay(h('div', { class: 'panel panel-shop' },
        h('div', { class: 'row' },
          h('h1', null, 'Shop'),
          h('div', { class: 'spacer' }),
          h('span', { class: 'muted' }, 'Purchases are permanent. Equip and slot them from the Loadout menu.')),
        G.ui.tabs([['gear', 'Equipment'], ['skills', 'Skills & Talents'], ['items', 'Consumables']], this.tab, (t) => {
          this.tab = t;
          this.render();
        }),
        h('div', { class: 'shop-body', 'data-keep-scroll': '' }, content)));
    },

    gearTab() {
      const s = S();
      const preview = G.ui.gearPreview();
      const cols = h('div', { class: 'gear-cols' });
      for (const slot of D.GEAR_SLOTS) {
        const owned = s.gear.owned[slot.id];
        const col = h('div', { class: 'gear-col' }, h('h3', null, slot.name));
        D.GEAR[slot.id].forEach((item, tier) => {
          const isOwned = tier <= owned;
          const eq = s.gear.equipped[slot.id] === tier;
          const isNext = tier === owned + 1;
          let action;
          if (eq) action = h('span', { class: 'tag eq' }, 'Equipped');
          else if (isOwned) action = h('button', { class: 'btn small', onclick: () => { const r = G.prog.equipGear(slot.id, tier); r.ok ? G.sfx.play('click') : G.ui.report(r); } }, 'Equip');
          else if (isNext) action = h('button', { class: 'btn small btn-gold', disabled: s.gold < item.cost, onclick: () => G.ui.report(G.prog.buyGear(slot.id)) }, `${U.fmt(item.cost)}g`);
          else action = h('span', { class: 'tag', title: 'Buy the previous tier first' }, `${U.fmt(item.cost)}g`);
          col.appendChild(h('div', {
            class: `gear-row ${eq ? 'equipped' : ''} ${!isOwned && !isNext ? 'locked' : ''}`,
            onmouseenter: () => preview.show(slot.id, tier),
            onmouseleave: () => preview.show(),
          },
            G.ui.tierDot(slot.id, tier),
            h('div', { class: 'gtxt' }, h('div', { class: 'gname' }, item.name), h('div', { class: 'gstat' }, D.gearStatText(slot.id, item))),
            action));
        });
        cols.appendChild(col);
      }
      return h('div', null,
        h('p', { class: 'hint' }, 'Each line is bought in order. Owned tiers stay unlocked forever, so you can swap between them freely. Hover any tier to see it on your gladiator.'),
        h('div', { class: 'gear-layout' }, preview, cols));
    },

    skillsTab() {
      const s = S();
      const card = (def, group) => {
        const owned = s[group].unlocked.includes(def.id);
        const meta = group === 'skills' ? `Active · cooldown ${def.cd}s` : 'Passive talent';
        return h('div', { class: 'item-card' + (owned ? ' owned' : '') },
          G.ui.icon(def, 48),
          h('div', { class: 'itxt' }, h('h4', null, def.name), h('p', null, def.desc), h('div', { class: 'meta' }, meta)),
          owned
            ? h('span', { class: 'tag own' }, 'Owned')
            : h('button', { class: 'btn small btn-gold', disabled: s.gold < def.cost, onclick: () => G.ui.report(group === 'skills' ? G.prog.buySkill(def.id) : G.prog.buyTalent(def.id)) }, `${U.fmt(def.cost)}g`));
      };
      return h('div', { class: 'cols-2' },
        h('div', null,
          h('div', { class: 'section-title' }, 'Active skills'),
          h('p', { class: 'hint' }, `Up to ${D.SKILL_SLOTS} can be slotted to keys 1–6. New skills go into the first free slot.`),
          h('div', { class: 'card-grid' }, D.SKILL_ORDER.map((id) => card(D.SKILLS[id], 'skills')))),
        h('div', null,
          h('div', { class: 'section-title' }, 'Passive talents'),
          h('p', { class: 'hint' }, `Up to ${D.TALENT_SLOTS} can be active at once. Swap them in the Loadout.`),
          h('div', { class: 'card-grid' }, D.TALENT_ORDER.map((id) => card(D.TALENTS[id], 'talents')))));
    },

    consumablesTab() {
      const s = S();
      const cards = D.CONSUMABLE_ORDER.map((id, i) => {
        const def = D.CONSUMABLES[id];
        return h('div', { class: 'item-card' },
          G.ui.icon(def, 52),
          h('div', { class: 'itxt' },
            h('h4', null, def.name, h('span', { class: 'muted', style: 'font-size:12px;font-weight:500' }, `   Shift+${i + 1}`)),
            h('p', null, def.desc),
            h('div', { class: 'meta' }, `Owned: ${s.consumables[id]}  ·  ${def.cost}g each`)),
          h('div', { class: 'acts' },
            h('button', { class: 'btn small btn-gold', disabled: s.gold < def.cost, onclick: () => G.ui.report(G.prog.buyConsumable(id, 1), 'coin') }, 'Buy 1'),
            h('button', { class: 'btn small btn-gold', disabled: s.gold < def.cost * 5, onclick: () => G.ui.report(G.prog.buyConsumable(id, 5), 'coin') }, `Buy 5 · ${U.fmt(def.cost * 5)}g`)));
      });
      return h('div', null,
        h('p', { class: 'hint' }, `Single-use potions and spells for the Arena. Use them with Shift + 1–6 or by clicking their icons; up to ${D.CONSUMABLE_CAP} of each per battle (per wave in Survival).`),
        h('div', { class: 'card-grid three' }, cards));
    },
  };
})();
