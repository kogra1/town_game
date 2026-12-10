/*
 * Ironsand: arena battle simulation. Pure game state and combat math;
 * it never draws. The renderer reads this state, and the scene drains
 * `events` each frame to spawn effects and sounds.
 */
(function () {
  'use strict';
  const G = window.G;
  const D = G.data;
  const U = G.util;

  const PLAYER_HOME = { x: 250, y: 575 };
  const ENEMY_SLOTS = [
    { x: 850, y: 580 },
    { x: 990, y: 548 },
    { x: 1115, y: 605 },
  ];
  const REACH = 74; // gap kept between fighters when a melee strike lands
  const DASH_OUT = 0.16;
  const DASH_BACK = 0.22;

  class Battle {
    /** opts: { mode: 'stage' | 'survival', stage } */
    constructor(opts) {
      const s = G.save.state;
      this.mode = opts.mode === 'survival' ? 'survival' : 'stage';
      this.stage = opts.stage || 1;
      this.wave = 1;
      this.d = G.prog.derived();
      this.talents = new Set(s.talents.slots.filter(Boolean));
      const d = this.d;
      this.player = {
        x: PLAYER_HOME.x,
        y: PLAYER_HOME.y,
        homeX: PLAYER_HOME.x,
        scale: 1,
        hp: d.maxHp,
        maxHp: d.maxHp,
        meleeT: 0.4,
        rangedT: 0.9,
        action: null,
        queue: [],
        buffs: { ironSkin: 0, rage: 0 },
        hurt: 0,
        swing: 0,
        shoot: 0,
        secondChance: this.talents.has('secondChance'),
        dead: false,
      };
      this.skills = s.skills.slots.map((id) => (id ? { id, cd: 0, max: D.SKILLS[id].cd * d.skillCdMult } : null));
      this.consUsed = {};
      this.resetConsumableUses();
      this.enemies = [];
      this.projectiles = [];
      this.events = [];
      this.time = 0;
      this.state = 'intro'; // intro | fight | waveClear | victory | defeat
      this.stateT = 1.5;
      this.goldEarned = 0;
      this.shards = 0; // shards found this battle (added to the save as they drop)
      this.wavesCleared = 0;
      this.result = null;
      this.nextId = 1;
      this.spawn();
    }

    /* ------------------------------------------------------------ setup */
    resetConsumableUses() {
      for (const id of D.CONSUMABLE_ORDER) this.consUsed[id] = 0;
    }

    spawn() {
      this.spec = this.mode === 'survival' ? D.survivalWave(this.wave) : D.stageSpec(this.stage);
      this.enemies = this.spec.enemies.map((e, i) => this.makeEnemy(e, i));
      this.projectiles = [];
    }

    makeEnemy(e, i) {
      const T = D.ENEMY_TYPES[e.type];
      const slot = ENEMY_SLOTS[i] || ENEMY_SLOTS[ENEMY_SLOTS.length - 1];
      return {
        id: this.nextId++,
        type: e.type,
        name: e.name,
        look: e.look,
        boss: e.type === 'boss',
        kind: T.kind,
        x: slot.x + 360 + i * 60,
        y: slot.y,
        homeX: slot.x,
        scale: T.scale,
        hp: e.hp,
        maxHp: e.hp,
        dmg: e.dmg,
        cd: T.cd,
        atkT: U.rand(0.7, 1.4) + i * 0.45,
        slamT: U.rand(4.5, 6),
        windup: 0,
        stun: 0,
        dots: [],
        action: null,
        hurt: 0,
        swing: 0,
        dead: false,
        deathT: 0,
      };
    }

    /* ------------------------------------------------------------ queries */
    alive() {
      return this.enemies.filter((e) => !e.dead);
    }
    frontEnemy() {
      let best = null;
      for (const e of this.enemies) if (!e.dead && (!best || e.homeX < best.homeX)) best = e;
      return best;
    }
    randomEnemy() {
      const a = this.alive();
      return a.length ? U.pick(a) : null;
    }
    get avgAttack() {
      return (this.d.meleeDmg + this.d.rangedDmg) / 2;
    }
    get boss() {
      return this.enemies.find((e) => e.boss && !e.dead) || null;
    }

    /* ------------------------------------------------------------ main update */
    update(dt) {
      this.time += dt;
      this.decayCosmetics(dt);

      if (this.state === 'victory' || this.state === 'defeat') {
        this.updateProjectiles(dt, true);
        if (this.player.action) this.stepPlayerAction(dt);
        return;
      }

      if (this.state === 'intro') {
        this.stateT -= dt;
        for (const e of this.enemies) e.x = Math.max(e.homeX, e.x - 520 * dt);
        if (this.stateT <= 0) {
          this.state = 'fight';
          this.events.push({ type: 'fight' });
        }
        return;
      }

      if (this.state === 'waveClear') {
        this.stateT -= dt;
        if (this.player.action) this.stepPlayerAction(dt);
        if (this.stateT <= 0) {
          this.wave++;
          this.spawn();
          this.state = 'intro';
          this.stateT = 1.3;
          this.events.push({ type: 'wave', wave: this.wave });
        }
        return;
      }

      // fight
      this.updatePlayer(dt);
      this.updateEnemies(dt);
      this.updateProjectiles(dt, false);
      this.checkEnd();
    }

    decayCosmetics(dt) {
      const p = this.player;
      p.hurt = Math.max(0, p.hurt - dt * 4);
      p.swing = Math.max(0, p.swing - dt * 5);
      p.shoot = Math.max(0, p.shoot - dt * 3);
      for (const e of this.enemies) {
        e.hurt = Math.max(0, e.hurt - dt * 4);
        e.swing = Math.max(0, e.swing - dt * 4);
        if (e.dead) e.deathT += dt;
      }
    }

    /* ------------------------------------------------------------ player */
    updatePlayer(dt) {
      const p = this.player;
      const d = this.d;
      for (const k in p.buffs) p.buffs[k] = Math.max(0, p.buffs[k] - dt);
      for (const s of this.skills) if (s) s.cd = Math.max(0, s.cd - dt);

      const front = this.frontEnemy();

      // Melee and ranged run on independent cooldown timers.
      p.meleeT -= dt;
      if (p.meleeT <= 0 && front && !p.action && p.queue.length === 0) {
        p.queue.push({ hits: [1], basic: true });
        p.meleeT = d.meleeCd;
      }
      p.rangedT -= dt;
      if (p.rangedT <= 0 && front) {
        this.fire('player', p, this.randomEnemy(), d.rangedDmg, 'arrow', 0);
        p.rangedT = d.rangedCd;
        p.shoot = 1;
        this.events.push({ type: 'sfx', id: 'shoot' });
      }

      if (!p.action && p.queue.length) this.startPlayerAction(p.queue.shift());
      if (p.action) this.stepPlayerAction(dt);
    }

    startPlayerAction(a) {
      const target = this.frontEnemy();
      if (!target) return;
      a.target = target;
      a.phase = 'out';
      a.t = 0;
      a.fromX = this.player.x;
      a.hitIdx = 0;
      a.nextHit = 0;
      this.player.action = a;
      this.events.push({ type: 'sfx', id: 'dash' });
    }

    stepPlayerAction(dt) {
      const p = this.player;
      const a = p.action;
      a.t += dt;
      if (a.phase === 'out') {
        if (a.target.dead) {
          const nt = this.frontEnemy();
          if (nt) a.target = nt;
          else return this.playerReturn(a);
        }
        const destX = a.target.x - REACH * a.target.scale;
        const k = Math.min(1, a.t / DASH_OUT);
        p.x = U.lerp(a.fromX, destX, U.easeOut(k));
        if (k >= 1) {
          a.phase = 'strike';
          a.t = 0;
        }
      } else if (a.phase === 'strike') {
        a.nextHit -= dt;
        if (a.nextHit <= 0 && a.hitIdx < a.hits.length) {
          if (this.state === 'fight') this.playerStrike(a, a.hits[a.hitIdx]);
          a.hitIdx++;
          a.nextHit = a.interval || 0.14;
          p.swing = 1;
        }
        if (a.hitIdx >= a.hits.length && a.nextHit <= 0) this.playerReturn(a);
      } else {
        const k = Math.min(1, a.t / DASH_BACK);
        p.x = U.lerp(a.fromX, p.homeX, U.easeOut(k));
        if (k >= 1) {
          p.x = p.homeX;
          p.action = null;
        }
      }
    }

    playerReturn(a) {
      a.phase = 'back';
      a.t = 0;
      a.fromX = this.player.x;
    }

    playerStrike(a, mult) {
      const d = this.d;
      let targets;
      if (a.aoe) targets = this.alive();
      else {
        const t = a.target && !a.target.dead ? a.target : this.frontEnemy();
        targets = t ? [t] : [];
      }
      for (const e of targets) {
        const dmg = this.hitEnemy(e, d.meleeDmg * mult, { source: 'melee' });
        if (a.stun) this.stunEnemy(e, a.stun);
        if (a.dot) this.addDot(e, a.dot.total * d.meleeDmg, a.dot.dur, a.dot.kind);
        if (a.basic && this.talents.has('concussion') && !e.dead && Math.random() < 0.15) this.stunEnemy(e, 1);
        if (this.talents.has('vampiric') && dmg > 0) this.healPlayer(dmg * 0.05, true);
      }
      if (targets.length) this.events.push({ type: 'sfx', id: 'hit' });
    }

    healPlayer(amount, quiet) {
      const p = this.player;
      if (p.dead) return 0;
      const before = p.hp;
      p.hp = Math.min(p.maxHp, p.hp + amount);
      const healed = Math.round(p.hp - before);
      if (healed > 0 && !quiet) this.events.push({ type: 'heal', x: p.x, y: p.y - 150, amount: healed });
      return healed;
    }

    /* ------------------------------------------------------------ damage */
    hitEnemy(e, raw, opt = {}) {
      if (e.dead) return 0;
      let dmg = raw;
      if (!opt.noRage && this.player.buffs.rage > 0) dmg *= D.CONSUMABLES.rage.mult;
      const crit = !opt.noCrit && Math.random() < this.d.critChance;
      if (crit) dmg *= D.CRIT_MULT;
      dmg = Math.max(1, Math.round(dmg));
      e.hp -= dmg;
      e.hurt = 1;
      this.events.push({ type: 'damage', x: e.x, y: e.y - 135 * e.scale, amount: dmg, crit, toPlayer: false, source: opt.source || 'melee' });
      // Your own melee and ranged attacks can knock a shard loose.
      const src = opt.source || 'melee';
      if ((src === 'melee' || src === 'ranged') && Math.random() < D.SHARD_HIT_CHANCE * this.d.shardMult) {
        this.shards++;
        G.prog.addShards(1);
        this.events.push({ type: 'shard', x: e.x, y: e.y - 100 * e.scale });
      }
      if (e.hp <= 0) this.killEnemy(e);
      return dmg;
    }

    killEnemy(e) {
      e.hp = 0;
      e.dead = true;
      e.deathT = 0;
      e.action = null;
      e.windup = 0;
      e.dots = [];
      this.events.push({ type: 'death', x: e.x, y: e.y - 60 * e.scale, boss: e.boss });
      if (this.talents.has('bloodthirst')) this.healPlayer(this.player.maxHp * 0.1);
    }

    stunEnemy(e, dur) {
      if (e.dead) return;
      const interrupted = e.windup > 0;
      e.stun = Math.max(e.stun, dur);
      e.windup = 0;
      if (e.action && e.action.phase === 'out') {
        e.action.phase = 'back';
        e.action.t = 0;
        e.action.fromX = e.x;
      }
      this.events.push({ type: 'stun', x: e.x, y: e.y - 170 * e.scale, interrupted });
    }

    addDot(e, total, dur, kind) {
      if (e.dead) return;
      e.dots.push({ dps: total / dur, left: dur, tick: 0.5, kind });
    }

    hitPlayer(raw, heavy) {
      const p = this.player;
      if (p.dead) return;
      if (Math.random() < this.d.evasion) {
        this.events.push({ type: 'evade', x: p.x, y: p.y - 150 });
        return;
      }
      const iron = p.buffs.ironSkin > 0 ? D.SKILLS.ironSkin.buff : 0;
      const mit = Math.min(D.MITIGATION_CAP, this.d.armorMit + this.d.block + iron);
      const dmg = Math.max(1, Math.round(raw * (1 - mit)));
      p.hp -= dmg;
      p.hurt = 1;
      this.events.push({ type: 'damage', x: p.x, y: p.y - 150, amount: dmg, toPlayer: true, heavy: !!heavy, crit: false });
      if (p.hp <= 0) {
        if (p.secondChance) {
          p.secondChance = false;
          p.hp = 1;
          this.events.push({ type: 'secondChance', x: p.x, y: p.y - 180 });
        } else {
          p.hp = 0;
          p.dead = true;
        }
      }
    }

    /* ------------------------------------------------------------ enemies */
    updateEnemies(dt) {
      const p = this.player;
      for (const e of this.enemies) {
        if (e.dead) continue;

        for (const dot of e.dots) {
          dot.tick -= dt;
          if (dot.tick <= 0 && dot.left > 0) {
            dot.tick += 0.5;
            dot.left -= 0.5;
            this.hitEnemy(e, dot.dps * 0.5, { noCrit: true, noRage: true, source: dot.kind });
            if (e.dead) break;
          }
        }
        if (e.dead) continue;
        e.dots = e.dots.filter((dot) => dot.left > 0.001);

        if (e.action) {
          this.stepEnemyAction(e, dt);
          if (e.stun > 0) e.stun = Math.max(0, e.stun - dt);
          continue;
        }
        if (e.stun > 0) {
          e.stun = Math.max(0, e.stun - dt);
          continue;
        }
        if (e.windup > 0) {
          e.windup -= dt;
          if (e.windup <= 0) {
            e.windup = 0;
            this.startEnemyMelee(e, D.BOSS_SLAM_MULT, true);
          }
          continue;
        }
        if (e.boss) {
          e.slamT -= dt;
          if (e.slamT <= 0) {
            e.slamT = U.rand(6.5, 8.5);
            e.windup = 1.1;
            this.events.push({ type: 'telegraph', x: e.x, y: e.y - 200 * e.scale });
            continue;
          }
        }
        e.atkT -= dt;
        if (e.atkT <= 0) {
          e.atkT = e.cd * U.rand(0.85, 1.15);
          if (e.kind === 'ranged') {
            this.fire('enemy', e, p, e.dmg, 'enemyArrow', 0);
            e.swing = 1;
          } else this.startEnemyMelee(e, 1, false);
        }
      }
    }

    startEnemyMelee(e, mult, heavy) {
      e.action = { phase: 'out', t: 0, fromX: e.x, mult, heavy };
    }

    stepEnemyAction(e, dt) {
      const a = e.action;
      const p = this.player;
      a.t += dt;
      if (a.phase === 'out') {
        const dest = p.x + REACH * e.scale;
        const k = Math.min(1, a.t / (a.heavy ? 0.26 : 0.2));
        e.x = U.lerp(a.fromX, dest, U.easeOut(k));
        if (k >= 1) {
          a.phase = 'strike';
          a.t = 0;
          e.swing = 1;
          this.hitPlayer(e.dmg * a.mult, a.heavy);
          this.events.push({ type: 'sfx', id: a.heavy ? 'boom' : 'hit' });
          if (a.heavy) this.events.push({ type: 'slam', x: p.x, y: p.y });
        }
      } else if (a.phase === 'strike') {
        if (a.t >= 0.14) {
          a.phase = 'back';
          a.t = 0;
          a.fromX = e.x;
        }
      } else {
        const k = Math.min(1, a.t / 0.26);
        e.x = U.lerp(a.fromX, e.homeX, U.easeOut(k));
        if (k >= 1) {
          e.x = e.homeX;
          e.action = null;
        }
      }
    }

    /* ------------------------------------------------------------ projectiles */
    fire(from, src, target, dmg, kind, delay) {
      if (!target) return;
      const dir = from === 'player' ? 1 : -1;
      this.projectiles.push({
        from,
        kind,
        x: src.x + 26 * dir,
        y: src.y - 88 * (src.scale || 1),
        target,
        dmg,
        speed: from === 'player' ? 950 : 640,
        angle: from === 'player' ? 0 : Math.PI,
        delay: delay || 0,
        life: 3,
        done: false,
      });
    }

    updateProjectiles(dt, fizzleOnly) {
      for (const pr of this.projectiles) {
        if (pr.delay > 0) {
          pr.delay -= dt;
          continue;
        }
        pr.life -= dt;
        if (pr.life <= 0) {
          pr.done = true;
          continue;
        }
        let t = pr.target;
        if (pr.from === 'player' && t.dead) {
          const nt = fizzleOnly ? null : this.randomEnemy();
          if (!nt) {
            pr.done = true;
            continue;
          }
          t = pr.target = nt;
        }
        const tx = t.x;
        const ty = t.y - 75 * (t.scale || 1);
        const dx = tx - pr.x;
        const dy = ty - pr.y;
        const dist = Math.hypot(dx, dy);
        const step = pr.speed * dt;
        if (dist <= step + 12) {
          pr.done = true;
          if (fizzleOnly) continue;
          if (pr.from === 'player') {
            // Basic shots roll your ranged hit chance; skill volleys always land.
            if (pr.kind === 'arrow' && Math.random() >= this.d.rangedHit) this.events.push({ type: 'rangedMiss', x: t.x, y: t.y - 135 * (t.scale || 1) });
            else this.hitEnemy(t, pr.dmg, { source: 'ranged' });
          } else this.hitPlayer(pr.dmg, false);
        } else {
          pr.x += (dx / dist) * step;
          pr.y += (dy / dist) * step;
          pr.angle = Math.atan2(dy, dx);
        }
      }
      this.projectiles = this.projectiles.filter((p) => !p.done);
    }

    /* ------------------------------------------------------------ end of battle */
    checkEnd() {
      if (this.player.dead) return this.finish(false);
      if (this.alive().length) return;
      if (this.mode === 'survival') {
        const s = G.save.state;
        const gold = G.prog.earnArenaGold(this.spec.reward);
        this.goldEarned += gold;
        this.wavesCleared = this.wave;
        if (this.wave > s.arena.bestWave) {
          s.arena.bestWave = this.wave;
          G.save.touch();
        }
        this.healPlayer(this.player.maxHp * D.SURVIVAL_HEAL);
        this.resetConsumableUses();
        this.projectiles = [];
        this.state = 'waveClear';
        this.stateT = 2.2;
        this.events.push({ type: 'waveClear', wave: this.wave, gold });
      } else this.finish(true);
    }

    finish(win) {
      const s = G.save.state;
      this.state = win ? 'victory' : 'defeat';
      const r = { win, mode: this.mode, stage: this.stage, gold: 0, firstClear: false, waves: this.wavesCleared, bestWave: s.arena.bestWave, shards: this.shards };
      if (this.mode === 'stage' && win) {
        r.firstClear = this.stage > s.arena.cleared;
        r.gold = G.prog.earnArenaGold(this.spec.reward * (r.firstClear ? 1 : D.REPLAY_FACTOR));
        if (r.firstClear) s.arena.cleared = this.stage;
        s.arena.wins++;
        G.save.touch();
      }
      if (this.mode === 'survival') {
        r.gold = this.goldEarned;
        r.newBest = this.wavesCleared > 0 && this.wavesCleared === s.arena.bestWave;
      }
      this.result = r;
      this.events.push({ type: win ? 'victory' : 'defeat' });
    }

    /** Debug helper: defeat every enemy on the field. */
    debugKillAll() {
      if (this.state !== 'fight' && this.state !== 'intro') return;
      this.state = 'fight';
      for (const e of this.alive()) this.killEnemy(e);
    }

    /* ------------------------------------------------------------ player commands */
    useSkill(i) {
      const fail = (msg) => ({ ok: false, msg });
      if (this.state !== 'fight') return fail('Wait for the fight to start');
      const slot = this.skills[i];
      if (!slot) return fail(`Skill slot ${i + 1} is empty`);
      const def = D.SKILLS[slot.id];
      if (slot.cd > 0) return fail(`${def.name}: ${slot.cd.toFixed(1)}s`);
      const p = this.player;
      const front = this.frontEnemy();

      switch (slot.id) {
        case 'secondWind':
          if (p.hp >= p.maxHp) return fail('Already at full HP');
          this.healPlayer(p.maxHp * def.heal);
          break;
        case 'ironSkin':
          p.buffs.ironSkin = def.dur;
          break;
        case 'arrowRain':
          if (!front) return fail('No target');
          this.alive().forEach((e, k) => {
            for (let n = 0; n < def.arrows; n++) this.fire('player', p, e, this.d.rangedDmg * def.mult, 'skillArrow', 0.08 * (n + k));
          });
          p.shoot = 1;
          break;
        default:
          // Melee skills (double strike, bash, venom stab, flurry, whirlwind) cut ahead of basic attacks.
          if (!front) return fail('No target');
          p.queue.unshift({ hits: def.hits.slice(), interval: def.interval, stun: def.stun, dot: def.dot, aoe: def.aoe, skill: slot.id });
      }
      slot.cd = slot.max;
      this.events.push({ type: 'skill', id: slot.id, x: p.x, y: p.y - 175 });
      return { ok: true };
    }

    useConsumable(i) {
      const fail = (msg) => ({ ok: false, msg });
      const id = D.CONSUMABLE_ORDER[i];
      const def = D.CONSUMABLES[id];
      if (!def) return fail('Nothing there');
      if (this.state !== 'fight') return fail('Wait for the fight to start');
      if (this.consUsed[id] >= D.CONSUMABLE_CAP) return fail(`${def.name}: max ${D.CONSUMABLE_CAP} per battle`);
      if (G.save.state.consumables[id] <= 0) return fail(`No ${def.name} left. Buy more at the Shop`);
      const p = this.player;
      const enemies = this.alive();
      const avg = this.avgAttack;

      switch (id) {
        case 'hpPotion':
          if (p.hp >= p.maxHp) return fail('Already at full HP');
          this.healPlayer(p.maxHp * def.heal);
          break;
        case 'chrono':
          if (!this.skills.some((s) => s && s.cd > 0)) return fail('No skills are cooling down');
          for (const s of this.skills) if (s) s.cd = 0;
          break;
        case 'rage':
          p.buffs.rage = def.dur;
          break;
        case 'fireScroll':
          if (!enemies.length) return fail('No target');
          for (const e of enemies) this.hitEnemy(e, avg * def.mult, { source: 'fire' });
          break;
        case 'venomFlask':
          if (!enemies.length) return fail('No target');
          for (const e of enemies) this.addDot(e, avg * def.mult, def.dur, 'poison');
          break;
        case 'lightning':
          if (!enemies.length) return fail('No target');
          for (const e of enemies) {
            this.hitEnemy(e, avg * def.mult, { source: 'lightning' });
            this.stunEnemy(e, def.stun);
          }
          break;
      }
      this.consUsed[id]++;
      G.prog.consume(id);
      this.events.push({ type: 'consumable', id, targets: enemies.map((e) => ({ x: e.x, y: e.y - 80 * e.scale })), x: p.x, y: p.y - 100 });
      return { ok: true };
    }
  }

  Battle.PLAYER_HOME = PLAYER_HOME;
  G.Battle = Battle;
})();
