/* Ironsand: developer panel, toggled with the ~ (tilde / backquote) key. */
(function () {
  'use strict';
  const G = window.G;
  const D = G.data;
  const h = G.util.h;
  const S = () => G.save.state;

  G.ui.debug = {
    visible: false,
    el: null,

    init() {
      const btn = (label, fn, cls) => h('button', { class: cls || '', onclick: () => { fn(); G.sfx.play('coin'); } }, label);
      this.el = h('div', { class: 'debug hidden' },
        h('h4', null, 'DEBUG  (~ to hide)'),
        h('div', { class: 'grid' },
          btn('+1,000 gold', () => G.prog.addGoldRaw(1000)),
          btn('+25,000 gold', () => G.prog.addGoldRaw(25000)),
          btn('+250 XP', () => G.prog.addXp(250)),
          btn('+5,000 XP', () => G.prog.addXp(5000)),
          btn('+1 level', () => G.prog.addXp(G.prog.xpNeeded() - S().xp)),
          btn('+5 shards', () => G.prog.addShards(5)),
          btn('+5 each item', () => {
            for (const id of D.CONSUMABLE_ORDER) S().consumables[id] += 5;
            G.save.touch();
          }),
          btn('Unlock stages', () => {
            S().arena.cleared = D.STAGE_COUNT;
            G.save.touch();
            if (G.main.sceneName === 'arena') G.main.go('arena');
          }),
          btn('Learn all skills', () => {
            S().skills.unlocked = D.SKILL_ORDER.slice();
            S().talents.unlocked = D.TALENT_ORDER.slice();
            G.save.touch();
          }),
          btn('Win battle / end drill', () => {
            const sc = G.main.scene;
            if (sc && sc.debugWin) sc.debugWin();
          }, 'wide'),
          btn('Reset save', () => G.ui.confirm('Reset save?', 'Wipe all progress?', 'Reset', () => {
            G.save.reset();
            G.main.go('town');
          }, true), 'wide danger')));
      document.getElementById('stage').appendChild(this.el);
    },

    toggle() {
      this.visible = !this.visible;
      this.el.classList.toggle('hidden', !this.visible);
      G.ui.toast(this.visible ? 'Debug panel enabled' : 'Debug panel hidden');
    },
  };
})();
