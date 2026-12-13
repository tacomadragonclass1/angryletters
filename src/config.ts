/**
 * World constants. The game is authored in a fixed 1920×1080 world and scaled
 * to fit the screen (Phaser Scale.FIT), so level coordinates never change with
 * the device.
 */
export const W = 1920;
export const H = 1080;

/** Top surface of the ground. Everything rests on this line. */
export const GROUND_Y = 930;

/** Slingshot: the pouch rests between the fork tips at this point. */
export const SLING = { x: 330, y: 708, baseY: GROUND_Y };

/** Physics runs on a fixed 60 Hz step so shots are repeatable. */
export const STEP_MS = 1000 / 60;
export const GRAVITY = 1;
/** Per-step velocity gain from gravity in Matter 0.20 (force = m·g·0.001, a·dt²). */
export const GRAVITY_PER_STEP = GRAVITY * 0.001 * STEP_MS * STEP_MS;

/** Aiming. Velocity is px per physics step. */
export const MAX_PULL = 190;
export const MIN_PULL = 32;
export const LAUNCH_PER_PX = 0.108;   // full pull ≈ 20.5 px/step: a 45° lob lands near the right edge

export const R_TARGET = 44;
export const R_SHOT = 42;
export const R_BAY = 54;

/** Collision categories. Decoys only ever touch the ground. */
export const CAT = {
  GROUND: 0x0001,
  BLOCK: 0x0002,
  TARGET: 0x0004,
  SHOT: 0x0008,
  DECOY: 0x0010,
} as const;

/** Draw order. */
export const Z = {
  sky: 0, far: 1, clouds: 2, hills: 3, ground: 5,
  slingBack: 9, blocks: 10, targets: 20, debris: 25,
  shot: 30, slingFront: 31, bands: 32, preview: 33,
  bay: 40, fx: 50, hud: 100, overlay: 200,
} as const;

/** Phonics colours, shared with Bubble CVC / CVC Space Battle: blue consonants, red vowels. */
export const CONSONANT_TINT = [0.32, 0.62, 1.0] as const;
export const VOWEL_TINT = [1.0, 0.28, 0.32] as const;
export const isVowel = (ch: string) => 'aeiou'.includes(ch);

export const UI = {
  font: 'Fredoka',
  ink: '#2b2140',
  cream: '#fff8ea',
} as const;
