/*
 * Ironsand: progression rules: derived combat stats, XP and levels,
 * stat allocation, and every purchase/equip operation. No rendering here.
 * Mutating operations return { ok, msg } so the UI can report the outcome.
 */
(function () {
  'use strict';
  const G = window.G;
  const D = G.data;
  const S = () => G.save.state;
  const P = (G.prog = {});

  const ok = (msg) => ({ ok: true, msg });
  const fail = (msg) => ({ ok: false, msg });

  /* ------------------------------------------------------------ queries */
  P.statValue = (id, s = S()) => D.BASE_STAT + s.stats[id];
  P.hasTalent = (id, s = S()) => s.talents.slots.includes(id);
  P.houseMult = (s = S()) => 1 + D.HOUSE_BONUS * s.house;
  P.stationMult = (id, s = S()) => D.stationMult(s.training[id]);
  P.trainingMult = (id, s = S()) => P.stationMult(id, s) * P.houseMult(s);
  P.arenaGoldMult = (s = S()) => P.houseMult(s) * (P.hasTalent('fortune', s) ? 1.15 : 1);
  P.totalAllocated = (s = S()) => D.STATS.reduce((a, st) => a + s.stats[st.id], 0);
  P.skillLevel = (id, s = S()) => s.mastery[id].level;
  P.shardMult = (s = S()) => 1 + D.SHARD_LUCK * P.statValue('crit', s);

  /**
   * Every combat number the battle uses. Two layers feed it: attributes (points
   * from overall levels) and trained skills (levels earned in each drill).
   */
  P.derived = function (s = S()) {
    const v = (id) => P.statValue(id, s);
    const STR = v('str');
    const DEF = v('def');
    const ACC = v('acc');
    const AGI = v('agi');
    const LCK = v('crit');
    const sk = (id) => s.mastery[id].level * D.TSKILL[id].per;
    const eq = s.gear.equipped;
    const melee = D.GEAR.melee[eq.melee];
    const ranged = D.GEAR.ranged[eq.ranged];
    const armor = D.GEAR.armor[eq.armor];
    const shield = D.GEAR.shield[eq.shield];
    const t = (id) => P.hasTalent(id, s);

    let maxHp = 100 + 10 * (s.level - 1) + 5 * DEF + sk('hp') + armor.hp;
    if (t('thickSkin')) maxHp *= 1.15;
    const meleeDmg = melee.power * (1 + 0.05 * STR + sk('attack'));
    let rangedDmg = ranged.power * (1 + 0.05 * ACC + sk('rangedDamage'));
    if (t('eagleEye')) rangedDmg *= 1.15;
    const rangedHit = Math.min(1, D.RANGED_HIT_BASE + 0.005 * ACC + sk('rangedChance'));
    let atkSpeed = 1 + 0.03 * AGI;
    if (t('swiftHands')) atkSpeed *= 1.1;
    const armorValue = DEF * 3 + armor.armor + sk('mitigation');
    const armorMit = armorValue / (armorValue + 150);
    const block = shield.block;

    return {
      STR, DEF, ACC, AGI, LCK,
      maxHp: Math.round(maxHp),
      meleeDmg,
      rangedDmg,
      rangedHit,
      atkSpeed,
      meleeCd: D.MELEE_BASE_CD / atkSpeed,
      rangedCd: D.RANGED_BASE_CD / atkSpeed,
      evasion: Math.min(D.EVASION_CAP, 0.01 * AGI),
      critChance: Math.min(D.CRIT_CAP, 0.02 + 0.01 * LCK + sk('critChance')),
      armorValue,
      armorMit,
      block,
      mitigation: Math.min(D.MITIGATION_CAP, armorMit + block),
      skillCdMult: t('quickMind') ? 0.8 : 1,
      shardMult: P.shardMult(s),
    };
  };

  /* ------------------------------------------------------------ xp & levels */
  P.xpNeeded = (lvl = S().level) => D.xpToNext(lvl);

  P.addXp = function (amount) {
    const s = S();
    amount = Math.max(0, Math.round(amount));
    s.xp += amount;
    let levels = 0;
    while (s.xp >= D.xpToNext(s.level)) {
      s.xp -= D.xpToNext(s.level);
      s.level++;
      s.statPoints += D.POINTS_PER_LEVEL;
      levels++;
    }
    G.save.touch();
    if (levels) G.bus.emit('levelup', { level: s.level, levels });
    return { amount, levels, level: s.level };
  };

  /** Training XP for one trained skill (the drill's own skill). */
  P.addSkillXp = function (id, amount) {
    const m = S().mastery[id];
    amount = Math.max(0, Math.round(amount));
    const from = m.level;
    m.xp += amount;
    while (m.xp >= D.skillXpToNext(m.level)) {
      m.xp -= D.skillXpToNext(m.level);
      m.level++;
    }
    G.save.touch();
    return { id, amount, from, level: m.level, levels: m.level - from };
  };

  P.recordDrill = function (stationId, xp) {
    const s = S();
    const isBest = xp > s.trainingBest[stationId];
    if (isBest) s.trainingBest[stationId] = Math.round(xp);
    G.save.touch();
    return isBest;
  };

  /* ------------------------------------------------------------ stat allocation (freely refundable) */
  P.allocate = function (id, delta) {
    const s = S();
    let n;
    if (delta > 0) {
      n = Math.min(delta, s.statPoints);
      if (n <= 0) return false;
      s.stats[id] += n;
      s.statPoints -= n;
    } else {
      n = Math.min(-delta, s.stats[id]);
      if (n <= 0) return false;
      s.stats[id] -= n;
      s.statPoints += n;
    }
    G.save.touch();
    return true;
  };

  P.resetStats = function () {
    const s = S();
    const total = P.totalAllocated(s);
    for (const st of D.STATS) s.stats[st.id] = 0;
    s.statPoints += total;
    G.save.touch();
    return total;
  };

  /* ------------------------------------------------------------ gold */
  P.spend = function (cost) {
    const s = S();
    if (s.gold < cost) return false;
    s.gold -= cost;
    return true;
  };

  /** Arena income: applies the house bonus and Fortune's Favor. */
  P.earnArenaGold = function (base) {
    const amt = Math.round(base * P.arenaGoldMult());
    S().gold += amt;
    G.save.touch();
    G.bus.emit('gold', amt);
    return amt;
  };

  /** Raw gold (debug / rewards that should ignore multipliers). */
  P.addGoldRaw = function (n) {
    S().gold += Math.round(n);
    G.save.touch();
    G.bus.emit('gold', n);
  };

  const needGold = (cost) => fail(`Not enough gold: you need ${cost.toLocaleString('en-US')}g.`);

  /* ------------------------------------------------------------ shards & the Collector */
  P.addShards = function (n) {
    if (n <= 0) return;
    S().shards += n;
    G.save.touch();
    G.bus.emit('shards', n);
  };

  /** Roll one Collector reward without granting it (pure except for Math.random). */
  P.rollCollector = function (s = S(), rnd = Math.random) {
    const total = D.RARITIES.reduce((a, r) => a + r.weight, 0);
    let x = rnd() * total;
    let ri = 0;
    while (ri < D.RARITIES.length - 1 && x >= D.RARITIES[ri].weight) {
      x -= D.RARITIES[ri].weight;
      ri++;
    }
    const rar = D.RARITIES[ri];
    const kind = rnd() < 0.5 ? 'gold' : 'xp';
    const item = D.COLLECTOR_ITEMS[kind][ri];
    const amount = kind === 'gold'
      ? Math.round(D.collectorGoldBase(s.arena.cleared) * rar.mult * (0.85 + rnd() * 0.3))
      : Math.max(10, Math.round(D.xpToNext(s.level) * rar.xp * (0.85 + rnd() * 0.3)));
    return { rarity: ri, rarityName: rar.name, color: rar.color, kind, name: item.name, icon: item.icon, amount };
  };

  /** Give the Collector `n` shards; returns the rewards (already granted). */
  P.tradeShards = function (n = 1) {
    const s = S();
    n = Math.min(n, s.shards);
    if (n <= 0) return fail('You have no shards. Find them in long drill streaks and Arena fights.');
    const rewards = [];
    let levels = 0;
    for (let i = 0; i < n; i++) {
      const r = P.rollCollector(s);
      s.shards--;
      s.collector.trades++;
      s.collector.bestRarity = Math.max(s.collector.bestRarity, r.rarity);
      if (r.kind === 'gold') P.addGoldRaw(r.amount);
      else levels += P.addXp(r.amount).levels;
      rewards.push(r);
    }
    G.save.touch();
    return { ok: true, rewards, levels };
  };

  /* ------------------------------------------------------------ gear */
  P.nextGearTier = (slot, s = S()) => {
    const next = s.gear.owned[slot] + 1;
    return next < D.GEAR[slot].length ? next : -1;
  };

  P.buyGear = function (slot) {
    const s = S();
    const tier = P.nextGearTier(slot);
    if (tier < 0) return fail('You already own the best tier.');
    const item = D.GEAR[slot][tier];
    if (!P.spend(item.cost)) return needGold(item.cost);
    s.gear.owned[slot] = tier;
    s.gear.equipped[slot] = tier;
    G.save.touch();
    return ok(`Bought ${item.name}. It's equipped now.`);
  };

  P.equipGear = function (slot, tier) {
    const s = S();
    if (tier < 0 || tier > s.gear.owned[slot]) return fail("You don't own that yet.");
    s.gear.equipped[slot] = tier;
    G.save.touch();
    return ok(`Equipped ${D.GEAR[slot][tier].name}.`);
  };

  /* ------------------------------------------------------------ skills & talents */
  function buyUnlock(table, group, id, slotLabel) {
    const s = S();
    const def = table[id];
    if (!def) return fail('Unknown item.');
    if (s[group].unlocked.includes(id)) return fail(`You already know ${def.name}.`);
    if (!P.spend(def.cost)) return needGold(def.cost);
    s[group].unlocked.push(id);
    const empty = s[group].slots.indexOf(null);
    if (empty >= 0) s[group].slots[empty] = id;
    G.save.touch();
    return ok(empty >= 0 ? `Learned ${def.name}. Slotted ${slotLabel(empty)}.` : `Learned ${def.name}. Equip it from the Loadout.`);
  }

  function setSlot(group, i, id) {
    const s = S();
    const slots = s[group].slots;
    if (id && !s[group].unlocked.includes(id)) return fail('Not unlocked yet.');
    if (id) {
      const prev = slots.indexOf(id);
      if (prev >= 0) slots[prev] = slots[i]; // swap with the slot it came from
    }
    slots[i] = id || null;
    G.save.touch();
    return ok();
  }

  P.buySkill = (id) => buyUnlock(D.SKILLS, 'skills', id, (i) => `to key ${i + 1}`);
  P.setSkillSlot = (i, id) => setSlot('skills', i, id);
  P.buyTalent = (id) => buyUnlock(D.TALENTS, 'talents', id, (i) => `into talent slot ${i + 1}`);
  P.setTalentSlot = (i, id) => setSlot('talents', i, id);

  /* ------------------------------------------------------------ consumables */
  P.buyConsumable = function (id, qty = 1) {
    const def = D.CONSUMABLES[id];
    const cost = def.cost * qty;
    if (!P.spend(cost)) return needGold(cost);
    S().consumables[id] += qty;
    G.save.touch();
    return ok(`Bought ${qty} × ${def.name}.`);
  };

  P.consume = function (id) {
    const s = S();
    if (s.consumables[id] <= 0) return false;
    s.consumables[id]--;
    G.save.touch();
    return true;
  };

  /* ------------------------------------------------------------ training stations */
  P.upgradeStation = function (id) {
    const s = S();
    const tier = s.training[id];
    if (tier >= D.STATION_MAX_TIER) return fail('This station is fully upgraded.');
    const cost = D.stationCost(tier);
    if (!P.spend(cost)) return needGold(cost);
    s.training[id] = tier + 1;
    G.save.touch();
    return ok(`Installed ${D.STATION_TIERS[tier + 1]}: XP ×${D.stationMult(tier + 1).toFixed(2)}.`);
  };

  /* ------------------------------------------------------------ house */
  P.upgradeHouse = function () {
    const s = S();
    if (s.house >= D.HOUSE.length - 1) return fail('Your house is already a palace.');
    const next = D.HOUSE[s.house + 1];
    if (!P.spend(next.cost)) return needGold(next.cost);
    s.house++;
    G.save.touch();
    return ok(`Renovated into a ${next.name}! Gold & training XP now +${Math.round(s.house * D.HOUSE_BONUS * 100)}%.`);
  };
})();
