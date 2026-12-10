// Balance and rules test: loads the core + sim scripts into a Node VM (no DOM,
// no rendering) and runs arena battles, skills, items, saves and bot-played drills.
// Usage: node tools/simtest.mjs   (Node 18+). Prints numbers; exits 1 on a failed check.
import fs from 'node:fs';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('../', import.meta.url));
const store = {};
const ctx = {
  console,
  Math, JSON, Object, Array, Set, Map, Number, String, Boolean, Infinity, NaN, Error,
  performance: { now: () => Date.now() },
  setTimeout: (f) => 0, clearTimeout: () => {},
  localStorage: { getItem: (k) => store[k] ?? null, setItem: (k, v) => { store[k] = String(v); } },
  addEventListener: () => {},
  document: { addEventListener: () => {}, hidden: false },
};
ctx.window = ctx;
vm.createContext(ctx);
for (const f of ['js/core/util.js', 'js/core/data.js', 'js/core/save.js', 'js/core/progression.js', 'js/sim/battle.js', 'js/sim/drills.js']) {
  vm.runInContext(fs.readFileSync(ROOT + f, 'utf8'), ctx, { filename: f });
}
const G = ctx.G;
const D = G.data;
G.save.load();

let failures = 0;
const check = (cond, msg) => { if (!cond) { failures++; console.log('FAIL:', msg); } };

/* ---------- configure a "typical" player for a given stage ---------- */
function cumXp(level) { let c = 0; for (let L = 1; L < level; L++) c += D.xpToNext(L); return c; }
function skillLevelFor(level) {
  let xp = cumXp(level) / 5;
  let L = 0;
  while (xp >= D.skillXpToNext(L)) { xp -= D.skillXpToNext(L); L++; }
  return L;
}
function setupPlayer(level, gearTier, opts = {}) {
  const s = G.save.state = G.save.defaults();
  s.level = level;
  const pts = (level - 1) * D.POINTS_PER_LEVEL;
  // spread: str 30%, def 25%, spd 15%, acc 15%, luck 15%
  const split = opts.split || { str: 0.3, def: 0.25, agi: 0.15, acc: 0.15, crit: 0.15 };
  let used = 0;
  for (const k in split) { s.stats[k] = Math.floor(pts * split[k]); used += s.stats[k]; }
  s.statPoints = pts - used;
  // Trained skills: assume the player's drill XP was spread evenly over the five drills.
  const lvl = skillLevelFor(level);
  for (const t of D.TSKILLS) s.mastery[t.id].level = lvl;
  for (const slot of ['melee', 'ranged', 'armor', 'shield']) { s.gear.owned[slot] = gearTier; s.gear.equipped[slot] = gearTier; }
  s.skills.unlocked = opts.skills || ['doubleStrike'];
  s.skills.slots = [...s.skills.unlocked, null, null, null, null, null, null].slice(0, 6);
  s.talents.unlocked = opts.talents || [];
  s.talents.slots = [...s.talents.unlocked, null, null, null].slice(0, 3);
  s.consumables.hpPotion = opts.potions ?? 4;
  s.arena.cleared = 29;
  return s;
}

/* ---------- run a battle with a simple "player" that uses skills off cooldown and potions at low HP ---------- */
function runBattle(params, ai = true, maxT = 240) {
  const b = new G.Battle(params);
  const dt = 1 / 60;
  let t = 0;
  while (t < maxT && b.state !== 'victory' && b.state !== 'defeat') {
    b.update(dt);
    t += dt;
    if (ai && b.state === 'fight') {
      b.skills.forEach((sk, i) => { if (sk && sk.cd <= 0) b.useSkill(i); });
      if (b.player.hp < b.player.maxHp * 0.35) b.useConsumable(0);
      if (b.boss && b.boss.windup > 0.5) b.useConsumable(5);
    }
    for (const e of b.enemies) check(Number.isFinite(e.hp) && Number.isFinite(e.x), 'enemy NaN');
    check(Number.isFinite(b.player.hp) && Number.isFinite(b.player.x), 'player NaN');
    if (params.mode === 'survival' && b.wave > 12) break;
    b.events.length = 0;
  }
  return { b, t };
}

