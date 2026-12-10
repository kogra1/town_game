/*
 * Ironsand: the five Training Room drills. Simulation only. Each drill
 * receives input commands (keyDown, mouseMove, mouseDown...) and advances in
 * update(dt); the renderer reads its fields and the scene drains `events`.
 */
(function () {
  'use strict';
  const G = window.G;
  const D = G.data;
  const U = G.util;
  const W = U.W;
  const H = U.H;
  const STEP = 1 / 120; // fixed sub-step so fast objects never tunnel through thin hit zones

  /* ================================================================ base */
  /*
   * Drills have no clock. A run lasts until the third strike, and the pace
   * (spawn rates, speeds, reaction windows) follows the combo streak: it starts
   * calm, rises gently with every success in a row, and drops back on a miss.
   */
  class Drill {
    constructor(id) {
      this.id = id;
      this.station = D.STATIONS.find((s) => s.id === id);
      this.elapsed = 0; // seconds of play so far
      this.time = 0; // includes countdown, for animation
      this.misses = 0; // strikes
      this.maxMisses = D.DRILL_MISSES;
      this.streak = 0;
      this.bestStreak = 0;
      this.successes = 0;
      this.xp = 0;
      this.mult = G.prog.trainingMult(id);
      this.xpScale = this.station.xpScale || 1; // evens out XP between drills
      this.shardMult = G.prog.shardMult();
      this.shards = 0;
      this.phase = 'countdown'; // countdown | play | done
      this.countdown = 2.5;
      this.events = [];
      this.endReason = null;
    }

    get playing() {
      return this.phase === 'play';
    }
    get comboMult() {
      return D.comboMult(this.streak);
    }
    /** 0 (calm) to 1 (top speed), driven by the current streak. */
    get pace() {
      return D.drillPace(this.streak);
    }

    /** A successful action: grows the streak (combo), awards XP, and may drop a shard. */
    success(x, y, base = 1, label = null) {
      this.streak++;
      this.bestStreak = Math.max(this.bestStreak, this.streak);
      this.successes++;
      const gain = D.DRILL_BASE_XP * this.xpScale * base * this.comboMult * this.mult;
      this.xp += gain;
      this.events.push({ type: 'success', x, y, xp: gain, label, streak: this.streak });
      if (Math.random() < D.shardDrillChance(this.streak) * this.shardMult) {
        this.shards++;
        this.events.push({ type: 'shard', x, y });
      }
      return gain;
    }

    /** A strike: resets the streak, and the third one ends the run. */
    miss(x, y, label = 'Miss!') {
      if (!this.playing) return;
      this.misses++;
      this.streak = 0;
      this.events.push({ type: 'miss', x, y, label, misses: this.misses });
      if (this.misses >= this.maxMisses) this.end('misses');
    }

    /** Lose the combo without taking a strike (e.g. striking a blank board in the Luck drill). */
    breakCombo(x, y, label) {
      if (!this.playing) return;
      const had = this.streak;
      this.streak = 0;
      this.events.push({ type: 'break', x, y, label, had });
    }

    end(reason) {
      if (this.phase === 'done') return;
      this.phase = 'done';
      this.endReason = reason;
      this.events.push({ type: 'end', reason });
    }

    update(dt) {
      this.time += dt;
      if (this.phase === 'countdown') {
        this.countdown -= dt;
        this.idle(dt);
        if (this.countdown <= 0) {
          this.phase = 'play';
          this.events.push({ type: 'go' });
        }
        return;
      }
      if (this.phase === 'done') {
        this.idle(dt);
        return;
      }
      let rem = dt;
      while (rem > 1e-6 && this.phase === 'play') {
        const h = Math.min(rem, STEP);
        this.elapsed += h;
        this.step(h);
        rem -= h;
      }
    }

    idle() {} // animation-only updates while not playing
    step() {}
    keyDown() {}
    keyUp() {}
    mouseMove() {}
    mouseDown() {}
  }

  /* ================================================================ Strength */
  const STR_KEYS = {
    ArrowLeft: 'left', KeyA: 'left',
    ArrowRight: 'right', KeyD: 'right',
    ArrowUp: 'up', KeyW: 'up',
    ArrowDown: 'down', KeyS: 'down',
  };

  class StrengthDrill extends Drill {
    constructor() {
      super('str');
      this.dummy = { x: 640, y: 650, scale: 1.3, wobble: 0, wobbleV: 0, hitDir: null, hitT: 0 };
      // Where each strike prompt is shown (matches the dummy's sides and head).
      this.targets = { left: { x: 468, y: 430 }, right: { x: 812, y: 430 }, up: { x: 640, y: 176 } };
      this.prompt = null; // { dir, t, max }
      this.gap = 0.25;
      this.star = null; // { x, y, t, max }
      this.starT = U.rand(3, 5);
      this.lastDir = null;
    }

    idle(dt) {
      const d = this.dummy;
      d.wobbleV += (-d.wobble * 90 - d.wobbleV * 7) * dt;
      d.wobble += d.wobbleV * dt;
      d.hitT = Math.max(0, d.hitT - dt);
    }

    /** Seconds to react to a prompt: 1.5s when calm, 0.62s at top pace. */
    promptWindow() {
      return U.lerp(1.5, 0.62, this.pace);
    }

    step(dt) {
      this.idle(dt);
      if (this.prompt) {
        this.prompt.t -= dt;
        if (this.prompt.t <= 0) {
          const p = this.targets[this.prompt.dir];
          this.prompt = null;
          this.gap = 0.35;
          this.miss(p.x, p.y, 'Too slow!');
        }
      } else {
        this.gap -= dt;
        if (this.gap <= 0) this.newPrompt();
      }
      if (this.star) {
        this.star.t -= dt;
        if (this.star.t <= 0) this.star = null;
      } else {
        this.starT -= dt;
        if (this.starT <= 0) {
          const side = U.chance(0.5) ? -1 : 1;
          this.star = { x: 640 + side * U.rand(230, 400), y: U.rand(240, 560), t: 1.9, max: 1.9 };
          this.starT = U.rand(3.5, 6);
          this.events.push({ type: 'sfx', id: 'sparkle' });
        }
      }
    }

    newPrompt() {
      const dirs = ['left', 'right', 'up'];
      let dir = U.pick(dirs);
      if (dir === this.lastDir && U.chance(0.5)) dir = U.pick(dirs.filter((d) => d !== dir));
      this.lastDir = dir;
      const w = this.promptWindow();
      this.prompt = { dir, t: w, max: w };
    }

    strike(dir) {
      const d = this.dummy;
      d.hitDir = dir;
      d.hitT = 0.25;
      d.wobbleV += dir === 'left' ? 2.2 : dir === 'right' ? -2.2 : U.chance(0.5) ? 0.9 : -0.9;
    }

    keyDown(code) {
      if (!this.playing) return;
      const dir = STR_KEYS[code];
      if (!dir) return;
      if (dir === 'down') {
        if (this.star) this.collectStar();
        else this.miss(640, 600, 'No star!');
        return;
      }
      if (!this.prompt) return; // pressing in the short gap between prompts is ignored
      const target = this.targets[this.prompt.dir];
      this.strike(dir);
      if (dir === this.prompt.dir) {
        const quick = this.prompt.t / this.prompt.max > 0.6;
        this.success(target.x, target.y, quick ? 1.25 : 1, quick ? 'Quick!' : null);
        this.events.push({ type: 'sfx', id: 'punch' });
        this.gap = U.lerp(0.32, 0.12, this.pace);
      } else {
        this.miss(target.x, target.y, 'Wrong side!');
        this.gap = 0.45;
      }
      this.prompt = null;
    }

    mouseDown(x, y, btn) {
      if (!this.playing || btn !== 0) return;
      if (this.star && U.dist(x, y, this.star.x, this.star.y) < 48) this.collectStar();
    }

    collectStar() {
      const s = this.star;
      this.star = null;
      this.success(s.x, s.y, 3, 'Bonus Star!');
      this.events.push({ type: 'sfx', id: 'star' });
    }
  }

  /* ================================================================ Defense */
  class DefenseDrill extends Drill {
    constructor() {
      super('def');
      this.c = { x: 640, y: 405, r: 34 }; // the character's body
      this.R = 104; // shield orbit radius
      this.half = 0.52; // half-width of the shield arc (radians)
      this.aim = -Math.PI / 2;
      this.mx = 640;
      this.my = 260;
      this.shots = [];
      this.spawnT = 0.4;
    }

    mouseMove(x, y) {
      this.mx = x;
      this.my = y;
    }

    idle() {
      if (Math.hypot(this.mx - this.c.x, this.my - this.c.y) > 4) this.aim = Math.atan2(this.my - this.c.y, this.mx - this.c.x);
    }

    step(dt) {
      this.idle();
      this.spawnT -= dt;
      if (this.spawnT <= 0) {
        this.spawn();
        if (U.chance(0.08 + 0.3 * this.pace)) this.spawn();
        this.spawnT = U.lerp(1.3, 0.6, this.pace) * U.rand(0.8, 1.2);
      }
      const c = this.c;
      for (const s of this.shots) {
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        s.rot += s.spin * dt;
        if (s.state !== 'fly') {
          s.t += dt;
          continue;
        }
        const d = U.dist(s.x, s.y, c.x, c.y);
        if (d <= this.R + s.r && d >= this.R - 20) {
          const ang = Math.atan2(s.y - c.y, s.x - c.x);
          if (Math.abs(U.angleDiff(ang, this.aim)) <= this.half) {
            s.state = 'blocked';
            s.t = 0;
            const nx = (s.x - c.x) / d;
            const ny = (s.y - c.y) / d;
            const dot = s.vx * nx + s.vy * ny;
            s.vx = (s.vx - 2 * dot * nx) * 0.6;
            s.vy = (s.vy - 2 * dot * ny) * 0.6;
            s.spin = U.rand(-12, 12);
            const heavy = s.kind === 'heavy';
            this.success(s.x, s.y, heavy ? 2 : 1, heavy ? 'Heavy block!' : null);
            this.events.push({ type: 'block', x: s.x, y: s.y, heavy });
            continue;
          }
        }
        if (d <= c.r + s.r * 0.6) {
          s.state = 'hit';
          s.t = 0;
          s.vx *= 0.1;
          s.vy *= 0.1;
          this.miss(c.x, c.y - 80, 'Ouch!');
        }
      }
      this.shots = this.shots.filter(
        (s) => (s.state === 'fly' || s.t < 0.7) && s.x > -120 && s.x < W + 120 && s.y > -120 && s.y < H + 120
      );
    }

    spawn() {
      const left = U.chance(0.5);
      const x = left ? -24 : W + 24;
      const y = U.rand(80, H - 30);
      const roll = Math.random();
      const kind = roll < 0.14 + 0.1 * this.pace ? 'heavy' : roll < 0.55 ? 'arrow' : 'rock';
      const base = kind === 'arrow' ? U.rand(280, 370) : kind === 'heavy' ? U.rand(170, 230) : U.rand(210, 290);
      const speed = base * (1 + 0.55 * this.pace);
      const a = Math.atan2(this.c.y + U.rand(-10, 10) - y, this.c.x + U.rand(-10, 10) - x);
      this.shots.push({
        x, y,
        vx: Math.cos(a) * speed,
        vy: Math.sin(a) * speed,
        r: kind === 'heavy' ? 17 : kind === 'arrow' ? 7 : 12,
        kind,
        state: 'fly',
        t: 0,
        rot: a,
        spin: kind === 'arrow' ? 0 : U.rand(-6, 6),
      });
    }
  }

  /* ================================================================ Accuracy (first person) */
  /*
   * A first-person archery range. Targets stand at a depth Z (metres) and are
   * projected onto the screen; an arrow flies straight down the line of sight
   * through the point you clicked, and hits whatever is under that point when
   * it reaches the target's depth. Moving targets therefore need a lead.
   * Only a target that drops unhit is a strike; a wasted arrow costs nothing
   * but reload time, so the pace keeps climbing until targets start escaping.
   */
  const FP = {
    HORIZON: 300, // screen y of the horizon
    F: 620, // focal length in pixels
    CAM_H: 1.7, // eye height in metres
    Z_MAX: 34, // the hay wall at the end of the range
    ARROW_SPEED: 45, // metres per second
    RELOAD: 0.42,
    TOP: 104, // keep targets below the HUD
  };

  class AccuracyDrill extends Drill {
    constructor() {
      super('acc');
      this.mx = 640;
      this.my = 300;
      this.cool = 0;
      this.recoil = 0;
      this.arrows = [];
      this.targets = [];
      this.spawnT = 0.4;
      this.nextId = 1;
    }

    static project(X, Y, Z) {
      const k = FP.F / Z;
      return { x: 640 + X * k, y: FP.HORIZON + (FP.CAM_H - Y) * k, k };
    }

    mouseMove(x, y) {
      this.mx = x;
      this.my = y;
    }

    idle(dt) {
      if (!dt) return;
      this.cool = Math.max(0, this.cool - dt);
      this.recoil = Math.max(0, this.recoil - dt * 4);
    }

    mouseDown(x, y, btn) {
      if (!this.playing || btn !== 0 || this.cool > 0) return;
      this.mouseMove(x, y);
      this.arrows.push({ ax: x, ay: y, z: 0.6, hits: 0 });
      this.cool = FP.RELOAD;
      this.recoil = 1;
      this.events.push({ type: 'sfx', id: 'shoot' });
    }

    place(t) {
      const k = FP.F / t.Z;
      t.sx = 640 + t.X * k;
      t.sy = FP.HORIZON + (FP.CAM_H - t.Y) * k;
      t.sr = t.R * k;
      t.gy = FP.HORIZON + FP.CAM_H * k; // where its post meets the ground
    }

    live() {
      return this.targets.filter((t) => !t.hit && !t.gone);
    }

    step(dt) {
      this.idle(dt);
      const p = this.pace;
      const maxT = 2 + Math.round(p * 3);
      const live = this.live().length;
      this.spawnT -= dt;
      if (this.spawnT <= 0 && live < maxT) {
        if (U.chance(0.22) && live <= maxT - 2) this.spawnPair();
        else this.spawnTarget();
        this.spawnT = U.lerp(1.2, 0.5, p) * U.rand(0.8, 1.2);
      }

      for (const t of this.targets) {
        t.age += dt;
        if (t.hit || t.gone) {
          t.fade += dt;
          continue;
        }
        if (t.vx) {
          t.X += t.vx * dt;
          if (t.X < t.xMin || t.X > t.xMax) {
            t.X = U.clamp(t.X, t.xMin, t.xMax);
            t.vx = -t.vx;
          }
        }
        if (t.bob) t.Y = t.Y0 + Math.sin(t.age * t.bobW) * t.bob;
        this.place(t);
        if (t.age >= t.life) {
          t.gone = true;
          t.fade = 0;
          this.miss(t.sx, t.sy, 'Got away!');
        }
      }

      for (const a of this.arrows) {
        const z0 = a.z;
        a.z += FP.ARROW_SPEED * dt;
        // nearest first, so one arrow can pierce a lined-up pair
        const crossed = this.live().filter((t) => t.Z > z0 && t.Z <= a.z).sort((m, n) => m.Z - n.Z);
        for (const t of crossed) {
          const d = U.dist(a.ax, a.ay, t.sx, t.sy);
          if (d > t.sr) continue;
          t.hit = true;
          t.fade = 0;
          a.hits++;
          const bull = d <= t.sr * 0.3;
          const label = a.hits > 1 ? `Pierce ×${a.hits}!` : bull ? 'Bullseye!' : t.small ? 'Long shot!' : null;
          this.success(t.sx, t.sy, a.hits * (bull ? 1.5 : 1) * (t.small ? 1.3 : 1), label);
          this.events.push({ type: 'pop', x: t.sx, y: t.sy, r: t.sr, hits: a.hits });
        }
        if (a.z >= FP.Z_MAX) {
          a.out = true;
          // A wasted arrow costs only the reload; strikes come from targets that get away.
          if (!a.hits) this.events.push({ type: 'whiff', x: a.ax, y: a.ay });
        }
      }
      this.arrows = this.arrows.filter((a) => !a.out);
      this.targets = this.targets.filter((t) => !((t.hit || t.gone) && t.fade > 0.45));
    }

    clearOf(list) {
      const others = this.live();
      return list.every((t) => t.sy - t.sr - 30 > FP.TOP && t.sx - t.sr > 20 && t.sx + t.sr < W - 20 && t.gy < H) &&
        list.every((t) => others.every((o) => U.dist(o.sx, o.sy, t.sx, t.sy) > o.sr + t.sr + 26));
    }

    makeTarget(o) {
      const t = Object.assign({
        id: this.nextId++, age: 0, hit: false, gone: false, fade: 0,
        vx: 0, xMin: -99, xMax: 99, bob: 0, bobW: 2, R: 0.5, small: false, pair: false,
      }, o);
      t.Y0 = t.Y;
      this.place(t);
      return t;
    }

    spawnTarget() {
      const p = this.pace;
      for (let i = 0; i < 40; i++) {
        const Z = U.rand(6, U.lerp(15, 24, p));
        const half = (590 / FP.F) * Z; // world half-width visible at this depth, less a margin
        const small = Z > 15 && U.chance(0.5);
        const move = U.chance(U.lerp(0.2, 0.65, p));
        const t = this.makeTarget({
          X: U.rand(-half * 0.85, half * 0.85),
          Y: U.rand(1.1, 2.5),
          Z,
          R: small ? 0.38 : 0.5,
          small,
          life: U.lerp(4.4, 2.5, p) * U.rand(0.9, 1.1),
          vx: move ? U.rand(0.9, U.lerp(1.6, 3.4, p)) * (U.chance(0.5) ? 1 : -1) : 0,
          xMin: -half * 0.85,
          xMax: half * 0.85,
          bob: !move && U.chance(0.35 * p) ? U.rand(0.25, 0.5) : 0,
          bobW: U.rand(1.6, 2.6),
        });
        if (!this.clearOf([t])) continue;
        this.targets.push(t);
        return;
      }
    }

    /** Two still targets on nearly the same line of sight: aim at the overlap to pierce both. */
    spawnPair() {
      const p = this.pace;
      for (let i = 0; i < 40; i++) {
        const Z1 = U.rand(7, 11);
        const Z2 = Z1 + U.rand(5, 9);
        const sx = U.rand(260, 1020);
        const sy = U.rand(215, 330);
        const r1 = (0.5 * FP.F) / Z1;
        const ang = U.rand(-2.6, -0.5); // the far one peeks out above and to one side
        const fx = sx + Math.cos(ang) * r1 * 0.75;
        const fy = sy + Math.sin(ang) * r1 * 0.75;
        const toWorld = (x, y, Z) => ({ X: ((x - 640) * Z) / FP.F, Y: FP.CAM_H - ((y - FP.HORIZON) * Z) / FP.F, Z });
        const life = U.lerp(5.2, 3.6, p);
        const near = this.makeTarget(Object.assign(toWorld(sx, sy, Z1), { life, pair: true }));
        const far = this.makeTarget(Object.assign(toWorld(fx, fy, Z2), { life, pair: true }));
        if (near.Y < 0.9 || far.Y < 0.9) continue;
        if (!this.clearOf([near, far])) continue;
        this.targets.push(far, near);
        return;
      }
      this.spawnTarget();
    }
  }
  AccuracyDrill.FP = FP;

  /* ================================================================ Agility */
  class AgilityDrill extends Drill {
    constructor() {
      super('agi');
      this.area = { x: 140, y: 150, w: 1000, h: 520 };
      this.p = { x: 640, y: 420, r: 17, inv: 0, face: 1, moving: false };
      this.keys = {};
      this.hazards = [];
      this.spawnT = 0.5;
    }

    keyDown(code) {
      this.keys[code] = true;
    }
    keyUp(code) {
      this.keys[code] = false;
    }

    idle(dt) {
      this.move(dt);
    }

    move(dt) {
      const k = this.keys;
      let mx = (k.ArrowRight || k.KeyD ? 1 : 0) - (k.ArrowLeft || k.KeyA ? 1 : 0);
      let my = (k.ArrowDown || k.KeyS ? 1 : 0) - (k.ArrowUp || k.KeyW ? 1 : 0);
      const len = Math.hypot(mx, my);
      const p = this.p;
      const a = this.area;
      p.moving = len > 0;
      if (len > 0) {
        mx /= len;
        my /= len;
        if (mx) p.face = Math.sign(mx);
      }
      const sp = 370;
      p.x = U.clamp(p.x + mx * sp * dt, a.x + p.r, a.x + a.w - p.r);
      p.y = U.clamp(p.y + my * sp * dt, a.y + p.r, a.y + a.h - p.r);
      p.inv = Math.max(0, p.inv - dt);
    }

    step(dt) {
      this.move(dt);
      const a = this.area;
      const p = this.p;
      this.spawnT -= dt;
      if (this.spawnT <= 0) {
        this.spawnHazard(p.x, p.y);
        if (U.chance(0.1 + 0.35 * this.pace)) this.spawnHazard(U.rand(a.x + 80, a.x + a.w - 80), U.rand(a.y + 60, a.y + a.h - 60));
        this.spawnT = U.lerp(1.55, 0.9, this.pace) * U.rand(0.85, 1.15);
      }

      for (const hz of this.hazards) {
        hz.t += dt;
        if (hz.done) {
          hz.fade += dt;
          continue;
        }
        if (hz.t < hz.warn) continue;
        const at = hz.t - hz.warn;
        let dist = Infinity;
        let reach = 0;
        if (hz.type === 'spikes') {
          dist = U.dist(p.x, p.y, hz.x, hz.y);
          reach = hz.r + p.r * 0.4;
          if (at > hz.activeDur) hz.done = true;
        } else if (hz.type === 'boulder') {
          const travel = at * hz.speed;
          const len = hz.orient === 'h' ? a.w : a.h;
          const start = (hz.orient === 'h' ? a.x : a.y) - hz.br;
          const end = (hz.orient === 'h' ? a.x + a.w : a.y + a.h) + hz.br;
          const pos = hz.dir > 0 ? start + travel : end - travel;
          if (hz.orient === 'h') {
            hz.bx = pos;
            hz.by = hz.lane;
          } else {
            hz.bx = hz.lane;
            hz.by = pos;
          }
          hz.roll = (travel / hz.br) * hz.dir;
          dist = U.dist(p.x, p.y, hz.bx, hz.by);
          reach = hz.br + p.r * 0.8;
          if (travel > len + hz.br * 2) hz.done = true;
        } else if (hz.type === 'pendulum') {
          const k = Math.min(1, at / hz.swing);
          hz.ang = U.lerp(hz.a0, hz.a1, U.easeInOut(k));
          hz.bx = hz.ax + Math.sin(hz.ang) * hz.L;
          hz.by = hz.ay + Math.cos(hz.ang) * hz.L;
          dist = U.dist(p.x, p.y, hz.bx, hz.by);
          reach = hz.br + p.r * 0.8;
          if (k >= 1) hz.done = true;
        }
        hz.minGap = Math.min(hz.minGap, dist - reach);
        if (dist < reach && !hz.hit) {
          hz.hit = true;
          if (p.inv <= 0) {
            p.inv = 1.0;
            const label = hz.type === 'spikes' ? 'Spiked!' : hz.type === 'boulder' ? 'Flattened!' : 'Sliced!';
            this.miss(p.x, p.y - 60, label);
          }
        }
        if (hz.done && !hz.hit) {
          const close = hz.minGap < 30;
          this.success(p.x, p.y - 60, close ? 1.5 : 1, close ? 'Close call!' : null);
        }
      }
      this.hazards = this.hazards.filter((hz) => !hz.done || hz.fade < 0.45);
    }

    /** Spawn a hazard whose danger zone covers (tx, ty), usually where the player stands. */
    spawnHazard(tx, ty) {
      const a = this.area;
      const warnMul = U.lerp(1, 0.76, this.pace);
      const roll = Math.random();
      const base = { t: 0, fade: 0, hit: false, done: false, minGap: Infinity };
      if (roll < 0.4) {
        const r = U.rand(62, 86);
        this.hazards.push(Object.assign(base, {
          type: 'spikes',
          x: U.clamp(tx + U.rand(-40, 40), a.x + r, a.x + a.w - r),
          y: U.clamp(ty + U.rand(-40, 40), a.y + r, a.y + a.h - r),
          r,
          warn: 1.05 * warnMul,
          activeDur: 0.45,
        }));
      } else if (roll < 0.72) {
        const orient = U.chance(0.6) ? 'h' : 'v';
        const lane = orient === 'h'
          ? U.clamp(ty + U.rand(-18, 18), a.y + 44, a.y + a.h - 44)
          : U.clamp(tx + U.rand(-18, 18), a.x + 44, a.x + a.w - 44);
        this.hazards.push(Object.assign(base, {
          type: 'boulder', orient, lane,
          dir: U.chance(0.5) ? 1 : -1,
          br: 40,
          speed: U.lerp(800, 1000, this.pace),
          warn: 1.2 * warnMul,
          bx: -999, by: -999, roll: 0,
        }));
      } else {
        const ax = U.clamp(tx + U.rand(-170, 170), a.x + 40, a.x + a.w - 40);
        const ay = a.y - 64; // hangs from the beam drawn above the arena
        const L = U.clamp(U.dist(ax, ay, tx, ty) + U.rand(-12, 12), 140, 640);
        const thp = Math.atan2(tx - ax, ty - ay); // angle from straight down
        const dir = U.chance(0.5) ? 1 : -1;
        const span = 1.0;
        this.hazards.push(Object.assign(base, {
          type: 'pendulum', ax, ay, L,
          a0: thp - span * dir,
          a1: thp + span * dir,
          ang: thp - span * dir,
          br: 32,
          swing: 0.75,
          warn: 1.15 * warnMul,
        }));
      }
    }
  }

  /* ================================================================ Luck (strike on command) */
  /*
   * A signboard flips to show a command. "!" means strike now (click or Space);
   * a gold "!" is a lucky crit worth triple; a skull means hold back. Striking a
   * skull or letting a "!" pass is a strike against you. Striking at a blank
   * board only breaks the combo. Fast reactions score a critical bonus. At
   * higher pace some skulls are fake-outs that flip to "!" after a beat.
   */
  const SIGN = { x: 640, y: 214 };

  class LuckDrill extends Drill {
    constructor() {
      super('crit');
      this.dummy = { x: 745, y: 690, scale: 1.0, shake: 0, hitT: 0 };
      this.hero = { x: 560, y: 692, swing: 0 };
      this.sign = SIGN;
      this.sig = null; // { kind: 'go' | 'gold' | 'skull', age, life }
      this.gapT = 1.1;
      this.lastKind = null;
      this.lock = 0;
      this.lastRt = null;
    }

    idle(dt) {
      if (!dt) return;
      const d = this.dummy;
      d.shake = Math.max(0, d.shake - dt * 4);
      d.hitT = Math.max(0, d.hitT - dt);
      this.hero.swing = Math.max(0, this.hero.swing - dt * 4);
      this.lock = Math.max(0, this.lock - dt);
    }

    nextGap() {
      const p = this.pace;
      this.gapT = U.rand(U.lerp(0.8, 0.35, p), U.lerp(1.7, 0.8, p));
    }

    spawnSignal() {
      const p = this.pace;
      let kind = U.chance(U.lerp(0.22, 0.4, p)) ? 'skull' : U.chance(0.1) ? 'gold' : 'go';
      if (kind === 'skull' && this.lastKind === 'skull' && U.chance(0.6)) kind = 'go';
      const life = kind === 'skull' ? U.lerp(1.05, 0.8, p) : U.lerp(1.25, 0.5, p) * (kind === 'gold' ? 0.9 : 1);
      // Past half pace, some skulls are fake-outs that flip to "!" a moment later.
      const flipAt = kind === 'skull' && p > 0.5 && U.chance(0.3 * p) ? U.rand(0.3, 0.5) : 0;
      this.sig = { kind, age: 0, life, flipAt };
      this.lastKind = kind;
      this.events.push({ type: 'signal', kind });
    }

    step(dt) {
      this.idle(dt);
      const s = this.sig;
      if (!s) {
        this.gapT -= dt;
        if (this.gapT <= 0) this.spawnSignal();
        return;
      }
      s.age += dt;
      if (s.flipAt && s.age >= s.flipAt) {
        // the skull turns into a "!" and the reaction clock starts now
        this.sig = { kind: 'go', age: 0, life: U.lerp(0.9, 0.55, this.pace), flipped: true };
        this.events.push({ type: 'signal', kind: 'go', flipped: true });
        return;
      }
      if (s.age >= s.life) {
        this.sig = null;
        this.nextGap();
        if (s.kind === 'skull') this.success(SIGN.x, SIGN.y + 110, 0.5, 'Held steady');
        else this.miss(SIGN.x, SIGN.y + 110, 'Too slow!');
      }
    }

    strike() {
      if (!this.playing || this.lock > 0) return;
      this.lock = 0.12;
      this.hero.swing = 1;
      const s = this.sig;
      const d = this.dummy;
      if (!s) {
        this.breakCombo(SIGN.x, SIGN.y + 110, 'Too early!');
        this.events.push({ type: 'sfx', id: 'dash' });
        return;
      }
      this.sig = null;
      this.nextGap();
      if (s.kind === 'skull') {
        d.shake = 0.6;
        this.events.push({ type: 'curse', x: d.x, y: d.y - 200 });
        this.miss(SIGN.x, SIGN.y + 110, 'Cursed!');
        return;
      }
      const rt = s.age;
      this.lastRt = rt;
      const fast = rt < 0.32;
      const golden = s.kind === 'gold';
      d.shake = 1;
      d.hitT = 0.15;
      const label = golden ? 'Lucky crit!' : fast ? 'Critical!' : null;
      this.success(d.x - 10, d.y - 210, (golden ? 3 : 1) * (fast ? 1.5 : 1), label);
      this.events.push({ type: 'crit', x: d.x - 30, y: d.y - 190, golden, fast, rt });
    }

    mouseDown(x, y, btn) {
      if (btn === 0) this.strike();
    }
    keyDown(code) {
      if (code === 'Space' || code === 'Enter') this.strike();
    }
  }

  G.drills = { str: StrengthDrill, def: DefenseDrill, acc: AccuracyDrill, agi: AgilityDrill, crit: LuckDrill };
  G.Drill = Drill;
})();
