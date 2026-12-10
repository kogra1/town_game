/* Ironsand: boot, scene manager and the main loop. */
(function () {
  'use strict';
  const G = window.G;

  const M = (G.main = {
    scene: null,
    sceneName: '',
    time: 0,
    canvas: null,
    ctx: null,
    errors: 0,
  });

  M.isBusy = () => !!(M.scene && M.scene.busy);

  /** Switch scenes. Scenes implement enter/exit/update/draw and optional input handlers. */
  M.go = function (name, params) {
    const next = G.scenes[name];
    if (!next) throw new Error('Unknown scene ' + name);
    if (M.scene && M.scene.exit) M.scene.exit();
    G.ui.modal.close();
    G.ui.clearOverlay();
    G.fx.clear();
    if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
    M.sceneName = name;
    M.scene = next;
    next.enter(params || {});
    G.ui.hud.refresh();
  };

  M.dispatch = function (fn, ...args) {
    const s = M.scene;
    if (s && typeof s[fn] === 'function') s[fn](...args);
  };

  M.requestTown = function () {
    if (M.isBusy()) {
      if (M.scene.requestPause) M.scene.requestPause();
    } else M.go('town');
  };

  M.setCursor = function (c) {
    if (M.canvas && M.canvas.style.cursor !== c) M.canvas.style.cursor = c;
  };

  M.start = function () {
    G.save.load();
    G.art.load();
    M.canvas = document.getElementById('game');
    M.ctx = M.canvas.getContext('2d');
    G.ui.init();
    G.input.init(M.canvas);
    G.ui.debug.init();
    M.go('town');

    let last = performance.now();
    const frame = (now) => {
      const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
      last = now;
      M.time += dt;
      try {
        M.scene.update(dt);
        M.ctx.setTransform(1, 0, 0, 1, 0, 0);
        M.ctx.globalAlpha = 1;
        M.scene.draw(M.ctx);
      } catch (e) {
        M.errors++;
        if (M.errors < 5) console.error(e);
        if (M.errors === 1) G.ui.toast('Something went wrong. See the console for details.', 'bad');
      }
      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
    setInterval(() => G.save.write(), 10000);
  };

  M.start();
})();