console.log('--- stage balance (typical player: level ~ stage*1.1+1, gear tier ~ stage/4.3) ---');
for (const stage of [1, 2, 3, 4, 5, 8, 10, 12, 15, 18, 20, 25, 28, 30]) {
  const level = Math.round(stage * 1.1 + 1);
  const tier = Math.min(7, Math.floor(stage / 4.3));
  const skills = stage >= 10 ? ['doubleStrike', 'shieldBash', 'secondWind', 'venomStab'] : stage >= 5 ? ['doubleStrike', 'shieldBash'] : ['doubleStrike'];
  let wins = 0;
  let tsum = 0;
  let hpLeft = 0;
  const N = 20;
  for (let i = 0; i < N; i++) {
    setupPlayer(level, tier, { skills });
    const { b, t } = runBattle({ mode: 'stage', stage });
    if (b.state === 'victory') { wins++; hpLeft += b.player.hp / b.player.maxHp; }
    tsum += t;
    check(b.state === 'victory' || b.state === 'defeat', `stage ${stage} battle did not end (state ${b.state}, t=${t.toFixed(0)})`);
  }
  const spec = D.stageSpec(stage);
  console.log(`stage ${String(stage).padStart(2)} lvl ${String(level).padStart(2)} tier ${tier}: win ${wins}/${N}, avg ${(tsum / N).toFixed(1)}s, hp left ${(wins ? hpLeft / wins * 100 : 0).toFixed(0)}%, reward ${spec.reward}g, enemies ${spec.enemies.map((e) => `${e.type}(${e.hp}/${e.dmg})`).join(' ')}`);
}

console.log('--- weak player at stage 1 (fresh save, no AI) ---');
{
  G.save.state = G.save.defaults();
  const { b, t } = runBattle({ mode: 'stage', stage: 1 }, false);
  console.log(`fresh save stage 1: ${b.state} in ${t.toFixed(1)}s, hp ${b.player.hp}/${b.player.maxHp}, gold now ${G.save.state.gold}, cleared ${G.save.state.arena.cleared}`);
  check(b.state === 'victory', 'fresh player should beat stage 1');
}

console.log('--- survival ---');
{
  setupPlayer(40, 7, { skills: ['doubleStrike', 'shieldBash', 'secondWind', 'venomStab', 'ironSkin', 'flurry'], talents: ['bloodthirst', 'quickMind', 'secondChance'], potions: 40 });
  G.save.state.arena.cleared = 30;
  for (const id of D.CONSUMABLE_ORDER) G.save.state.consumables[id] = 40;
  const { b, t } = runBattle({ mode: 'survival' }, true, 600);
  console.log(`survival lvl40 maxgear: reached wave ${b.wave}, cleared ${b.wavesCleared}, gold ${b.goldEarned}, state ${b.state}, t ${t.toFixed(0)}s, best ${G.save.state.arena.bestWave}`);
}

console.log('--- skills & consumables all work ---');
{
  setupPlayer(20, 4, { skills: D.SKILL_ORDER.slice(0, 6), talents: ['concussion', 'vampiric', 'bloodthirst'] });
  for (const id of D.CONSUMABLE_ORDER) G.save.state.consumables[id] = 10;
  const b = new G.Battle({ mode: 'stage', stage: 15 });
  for (let i = 0; i < 120; i++) b.update(1 / 60); // through intro
  check(b.state === 'fight', 'battle should be in fight after intro');
  b.player.hp = b.player.maxHp * 0.5;
  const results = [];
  for (let i = 0; i < 6; i++) results.push(['skill' + i, b.useSkill(i).ok]);
  check(!b.useSkill(0).ok, 'skill on cooldown should fail');
  for (let i = 0; i < 6; i++) results.push(['cons' + i, b.useConsumable(i).ok]);
  console.log(results.map(([k, v]) => `${k}:${v ? 'ok' : 'no'}`).join(' '));
  check(b.useSkill(0).ok, 'chrono draught should have reset the cooldown');
  // after chrono, cooldowns reset
  // consumable cap
  let capHits = 0;
  for (let i = 0; i < 6; i++) { const r = b.useConsumable(2); if (r.ok) capHits++; }
  console.log('extra rage uses allowed:', capHits, '(expect 3 since 1 already used)');
  check(capHits === 3, 'consumable cap 4 per battle');
  for (let i = 0; i < 600; i++) b.update(1 / 60);
  console.log('after 10s: state', b.state, 'enemies hp', b.enemies.map((e) => e.hp).join(','));
}

