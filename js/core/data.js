/*
 * Ironsand: static content and balance numbers.
 * Pure data and pure formulas only: tune the game from this file.
 */
(function () {
  'use strict';
  const G = window.G;
  const D = (G.data = {});

  /* ------------------------------------------------------------ character */
  D.BASE_STAT = 5; // every stat starts here before allocation
  D.POINTS_PER_LEVEL = 3;
  D.xpToNext = (lvl) => Math.round(30 + 20 * lvl + 2 * lvl * lvl);

  // Attributes: bought with the points you get from overall levels (freely refundable).
  // Ids stay short and stable because old saves store them.
  D.STATS = [
    { id: 'str', name: 'Strength', short: 'STR', color: '#e0644a', desc: 'Melee damage +5% per point.' },
    { id: 'def', name: 'Defense', short: 'DEF', color: '#5a8fd6', desc: '+5 max HP and +3 armor rating per point.' },
    { id: 'acc', name: 'Accuracy', short: 'ACC', color: '#6cc26a', desc: 'Ranged damage +5% and ranged hit chance +0.5% per point.' },
    { id: 'agi', name: 'Speed', short: 'SPD', color: '#e8c547', desc: 'Attack speed +3% and evasion +1% per point.' },
    { id: 'crit', name: 'Luck', short: 'LCK', color: '#b073e0', desc: 'Critical chance +1% and shard find chance +4% per point.' },
  ];

  // Trained skills: each one levels up only from its own Training Room drill.
  D.TSKILLS = [
    { id: 'attack', name: 'Attack', station: 'str', color: '#e0644a', per: 0.04, desc: 'Melee damage +4% per level.' },
    { id: 'hp', name: 'HP', station: 'agi', color: '#e8c547', per: 8, desc: '+8 max HP per level.' },
    { id: 'mitigation', name: 'Mitigation', station: 'def', color: '#5a8fd6', per: 4, desc: '+4 armor rating per level.' },
    { id: 'rangedChance', name: 'Ranged Chance', station: 'acc', color: '#6cc26a', per: 0.015, desc: 'Ranged hit chance +1.5% per level.' },
    { id: 'rangedDamage', name: 'Ranged Damage', station: 'acc', color: '#8fd06a', per: 0.04, desc: 'Ranged damage +4% per level.' },
    { id: 'critChance', name: 'Critical Chance', station: 'crit', color: '#b073e0', per: 0.006, desc: 'Critical chance +0.6% per level.' },
  ];
  D.TSKILL = Object.fromEntries(D.TSKILLS.map((t) => [t.id, t]));
  /** What a trained skill's level adds, in words. */
  D.skillEffectText = (id, lvl) => {
    const v = lvl * D.TSKILL[id].per;
    switch (id) {
      case 'attack': return `+${Math.round(v * 100)}% melee damage`;
      case 'hp': return `+${Math.round(v)} max HP`;
      case 'mitigation': return `+${Math.round(v)} armor rating`;
      case 'rangedChance': return `+${(v * 100).toFixed(1)}% ranged hit chance`;
      case 'rangedDamage': return `+${Math.round(v * 100)}% ranged damage`;
      default: return `+${(v * 100).toFixed(1)}% critical chance`;
    }
  };
  D.skillXpToNext = (lvl) => Math.round(30 + 20 * lvl + 2 * lvl * lvl);

  /* ------------------------------------------------------------ combat tuning */
  D.MELEE_BASE_CD = 1.6;
  D.RANGED_BASE_CD = 2.2;
  D.MITIGATION_CAP = 0.85;
  D.EVASION_CAP = 0.45;
  D.CRIT_CAP = 0.6;
  D.CRIT_MULT = 2;
  D.RANGED_HIT_BASE = 0.7; // before Accuracy and the Ranged Chance skill
  D.CONSUMABLE_CAP = 4; // uses of each consumable per battle
  D.SKILL_SLOTS = 6;
  D.TALENT_SLOTS = 3;

  /* ------------------------------------------------------------ gear (linear tiers) */
  D.GEAR_SLOTS = [
    { id: 'melee', name: 'Melee Weapon' },
    { id: 'ranged', name: 'Ranged Weapon' },
    { id: 'armor', name: 'Armor' },
    { id: 'shield', name: 'Shield' },
  ];
  D.GEAR = {
    melee: [
      { name: 'Rusty Gladius', power: 8, cost: 0 },
      { name: 'Iron Gladius', power: 13, cost: 80 },
      { name: 'Steel Spatha', power: 20, cost: 220 },
      { name: 'Bronze Falx', power: 30, cost: 550 },
      { name: "Champion's Sword", power: 44, cost: 1200 },
      { name: 'Damascus Blade', power: 62, cost: 2500 },
      { name: 'Titan Cleaver', power: 85, cost: 4800 },
      { name: 'Sunforged Blade', power: 115, cost: 9000 },
    ],
    ranged: [
      { name: 'Leather Sling', power: 6, cost: 0 },
      { name: 'Short Bow', power: 10, cost: 70 },
      { name: 'Hunting Bow', power: 15, cost: 200 },
      { name: 'Composite Bow', power: 23, cost: 500 },
      { name: 'Yew Longbow', power: 34, cost: 1100 },
      { name: 'Horn Recurve', power: 48, cost: 2300 },
      { name: 'Siege Crossbow', power: 66, cost: 4400 },
      { name: 'Stormstring Bow', power: 90, cost: 8200 },
    ],
    armor: [
      { name: 'Linen Tunic', armor: 0, hp: 0, cost: 0 },
      { name: 'Leather Vest', armor: 8, hp: 15, cost: 90 },
      { name: 'Studded Leather', armor: 16, hp: 30, cost: 240 },
      { name: 'Chainmail', armor: 28, hp: 50, cost: 600 },
      { name: 'Scale Mail', armor: 42, hp: 75, cost: 1300 },
      { name: 'Segmented Plate', armor: 60, hp: 105, cost: 2700 },
      { name: 'Gladiator Plate', armor: 82, hp: 140, cost: 5200 },
      { name: 'Aegis Plate', armor: 110, hp: 180, cost: 9800 },
    ],
    shield: [
      { name: 'No Shield', block: 0, cost: 0 },
      { name: 'Wooden Buckler', block: 0.04, cost: 60 },
      { name: 'Hide Shield', block: 0.07, cost: 180 },
      { name: 'Bronze Round', block: 0.1, cost: 450 },
      { name: 'Iron Scutum', block: 0.13, cost: 1000 },
      { name: 'Steel Scutum', block: 0.16, cost: 2100 },
      { name: 'Tower Shield', block: 0.19, cost: 4100 },
      { name: 'Bulwark of Dawn', block: 0.23, cost: 7800 },
    ],
  };
  D.gearStatText = (slot, item) => {
    if (slot === 'melee' || slot === 'ranged') return `Power ${item.power}`;
    if (slot === 'armor') return item.armor ? `Armor ${item.armor} · +${item.hp} HP` : 'No protection';
    return item.block ? `Block ${Math.round(item.block * 100)}% damage` : 'No block';
  };
  D.ROMAN = ['0', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X'];

  /* ------------------------------------------------------------ active skills (keys 1-6) */
  D.SKILLS = {
    doubleStrike: { name: 'Double Strike', icon: '⚔️', color: '#b8503a', cd: 6, cost: 0, hits: [1.2, 1.2], interval: 0.16, desc: 'Dash in and strike twice for 120% melee damage each.' },
    shieldBash: { name: 'Shield Bash', icon: '🛡️', color: '#3f6fb0', cd: 10, cost: 150, hits: [0.8], stun: 2, desc: 'Bash the front enemy for 80% melee damage and stun it for 2 seconds. Interrupts boss slams.' },
    venomStab: { name: 'Venom Stab', icon: '🗡️', color: '#4f8a3a', cd: 9, cost: 250, hits: [0.6], dot: { total: 1.6, dur: 5, kind: 'bleed' }, desc: 'A 60% stab that makes the target bleed for 160% melee damage over 5 seconds.' },
    secondWind: { name: 'Second Wind', icon: '💚', color: '#2f8a62', cd: 20, cost: 400, heal: 0.25, desc: 'Recover 25% of your max HP.' },
    ironSkin: { name: 'Iron Skin', icon: '🪨', color: '#66707c', cd: 18, cost: 500, buff: 0.3, dur: 5, desc: '+30% damage reduction for 5 seconds (total still capped at 85%).' },
    arrowRain: { name: 'Arrow Volley', icon: '🏹', color: '#5a7a2a', cd: 11, cost: 700, arrows: 2, mult: 0.8, desc: 'Loose two arrows at every enemy for 80% ranged damage each.' },
    flurry: { name: 'Flurry', icon: '🌪️', color: '#b8862e', cd: 14, cost: 800, hits: [0.5, 0.5, 0.5, 0.5, 0.5], interval: 0.09, desc: 'Five lightning-quick strikes for 50% melee damage each.' },
    whirlwind: { name: 'Whirlwind', icon: '🌀', color: '#7248a8', cd: 12, cost: 1000, hits: [0.9], aoe: true, desc: 'Spin through the line, hitting every enemy for 90% melee damage.' },
  };

  /* ------------------------------------------------------------ passive talents */
  D.TALENTS = {
    bloodthirst: { name: 'Bloodthirst', icon: '🩸', color: '#8e2a2a', cost: 500, desc: 'Heal 10% of your max HP whenever an enemy falls.' },
    eagleEye: { name: 'Eagle Eye', icon: '🦅', color: '#4a8a5a', cost: 600, desc: '+15% ranged damage.' },
    thickSkin: { name: 'Thick Skin', icon: '🐢', color: '#5a7a4a', cost: 600, desc: '+15% max HP.' },
    concussion: { name: 'Concussive Blows', icon: '💫', color: '#a8883a', cost: 700, desc: 'Basic melee attacks have a 15% chance to stun for 1 second.' },
    swiftHands: { name: 'Swift Hands', icon: '🪶', color: '#3a8aa0', cost: 800, desc: '+10% attack speed for melee and ranged attacks.' },
    quickMind: { name: 'Quick Mind', icon: '🧠', color: '#5a6ab0', cost: 900, desc: 'Active skill cooldowns are 20% shorter.' },
    vampiric: { name: 'Vampiric Edge', icon: '🦇', color: '#6a2a5a', cost: 1000, desc: 'Melee hits heal you for 5% of the damage dealt.' },
    fortune: { name: "Fortune's Favor", icon: '🪙', color: '#a8842a', cost: 1200, desc: '+15% gold from arena battles.' },
    secondChance: { name: 'Last Stand', icon: '✨', color: '#b89838', cost: 2000, desc: 'Once per battle, survive a killing blow with 1 HP.' },
  };

  /* ------------------------------------------------------------ consumables (Shift + 1-6) */
  D.CONSUMABLES = {
    hpPotion: { name: 'Health Potion', icon: '🧪', color: '#a8344a', cost: 30, heal: 0.4, desc: 'Restore 40% of your max HP.' },
    chrono: { name: 'Chrono Draught', icon: '⏳', color: '#3a72a8', cost: 60, desc: 'Instantly reset every active skill cooldown.' },
    rage: { name: 'Rage Tonic', icon: '💢', color: '#b8542a', cost: 50, mult: 1.5, dur: 8, desc: '+50% damage dealt for 8 seconds.' },
    fireScroll: { name: 'Fire Scroll', icon: '🔥', color: '#c8582a', cost: 70, mult: 3, desc: 'Engulf every enemy in flame for 300% of your average attack.' },
    venomFlask: { name: 'Venom Flask', icon: '☠️', color: '#557f2a', cost: 70, mult: 5, dur: 6, desc: 'Poison every enemy for 500% of your average attack over 6 seconds.' },
    lightning: { name: 'Lightning Scroll', icon: '⚡', color: '#b0a02a', cost: 90, mult: 1.5, stun: 3, desc: 'Strike every enemy for 150% of your average attack and stun them for 3 seconds.' },
  };

  for (const tbl of [D.SKILLS, D.TALENTS, D.CONSUMABLES]) for (const id in tbl) tbl[id].id = id;
  D.SKILL_ORDER = Object.keys(D.SKILLS);
  D.TALENT_ORDER = Object.keys(D.TALENTS);
  D.CONSUMABLE_ORDER = Object.keys(D.CONSUMABLES);

  /* ------------------------------------------------------------ training room */
  // Drills have no clock: a run lasts until the third strike.
  D.DRILL_MISSES = 3; // strikes
  D.DRILL_BASE_XP = 3; // XP for one success at x1 combo, before multipliers
  D.COMBO_STEP = 0.15; // each consecutive success adds +0.15 to the multiplier
  D.COMBO_MAX = 4;
  D.comboMult = (streak) => Math.min(D.COMBO_MAX, 1 + D.COMBO_STEP * Math.max(0, streak - 1));
  // Pace: how fast a drill runs, from 0 (calm) to 1 (top speed). It follows the
  // combo streak and only reaches top speed after DRILL_RAMP successes in a row.
  D.DRILL_RAMP = 50;
  D.drillPace = (streak) => Math.min(1, Math.max(0, streak) / D.DRILL_RAMP);

  D.STATIONS = [
    {
      id: 'str', name: 'Strength Drill', icon: '🥊', color: '#e0644a', trains: ['attack'],
      xpScale: 0.9, // evens out XP between drills (tuned with bot players)
      blurb: 'Pound the dummy on whichever side the prompt flashes, before the ring runs out.',
      controls: 'Arrow keys / WASD strike left, right or top. Down / S or a click grabs bonus stars.',
    },
    {
      id: 'def', name: 'Defense Drill', icon: '🛡️', color: '#5a8fd6', trains: ['mitigation'],
      xpScale: 2.7, // evens out XP between drills (tuned with bot players)
      blurb: 'Rocks and arrows fly in from both sides. Swing your shield into their path.',
      controls: 'Move the mouse to orbit your shield around you. Heavy iron balls are worth double.',
    },
    {
      id: 'acc', name: 'Accuracy Drill', icon: '🎯', color: '#6cc26a', trains: ['rangedChance', 'rangedDamage'],
      xpScale: 1.1, // evens out XP between drills (tuned with bot players)
      blurb: 'First-person archery range. Hit each target before it drops; line two up and one arrow pierces both.',
      controls: 'Aim with the mouse, Left-Click to shoot. A target that drops unhit is a strike; a missed arrow only costs reload time.',
    },
    {
      id: 'agi', name: 'Agility Drill', icon: '💨', color: '#e8c547', trains: ['hp'],
      xpScale: 4.4, // evens out XP between drills (tuned with bot players)
      blurb: 'Boulders, pendulums and floor spikes. Step out of the red zones before they strike.',
      controls: 'Arrow keys / WASD to move. Every hazard you avoid counts as a success.',
    },
    {
      id: 'crit', name: 'Luck Drill', icon: '🎲', color: '#b073e0', trains: ['critChance'],
      xpScale: 2.4, // evens out XP between drills (tuned with bot players)
      blurb: 'Strike on command: hit when the ! appears, hold back when a skull shows. Gold ! marks are lucky crits.',
      controls: 'Left-Click (or Space) when you see !. Never strike a skull. Fast reactions score critical hits.',
    },
  ];
  D.STATION_MAX_TIER = 8;
  D.STATION_TIERS = ['Straw Rig', 'Padded Rig', 'Oak Rig', 'Bronze Rig', 'Iron Rig', 'Steel Rig', 'Masterwork Rig', 'Champion Rig', 'Legendary Rig'];
  D.stationCost = (tier) => Math.round(60 * Math.pow(1.85, tier)); // cost to go from tier -> tier+1
  D.stationMult = (tier) => 1 + 0.25 * tier;

  /* ------------------------------------------------------------ house */
  D.HOUSE_BONUS = 0.1; // per renovation tier, to gold earned and training XP
  D.HOUSE = [
    { name: 'Leaky Straw Hut', cost: 0, desc: 'It keeps most of the rain out.' },
    { name: 'Timber Cottage', cost: 300, desc: 'Solid walls, a real door and a chimney.' },
    { name: 'Stone House', cost: 900, desc: 'Brick, tile and flower boxes. Neighbors take notice.' },
    { name: 'Courtyard Villa', cost: 2500, desc: 'Plaster walls, columns and a hedged garden.' },
    { name: 'Columned Manor', cost: 6000, desc: 'Two storeys, a grand portico and banners.' },
    { name: "Champion's Domus", cost: 14000, desc: 'Marble wings and a golden dome, fit for a legend.' },
  ];

  /* ------------------------------------------------------------ shards & the Collector */
  // Shards drop rarely: from drill successes once your streak is high, and from
  // your attacks in the Arena. Luck raises both chances by SHARD_LUCK per point.
  D.SHARD_STREAK = 15; // drill streak needed before shards can drop
  D.shardDrillChance = (streak) => (streak < D.SHARD_STREAK ? 0 : Math.min(0.015, 0.004 + 0.0002 * (streak - D.SHARD_STREAK)));
  D.SHARD_HIT_CHANCE = 0.008; // per melee or ranged hit that lands in the Arena
  D.SHARD_LUCK = 0.04;

  D.COLLECTOR_NAME = 'Old Ossa, the Shard Collector';
  // One shard buys one random reward. Amounts scale with your level and arena progress.
  D.RARITIES = [
    { id: 'common', name: 'Common', weight: 50, mult: 1, xp: 0.12, color: '#cfc6b4' },
    { id: 'uncommon', name: 'Uncommon', weight: 28, mult: 2.5, xp: 0.3, color: '#7ed36a' },
    { id: 'rare', name: 'Rare', weight: 14, mult: 6, xp: 0.7, color: '#5aa8f0' },
    { id: 'epic', name: 'Epic', weight: 6, mult: 15, xp: 1.5, color: '#b47ae8' },
    { id: 'legendary', name: 'Legendary', weight: 2, mult: 40, xp: 3.5, color: '#ffb340' },
  ];
  D.COLLECTOR_ITEMS = {
    gold: [
      { name: 'Copper Pouch', icon: '👛' },
      { name: 'Silver Purse', icon: '💰' },
      { name: 'Gilded Coffer', icon: '🧰' },
      { name: "Senator's Strongbox", icon: '🏺' },
      { name: "Emperor's Hoard", icon: '👑' },
    ],
    xp: [
      { name: 'Worn Scroll', icon: '📜' },
      { name: "Trainer's Notes", icon: '📝' },
      { name: 'Tome of Insight', icon: '📘' },
      { name: "Veteran's Codex", icon: '📕' },
      { name: 'Chronicle of Legends', icon: '📖' },
    ],
  };
  /** Base gold for a Common reward: a quarter of the next stage's prize. */
  D.collectorGoldBase = (cleared) => Math.max(25, Math.round(0.25 * 50 * Math.pow(1.15, Math.min(D.STAGE_COUNT, cleared + 1) - 1)));

  /* ------------------------------------------------------------ arena */
  D.STAGE_COUNT = 30;
  D.ENEMY_TYPES = {
    grunt: { name: 'Pit Fighter', kind: 'melee', hp: 1, dmg: 1, cd: 1.8, scale: 1, color: '#9b6a4a' },
    archer: { name: 'Sand Archer', kind: 'ranged', hp: 0.75, dmg: 0.85, cd: 2.1, scale: 0.95, color: '#5f7d44' },
    brute: { name: 'Hulking Brute', kind: 'melee', hp: 1.6, dmg: 1.5, cd: 2.6, scale: 1.2, color: '#7a4a6a' },
    boss: { name: 'Champion', kind: 'melee', hp: 4, dmg: 1.5, cd: 2.0, scale: 1.45, color: '#c0392b' },
  };
  D.BOSS_SLAM_MULT = 2.2;
  D.BOSSES = {
    5: { name: 'Grimjaw the Butcher', armor: '#6b3b2b', helmet: '#5a5a5a', crest: '#3a3a3a', cape: '#5a1a1a', weapon: 'axe', metal: '#a0a4aa' },
    10: { name: 'Vexa Ironveil', armor: '#3a4a6a', helmet: '#8090a8', crest: '#2a8ab0', cape: '#1a3050', weapon: 'sword', metal: '#c8d8e8' },
    15: { name: 'Korvak the Unbroken', armor: '#5a4a2a', helmet: '#a07a3a', crest: '#d0a030', cape: '#4a3a10', weapon: 'axe', metal: '#c09040' },
    20: { name: 'The Ashen Warden', armor: '#3a3a3a', helmet: '#2a2a2a', crest: '#e06030', cape: '#202020', weapon: 'sword', metal: '#e07040' },
    25: { name: 'Malgra Twin-Blade', armor: '#5a2a4a', helmet: '#7a3a6a', crest: '#d040a0', cape: '#3a1030', weapon: 'sword', metal: '#e0c0e0' },
    30: { name: 'Thane Vorstag, Lord of the Sands', armor: '#8a6a20', helmet: '#d0a830', crest: '#c02020', cape: '#7a1010', weapon: 'axe', metal: '#ffe080' },
  };
  // Enemy line-up per stage (front to back). Every 5th stage is a boss.
  D.STAGE_TABLE = [
    ['grunt'], ['grunt', 'grunt'], ['grunt', 'archer'], ['brute'], ['boss'],
    ['grunt', 'archer'], ['brute', 'archer'], ['grunt', 'grunt', 'grunt'], ['brute', 'grunt'], ['boss', 'grunt'],
    ['grunt', 'archer', 'archer'], ['brute', 'brute'], ['grunt', 'grunt', 'archer'], ['brute', 'grunt', 'archer'], ['boss', 'archer'],
    ['brute', 'archer'], ['brute', 'archer', 'archer'], ['brute', 'brute', 'grunt'], ['grunt', 'grunt', 'grunt'], ['boss', 'grunt', 'archer'],
    ['archer', 'archer', 'archer'], ['brute', 'brute', 'archer'], ['grunt', 'brute', 'archer'], ['brute', 'brute', 'brute'], ['boss', 'brute'],
    ['grunt', 'archer', 'archer'], ['brute', 'grunt', 'grunt'], ['brute', 'archer', 'archer'], ['brute', 'brute', 'brute'], ['boss', 'archer', 'archer'],
  ];
  D.isBossStage = (n) => n % 5 === 0;
  D.enemyLevelStats = (lvl) => ({ hp: 70 * Math.pow(1.16, lvl - 1), dmg: 7 * Math.pow(1.13, lvl - 1) });
  D.stageReward = (n) => Math.round(50 * Math.pow(1.15, n - 1) * (D.isBossStage(n) ? 3 : 1));
  D.REPLAY_FACTOR = 0.5; // replays of cleared stages pay half
  D.SURVIVAL_HEAL = 0.15; // heal between survival waves (fraction of max HP)
  D.survivalReward = (w) => Math.round(600 * Math.pow(1.06, w - 1) * (w % 5 === 0 ? 2 : 1));

  const GROUP_HP = [1, 1, 0.62, 0.48];
  const GROUP_DMG = [1, 1, 0.68, 0.52];
  const ORDER = { boss: 0, brute: 1, grunt: 2, archer: 3 };

  /** Turn a list of enemy types into concrete enemy specs for a difficulty level. */
  D.buildEnemies = (types, lvl, bossInfo) => {
    const base = D.enemyLevelStats(lvl);
    const hasBoss = types.includes('boss');
    const n = types.length;
    return types
      .slice()
      .sort((a, b) => ORDER[a] - ORDER[b])
      .map((type) => {
        const T = D.ENEMY_TYPES[type];
        let hm, dm;
        if (hasBoss) {
          hm = type === 'boss' ? 1 : 0.45;
          dm = type === 'boss' ? 1 : 0.5;
        } else {
          hm = GROUP_HP[n];
          dm = GROUP_DMG[n];
        }
        return {
          type,
          name: type === 'boss' ? bossInfo.name : T.name,
          look: type === 'boss' ? bossInfo : null,
          hp: Math.max(1, Math.round(base.hp * T.hp * hm)),
          dmg: Math.max(1, Math.round(base.dmg * T.dmg * dm * 10) / 10),
        };
      });
  };

  D.stageSpec = (n) => {
    const boss = D.isBossStage(n);
    const bossInfo = boss ? D.BOSSES[n] : null;
    return {
      title: `Stage ${n}`,
      subtitle: boss ? bossInfo.name : '',
      boss,
      enemies: D.buildEnemies(D.STAGE_TABLE[n - 1], n, bossInfo),
      reward: D.stageReward(n),
    };
  };

  D.survivalWave = (w) => {
    const boss = w % 5 === 0;
    const lvl = 30 + (w - 1) * 0.7;
    const pool = ['grunt', 'archer', 'brute'];
    const pick = () => pool[Math.floor(Math.random() * pool.length)];
    let bossInfo = null;
    let types;
    if (boss) {
      const keys = Object.keys(D.BOSSES);
      const src = D.BOSSES[keys[(w / 5 - 1) % keys.length]];
      bossInfo = Object.assign({}, src, { name: 'Risen ' + src.name });
      types = ['boss', pick(), pick()];
    } else {
      types = [pick(), pick(), pick()];
    }
    return {
      title: `Wave ${w}`,
      subtitle: boss ? bossInfo.name : '',
      boss,
      enemies: D.buildEnemies(types, lvl, bossInfo),
      reward: D.survivalReward(w),
    };
  };
})();
