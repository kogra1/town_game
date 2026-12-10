/*
 * Ironsand: DOM UI framework: stage scaling, scene overlays, toasts,
 * modal windows and the persistent top bar.
 */
(function () {
  'use strict';
  const G = window.G;
  const D = G.data;
  const U = G.util;
  const h = U.h;
  const S = () => G.save.state;
  const ui = (G.ui = {});

  ui.init = function () {
    ui.stage = document.getElementById('stage');
    ui.wrap = document.getElementById('stage-wrap');
    ui.overlay = document.getElementById('overlay');
    ui.modalRoot = document.getElementById('modal-root');
    ui.toastRoot = document.getElementById('toast-root');
    ui.fit();
    window.addEventListener('resize', ui.fit);
    ui.hud.init();
    G.bus.on('levelup', ({ level, levels }) => {
      ui.toast(`Level up! You reached level ${level}: +${levels * D.POINTS_PER_LEVEL} stat points to spend.`, 'level', 3600);
      G.sfx.play('levelup');
    });
    G.bus.on('gold', () => ui.hud.bumpGold());
  };

  /** Scale the fixed 1280x720 stage to fit the window, centered. */
  ui.fit = function () {
    const r = ui.wrap.getBoundingClientRect();
    const s = Math.max(0.2, Math.min(r.width / U.W, r.height / U.H));
    ui.scale = s;
    ui.stage.style.transform = `scale(${s})`;
    ui.stage.style.left = Math.round((r.width - U.W * s) / 2) + 'px';
    ui.stage.style.top = Math.round((r.height - U.H * s) / 2) + 'px';
  };

  ui.setOverlay = function (el) {
    const prev = ui.overlay.firstElementChild;
    const scroll = prev ? Array.from(prev.querySelectorAll('[data-keep-scroll]')).map((n) => n.scrollTop) : [];
    ui.overlay.replaceChildren(el);
    Array.from(el.querySelectorAll('[data-keep-scroll]')).forEach((n, i) => {
      if (scroll[i]) n.scrollTop = scroll[i];
    });
  };
  ui.clearOverlay = () => ui.overlay.replaceChildren();

  ui.toast = function (msg, kind = 'info', dur = 2600) {
    const el = h('div', { class: 'toast toast-' + kind }, msg);
    ui.toastRoot.appendChild(el);
    while (ui.toastRoot.children.length > 4) ui.toastRoot.firstChild.remove();
    requestAnimationFrame(() => el.classList.add('show'));
    setTimeout(() => {
      el.classList.remove('show');
      setTimeout(() => el.remove(), 300);
    }, dur);
  };

  /** Show the outcome of a progression action ({ ok, msg }). */
  ui.report = function (res, okSound = 'buy') {
    if (!res) return res;
    if (res.ok) {
      if (res.msg) ui.toast(res.msg, 'good');
      if (okSound) G.sfx.play(okSound);
    } else {
      if (res.msg) ui.toast(res.msg, 'bad');
      G.sfx.play('error');
    }
    return res;
  };

  /** A square icon element for a skill/talent/consumable definition. */
  ui.icon = function (def, size = 40) {
    const el = h('span', { class: 'icon-tile', style: `width:${size}px;height:${size}px;font-size:${Math.round(size * 0.52)}px;background:linear-gradient(${def.color}, ${shadeCss(def.color)})` });
    if (G.art.has('icon_' + def.id)) el.appendChild(h('img', { src: G.art.images['icon_' + def.id].src, alt: '' }));
    else el.textContent = def.icon;
    el.title = def.name;
    return el;
  };
  function shadeCss(hex) {
    return G.art.util.shade(hex, -0.4);
  }

  ui.gold = (n) => h('span', { class: 'gold' }, `${U.fmt(n)}g`);

  /* ================================================================ modal */
  let cur = null;
  ui.modal = {
    /** opts: { id, title, body (Node|string), buttons: [{label, cls, onClick, close}], cls, closable, onClose } */
    open(opts) {
      ui.modal.close(true);
      const closable = opts.closable !== false;
      const body = h('div', { class: 'modal-body' });
      const foot = h('div', { class: 'modal-foot' });
      const box = h('div', { class: 'modal ' + (opts.cls || '') },
        h('div', { class: 'modal-head' },
          h('h2', null, opts.title || ''),
          closable ? h('button', { class: 'modal-x', title: 'Close (Esc)', onclick: () => ui.modal.close() }, '✕') : null),
        body,
        foot);
      const backdrop = h('div', { class: 'modal-backdrop' }, box);
      if (closable) backdrop.addEventListener('mousedown', (e) => e.target === backdrop && ui.modal.close());
      ui.modalRoot.appendChild(backdrop);
      cur = { opts, backdrop, body, foot };
      ui.modal.setBody(opts.body);
      ui.modal.setButtons(opts.buttons || []);
      G.bus.emit('modal', true);
      return cur;
    },
    setBody(content) {
      if (!cur) return;
      const keep = cur.body.scrollTop;
      cur.body.replaceChildren();
      if (typeof content === 'string') cur.body.innerHTML = content;
      else if (content) cur.body.appendChild(content);
      cur.body.scrollTop = keep;
    },
    setButtons(btns) {
      if (!cur) return;
      cur.foot.replaceChildren(
        ...btns.map((b) =>
          h('button', {
            class: 'btn ' + (b.cls || ''),
            disabled: b.disabled,
            onclick: () => {
              G.sfx.play('click');
              if (b.close !== false) ui.modal.close();
              if (b.onClick) b.onClick();
            },
          }, b.label))
      );
      cur.foot.style.display = btns.length ? '' : 'none';
    },
    close(replacing) {
      if (!cur) return;
      const c = cur;
      cur = null;
      c.backdrop.remove();
      if (c.opts.onClose) c.opts.onClose(!!replacing);
      if (!replacing) G.bus.emit('modal', false);
    },
    isOpen: () => !!cur,
    is: (id) => !!cur && cur.opts.id === id,
    closable: () => !!cur && cur.opts.closable !== false,
  };

  ui.confirm = function (title, message, yesLabel, onYes, danger) {
    ui.modal.open({
      title,
      body: h('p', null, message),
      buttons: [
        { label: 'Cancel', cls: 'btn-ghost' },
        { label: yesLabel, cls: danger ? 'btn-danger' : 'btn-primary', onClick: onYes },
      ],
    });
  };

  /* ================================================================ top bar */
  ui.hud = {
    init() {
      const $ = (id) => document.getElementById(id);
      this.el = {
        gold: $('tb-gold'),
        goldBox: document.querySelector('.tb-gold'),
        shards: $('tb-shards'),
        shardBox: document.querySelector('.tb-shards'),
        level: $('tb-level'),
        xpFill: $('tb-xpfill'),
        xpText: $('tb-xptext'),
        points: $('tb-points'),
        scene: $('tb-scene'),
        stats: $('btn-stats'),
        loadout: $('btn-loadout'),
        town: $('btn-town'),
        sound: $('btn-sound'),
        settings: $('btn-settings'),
      };
      const e = this.el;
      e.stats.addEventListener('click', () => {
        G.sfx.play('click');
        if (!G.main.isBusy()) ui.stats.open();
      });
      e.loadout.addEventListener('click', () => {
        G.sfx.play('click');
        if (!G.main.isBusy()) ui.loadout.open();
      });
      e.town.addEventListener('click', () => {
        G.sfx.play('click');
        G.main.requestTown();
      });
      e.sound.addEventListener('click', () => {
        S().settings.sound = !S().settings.sound;
        G.save.touch();
        G.sfx.play('click');
      });
      e.settings.addEventListener('click', () => {
        G.sfx.play('click');
        ui.settings.open();
      });
      for (const b of [e.stats, e.loadout, e.town, e.sound, e.settings]) b.addEventListener('mouseup', () => b.blur());
      G.bus.on('change', () => this.refresh());
      G.bus.on('shards', () => {
        e.shardBox.classList.add('bump');
        setTimeout(() => e.shardBox.classList.remove('bump'), 220);
      });
      this.refresh();
    },

    refresh() {
      const s = S();
      const e = this.el;
      if (!e) return;
      e.gold.textContent = U.fmt(s.gold);
      e.goldBox.title = `${s.gold.toLocaleString('en-US')} gold`;
      e.shards.textContent = U.fmt(s.shards);
      e.level.textContent = s.level;
      const need = G.prog.xpNeeded();
      e.xpFill.style.width = U.clamp((s.xp / need) * 100, 0, 100) + '%';
      e.xpText.textContent = `${U.fmt(s.xp)} / ${U.fmt(need)} XP`;
      e.points.textContent = s.statPoints;
      e.points.classList.toggle('hidden', s.statPoints <= 0);
      const busy = G.main && G.main.isBusy();
      e.stats.disabled = busy;
      e.loadout.disabled = busy;
      e.stats.title = busy ? 'Not available mid-fight' : 'Attributes and trained skills';
      e.loadout.title = busy ? 'Not available mid-fight' : 'Gear, skills and talents';
      const inTown = !G.main || G.main.sceneName === 'town';
      e.town.classList.toggle('hidden', inTown);
      e.town.innerHTML = busy ? '&#10073;&#10073; Pause' : '&#9664; Town';
      e.scene.textContent = e.scene.title = (G.main && G.main.scene && G.main.scene.label) || 'Town';
      e.sound.classList.toggle('off', !s.settings.sound);
    },

    bumpGold() {
      const b = this.el && this.el.goldBox;
      if (!b) return;
      b.classList.add('bump');
      setTimeout(() => b.classList.remove('bump'), 160);
    },
  };
})();