console.log('--- skill slots swap logic ---');
{
  G.save.state = G.save.defaults();
  G.save.state.gold = 100000;
  console.log(G.prog.buySkill('shieldBash').msg);
  console.log(G.prog.buySkill('flurry').msg);
  console.log('slots', JSON.stringify(G.save.state.skills.slots));
  G.prog.setSkillSlot(5, 'doubleStrike');
  console.log('after move doubleStrike->5', JSON.stringify(G.save.state.skills.slots));
  check(G.save.state.skills.slots[5] === 'doubleStrike' && !G.save.state.skills.slots.slice(0, 5).includes('doubleStrike'), 'move skill to slot');
  G.prog.setSkillSlot(1, 'doubleStrike');
  console.log('after move doubleStrike->1', JSON.stringify(G.save.state.skills.slots));
  check(new Set(G.save.state.skills.slots.filter(Boolean)).size === G.save.state.skills.slots.filter(Boolean).length, 'no duplicate skill');
  console.log(G.prog.buyGear('melee').msg, G.prog.buyGear('melee').msg, JSON.stringify(G.save.state.gear));
  console.log(G.prog.equipGear('melee', 0).msg, G.prog.equipGear('melee', 5).msg);
  console.log(G.prog.upgradeHouse().msg, 'house', G.save.state.house, 'mult', G.prog.houseMult());
  console.log(G.prog.upgradeStation('str').msg);
  console.log(G.prog.buyTalent('fortune').msg, 'arena mult', G.prog.arenaGoldMult().toFixed(3));
  const lv = G.prog.addXp(5000);
  console.log('addXp 5000 ->', JSON.stringify(lv), 'points', G.save.state.statPoints);
  G.prog.allocate('str', 5); G.prog.allocate('def', 3);
  console.log('alloc', JSON.stringify(G.save.state.stats), 'pts', G.save.state.statPoints);
  const refunded = G.prog.resetStats();
  check(G.save.state.statPoints === (G.save.state.level - 1) * 3, 'refund restores all points');
  console.log('refunded', refunded, 'pts', G.save.state.statPoints);
}

console.log('--- save sanitize ---');
{
  store['ironsand.save.v1'] = JSON.stringify({ gold: -5, level: 3, stats: { str: 50 }, gear: { owned: { melee: 99 }, equipped: { melee: 99 } }, skills: { unlocked: ['bogus', 'flurry'], slots: ['flurry', 'flurry', 'bogus'] }, house: 9, arena: { cleared: 99 } });
  const s = G.save.load();
  console.log(JSON.stringify({ gold: s.gold, level: s.level, stats: s.stats, pts: s.statPoints, gear: s.gear, skills: s.skills, house: s.house, cleared: s.arena.cleared }));
  check(s.gold === 0 && s.house === 5 && s.arena.cleared === 30 && s.gear.owned.melee === 7 && s.statPoints === 6 && s.stats.str === 0, 'sanitize');
  check(s.shards === 0 && s.mastery.attack.level === 0 && s.collector.trades === 0, 'old saves gain the new fields');
}

