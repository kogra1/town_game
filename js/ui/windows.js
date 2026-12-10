/*
 * Ironsand: top-bar windows: the stat allocation window (freely
 * refundable), the loadout menu (gear, skills, talents) and settings/help.
 */
(function () {
  'use strict';
  const G = window.G;
  const D = G.data;
  const U = G.util;
  const h = U.h;
  const S = () => G.save.state;
  const ui = G.ui;

  ui.tabs = function (defs, active, onChange) {
    return h('div', { class: 'tabs' }, defs.map(([id, label]) =>
      h('button', { class: 'tab' + (id === active ? ' active' : ''), onclick: () => { G.sfx.play('click'); onChange(id); } }, label)));
  };

  ui.tierDot = function (slot, tier) {
    const col = slot === 'armor' ? G.art.ARMOR[tier] : slot === 'shield' ? G.art.SHIELD[tier] || '#5a5048' : slot === 'ranged' ? G.art.util.shade(G.art.BOW[tier], 0.35) : G.art.METAL[tier];
    return h('span', { class: 'tierdot', style: `background:${col}` }, D.ROMAN[tier + 1]);
  };

  /* ================================================================ gear preview */
  /**
   * A portrait of the gladiator in their gear. show(slot, tier) previews one
   * piece (e.g. while hovering it in the Shop); show() returns to what's equipped.
   */
  ui.gearPreview = function () {
    const W = 200;
    const H = 260;
    const canvas = h('canvas', { width: W * 2, height: H * 2, class: 'preview-canvas', style: `width:${W}px;height:${H}px` });
    const cap = h('div', { class: 'preview-cap' });
    const list = h('div', { class: 'preview-list' });
    const el = h('div', { class: 'gear-preview' }, canvas, cap, list);
    const draw = (eq, slot) => {
      const ctx = canvas.getContext('2d');
      ctx.setTransform(2, 0, 0, 2, 0, 0);
      ctx.clearRect(0, 0, W, H);
      const g = ctx.createRadialGradient(W / 2, H * 0.55, 20, W / 2, H * 0.55, H * 0.7);
      g.addColorStop(0, '#5a4430');
      g.addColorStop(1, '#1e150e');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = 'rgba(0,0,0,.3)';
      ctx.fillRect(0, H - 30, W, 30);
      G.art.draw(ctx, 'player', W / 2 - 4, H - 26, { scale: 1.32, still: true, t: 0.4, armorTier: eq.armor, meleeTier: eq.melee, shieldTier: eq.shield, rangedTier: eq.ranged });
      cap.textContent = slot ? `Preview: ${D.GEAR[slot][eq[slot]].name}` : 'Equipped gear';
      cap.classList.toggle('previewing', !!slot);
      list.replaceChildren(...D.GEAR_SLOTS.map((sl) =>
        h('div', { class: sl.id === slot ? 'hl' : '' }, h('span', null, sl.name), h('b', null, D.GEAR[sl.id][eq[sl.id]].name))));
    };
    el.show = (slot, tier) => {
      const eq = Object.assign({}, S().gear.equipped);
      if (slot) eq[slot] = tier;
      draw(eq, slot);
    };
    el.show();
    return el;
  };

  /* ================================================================ stats */
  ui.stats = {
    open() {
      const off = G.bus.on('change', () => ui.modal.is('stats') && ui.modal.setBody(buildStats()));
      ui.modal.open({ id: 'stats', title: 'Character', cls: 'wide', body: buildStats(), onClose: off });
    },
  };

  function buildStats() {
    const s = S();
    const d = G.prog.derived();
    const alloc = G.prog.totalAllocated();

    const attrs = h('div', null,
      h('div', { class: 'section-title' }, 'Attributes'),
      h('p', { class: 'hint' }, `Every overall level gives ${D.POINTS_PER_LEVEL} points. Refunds are free and instant. Shift-click moves 5 points.`),
      h('div', { class: 'points-box' },
        h('div', { class: 'pts' + (s.statPoints ? ' has' : '') }, s.statPoints),
        h('div', { style: 'flex:1' }, h('b', null, 'Unspent points'), h('div', { class: 'muted', style: 'font-size:12.5px' }, `Level ${s.level}`)),
        h('button', {
          class: 'btn small',
          disabled: !alloc,
          onclick: () => {
            const n = G.prog.resetStats();
            ui.toast(`Refunded ${n} points.`, 'good');
            G.sfx.play('click');
          },
        }, 'Refund all')));
    for (const st of D.STATS) {
      const a = s.stats[st.id];
      attrs.appendChild(h('div', { class: 'stat-row', style: `--c:${st.color}` },
        h('div', null,
          h('div', { class: 'sname', style: `color:${st.color}` }, st.name),
          h('div', { class: 'sdesc' }, st.desc)),
        h('div', { class: 'stat-ctrl' },
          h('button', { class: 'btn sbtn', title: 'Refund a point', disabled: !a, onclick: (e) => G.prog.allocate(st.id, e.shiftKey ? -5 : -1) && G.sfx.play('click') }, '−'),
          h('div', { class: 'val' }, D.BASE_STAT + a, h('small', null, `base ${D.BASE_STAT} + ${a}`)),
          h('button', { class: 'btn sbtn btn-gold', title: 'Spend a point', disabled: !s.statPoints, onclick: (e) => G.prog.allocate(st.id, e.shiftKey ? 5 : 1) && G.sfx.play('click') }, '+'))));
    }

    const skills = h('div', null,
      h('div', { class: 'section-title' }, 'Trained skills'),
      h('p', { class: 'hint' }, 'Each skill levels up only from its own drill in the Training Room.'));
    for (const t of D.TSKILLS) {
      const m = s.mastery[t.id];
      const need = D.skillXpToNext(m.level);
      const station = D.STATIONS.find((x) => x.id === t.station);
      skills.appendChild(h('div', { class: 'tskill-row', style: `--c:${t.color}` },
        h('div', { class: 'row' },
          h('b', { style: `color:${t.color}` }, t.name),
          h('span', { class: 'muted', style: 'font-size:12px' }, `  ${station.icon} ${station.name}`),
          h('div', { class: 'spacer' }),
          h('span', { class: 'lv' }, `Lv ${m.level}`)),
        h('div', { class: 'mini-bar' }, h('i', { style: `width:${U.clamp((m.xp / need) * 100, 0, 100)}%` })),
        h('div', { class: 'row sdesc' }, h('span', null, D.skillEffectText(t.id, m.level)), h('div', { class: 'spacer' }), h('span', null, `${U.fmt(m.xp)} / ${U.fmt(need)} XP`))));
    }

    const row = (k, v) => h('div', null, h('span', null, k), h('b', null, v));
    const derived = h('div', { class: 'derived' },
      row('Max HP', d.maxHp),
      row('Attack speed', `+${U.pct(d.atkSpeed - 1)}`),
      row('Melee hit', `${Math.round(d.meleeDmg)} every ${d.meleeCd.toFixed(2)}s`),
      row('Ranged hit', `${Math.round(d.rangedDmg)} every ${d.rangedCd.toFixed(2)}s`),
      row('Ranged hit chance', U.pct(d.rangedHit)),
      row('Critical chance', `${U.pct(d.critChance, 1)} (×${D.CRIT_MULT} dmg)`),
      row('Evasion', `${U.pct(d.evasion)} (cap ${U.pct(D.EVASION_CAP)})`),
      row('Damage reduction', `${U.pct(d.mitigation)} (cap ${U.pct(D.MITIGATION_CAP)})`),
      row('Armor + shield', `${U.pct(d.armorMit)} + ${U.pct(d.block)}`),
      row('Shard find', `×${d.shardMult.toFixed(2)}`));

    return h('div', null, h('div', { class: 'cols-2' }, attrs, skills), derived);
  }

  /* ================================================================ loadout */
  ui.loadout = {
    tab: 'gear',
    selSkill: null,
    selTalent: null,

    open(tab) {
      if (tab) this.tab = tab;
      this.selSkill = null;
      this.selTalent = null;
      const off = G.bus.on('change', () => this.refresh());
      ui.modal.open({ id: 'loadout', title: 'Loadout', cls: 'xwide', body: this.build(), onClose: off });
    },

    refresh() {
      if (ui.modal.is('loadout')) ui.modal.setBody(this.build());
    },

    build() {
      const wrap = h('div');
      wrap.appendChild(ui.tabs([['gear', 'Gear'], ['skills', 'Active Skills'], ['talents', 'Passive Talents']], this.tab, (t) => {
        this.tab = t;
        this.refresh();
      }));
      if (this.tab === 'gear') wrap.appendChild(gearTab());
      else wrap.appendChild(slotsTab(this.tab));
      return wrap;
    },
  };

  function gearTab() {
    const s = S();
    const preview = ui.gearPreview();
    const cols = h('div', { class: 'gear-cols' });
    for (const slot of D.GEAR_SLOTS) {
      const col = h('div', { class: 'gear-col' }, h('h3', null, slot.name));
      D.GEAR[slot.id].forEach((item, tier) => {
        const owned = tier <= s.gear.owned[slot.id];
        const eq = s.gear.equipped[slot.id] === tier;
        const cls = ['gear-row', eq ? 'equipped' : '', owned ? (eq ? '' : 'clickable') : 'locked'].join(' ');
        col.appendChild(h('div', {
          class: cls,
          onmouseenter: () => preview.show(slot.id, tier),
          onmouseleave: () => preview.show(),
          onclick: owned && !eq ? () => {
            const r = G.prog.equipGear(slot.id, tier);
            if (r.ok) G.sfx.play('click');
            else ui.report(r);
          } : null,
        },
          ui.tierDot(slot.id, tier),
          h('div', { class: 'gtxt' }, h('div', { class: 'gname' }, item.name), h('div', { class: 'gstat' }, D.gearStatText(slot.id, item))),
          eq ? h('span', { class: 'tag eq' }, 'Equipped') : owned ? h('span', { class: 'tag own' }, 'Equip') : h('span', { class: 'tag' }, 'Shop')));
      });
      cols.appendChild(col);
    }
    return h('div', null,
      h('p', { class: 'hint' }, 'Gear you buy is yours forever. Click any owned tier to swap to it; hover any tier to see it on your gladiator. New tiers are sold at the Shop.'),
      h('div', { class: 'gear-layout' }, preview, cols));
  }

  function slotsTab(kind) {
    const isSkill = kind === 'skills';
    const s = S();
    const table = isSkill ? D.SKILLS : D.TALENTS;
    const order = isSkill ? D.SKILL_ORDER : D.TALENT_ORDER;
    const slots = s[kind].slots;
    const selKey = isSkill ? 'selSkill' : 'selTalent';
    const L = ui.loadout;
    const setSlot = isSkill ? G.prog.setSkillSlot : G.prog.setTalentSlot;

    const pick = (id) => {
      let target = L[selKey];
      if (target == null) {
        const at = slots.indexOf(id);
        if (at >= 0) {
          setSlot(at, null); // clicking an equipped card with no slot selected unequips it
          G.sfx.play('click');
          return;
        }
        target = slots.indexOf(null);
        if (target < 0) {
          ui.toast('All slots are full. Select a slot above first, or ✕ one to free it.', 'bad');
          G.sfx.play('error');
          return;
        }
      }
      L[selKey] = null;
      setSlot(target, id);
      G.sfx.play('click');
    };

    const slotRow = h('div', { class: 'slot-row' }, slots.map((id, i) => {
      const def = id && table[id];
      return h('div', {
        class: `slot ${def ? 'filled' : ''} ${L[selKey] === i ? 'sel' : ''}`,
        title: 'Select this slot, then click a card below',
        onclick: () => {
          L[selKey] = L[selKey] === i ? null : i;
          G.sfx.play('click');
          L.refresh();
        },
      },
        isSkill ? h('span', { class: 'key' }, String(i + 1)) : h('span', { class: 'key' }, 'T' + (i + 1)),
        def ? ui.icon(def, 40) : h('span', null, 'Empty'),
        def ? h('span', { class: 'sl-name' }, def.name) : null,
        def ? h('button', { class: 'clear', title: 'Remove', onclick: (e) => { e.stopPropagation(); L[selKey] = null; setSlot(i, null); G.sfx.play('click'); } }, '✕') : null);
    }));

    const grid = h('div', { class: 'card-grid', style: 'max-height:360px;overflow:auto' });
    for (const id of order) {
      const def = table[id];
      const unlocked = s[kind].unlocked.includes(id);
      const at = slots.indexOf(id);
      const meta = isSkill ? `Cooldown ${def.cd}s` : 'Passive';
      grid.appendChild(h('div', {
        class: `item-card pick-card ${unlocked ? '' : 'locked'} ${at >= 0 ? 'in-slot' : ''}`,
        onclick: unlocked ? () => pick(id) : null,
      },
        ui.icon(def, 44),
        h('div', { class: 'itxt' }, h('h4', null, def.name), h('p', null, def.desc), h('div', { class: 'meta' }, meta)),
        h('span', { class: `tag ${at >= 0 ? 'eq' : unlocked ? 'own' : ''}` },
          at >= 0 ? (isSkill ? `Key ${at + 1}` : `Slot ${at + 1}`) : unlocked ? 'Equip' : `Shop · ${U.fmt(def.cost)}g`)));
    }

    const hint = isSkill
      ? 'Up to six active skills, triggered in battle with keys 1–6 or by clicking their icons. Select a slot, then a skill to put it there. With no slot selected, a click fills the first free slot or removes an equipped skill.'
      : `Equip up to ${D.TALENT_SLOTS} passive talents. They apply automatically in every battle.`;
    return h('div', null, h('p', { class: 'hint' }, hint), slotRow, grid);
  }

  /* ================================================================ settings & help */
  ui.settings = {
    open() {
      const s = S();
      const rows = [
        ['Town', 'Left-click a building to enter it. The top bar is always available.'],
        ['Drills', 'No time limit: 3 strikes ends a run. The pace rises with your combo. Each drill trains its own skill.'],
        ['Strength drill', 'Arrow keys / WASD strike left, right or top. Down / S or a click collects bonus stars.'],
        ['Defense drill', 'Move the mouse to orbit your shield and block projectiles.'],
        ['Accuracy drill', 'First person: aim with the mouse, Left-Click to shoot. A target that drops unhit is a strike.'],
        ['Agility drill', 'Arrow keys / WASD to move out of red danger zones.'],
        ['Luck drill', 'Left-Click or Space the moment a ! appears. Never strike a skull. Gold ! is a lucky crit.'],
        ['Arena skills', 'Keys 1–6, or click the skill icons at the bottom left.'],
        ['Arena items', 'Shift + 1–6, or click the item icons at the bottom right (max 4 of each per battle).'],
        ['Pause', 'Esc during a drill or battle.'],
        ['Shards', 'Rare drops from long drill streaks and Arena hits. Trade them to the Collector at your house.'],
        ['Debug', '~ (tilde) toggles the developer panel for test gold and XP.'],
      ];
      const body = h('div', null,
        h('div', { class: 'row', style: 'margin-bottom:12px' },
          h('b', null, 'Sound effects'),
          h('div', { class: 'spacer' }),
          h('button', { class: 'btn small', onclick: () => { s.settings.sound = !s.settings.sound; G.save.touch(); ui.settings.open(); } }, s.settings.sound ? 'On' : 'Off')),
        h('table', { class: 'controls-table' }, rows.map(([k, v]) => h('tr', null, h('td', null, k), h('td', null, v)))),
        h('p', { class: 'muted', style: 'font-size:12.5px;margin-top:12px' }, 'Progress saves automatically in this browser (localStorage).'));
      ui.modal.open({
        id: 'settings',
        title: 'Settings & Controls',
        cls: 'mid',
        body,
        buttons: [
          {
            label: 'Reset all progress',
            cls: 'btn-danger',
            onClick: () => ui.confirm('Reset progress?', 'This erases your level, gold, gear, house and arena records. It cannot be undone.', 'Erase everything', () => {
              G.save.reset();
              G.main.go('town');
              ui.toast('Progress reset. A new gladiator arrives in town.', 'good');
            }, true),
          },
          { label: 'Close', cls: 'btn-primary' },
        ],
      });
    },
  };
})();
