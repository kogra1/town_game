/*
 * Ironsand: the unified save object, persisted automatically to localStorage.
 * Every mutation goes through game code that calls G.save.touch(), which
 * notifies the UI and schedules a write a moment later.
 */
(function () {
  'use strict';
  const G = window.G;
  const D = G.data;
  const U = G.util;
  const KEY = 'ironsand.save.v1';

  function defaults() {
    const perStat = (v) => Object.fromEntries(D.STATS.map((s) => [s.id, v]));
    return {
      version: 2,
      gold: 100,
      shards: 0, // traded to the Collector at your house
      level: 1,
      xp: 0,
      statPoints: 0, // unspent
      stats: perStat(0), // points allocated on top of D.BASE_STAT
      training: perStat(0), // equipment tier of each drill station
      trainingBest: perStat(0), // best XP from a single drill
      mastery: Object.fromEntries(D.TSKILLS.map((t) => [t.id, { level: 0, xp: 0 }])), // trained skills
      collector: { trades: 0, bestRarity: -1 },
      gear: {
        owned: { melee: 0, ranged: 0, armor: 0, shield: 0 }, // highest tier owned (tiers are bought in order)
        equipped: { melee: 0, ranged: 0, armor: 0, shield: 0 },
      },
      skills: { unlocked: ['doubleStrike'], slots: ['doubleStrike', null, null, null, null, null] },
      talents: { unlocked: [], slots: [null, null, null] },
      consumables: Object.fromEntries(D.CONSUMABLE_ORDER.map((id) => [id, id === 'hpPotion' ? 3 : 0])),
      house: 0, // renovation tier 0..5
      arena: { cleared: 0, bestWave: 0, wins: 0 }, // cleared = highest stage cleared
      settings: { sound: true },
    };
  }

  const isObj = (v) => v && typeof v === 'object' && !Array.isArray(v);

  /** Overlay saved values onto fresh defaults so new fields appear in old saves. */
  function merge(base, over) {
    if (!isObj(over)) return base;
    for (const k in base) {
      if (!(k in over)) continue;
      const b = base[k];
      const o = over[k];
      if (isObj(b)) base[k] = merge(b, o);
      else if (Array.isArray(b)) {
        if (Array.isArray(o)) base[k] = o.slice();
      } else if (typeof o === typeof b) base[k] = o;
    }
    return base;
  }

  /** Repair anything out of range so a hand-edited or stale save can't break the game. */
  function sanitize(s) {
    const int = (v, lo, hi, def) => (Number.isFinite(v) ? U.clamp(Math.floor(v), lo, hi) : def);
    s.gold = int(s.gold, 0, 1e12, 0);
    s.level = int(s.level, 1, 9999, 1);
    s.xp = int(s.xp, 0, 1e12, 0);
    s.shards = int(s.shards, 0, 1e9, 0);
    for (const t of D.TSKILLS) {
      const m = s.mastery[t.id];
      m.level = int(m.level, 0, 9999, 0);
      m.xp = int(m.xp, 0, 1e12, 0);
    }
    s.collector.trades = int(s.collector.trades, 0, 1e9, 0);
    s.collector.bestRarity = int(s.collector.bestRarity, -1, D.RARITIES.length - 1, -1);
    for (const st of D.STATS) {
      s.stats[st.id] = int(s.stats[st.id], 0, 99999, 0);
      s.training[st.id] = int(s.training[st.id], 0, D.STATION_MAX_TIER, 0);
      s.trainingBest[st.id] = int(s.trainingBest[st.id], 0, 1e12, 0);
    }
    // Stat points are always (level - 1) * per-level, split between allocated and unspent.
    const earned = (s.level - 1) * D.POINTS_PER_LEVEL;
    const allocated = D.STATS.reduce((a, st) => a + s.stats[st.id], 0);
    if (allocated > earned) {
      for (const st of D.STATS) s.stats[st.id] = 0;
      s.statPoints = earned;
    } else s.statPoints = earned - allocated;

    for (const slot of D.GEAR_SLOTS) {
      const max = D.GEAR[slot.id].length - 1;
      s.gear.owned[slot.id] = int(s.gear.owned[slot.id], 0, max, 0);
      s.gear.equipped[slot.id] = int(s.gear.equipped[slot.id], 0, s.gear.owned[slot.id], 0);
    }

    const cleanSlots = (slots, unlocked, n) => {
      const out = [];
      for (let i = 0; i < n; i++) {
        const id = slots[i];
        out.push(id && unlocked.includes(id) && !out.includes(id) ? id : null);
      }
      return out;
    };
    s.skills.unlocked = [...new Set(['doubleStrike', ...s.skills.unlocked.filter((id) => D.SKILLS[id])])];
    s.skills.slots = cleanSlots(s.skills.slots, s.skills.unlocked, D.SKILL_SLOTS);
    s.talents.unlocked = [...new Set(s.talents.unlocked.filter((id) => D.TALENTS[id]))];
    s.talents.slots = cleanSlots(s.talents.slots, s.talents.unlocked, D.TALENT_SLOTS);

    for (const id of D.CONSUMABLE_ORDER) s.consumables[id] = int(s.consumables[id], 0, 9999, 0);
    s.house = int(s.house, 0, D.HOUSE.length - 1, 0);
    s.arena.cleared = int(s.arena.cleared, 0, D.STAGE_COUNT, 0);
    s.arena.bestWave = int(s.arena.bestWave, 0, 1e6, 0);
    s.arena.wins = int(s.arena.wins, 0, 1e9, 0);
    s.settings.sound = s.settings.sound !== false;
    return s;
  }

  G.save = {
    KEY,
    state: null,
    _timer: 0,
    defaults,

    load() {
      let data = null;
      try {
        const raw = localStorage.getItem(KEY);
        if (raw) data = JSON.parse(raw);
      } catch (e) {
        console.warn('[save] could not read save, starting fresh', e);
      }
      this.state = sanitize(merge(defaults(), data));
      return this.state;
    },

    /** Call after any change to the save: refreshes UI now, writes shortly after. */
    touch() {
      G.bus.emit('change');
      clearTimeout(this._timer);
      this._timer = setTimeout(() => this.write(), 250);
    },

    write() {
      clearTimeout(this._timer);
      try {
        localStorage.setItem(KEY, JSON.stringify(this.state));
      } catch (e) {
        console.warn('[save] write failed', e);
      }
    },

    reset() {
      this.state = sanitize(defaults());
      this.write();
      G.bus.emit('change');
    },
  };

  window.addEventListener('beforeunload', () => G.save.write());
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) G.save.write();
  });
})();