/* ---------- drills: human-like bots (reaction delay, aim error, slips) ---------- */
console.log('--- drills (human-like bots; runs end at 3 strikes, capped at 300s) ---');
function runDrill(id, bot, maxT = 300) {
  G.save.state = G.save.defaults();
  const d = new G.drills[id]();
  const dt = 1 / 60;
  let t = 0;
  const mem = {};
  while (d.phase !== 'done' && t < maxT) {
    bot(d, t, mem);
    d.update(dt);
    t += dt;
    d.events.length = 0;
  }
  return { d, t };
}
const gauss = () => (Math.random() + Math.random() + Math.random() - 1.5) / 0.5;
const human = {
  str: (d, t, m) => {
    // react 0.35-0.55s after a prompt appears, 2% wrong side
    if (d.prompt) {
      if (m.p !== d.prompt) { m.p = d.prompt; m.rt = 0.35 + Math.random() * 0.2; m.wrong = Math.random() < 0.02; }
      if (d.prompt.max - d.prompt.t >= m.rt) {
        const dir = m.wrong ? (d.prompt.dir === 'left' ? 'right' : 'left') : d.prompt.dir;
        d.keyDown({ left: 'ArrowLeft', right: 'ArrowRight', up: 'ArrowUp' }[dir]);
      }
    }
    if (d.star && d.star.max - d.star.t > 0.7 && !d.prompt) d.keyDown('KeyS');
  },
  def: (d, t, m) => {
    // turn the shield toward the most urgent shot at a limited angular speed
    let best = null;
    for (const s of d.shots) if (s.state === 'fly') { const dd = Math.hypot(s.x - d.c.x, s.y - d.c.y); if (!best || dd < best.dd) best = { s, dd }; }
    if (!best || best.s.t < 0) return;
    m.age = (m.age || 0) + 1 / 60;
    const want = Math.atan2(best.s.y - d.c.y, best.s.x - d.c.x);
    const cur = m.ang ?? -Math.PI / 2;
    const diff = G.util.angleDiff(cur, want);
    const ang = cur + Math.sign(diff) * Math.min(Math.abs(diff), 7.5 / 60);
    m.ang = ang;
    d.mouseMove(d.c.x + Math.cos(ang) * 150, d.c.y + Math.sin(ang) * 150);
  },
  acc: (d, t, m) => {
    // wait ~0.35s after a target appears, lead it, aim error ~9px
    const busy = new Set(d.arrows.map((a) => a.goal));
    const tg = d.live().filter((x) => x.age > 0.35 && !busy.has(x)).sort((p, q) => (p.life - p.age) - (q.life - q.age))[0];
    if (!tg || d.cool > 0) return;
    const c = Object.assign({}, tg);
    let tt = 0;
    for (let k = 0; k < 4; k++) {
      c.age = tg.age + tt; c.X = tg.X + tg.vx * tt;
      if (c.X < c.xMin || c.X > c.xMax) c.X = tg.X; // don't predict bounces
      d.place(c); tt = (c.Z - 0.6) / G.drills.acc.FP.ARROW_SPEED;
    }
    d.mouseDown(c.sx + gauss() * 9, c.sy + gauss() * 9, 0);
    const a = d.arrows[d.arrows.length - 1];
    if (a) a.goal = tg;
  },
  agi: (d) => {
    const p = d.p;
    let fx = 0, fy = 0;
    for (const hz of d.hazards) {
      if (hz.done) continue;
      let hx = hz.x ?? hz.bx, hy = hz.y ?? hz.by;
      if (hz.type === 'boulder') { if (hz.orient === 'h') { hx = p.x; hy = hz.lane; } else { hx = hz.lane; hy = p.y; } }
      if (hz.type === 'pendulum') { hx = hz.ax + Math.sin((hz.a0 + hz.a1) / 2) * hz.L; hy = hz.ay + Math.cos((hz.a0 + hz.a1) / 2) * hz.L; }
      const dx = p.x - hx, dy = p.y - hy, dd = Math.hypot(dx, dy) || 1;
      if (dd < 160) { fx += dx / dd; fy += dy / dd; }
    }
    fx += (640 - p.x) / 800; fy += (410 - p.y) / 800;
    d.keys = { ArrowRight: fx > 0.2, ArrowLeft: fx < -0.2, ArrowDown: fy > 0.2, ArrowUp: fy < -0.2 };
  },
  crit: (d, t, m) => {
    // react 0.28-0.45s to a "!" (8% lapses add 0.2s), 5% chance to slip on a skull
    if (d.sig) {
      if (m.s !== d.sig) { m.s = d.sig; m.rt = 0.28 + Math.random() * 0.17 + (Math.random() < 0.08 ? 0.2 : 0); m.slip = d.sig.kind === 'skull' && Math.random() < 0.05; }
      if (d.sig.age >= m.rt && (d.sig.kind !== 'skull' || m.slip)) d.strike();
    }
  },
};
const summary = {};
for (const id of Object.keys(human)) {
  const N = id === 'agi' ? 6 : 10;
  let xp = 0, tt = 0, sh = 0, ended = 0, best = 0, succ = 0;
  for (let k = 0; k < N; k++) {
    const { d, t } = runDrill(id, human[id]);
    check(Number.isFinite(d.xp), `drill ${id} xp finite`);
    if (d.phase === 'done') ended++;
    xp += d.xp; tt += t; sh += d.shards; best = Math.max(best, d.bestStreak); succ += d.successes;
  }
  summary[id] = { run: +(tt / N).toFixed(0), xp: Math.round(xp / N), xpPerMin: Math.round((xp / tt) * 60), shards: +(sh / N).toFixed(2), bestStreak: best, ended: `${ended}/${N}` };
  console.log(`${id}: avg run ${summary[id].run}s, xp ${summary[id].xp}, xp/min ${summary[id].xpPerMin}, shards/run ${summary[id].shards}, best streak ${best}, ended ${ended}/${N}`);
}
// pace never lets a drill run away: a bot that never fails eventually hits top pace and must still be beatable
for (const id of Object.keys(human)) {
  const { d, t } = runDrill(id, () => {});
  check(d.phase === 'done', `idle ${id} should end by strikes`);
  console.log(`${id} idle: ended '${d.endReason}' at ${t.toFixed(1)}s, strikes ${d.misses}, xp ${Math.round(d.xp)}`);
}

