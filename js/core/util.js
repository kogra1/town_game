/* Ironsand: core utilities. Defines the global `G` namespace every module hangs off. */
(function () {
  'use strict';
  const G = (window.G = window.G || {});
  G.scenes = {};
  G.render = {};
  G.drills = {};

  const U = (G.util = {});

  U.W = 1280;
  U.H = 720;
  U.TAU = Math.PI * 2;

  U.clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  U.lerp = (a, b, t) => a + (b - a) * t;
  U.rand = (a, b) => a + Math.random() * (b - a);
  U.randInt = (a, b) => Math.floor(a + Math.random() * (b - a + 1));
  U.chance = (p) => Math.random() < p;
  U.pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
  U.dist = (x1, y1, x2, y2) => Math.hypot(x2 - x1, y2 - y1);
  U.easeOut = (t) => 1 - (1 - t) * (1 - t);
  U.easeIn = (t) => t * t;
  U.easeInOut = (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);

  /** Signed shortest difference b - a between two angles, in (-PI, PI]. */
  U.angleDiff = (a, b) => {
    let d = (b - a) % U.TAU;
    if (d > Math.PI) d -= U.TAU;
    if (d < -Math.PI) d += U.TAU;
    return d;
  };

  /** Distance from point (px,py) to the segment (x1,y1)-(x2,y2). */
  U.segPointDist = (x1, y1, x2, y2, px, py) => {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const l2 = dx * dx + dy * dy;
    let t = l2 ? ((px - x1) * dx + (py - y1) * dy) / l2 : 0;
    t = U.clamp(t, 0, 1);
    return Math.hypot(px - (x1 + dx * t), py - (y1 + dy * t));
  };

  U.inRect = (x, y, r) => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;

  /** Small deterministic RNG (for decoration that must not flicker between frames). */
  U.seeded = (seed) => () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };

  /** 1234 -> "1,234", 52300 -> "52.3k", 1200000 -> "1.2M". */
  U.fmt = (n) => {
    n = Math.floor(n);
    if (n >= 1e6) return (n / 1e6).toFixed(n >= 1e7 ? 1 : 2).replace(/\.?0+$/, '') + 'M';
    if (n >= 1e5) return Math.round(n / 1e3) + 'k';
    if (n >= 1e4) return (n / 1e3).toFixed(1).replace(/\.0$/, '') + 'k';
    return n.toLocaleString('en-US');
  };
  U.pct = (v, d = 0) => (v * 100).toFixed(d) + '%';

  /** Tiny DOM builder: h('div', {class:'x', onclick: fn}, 'text', child, [more]) */
  U.h = function (tag, props, ...kids) {
    const el = document.createElement(tag);
    if (props) {
      for (const k in props) {
        const v = props[k];
        if (v == null || v === false) continue;
        if (k === 'class') el.className = v;
        else if (k === 'html') el.innerHTML = v;
        else if (k === 'text') el.textContent = v;
        else if (k === 'style') el.style.cssText = v;
        else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2), v);
        else if (k === 'disabled') el.disabled = true;
        else el.setAttribute(k, v === true ? '' : v);
      }
    }
    const add = (c) => {
      if (c == null || c === false) return;
      if (Array.isArray(c)) c.forEach(add);
      else el.appendChild(c instanceof Node ? c : document.createTextNode(String(c)));
    };
    kids.forEach(add);
    return el;
  };

  /** Minimal pub/sub. on() returns an unsubscribe function. */
  G.bus = {
    _h: {},
    on(ev, fn) {
      (this._h[ev] = this._h[ev] || []).push(fn);
      return () => {
        const list = this._h[ev];
        const i = list ? list.indexOf(fn) : -1;
        if (i >= 0) list.splice(i, 1);
      };
    },
    emit(ev, data) {
      const list = this._h[ev];
      if (list) list.slice().forEach((fn) => fn(data));
    },
  };
})();
