/* Ironsand: town hub scene. Left-click a building to open it. */
(function () {
  'use strict';
  const G = window.G;
  const U = G.util;

  // Building anchors (base center) and click areas on the 1280x720 map.
  const SPOTS = [
    { id: 'training', name: 'Training Room', sub: 'Five drills · earn XP', art: 'building_training', x: 280, y: 330, scale: 1, hit: { x: 110, y: 120, w: 340, h: 250 }, scene: 'training' },
    { id: 'arena', name: 'The Arena', sub: '30 stages · Survival', art: 'building_arena', x: 990, y: 330, scale: 1, hit: { x: 780, y: 70, w: 420, h: 300 }, scene: 'arena' },
    { id: 'shop', name: 'Shop', sub: 'Gear, skills, potions', art: 'building_shop', x: 290, y: 640, scale: 1, hit: { x: 120, y: 440, w: 340, h: 250 }, scene: 'shop' },
    { id: 'house', name: 'Your House', sub: 'Renovate for bonuses', art: 'house', x: 990, y: 652, scale: 0.6, hit: { x: 820, y: 420, w: 340, h: 270 }, scene: 'house' },
  ];

  G.scenes.town = {
    label: 'Town',
    busy: false,
    SPOTS,

    enter() {
      this.t = this.t || 0;
      this.hover = null;
      G.main.setCursor('default');
      const m = G.input.mouse;
      this.onMouseMove(m.x, m.y);
    },
    update(dt) {
      this.t += dt;
    },
    draw(ctx) {
      G.render.town.draw(ctx, { spots: SPOTS, hover: this.hover, t: this.t, house: G.save.state.house });
    },
    spotAt(x, y) {
      return SPOTS.find((s) => U.inRect(x, y, s.hit)) || null;
    },
    onMouseMove(x, y) {
      const s = this.spotAt(x, y);
      if (s !== this.hover) {
        this.hover = s;
        G.main.setCursor(s ? 'pointer' : 'default');
      }
    },
    onMouseDown(x, y, btn) {
      if (btn !== 0) return;
      const s = this.spotAt(x, y);
      if (s) {
        G.sfx.play('click');
        G.main.go(s.scene);
      }
    },
  };
})();
