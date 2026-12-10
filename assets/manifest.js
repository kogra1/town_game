/*
 * ART MANIFEST: swap placeholder shapes for your own images.
 *
 * Every visual in the game is drawn through G.art.draw(ctx, id, x, y, opts).
 * If an id below has an image, that image is drawn; otherwise the built-in
 * placeholder shape for that id is used. No other code needs to change.
 *
 *   id: { src, w, h, ax, ay }
 *     src  path relative to index.html
 *     w, h size to draw at, in game pixels (the canvas is 1280 x 720)
 *     ax, ay anchor inside the image (0..1) that lands on the draw point.
 *            Characters and buildings are drawn from their feet / base,
 *            so use ax: 0.5, ay: 1 for those.
 *
 * Sprite ids in use:
 *   Characters (facing right, feet anchor; enemies are mirrored automatically):
 *     player, enemy_grunt, enemy_archer, enemy_brute, enemy_boss
 *   Projectiles (centered, pointing right, rotated automatically):
 *     arrow, enemyArrow, skillArrow, rock, heavyBall
 *   Training props: dummy (base anchor), bonusStar, target, boulder,
 *     pendulumBlade, spikes, orbitShield, fpBow (the first-person bow in
 *     the Accuracy drill, held at the bottom of the screen)
 *   NPCs: collector (the Shard Collector at your house; feet anchor, facing left)
 *   Town buildings (base anchor): building_training, building_arena,
 *     building_shop, house (its opts.tier is 0..5, so you could also
 *     register house_0 ... house_5; see G.art.draw('house') in art.js)
 *   Full-screen backgrounds (1280 x 720, drawn at 0,0):
 *     bg_town, bg_training, bg_drill, bg_range_fp (first-person archery
 *     range), bg_courtyard, bg_battle, bg_shop, bg_house
 *   Icons (square): icon_<id> for any skill, talent or consumable id,
 *     e.g. icon_doubleStrike, icon_hpPotion, icon_bloodthirst
 *
 * Example:
 *   window.ART_MANIFEST = {
 *     player:   { src: 'assets/player.png', w: 110, h: 150, ax: 0.5, ay: 1 },
 *     bg_town:  { src: 'assets/town.png',   w: 1280, h: 720, ax: 0, ay: 0 },
 *     icon_hpPotion: { src: 'assets/icons/potion.png' },
 *   };
 */
window.ART_MANIFEST = {
  // Add your images here.
};