console.log('--- trained skills, shards and the Collector ---');
{
  G.save.state = G.save.defaults();
  const r = G.prog.addSkillXp('attack', 500);
  console.log('500 skill xp ->', JSON.stringify(r));
  check(r.level > 0 && G.save.state.mastery.attack.level === r.level, 'skill xp levels the skill');
  const before = G.prog.derived().meleeDmg;
  G.save.state.mastery.attack.level += 10;
  check(G.prog.derived().meleeDmg > before, 'attack skill raises melee damage');
  G.save.state.mastery.rangedChance.level = 100;
  check(G.prog.derived().rangedHit === 1, 'ranged hit chance caps at 100%');
  const tr0 = G.prog.tradeShards(1);
  check(!tr0.ok, 'cannot trade with no shards');
  G.save.state.shards = 2000;
  G.save.state.level = 10;
  G.save.state.arena.cleared = 12;
  const counts = {};
  let gold0 = G.save.state.gold;
  const tr = G.prog.tradeShards(2000);
  for (const rw of tr.rewards) counts[rw.rarityName] = (counts[rw.rarityName] || 0) + 1;
  console.log('2000 trades:', JSON.stringify(counts), 'gold gained', G.save.state.gold - gold0, 'levels', tr.levels);
  check(tr.ok && tr.rewards.length === 2000 && G.save.state.shards === 0, 'trade all shards');
  check(counts.Legendary > 10 && counts.Common > 800, 'rarity spread looks right');
  const sample = [];
  for (const lvl of [1, 10, 25, 40]) {
    const st = G.save.defaults(); st.level = lvl; st.arena.cleared = Math.min(30, Math.round(lvl * 0.85));
    const lo = G.prog.rollCollector(st, () => 0.01), hi = G.prog.rollCollector(st, () => 0.999);
    const loX = G.prog.rollCollector(st, (() => { let i = 0; return () => [0.01, 0.9, 0.5][i++ % 3]; })());
    sample.push(`L${lvl}: common ${lo.amount}${lo.kind === 'gold' ? 'g' : 'xp'} / common ${loX.amount}${loX.kind === 'gold' ? 'g' : 'xp'} / legendary ${hi.amount}${hi.kind === 'gold' ? 'g' : 'xp'}`);
  }
  console.log(sample.join('\n'));
  // arena shard rate
  let shards = 0, battles = 0;
  for (let i = 0; i < 40; i++) { setupPlayer(12, 2, { skills: ['doubleStrike', 'shieldBash'] }); const { b } = runBattle({ mode: 'stage', stage: 10 }); shards += b.shards; battles++; }
  console.log(`arena: ${(shards / battles).toFixed(2)} shards per stage-10 battle`);
}

console.log('--- leveling curve ---');
let cum = 0;
const rows = [];
for (let L = 1; L <= 40; L++) { cum += D.xpToNext(L); if (L % 5 === 0) rows.push(`L${L + 1}: ${cum}`); }
console.log(rows.join('  '));
console.log(failures ? `${failures} FAILURES` : 'ALL CHECKS PASSED');
if (failures) process.exitCode = 1;
