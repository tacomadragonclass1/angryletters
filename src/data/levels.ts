/**
 * The levels. To add one: pick a CVC word that has a recording in
 * public/audio/words (see public/asset-manifest.json), two decoy letters that
 * are not in it, and build a structure with the Builder helpers. Put the three
 * target bubbles where they can rest. `npm run check-levels` (tools/test)
 * wakes every structure with no shot fired and fails if anything falls.
 *
 * Every level must be beatable, and may be beatable in ONE shot. Never add
 * rules that cap how much a shot can destroy.
 */
import { GROUND_Y as G } from '../config';
import { Builder, type LevelDef } from './levelTypes';

function level(def: Omit<LevelDef, 'blocks'>, build: (b: Builder) => void): LevelDef {
  const b = new Builder();
  build(b);
  return { ...def, blocks: b.blocks };
}

export const LEVELS: LevelDef[] = [
  // 1. Learn the sling: a simple table. Hit a leg and it all comes down.
  level({ id: 'cat', name: 'First Flight', word: 'cat', decoys: ['m', 's'],
    targets: [{ x: 1310, y: 736 }, { x: 1405, y: 736 }, { x: 1500, y: 736 }] },
  (b) => { b.table('wood', 1405, G, 280, 170); }),

  // 2. Glass is fragile: three pedestals of different heights.
  level({ id: 'sun', name: 'Glass Garden', word: 'sun', decoys: ['b', 'o'],
    targets: [{ x: 1250, y: G - 150 - 20 }, { x: 1440, y: G - 220 - 20 }, { x: 1630, y: G - 290 - 20 }] },
  (b) => {
    for (const [x, h] of [[1250, 150], [1440, 220], [1630, 290]] as const) {
      const top = b.box('glass', x, G, 34, h);
      b.box('wood', x, top, 100, 20);
    }
  }),

  // 3. A shed and a two-storey house: the letters are no longer in one place.
  level({ id: 'pig', name: 'Two Houses', word: 'pig', decoys: ['t', 'a'],
    targets: [{ x: 1150, y: G - 150 - 24 }, { x: 1520, y: 716 }, { x: 1580, y: 542 }] },
  (b) => {
    b.table('wood', 1150, G, 160, 150);
    const slab = b.box('stone', 1560, G, 420, 40);
    const f1 = b.table('wood', 1560, slab, 300, 150);
    b.table('wood', 1560, f1, 240, 150);
  }),

  // 4. Two letters tucked into notches on stone towers; the middle one sits on a bridge with a glass pier.
  level({ id: 'dog', name: 'Rickety Bridge', word: 'dog', decoys: ['b', 'e'],
    targets: [{ x: 1190, y: G - 240 }, { x: 1450, y: 664 }, { x: 1710, y: G - 240 }] },
  (b) => {
    for (const x of [1190, 1710]) {
      const top = b.box('stone', x, G, 190, 240);
      b.box('stone', x - 58, top, 22, 30);
      b.box('stone', x + 58, top, 22, 30);
    }
    b.box('glass', 1450, G, 40, 240);
    b.box('wood', 1357, G - 240, 186, 26);
    b.box('wood', 1543, G - 240, 186, 26);
  }),

  // 5. A seesaw behind a stone wall, with a third letter perched on the wall itself.
  level({ id: 'bed', name: 'Seesaw', word: 'bed', decoys: ['n', 'i'],
    targets: [{ x: 1120, y: G - 230 }, { x: 1490, y: 786 }, { x: 1790, y: 786 }] },
  (b) => {
    const top = b.box('stone', 1120, G, 120, 230);
    b.box('stone', 1120 - 50, top, 20, 26);
    b.box('stone', 1120 + 50, top, 20, 26);
    b.box('stone', 1640, G, 150, 120, { shape: 'wedge', top: 44, fixed: true });
    b.box('wood', 1640, G - 120, 440, 24);
  }),

  // 6. Three crate stacks of different heights.
  level({ id: 'hut', name: 'Crate Stacks', word: 'hut', decoys: ['m', 'a'],
    targets: [{ x: 1250, y: G - 2 * 88 }, { x: 1480, y: G - 4 * 88 }, { x: 1710, y: G - 3 * 88 }] },
  (b) => {
    for (const [x, n] of [[1250, 2], [1480, 4], [1710, 3]] as const) {
      for (let row = 0; row < n; row++) b.box('wood', x, G - row * 88, 86, 86);
    }
  }),

  // 7. A staircase of crates: each letter on its own step.
  level({ id: 'mop', name: 'Staircase', word: 'mop', decoys: ['s', 'e'],
    targets: [{ x: 1300, y: G - 90 }, { x: 1392, y: G - 180 }, { x: 1484, y: G - 270 }] },
  (b) => {
    for (let col = 0; col < 3; col++) {
      for (let row = 0; row <= col; row++) b.box('wood', 1300 + col * 92, G - row * 90, 90, 90);
    }
    b.box('stone', 1590, G, 80, 120);
  }),

  // 8. A glass house on stone stilts, and a lonely stone pillar.
  level({ id: 'jet', name: 'Glass House', word: 'jet', decoys: ['g', 'u'],
    targets: [{ x: 1350, y: 706 }, { x: 1450, y: 706 }, { x: 1760, y: G - 280 }] },
  (b) => {
    b.box('stone', 1270, G, 40, 200);
    b.box('stone', 1530, G, 40, 200);
    const floor = b.box('wood', 1400, G - 200, 340, 24);
    b.box('glass', 1250, floor, 20, 112);
    b.box('glass', 1550, floor, 20, 112);
    b.box('stone', 1400, floor - 112, 340, 26);
    b.box('stone', 1760, G, 60, 280);
  }),

  // 9. A gentle ramp held by a glass stopper, under a stone lid.
  level({ id: 'fin', name: 'Downhill', word: 'fin', decoys: ['p', 'a'],
    targets: [{ x: 1430, y: 725 }, { x: 1518, y: 731 }, { x: 1600, y: 737 }] },
  (b) => {
    b.box('stone', 1215, G, 80, 198);
    const shelf = b.box('stone', 1660, G, 120, 166);
    // Plank whose bottom edge runs from (1180, 732) down to (1640, 764).
    const ang = Math.atan2(32, 460);
    b.box('wood', (1180 + 1640) / 2, (732 + 764) / 2, Math.hypot(460, 32), 24, { angle: ang });
    b.box('glass', 1681, shelf, 64, 64);
    // A stone wall in front: no flat shots at the letters.
    b.box('stone', 1080, G, 60, 290);
  }),

  // 10. Dominoes: tip the first and watch the chain reach the table. One letter hides on a tower behind.
  level({ id: 'nap', name: 'Dominoes', word: 'nap', decoys: ['g', 'o'],
    targets: [{ x: 1470, y: 760 }, { x: 1562, y: 760 }, { x: 1800, y: G - 300 }] },
  (b) => {
    for (let i = 0; i < 5; i++) b.box('wood', 1010 + i * 72, G, 22, 140 + i * 12);
    b.table('wood', 1516, G, 190, 146, 'wood');
    const top = b.box('stone', 1800, G, 110, 300);
    b.box('stone', 1800 - 45, top, 20, 26);
    b.box('stone', 1800 + 45, top, 20, 26);
  }),

  // 11. Two stone towers, a glass bridge between them on wooden legs.
  level({ id: 'kid', name: 'Twin Towers', word: 'kid', decoys: ['p', 'e'],
    targets: [{ x: 1250, y: G - 3 * 80 }, { x: 1450, y: G - 170 - 22 }, { x: 1650, y: G - 3 * 80 }] },
  (b) => {
    for (let r = 0; r < 3; r++) { b.box('stone', 1250, G - r * 80, 80, 80); b.box('stone', 1650, G - r * 80, 80, 80); }
    b.table('wood', 1450, G, 150, 170, 'glass', 22, 22, 14);
  }),

  // 12. The castle: stone, wood and glass. Find the weak point.
  level({ id: 'web', name: 'The Castle', word: 'web', decoys: ['t', 'o'],
    targets: [{ x: 1372, y: 592 }, { x: 1450, y: 746 }, { x: 1530, y: 592 }] },
  (b) => {
    b.box('stone', 1250, G, 60, 160);
    b.box('stone', 1650, G, 60, 160);
    const f1 = b.box('wood', 1450, G - 160, 480, 24);
    b.box('glass', 1300, f1, 30, 130);
    b.box('glass', 1600, f1, 30, 130);
    const f2 = b.box('wood', 1450, f1 - 130, 400, 24);
    b.box('stone', 1275, f2, 46, 46);
    b.box('stone', 1625, f2, 46, 46);
  }),
];
