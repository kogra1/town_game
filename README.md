# Ironsand: Gladiator's Rise

A single-page 2D gladiator RPG for the browser.

You level six trained skills in five reflex drills, fight through 30 arena stages and an endless Survival mode, buy gear that shows up on your gladiator, trade rare shards to a collector, and renovate your house for bonuses. Everything is drawn with placeholder shapes that you can replace with your own art without touching game code.

## Running it

Open `index.html` in a modern browser (Chrome, Edge or Firefox). There is no build step, no server and no dependencies. It also works from `file://`.

Progress saves automatically to `localStorage` under the key `ironsand.save.v1`. To start over, use **Settings → Reset all progress**.

## Controls

| Where | Controls |
|---|---|
| Town | Left-click a building to enter it. The top bar (gold, shards, level, Stats, Loadout) is always available. |
| Strength drill | Arrow keys / WASD strike left, right or top. Down / S or a click grabs bonus stars. |
| Defense drill | Move the mouse to orbit the shield and block projectiles from both sides. |
| Accuracy drill | First person. Aim with the mouse and Left-Click to shoot. Moving targets need a lead, and lined-up pairs can be pierced with one arrow. |
| Agility drill | Arrow keys / WASD to step out of the red danger zones (boulders, pendulums, spikes). |
| Luck drill | Left-Click or Space the moment a **!** appears. Hold back when a skull shows. A gold **!** is a lucky crit worth triple. |
| House | Click the Collector (or the button in the panel) to trade shards. |
| Arena skills | Keys 1–6, or click the icons at the bottom left. |
| Arena items | Shift + 1–6, or click the icons at the bottom right. Max 4 of each per battle (per wave in Survival). |
| Pause | Esc during a drill or battle. |
| Debug | `~` (the backquote key) toggles a panel with test gold, XP and shards, stage unlocks and an instant win. |

## How the game fits together

- **Training Room.** Five drills with no time limit: a run ends at the third strike. Each success in a row raises the combo multiplier (up to ×4) and slowly raises the pace. The drill only reaches top speed after 50 successes in a row, and a strike resets both. Upgrading a drill's equipment tier permanently multiplies its XP.
  - In the Accuracy drill, a strike is a target that drops before you hit it. A missed arrow only costs reload time.
  - In the Luck drill, a strike is striking a skull or letting a **!** pass. Striking a blank board only breaks the combo.
- **Two layers of character growth.** Every drill's XP goes to two places at once:
  - **Trained skills.** Each one levels only from its own drill:

    | Drill | Trains | Effect per level |
    |---|---|---|
    | Strength | Attack | +4% melee damage |
    | Defense | Mitigation | +4 armor rating |
    | Accuracy | Ranged Chance, Ranged Damage | +1.5% ranged hit chance, +4% ranged damage |
    | Agility | HP | +8 max HP |
    | Luck | Critical Chance | +0.6% crit chance |

  - **Overall level.** Each level gives 3 attribute points, which you can refund freely in the Stats window.
    - Strength: +5% melee damage per point.
    - Defense: +5 max HP and +3 armor rating per point.
    - Accuracy: +5% ranged damage and +0.5% ranged hit chance per point.
    - Speed: +3% attack speed and +1% evasion per point.
    - Luck: +1% critical chance and +4% shard find chance per point.
  - Crits deal double damage. Total damage reduction is capped at 85%.
- **Arena.** The gladiator attacks on their own. Melee dashes and ranged shots run on separate cooldowns, and you add skills and items on top. Every 5th stage is a boss whose heavy slam can be interrupted with a stun. Clearing stage 30 unlocks Survival mode.
- **Shop.** Sells four lines of gear (melee, ranged, armor, shield). Hover any tier to preview it on your gladiator. Whatever you equip is drawn on the character everywhere: town, house, drills and the arena. Tiers you own stay unlocked, so you can swap between them freely. It also sells 8 active skills, 9 passive talents and 6 consumables.
- **Shards and the Collector.** Shards are rare drops:
  - from drill successes once your streak reaches 15 (0.4%, rising to 1.5% per success);
  - from your own melee and ranged hits in the Arena (0.8% per hit).

  The Luck attribute multiplies both chances. Trade them to Old Ossa, the Collector at your house. Each shard gives one random reward, either gold or XP, in five rarities from Common (50%) to Legendary (2%). Gold rewards scale with your Arena progress and XP rewards scale with your level.
- **House.** Five renovations, each adding +10% to arena gold and training XP.

## Code structure

The simulation and rules never draw anything, and the renderers never change game state. That split is what lets you swap the art without touching the game logic.

```
index.html            page shell, top bar, script order
css/style.css         all DOM styling (menus, windows, top bar)
assets/manifest.js    optional image overrides for every sprite (see below)
js/core/              pure data and rules
  util.js             helpers, global G namespace, event bus
  data.js             ALL tunable numbers: stats, gear, skills, talents, items, stages, drills
  save.js             the single save object: defaults, migration, sanitizing, localStorage
  progression.js      leveling, stat allocation, derived combat stats, purchases
js/sim/               simulations; they emit events and never draw
  battle.js           arena combat (timers, damage, skills, items, bosses, survival)
  drills.js           the five training drills
js/render/            drawing only; reads state, never mutates it
  art.js              sprite registry plus the placeholder shapes for every id
  gear.js             how each gear tier looks on the gladiator (armor, weapons, shields, bows)
  town.js, drills.js, battle.js, fx.js   (town.js also draws the house scene and the Collector)
js/scenes/            controllers: route input to the sim, turn sim events into fx/sfx/UI
js/ui/                DOM windows (stats, loadout, settings, modals, debug panel)
js/audio.js           synthesized sound effects (WebAudio, no files)
js/input.js           keyboard/mouse state
js/main.js            scene manager and main loop
tools/simtest.mjs     headless balance and rules test (Node)
```

Balance lives in `js/core/data.js`. That includes enemy scaling, rewards, gear stats, skill numbers, the XP curves, drill pacing (`DRILL_RAMP`), shard drop rates, Collector rarities and the per-drill `xpScale` values. After changing it, run the headless test:

```
node tools/simtest.mjs
```

It runs a typical player through the arena stages, checks that every skill and item works, checks save sanitizing and slot logic, rolls thousands of Collector trades, and plays every drill with bots to compare XP yields. It prints `ALL CHECKS PASSED`, or exits with code 1 on a failed check.

## Swapping in your own art

Every visual is drawn through `G.art.draw(ctx, id, x, y, opts)`. To replace a placeholder, add the image to `assets/` and register it in `assets/manifest.js`:

```js
window.ART_MANIFEST = {
  player:        { src: 'assets/player.png', w: 110, h: 150, ax: 0.5, ay: 1 },
  bg_town:       { src: 'assets/town.png', w: 1280, h: 720, ax: 0, ay: 0 },
  icon_hpPotion: { src: 'assets/icons/potion.png' },
};
```

Any id without an image keeps its placeholder, so you can replace art one piece at a time. The full list of ids, with anchor conventions, is in the comment at the top of `assets/manifest.js`. The game canvas is a fixed 1280 × 720 and scales to fit the window.
