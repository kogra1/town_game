/* Ironsand: tiny synthesized sound effects (WebAudio). Swap for samples later if desired. */
(function () {
  'use strict';
  const G = window.G;
  let ac = null;
  let master = null;
  let noiseBuf = null;
  const last = {};

  function ensure() {
    if (!ac) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ac = new AC();
      master = ac.createGain();
      master.gain.value = 0.22;
      master.connect(ac.destination);
    }
    if (ac.state === 'suspended') ac.resume();
    return ac;
  }

  function tone(f, dur, type = 'sine', vol = 0.5, f2 = null, delay = 0) {
    const t0 = ac.currentTime + delay;
    const o = ac.createOscillator();
    const g = ac.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f, t0);
    if (f2) o.frequency.exponentialRampToValueAtTime(f2, t0 + dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(vol, t0 + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g);
    g.connect(master);
    o.start(t0);
    o.stop(t0 + dur + 0.03);
  }

  function noise(dur, vol = 0.4, freq = 1200, delay = 0, type = 'lowpass') {
    if (!noiseBuf) {
      noiseBuf = ac.createBuffer(1, ac.sampleRate * 0.6, ac.sampleRate);
      const d = noiseBuf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    const t0 = ac.currentTime + delay;
    const src = ac.createBufferSource();
    src.buffer = noiseBuf;
    const f = ac.createBiquadFilter();
    f.type = type;
    f.frequency.value = freq;
    const g = ac.createGain();
    g.gain.setValueAtTime(vol, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(f);
    f.connect(g);
    g.connect(master);
    src.start(t0);
    src.stop(t0 + dur + 0.02);
  }

  const SOUNDS = {
    click: () => tone(700, 0.05, 'square', 0.12),
    error: () => tone(200, 0.12, 'square', 0.12, 150),
    hit: () => {
      noise(0.1, 0.45, 900);
      tone(170, 0.09, 'triangle', 0.3, 90);
    },
    punch: () => {
      noise(0.09, 0.5, 700);
      tone(120, 0.1, 'sine', 0.5, 60);
    },
    crit: () => {
      noise(0.16, 0.6, 2200);
      tone(330, 0.15, 'sawtooth', 0.22, 110);
    },
    block: () => {
      tone(1250, 0.08, 'square', 0.15, 900);
      tone(1900, 0.06, 'sine', 0.12);
    },
    miss: () => tone(150, 0.22, 'sawtooth', 0.22, 70),
    success: (o) => tone(480 * (o.pitch || 1), 0.07, 'triangle', 0.22, 720 * (o.pitch || 1)),
    star: () => [880, 1175, 1568].forEach((f, i) => tone(f, 0.1, 'triangle', 0.22, null, i * 0.05)),
    sparkle: () => tone(1800, 0.12, 'sine', 0.08, 2400),
    tick: () => tone(1046, 0.06, 'square', 0.1),
    skull: () => tone(180, 0.28, 'sawtooth', 0.12, 110),
    shard: () => [1318, 1760, 2349].forEach((f, i) => tone(f, 0.18, 'sine', 0.14, null, i * 0.06)),
    coin: () => {
      tone(988, 0.07, 'square', 0.12);
      tone(1319, 0.14, 'square', 0.12, null, 0.07);
    },
    levelup: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.16, 'triangle', 0.28, null, i * 0.09)),
    go: () => tone(660, 0.25, 'square', 0.18, 990),
    count: () => tone(440, 0.08, 'square', 0.12),
    shoot: () => noise(0.08, 0.22, 3200, 0, 'bandpass'),
    dash: () => noise(0.07, 0.12, 2500, 0, 'highpass'),
    heal: () => tone(440, 0.3, 'sine', 0.22, 880),
    boom: () => {
      noise(0.35, 0.7, 500);
      tone(90, 0.32, 'sine', 0.45, 40);
    },
    zap: () => {
      tone(1400, 0.22, 'sawtooth', 0.15, 180);
      noise(0.16, 0.3, 5000, 0, 'highpass');
    },
    fire: () => noise(0.45, 0.5, 800),
    poison: () => tone(220, 0.35, 'sine', 0.2, 140),
    victory: () => [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, 0.22, 'triangle', 0.25, null, i * 0.11)),
    defeat: () => [392, 330, 262, 196].forEach((f, i) => tone(f, 0.3, 'triangle', 0.22, null, i * 0.16)),
    buy: () => {
      tone(784, 0.07, 'square', 0.12);
      tone(1175, 0.12, 'square', 0.12, null, 0.06);
    },
    slam: () => {
      noise(0.3, 0.8, 400);
      tone(70, 0.3, 'sine', 0.5, 35);
    },
  };

  G.sfx = {
    /** Must run from a user gesture once so the browser allows audio. */
    unlock() {
      if (G.save.state.settings.sound) ensure();
    },
    play(name, o = {}) {
      if (!G.save.state || !G.save.state.settings.sound) return;
      const fn = SOUNDS[name];
      if (!fn || !ensure()) return;
      const now = performance.now();
      if (last[name] && now - last[name] < 35) return; // avoid stacking identical sounds
      last[name] = now;
      try {
        fn(o);
      } catch (e) {
        /* audio is best-effort */
      }
    },
  };
})();
