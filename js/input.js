/*
 * Ironsand: keyboard and mouse routing. Converts screen coordinates to the
 * 1280x720 game space and forwards events to the active scene.
 */
(function () {
  'use strict';
  const G = window.G;
  const U = G.util;

  const BLOCK_DEFAULT = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'Tab']);

  G.input = {
    mouse: { x: U.W / 2, y: U.H / 2, inside: false },
    keys: {},

    init(canvas) {
      const toGame = (e) => {
        const r = canvas.getBoundingClientRect();
        return { x: ((e.clientX - r.left) * U.W) / r.width, y: ((e.clientY - r.top) * U.H) / r.height };
      };
      const track = (e) => {
        const p = toGame(e);
        this.mouse.x = p.x;
        this.mouse.y = p.y;
        return p;
      };

      // Mouse moves are tracked on the whole window so aiming keeps working at the canvas edges.
      window.addEventListener('mousemove', (e) => {
        const p = track(e);
        if (!G.ui.modal.isOpen()) G.main.dispatch('onMouseMove', p.x, p.y);
      });
      canvas.addEventListener('mouseenter', () => (this.mouse.inside = true));
      canvas.addEventListener('mouseleave', () => (this.mouse.inside = false));
      canvas.addEventListener('mousedown', (e) => {
        G.sfx.unlock();
        if (G.ui.modal.isOpen()) return;
        const p = track(e);
        G.main.dispatch('onMouseDown', p.x, p.y, e.button);
      });
      canvas.addEventListener('contextmenu', (e) => e.preventDefault());
      document.addEventListener('mousedown', () => G.sfx.unlock(), { once: true });

      window.addEventListener('keydown', (e) => {
        if (e.code === 'Backquote' || e.key === '~' || e.key === '`') {
          e.preventDefault();
          if (!e.repeat) G.ui.debug.toggle();
          return;
        }
        G.sfx.unlock();
        if (G.ui.modal.isOpen()) {
          if (e.code === 'Escape' && G.ui.modal.closable()) G.ui.modal.close();
          return;
        }
        if (BLOCK_DEFAULT.has(e.code) || /^Digit[1-6]$/.test(e.code)) e.preventDefault();
        this.keys[e.code] = true;
        if (e.repeat) return;
        G.main.dispatch('onKeyDown', e);
      });
      window.addEventListener('keyup', (e) => {
        this.keys[e.code] = false;
        G.main.dispatch('onKeyUp', e);
      });
      window.addEventListener('blur', () => {
        for (const k in this.keys) {
          if (this.keys[k]) G.main.dispatch('onKeyUp', { code: k });
          this.keys[k] = false;
        }
        G.main.dispatch('onBlur');
      });
    },
  };
})();
