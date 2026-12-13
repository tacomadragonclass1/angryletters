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

  // 3. Two floors: two letters downstairs, one up top.
  level({ id: 'pig', name: 'Two Floors', word: 'pig', decoys: ['t', 'a'],
    targets: [{ x: 1370, y: 716 }, { x: 1470, y: 716 }, { x: 1530, y: 542 }] },
  (b) => {
    const slab = b.box('stone', 1450, G, 440, 40);
    const f1 = b.table('wood', 1450, slab, 300, 150);
    b.table('wood', 1440, f1, 280, 150);
  }),

  // 4. A bridge on a glass pier: break the pier and the deck folds.
  level({ id: 'dog', name: 'Rickety Bridge', word: 'dog', decoys: ['b', 'e'],
    targets: [{ x: 1340, y: 664 }, { x: 1450, y: 664 }, { x: 1560, y: 664 }] },
  (b) => {
    b.box('stone', 1200, G, 90, 240);
    b.box('stone', 1700, G, 90, 240);
    b.box('glass', 1450, G, 40, 240);
    b.box('wood', 1304, G - 240, 290, 26);
    b.box('wood', 1596, G - 240, 290, 26);
  }),

  // 5. A seesaw on a stone wedge. Knock one end down and the others fly.
  level({ id: 'bed', name: 'Seesaw', word: 'bed', decoys: ['n', 'i'],
    targets: [{ x: 1270, y: 786 }, { x: 1450, y: 786 }, { x: 1630, y: 786 }] },
  (b) => {
    b.box('stone', 1450, G, 150, 120, { shape: 'wedge', top: 44, fixed: true });
    b.box('wood', 1450, G - 120, 560, 24);
  }),

  // 6. A tall stack of crates: hit low for a big topple.
  level({ id: 'hut', name: 'Crate Stack', word: 'hut', decoys: ['m', 'a'],
    targets: [{ x: 1355, y: 646 }, { x: 1450, y: 646 }, { x: 1545, y: 646 }] },
  (b) => {
    for (let row = 0; row < 3; row++) {
      for (const x of [1405, 1495]) b.box('wood', x, G - row * 88, 86, 86);
    }
    b.box('wood', 1450, G - 3 * 88, 300, 20);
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

  // 8. A glass house on stilts.
  level({ id: 'jet', name: 'Glass House', word: 'jet', decoys: ['g', 'u'],
    targets: [{ x: 1360, y: 706 }, { x: 1450, y: 706 }, { x: 1540, y: 706 }] },
  (b) => {
    const floor = b.table('wood', 1450, G, 300, 200);
    b.box('glass', 1290, floor, 20, 112);
    b.box('glass', 1610, floor, 20, 112);
    b.box('glass', 1450, floor - 112, 360, 18);
  }),

  // 9. A gentle ramp held by a glass stopper. Break it and the letters roll away.
  level({ id: 'fin', name: 'Downhill', word: 'fin', decoys: ['p', 'a'],
    targets: [{ x: 1430, y: 725 }, { x: 1518, y: 731 }, { x: 1600, y: 737 }] },
  (b) => {
    b.box('stone', 1215, G, 80, 198);
    const shelf = b.box('stone', 1660, G, 120, 166);
    // Plank whose bottom edge runs from (1180, 732) down to (1640, 764).
    const ang = Math.atan2(32, 460);
    b.box('wood', (1180 + 1640) / 2, (732 + 764) / 2, Math.hypot(460, 32), 24, { angle: ang });
    b.box('glass', 1681, shelf, 64, 64);
  }),

  // 10. Dominoes: tip the first and watch the chain reach the table.
  level({ id: 'nap', name: 'Dominoes', word: 'nap', decoys: ['g', 'o'],
    targets: [{ x: 1500, y: 760 }, { x: 1592, y: 760 }, { x: 1684, y: 760 }] },
  (b) => {
    for (let i = 0; i < 5; i++) b.box('wood', 1010 + i * 80, G, 22, 150 + i * 12);
    b.table('wood', 1592, G, 230, 146, 'wood');
  }),

  // 11. Twin towers standing on a glass bridge.
  level({ id: 'kid', name: 'Twin Towers', word: 'kid', decoys: ['p', 'e'],
    targets: [{ x: 1290, y: G - 160 - 22 - 80 }, { x: 1450, y: G - 160 - 22 }, { x: 1610, y: G - 160 - 22 - 80 }] },
  (b) => {
    for (let r = 0; r < 2; r++) { b.box('wood', 1290, G - r * 80, 80, 80); b.box('wood', 1610, G - r * 80, 80, 80); }
    const deck = b.box('glass', 1450, G - 2 * 80, 400, 22);
    b.box('wood', 1290, deck, 80, 80);
    b.box('wood', 1610, deck, 80, 80);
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
