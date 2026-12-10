/*
 * Ironsand: what the player's gear looks like. Every tier of every slot has its
 * own shape, so an upgrade bought at the Shop shows up on the gladiator in the
 * Arena, the drills, the house and the gear previews.
 *
 * To use your own art instead, register a `player` image (one look for all
 * gear) in assets/manifest.js, or edit the per-tier functions below.
 */
(function () {
  'use strict';
  const G = window.G;
  const A = G.art;
  const SH = A.shapes;
  const U = G.util;
  const { rr, ell, circ, poly, fs, line, INK } = A.util;

  /* ================================================================ melee weapons */
  // Drawn in the weapon arm's frame: grip at the origin, blade along +x.
  function grip(ctx, extra, color) {
    ctx.fillStyle = color || '#5a3a1e';
    ctx.fillRect(-10, -2.5, 10 + (extra || 0), 5);
  }
  function pommel(ctx, color) {
    circ(ctx, -11, 0, 4);
    fs(ctx, color, INK, 1);
  }

  const BLADES = [
    // I Rusty Gladius: short, pitted, chipped
    (ctx) => {
      grip(ctx, 0, '#6a4a2a');
      poly(ctx, [2, -4, 28, -5, 38, 0, 28, 5, 2, 4]);
      fs(ctx, '#8d8072', INK, 1.5);
      ctx.fillStyle = '#8a4a22';
      for (const [x, y, r] of [[12, -1, 2], [21, 2, 1.6], [29, -2, 1.3]]) {
        circ(ctx, x, y, r);
        ctx.fill();
      }
      poly(ctx, [17, -5, 20, -2.5, 23, -5]);
      fs(ctx, '#4a3a30');
    },
    // II Iron Gladius: leaf blade, brass guard
    (ctx) => {
      grip(ctx, 0);
      circ(ctx, 1, 0, 5);
      fs(ctx, '#b08a3a', INK, 1);
      poly(ctx, [4, -4, 30, -5.5, 44, 0, 30, 5.5, 4, 4]);
      fs(ctx, '#a9adb2', INK, 1.5);
      line(ctx, 8, 0, 36, 0, 'rgba(255,255,255,.5)', 1);
    },
    // III Steel Spatha: long and straight
    (ctx) => {
      grip(ctx, 0);
      pommel(ctx, '#8a8f96');
      ctx.fillStyle = '#8a8f96';
      ctx.fillRect(-1, -9, 5, 18);
      poly(ctx, [4, -3.5, 54, -3.5, 62, 0, 54, 3.5, 4, 3.5]);
      fs(ctx, '#d0d6de', INK, 1.5);
      line(ctx, 8, -0.5, 52, -0.5, 'rgba(255,255,255,.75)', 1);
    },
    // IV Bronze Falx: inward-curved bronze blade on a long grip
    (ctx) => {
      grip(ctx, 8, '#4a2e18');
      ctx.beginPath();
      ctx.moveTo(12, -3);
      ctx.quadraticCurveTo(44, -11, 56, 10);
      ctx.lineTo(49, 12);
      ctx.quadraticCurveTo(40, 0, 12, 3);
      ctx.closePath();
      fs(ctx, '#c9954a', INK, 1.5);
      ctx.beginPath();
      ctx.moveTo(16, -1);
      ctx.quadraticCurveTo(42, -7, 52, 9);
      ctx.strokeStyle = 'rgba(255,235,180,.6)';
      ctx.lineWidth = 1;
      ctx.stroke();
    },
    // V Champion's Sword: winged gold guard, ruby pommel
    (ctx) => {
      grip(ctx, 0, '#3a2a5a');
      pommel(ctx, '#c0392b');
      poly(ctx, [-2, -13, 5, -5, 5, 5, -2, 13, 2, 0]);
      fs(ctx, '#e2b84c', INK, 1.2);
      poly(ctx, [5, -5, 56, -4.5, 66, 0, 56, 4.5, 5, 5]);
      fs(ctx, '#e4e8ee', INK, 1.5);
      line(ctx, 9, 0, 54, 0, 'rgba(110,120,140,.7)', 1.5);
    },
    // VI Damascus Blade: curved, with folded-steel waves
    (ctx) => {
      grip(ctx, 0, '#2a2a2a');
      ctx.fillStyle = '#c9a24a';
      ctx.fillRect(-1, -7, 5, 14);
      ctx.beginPath();
      ctx.moveTo(4, -4);
      ctx.quadraticCurveTo(40, -9, 68, -13);
      ctx.quadraticCurveTo(52, 2, 4, 4);
      ctx.closePath();
      fs(ctx, '#8fa6c0', INK, 1.5);
      ctx.strokeStyle = 'rgba(40,50,70,.5)';
      ctx.lineWidth = 1;
      for (let i = 0; i < 4; i++) {
        ctx.beginPath();
        ctx.moveTo(8 + i * 12, -1);
        ctx.quadraticCurveTo(14 + i * 12, -6, 20 + i * 12, -2);
        ctx.stroke();
      }
    },
    // VII Titan Cleaver: a slab of dark steel with a glowing edge
    (ctx) => {
      grip(ctx, 6, '#2a1a10');
      poly(ctx, [10, -6, 58, -13, 65, 8, 54, 17, 10, 8]);
      fs(ctx, '#5a5f6a', INK, 2);
      line(ctx, 58, -12, 65, 8, '#c08ae6', 3);
      circ(ctx, 22, 1, 3.5);
      fs(ctx, '#2a2e36');
    },
    // VIII Sunforged Blade: white-gold and burning
    (ctx, t) => {
      grip(ctx, 0, '#7a3a10');
      poly(ctx, [-2, -13, 5, -5, 5, 5, -2, 13, 3, 0]);
      fs(ctx, '#ffd75e', INK, 1.2);
      ctx.save();
      ctx.shadowColor = '#ffb030';
      ctx.shadowBlur = 16 + Math.sin((t || 0) * 6) * 5;
      poly(ctx, [5, -5, 62, -4, 75, 0, 62, 4, 5, 5]);
      fs(ctx, '#fff0b0', '#c88a20', 1.5);
      ctx.restore();
      line(ctx, 10, 0, 60, 0, 'rgba(255,140,40,.85)', 1.5);
    },
  ];
  const BLADE_REACH = [0.85, 0.9, 1.1, 1.05, 1.15, 1.2, 1.15, 1.25]; // scales the swing trail

  /* ================================================================ shields (held in front, centred at the hand) */
  const SHIELDS = [
    null,
    // II Wooden Buckler
    (ctx) => {
      circ(ctx, 0, 0, 15);
      fs(ctx, '#9a6a36', INK, 2.5);
      for (const x of [-7, 0, 7]) line(ctx, x, -13, x, 13, 'rgba(60,35,15,.4)', 1.2);
      circ(ctx, 0, 0, 5);
      fs(ctx, '#8a8f96', INK, 1.5);
    },
    // III Hide Shield: stretched spotted hide on a wooden rim
    (ctx) => {
      ell(ctx, 0, 0, 16, 25);
      fs(ctx, '#6a4426', INK, 2.5);
      ell(ctx, 0, 0, 12.5, 21);
      fs(ctx, '#d4b48a');
      ctx.fillStyle = '#7a5434';
      for (const [x, y, r] of [[-4, -10, 3], [4, 2, 4], [-3, 12, 2.5], [5, -15, 2]]) {
        circ(ctx, x, y, r);
        ctx.fill();
      }
    },
    // IV Bronze Round
    (ctx) => {
      circ(ctx, 0, 0, 22);
      fs(ctx, '#b9853e', INK, 2.5);
      circ(ctx, 0, 0, 16);
      ctx.strokeStyle = 'rgba(90,50,10,.55)';
      ctx.lineWidth = 2;
      ctx.stroke();
      circ(ctx, 0, 0, 7);
      fs(ctx, '#e2b84c', INK, 1.5);
      ctx.fillStyle = 'rgba(255,255,255,.25)';
      ell(ctx, -7, -8, 4, 7);
      ctx.fill();
    },
    // V Iron Scutum: tall red legionary shield
    (ctx) => {
      rr(ctx, -13, -29, 26, 58, 7);
      fs(ctx, '#9a2a20', INK, 2.5);
      rr(ctx, -10, -26, 20, 52, 5);
      ctx.strokeStyle = '#a9adb2';
      ctx.lineWidth = 2;
      ctx.stroke();
      line(ctx, 0, -24, 0, 24, 'rgba(0,0,0,.25)', 2);
      circ(ctx, 0, 0, 6);
      fs(ctx, '#b8bcc2', INK, 1.5);
    },
    // VI Steel Scutum: blue with gold wings
    (ctx) => {
      rr(ctx, -14, -32, 28, 64, 8);
      fs(ctx, '#27457e', INK, 2.5);
      rr(ctx, -11, -29, 22, 58, 6);
      ctx.strokeStyle = '#d7dde4';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = '#e2b84c';
      poly(ctx, [-2, -2, -10, -12, -9, 2]);
      ctx.fill();
      poly(ctx, [2, -2, 10, -12, 9, 2]);
      ctx.fill();
      circ(ctx, 0, 0, 5);
      fs(ctx, '#e8edf2', INK, 1.5);
    },
    // VII Tower Shield: huge, riveted iron
    (ctx) => {
      rr(ctx, -16, -38, 32, 76, 5);
      fs(ctx, '#474c55', INK, 3);
      ctx.fillStyle = '#8a2a20';
      ctx.fillRect(-15, -6, 30, 9);
      ctx.fillStyle = '#9aa0a8';
      for (const y of [-32, -18, 14, 30]) for (const x of [-11, 11]) {
        circ(ctx, x, y, 2.2);
        ctx.fill();
      }
    },
    // VIII Bulwark of Dawn: gold, with a rising sun
    (ctx, t) => {
      ctx.save();
      ctx.shadowColor = '#ffd75e';
      ctx.shadowBlur = 12 + Math.sin((t || 0) * 3) * 4;
      rr(ctx, -17, -40, 34, 80, 9);
      fs(ctx, '#e8c35a', '#8a6a10', 3);
      ctx.restore();
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        line(ctx, Math.cos(a) * 8, Math.sin(a) * 8, Math.cos(a) * 14, Math.sin(a) * 14, '#fff3a0', 2);
      }
      circ(ctx, 0, 0, 7);
      fs(ctx, '#fff8d0', '#b8901a', 1.5);
    },
  ];

  /* ================================================================ armor sets */
  function dome(ctx, hx, hy, r, color, lw) {
    ctx.beginPath();
    ctx.arc(hx, hy - 3, r, Math.PI, 0);
    ctx.closePath();
    fs(ctx, color, INK, lw || 2);
  }
  function crest(ctx, hx, hy, color, big) {
    ctx.beginPath();
    ctx.ellipse(hx - 3, hy - 22 - (big ? 3 : 0), big ? 20 : 16, big ? 8 : 6, -0.1, 0, Math.PI * 2);
    fs(ctx, color, INK, 1.5);
    for (let i = -12; i <= 10; i += 4) line(ctx, hx - 3 + i, hy - 26 - (big ? 3 : 0), hx - 3 + i * 1.1, hy - 18 - (big ? 3 : 0), 'rgba(0,0,0,.25)', 1);
  }
  function pauldron(ctx, x, y, color) {
    ell(ctx, x, y, 13, 8);
    fs(ctx, color, INK, 2);
    line(ctx, x - 10, y + 2, x + 10, y + 2, 'rgba(0,0,0,.25)', 1.5);
  }
  function muscle(ctx, color) {
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(-6, -86, 7, 0.2, Math.PI - 0.2);
    ctx.moveTo(13, -86);
    ctx.arc(6, -86, 7, 0.2, Math.PI - 0.2);
    ctx.stroke();
    line(ctx, 0, -78, 0, -62, color, 1.2);
    line(ctx, -7, -72, 7, -72, color, 1.2);
  }

  const ARMORS = [
    // I Linen Tunic
    {
      body: '#d9c9a6', skirt: '#cbb994', belt: '#9a7a4a', buckle: '#9a7a4a',
      torso: (ctx) => {
        line(ctx, -9, -102, 0, -88, 'rgba(0,0,0,.22)', 1.5);
        line(ctx, 9, -102, 0, -88, 'rgba(0,0,0,.22)', 1.5);
      },
    },
    // II Leather Vest
    {
      body: '#d9c9a6', skirt: '#8b2a1e',
      torso: (ctx) => {
        poly(ctx, [-20, -103, -4, -103, -2, -60, -20, -60]);
        fs(ctx, '#8a5a2e');
        poly(ctx, [20, -103, 4, -103, 2, -60, 20, -60]);
        fs(ctx, '#8a5a2e');
        for (let y = -96; y < -66; y += 8) line(ctx, -3, y, 3, y + 4, '#3a2412', 1.2);
      },
      helm: (ctx, hx, hy) => {
        ctx.fillStyle = '#6a3a1a';
        ctx.fillRect(hx - 14, hy - 9, 28, 4);
        line(ctx, hx - 13, hy - 7, hx - 20, hy + 2, '#6a3a1a', 2);
      },
    },
    // III Studded Leather
    {
      body: '#6d4a2c', skirt: '#5a2a1e',
      torso: (ctx) => {
        ctx.fillStyle = '#d8c8a0';
        for (let y = -96; y < -62; y += 8) for (let x = -14; x <= 14; x += 7) {
          circ(ctx, x + ((y / 8) % 2 ? 3 : 0), y, 1.4);
          ctx.fill();
        }
      },
      helm: (ctx, hx, hy) => {
        dome(ctx, hx, hy, 15, '#6a4426');
        line(ctx, hx - 13, hy - 6, hx + 13, hy - 6, '#d8c8a0', 1);
      },
      shoulder: (ctx) => pauldron(ctx, 3, -96, '#5a3a20'),
    },
    // IV Chainmail
    {
      body: '#8e959e', skirt: '#6a6f76',
      torso: (ctx) => {
        ctx.strokeStyle = 'rgba(40,45,52,.45)';
        ctx.lineWidth = 1;
        for (let y = -100; y < -56; y += 4) {
          for (let x = -20 + ((y / 4) % 2 ? 2 : 0); x < 20; x += 4) {
            ctx.beginPath();
            ctx.arc(x, y, 2, 0, Math.PI);
            ctx.stroke();
          }
        }
      },
      helm: (ctx, hx, hy) => {
        dome(ctx, hx, hy, 16, '#8e959e');
        ctx.fillStyle = '#5a5f66';
        ctx.fillRect(hx - 16, hy - 5, 32, 3);
      },
    },
    // V Scale Mail
    {
      body: '#7c8c6a', skirt: '#8b2a1e',
      torso: (ctx) => {
        ctx.strokeStyle = 'rgba(30,40,20,.5)';
        ctx.lineWidth = 1.2;
        for (let y = -100; y < -56; y += 6) {
          for (let x = -21 + ((y / 6) % 2 ? 3 : 0); x < 21; x += 6) {
            ctx.beginPath();
            ctx.arc(x, y, 3.2, 0, Math.PI);
            ctx.stroke();
          }
        }
      },
      helm: (ctx, hx, hy) => {
        dome(ctx, hx, hy, 16, '#c9954a');
        rr(ctx, hx + 3, hy - 4, 9, 13, 3);
        fs(ctx, '#c9954a', INK, 1.5);
        ctx.fillStyle = '#a8783a';
        ctx.fillRect(hx - 17, hy - 4, 7, 12);
      },
      shoulder: (ctx) => pauldron(ctx, 3, -96, '#9aa87a'),
    },
    // VI Segmented Plate
    {
      body: '#a9b0ba', skirt: '#8b2a1e', greaves: '#9aa1ab',
      torso: (ctx) => {
        for (let y = -94; y < -58; y += 7) {
          line(ctx, -20, y, 20, y, 'rgba(30,35,45,.55)', 2);
          line(ctx, -20, y + 2, 20, y + 2, 'rgba(255,255,255,.25)', 1);
        }
      },
      helm: (ctx, hx, hy) => {
        dome(ctx, hx, hy, 16, '#b9c0c8');
        ctx.fillStyle = '#9aa1ab';
        ctx.fillRect(hx - 18, hy - 4, 9, 11);
        line(ctx, hx - 14, hy - 5, hx + 16, hy - 5, '#7a818b', 2.5);
        crest(ctx, hx, hy, '#b8322a');
      },
      shoulder: (ctx) => {
        pauldron(ctx, 3, -97, '#b9c0c8');
        pauldron(ctx, 3, -91, '#a9b0ba');
      },
    },
    // VII Gladiator Plate: full murmillo helm, arm guard, red cape
    {
      body: '#c7ced6', skirt: '#8b2a1e', greaves: '#b9c0c8', cape: '#8a1a1a',
      torso: (ctx) => muscle(ctx, 'rgba(60,70,85,.55)'),
      helm: (ctx, hx, hy) => {
        ell(ctx, hx + 1, hy + 4, 22, 5);
        fs(ctx, '#b9c0c8', INK, 1.5);
        circ(ctx, hx, hy - 1, 16);
        fs(ctx, '#c7ced6', INK, 2);
        // face grill
        rr(ctx, hx + 2, hy - 8, 13, 16, 4);
        fs(ctx, '#3a3f48');
        ctx.strokeStyle = '#c7ced6';
        ctx.lineWidth = 1;
        for (let x = hx + 4; x < hx + 15; x += 3) line(ctx, x, hy - 7, x, hy + 7, '#9aa1ab', 1);
        crest(ctx, hx, hy, '#b8322a', true);
      },
      arm: (ctx) => {
        for (let x = 2; x < 20; x += 5) {
          rr(ctx, x, -5, 6, 10, 2);
          fs(ctx, '#b9c0c8', INK, 1);
        }
      },
      shoulder: (ctx) => pauldron(ctx, 3, -96, '#d7dde4'),
    },
    // VIII Aegis Plate: gold cuirass with a sun, plumed helm, royal cape
    {
      body: '#e2b94e', skirt: '#5a2a8a', greaves: '#d8aa3a', cape: '#5a2a8a', belt: '#7a4a10', aura: true,
      torso: (ctx) => {
        muscle(ctx, 'rgba(120,80,10,.55)');
        circ(ctx, 0, -76, 6);
        fs(ctx, '#fff3a0', '#b8901a', 1.2);
      },
      helm: (ctx, hx, hy) => {
        dome(ctx, hx, hy, 17, '#e2b94e');
        ctx.fillStyle = '#c8982e';
        ctx.fillRect(hx - 18, hy - 4, 9, 12);
        rr(ctx, hx + 3, hy - 4, 9, 13, 3);
        fs(ctx, '#e2b94e', INK, 1.5);
        // big curling plume
        ctx.beginPath();
        ctx.moveTo(hx + 4, hy - 18);
        ctx.quadraticCurveTo(hx - 10, hy - 44, hx - 34, hy - 20);
        ctx.quadraticCurveTo(hx - 14, hy - 30, hx - 4, hy - 16);
        ctx.closePath();
        fs(ctx, '#f4f0ff', '#8a6ab8', 1.5);
      },
      shoulder: (ctx) => pauldron(ctx, 3, -96, '#f0cc60'),
    },
  ];

  /* ================================================================ ranged weapons */
  const BOWS = [
    { kind: 'sling', color: '#8a5a2e' }, // I Leather Sling
    { kind: 'bow', r: 24, color: '#8a5a2a' }, // II Short Bow
    { kind: 'bow', r: 30, color: '#7a4a1a', wrap: '#c9b48a' }, // III Hunting Bow
    { kind: 'bow', r: 30, color: '#4a2a10', tips: '#e8dcc0', recurve: 0.6 }, // IV Composite Bow
    { kind: 'bow', r: 40, color: '#a8743a', wrap: '#3a2a1a' }, // V Yew Longbow
    { kind: 'bow', r: 32, color: '#e8dcc0', tips: '#3a2a1a', recurve: 1, wrap: '#3a2a1a' }, // VI Horn Recurve
    { kind: 'crossbow', color: '#4a3020', metal: '#7a818b' }, // VII Siege Crossbow
    { kind: 'bow', r: 34, color: '#5ab0e0', tips: '#e8f8ff', recurve: 0.8, glow: '#7fd8ff', string: '#d8f8ff' }, // VIII Stormstring Bow
  ];

  /** A bow seen from the side, centred at (cx, cy), opening to the right. */
  function sideBow(ctx, b, cx, cy, pull, t, back) {
    const r = b.r;
    const a0 = back ? Math.PI * 0.62 : -1.05;
    const a1 = back ? Math.PI * 1.38 : 1.05;
    ctx.save();
    if (b.glow) {
      ctx.shadowColor = b.glow;
      ctx.shadowBlur = 10 + Math.sin((t || 0) * 5) * 3;
    }
    ctx.beginPath();
    ctx.arc(cx, cy, r, a0, a1);
    ctx.strokeStyle = b.color;
    ctx.lineWidth = r > 36 ? 4.5 : 4;
    ctx.lineCap = 'round';
    ctx.stroke();
    ctx.restore();
    const tip = (a, dir) => {
      const x = cx + Math.cos(a) * r;
      const y = cy + Math.sin(a) * r;
      if (b.recurve) line(ctx, x, y, x + (back ? -1 : 1) * 6 * b.recurve, y + dir * 5 * b.recurve, b.tips || b.color, 3);
      else if (b.tips) line(ctx, x, y, x, y + dir * 3, b.tips, 4);
      return { x, y };
    };
    const top = tip(a0, back ? 1 : -1);
    const bot = tip(a1, back ? -1 : 1);
    if (b.wrap) line(ctx, cx + Math.cos((a0 + a1) / 2) * r, cy - 5, cx + Math.cos((a0 + a1) / 2) * r, cy + 5, b.wrap, 5);
    const sx = back ? top.x : top.x - (pull || 0) * 16;
    ctx.beginPath();
    ctx.moveTo(top.x, top.y);
    ctx.lineTo(back ? top.x : sx, cy);
    ctx.lineTo(bot.x, bot.y);
    ctx.strokeStyle = b.string || 'rgba(245,235,210,.9)';
    ctx.lineWidth = 1.2;
    ctx.stroke();
  }

  function crossbowSide(ctx, b, x, y, rot) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    rr(ctx, -22, -3, 44, 6, 2);
    fs(ctx, b.color, INK, 1.5);
    ctx.beginPath();
    ctx.arc(14, 0, 16, -1.2, 1.2);
    ctx.strokeStyle = b.metal;
    ctx.lineWidth = 4;
    ctx.stroke();
    line(ctx, 14 + Math.cos(1.2) * 16, -Math.sin(1.2) * 16, 2, 0, 'rgba(230,220,200,.9)', 1.2);
    line(ctx, 14 + Math.cos(1.2) * 16, Math.sin(1.2) * 16, 2, 0, 'rgba(230,220,200,.9)', 1.2);
    ctx.restore();
  }

  function rangedBack(tier) {
    const b = BOWS[tier];
    if (b.kind === 'sling') {
      return (ctx) => {
        // the sling hangs coiled from the belt
        ctx.beginPath();
        ctx.ellipse(-16, -50, 5, 8, 0.3, 0, Math.PI * 2);
        ctx.strokeStyle = b.color;
        ctx.lineWidth = 2;
        ctx.stroke();
      };
    }
    if (b.kind === 'crossbow') return (ctx) => crossbowSide(ctx, b, -6, -76, -1.2);
    return (ctx, t) => sideBow(ctx, b, -4, -74, 0, t, true);
  }

  function rangedShoot(tier) {
    const b = BOWS[tier];
    if (b.kind === 'sling') {
      return (ctx, k, t) => {
        const a = (t || 0) * 26;
        const px = 16 + Math.cos(a) * 20;
        const py = -94 + Math.sin(a) * 20;
        line(ctx, 8, -92, px, py, b.color, 2);
        circ(ctx, px, py, 4);
        fs(ctx, '#6a4426', INK, 1);
      };
    }
    if (b.kind === 'crossbow') return (ctx) => crossbowSide(ctx, b, 20, -86, 0);
    return (ctx, k, t) => sideBow(ctx, b, 16, -84, k, t, false);
  }

  /* ================================================================ the player */
  function playerLook(o) {
    const at = o.armorTier || 0;
    const mt = o.meleeTier || 0;
    const st = o.shieldTier || 0;
    const rt = o.rangedTier || 0;
    const ar = ARMORS[at];
    return {
      skin: '#e2b48c',
      armor: ar.body,
      skirt: ar.skirt,
      belt: ar.belt,
      buckle: ar.buckle,
      greaves: ar.greaves || null,
      cape: ar.cape || null,
      hair: '#4a2c18',
      torsoFn: ar.torso,
      helmFn: ar.helm || null,
      shoulderFn: ar.shoulder || null,
      armFn: ar.arm || null,
      shieldFn: SHIELDS[st],
      weapon: 'sword',
      weaponFn: BLADES[mt],
      weaponScale: BLADE_REACH[mt],
      backFn: rangedBack(rt),
      shootFn: rangedShoot(rt),
      aura: ar.aura,
    };
  }

  SH.player = (ctx, o) => {
    const look = playerLook(o);
    if (look.aura && !o.noAura) {
      const g = ctx.createRadialGradient(0, -70, 10, 0, -70, 95);
      g.addColorStop(0, 'rgba(255,220,120,.28)');
      g.addColorStop(1, 'rgba(255,220,120,0)');
      ctx.fillStyle = g;
      circ(ctx, 0, -70, 95);
      ctx.fill();
    }
    A.fighter(ctx, Object.assign(look, o));
  };

  /* ================================================================ first-person bow (Accuracy drill) */
  /**
   * The bow as you see it while aiming: held in your left hand, string drawn
   * back to the lower right, arrow pointing into the range. Drawn around the
   * grip at (0, 0). opts: tier (equipped ranged tier; the tier I sling falls
   * back to a training bow), pull 0..1, loaded, t, sleeve (armor colour).
   */
  SH.fpBow = (ctx, o) => {
    const tier = o.tier || 0;
    const b = tier === 0 ? { kind: 'bow', color: '#8a6a40', wrap: '#5a3a1e' } : BOWS[tier];
    const pull = U.clamp(o.pull || 0, 0, 1);
    const sleeve = o.sleeve || '#d9c9a6';
    if (b.kind === 'crossbow') {
      // seen from behind the stock: grip at the bottom, prod across the far end
      poly(ctx, [-34, 300, 34, 300, 14, -10, -14, -10]);
      fs(ctx, b.color, INK, 3);
      const latch = o.loaded ? 150 : 40;
      ctx.beginPath();
      ctx.moveTo(-190, 40);
      ctx.quadraticCurveTo(0, -30, 190, 40);
      ctx.strokeStyle = b.metal;
      ctx.lineWidth = 14;
      ctx.lineCap = 'round';
      ctx.stroke();
      line(ctx, -190, 40, 0, latch, 'rgba(235,225,205,.95)', 3);
      line(ctx, 190, 40, 0, latch, 'rgba(235,225,205,.95)', 3);
      if (o.loaded) {
        line(ctx, 0, latch, 0, -6, '#7a5a32', 7);
        poly(ctx, [-8, -6, 0, -30, 8, -6]);
        fs(ctx, '#d0d4da', INK, 1.5);
      }
      line(ctx, -150, 330, -26, 230, sleeve, 40);
      circ(ctx, -26, 228, 24);
      fs(ctx, '#e2b48c', INK, 2.5);
      return;
    }
    const tipTop = { x: -24, y: -290 };
    const tipBot = { x: -24, y: 290 };
    // the forearm holding the bow comes in from the lower left
    line(ctx, -230, 330, -18, 30, sleeve, 46);
    ctx.save();
    if (b.glow) {
      ctx.shadowColor = b.glow;
      ctx.shadowBlur = 26 + Math.sin((o.t || 0) * 5) * 6;
    }
    ctx.beginPath();
    ctx.moveTo(tipTop.x, tipTop.y);
    ctx.quadraticCurveTo(34, 0, tipBot.x, tipBot.y);
    ctx.strokeStyle = b.color;
    ctx.lineWidth = 18;
    ctx.lineCap = 'round';
    ctx.stroke();
    ctx.restore();
    if (b.recurve) {
      line(ctx, tipTop.x, tipTop.y, tipTop.x - 26 * b.recurve, tipTop.y - 16, b.tips || b.color, 12);
      line(ctx, tipBot.x, tipBot.y, tipBot.x - 26 * b.recurve, tipBot.y + 16, b.tips || b.color, 12);
    } else if (b.tips) {
      circ(ctx, tipTop.x, tipTop.y, 8);
      fs(ctx, b.tips);
    }
    // the string: pulled back to the lower right while an arrow is nocked
    const nx = U.lerp(-14, 300, pull);
    const ny = U.lerp(0, 230, pull);
    ctx.beginPath();
    ctx.moveTo(tipTop.x, tipTop.y);
    ctx.lineTo(nx, ny);
    ctx.lineTo(tipBot.x, tipBot.y);
    ctx.strokeStyle = b.string || 'rgba(245,235,210,.95)';
    ctx.lineWidth = 3;
    ctx.stroke();
    if (o.loaded && pull > 0.2) {
      // arrow from the nock, resting on the grip, head just past the bow
      const dx = -nx;
      const dy = -ny;
      const L = Math.hypot(dx, dy) || 1;
      const hx = (dx / L) * 46;
      const hy = (dy / L) * 46;
      line(ctx, nx, ny, hx * 0.2, hy * 0.2, '#7a5a32', 8);
      ctx.save();
      ctx.translate(hx * 0.2, hy * 0.2);
      ctx.rotate(Math.atan2(dy, dx));
      poly(ctx, [0, -10, 30, 0, 0, 10]);
      fs(ctx, '#d0d4da', INK, 1.5);
      ctx.restore();
      ctx.save();
      ctx.translate(nx, ny);
      ctx.rotate(Math.atan2(dy, dx));
      poly(ctx, [0, 0, 34, -12, 40, 0, 34, 12]);
      fs(ctx, '#d84a3a', INK, 1);
      ctx.restore();
    }
    // the hand on the grip
    rr(ctx, -10, -40, 46, 80, 20);
    fs(ctx, '#e2b48c', INK, 2.5);
    if (b.wrap) line(ctx, 30, -42, 30, 42, b.wrap, 6);
  };

  /** Plain-language name of what the player is wearing, for tooltips and previews. */
  A.gearSummary = (eq) => ({
    melee: G.data.GEAR.melee[eq.melee].name,
    ranged: G.data.GEAR.ranged[eq.ranged].name,
    armor: G.data.GEAR.armor[eq.armor].name,
    shield: G.data.GEAR.shield[eq.shield].name,
  });
})();
