/**
 * One letter bubble on screen: the soap-film shader, a soft contact shadow and
 * the upright letter. Used for bay letters, the projectile and the targets, so
 * all three share one look; only position and context tell them apart.
 *
 * Views are POOLED by the play scene: every Phaser Shader object compiles its
 * own GL program, so they are made once and reused across levels.
 */
import Phaser from 'phaser';
import { BUBBLE_FRAG } from './bubbleShader';
import { glyphTexture } from './paint';
import { CONSONANT_TINT, VOWEL_TINT, isVowel } from '../config';

let base: Phaser.Display.BaseShader | null = null;
function baseShader() {
  if (!base) {
    base = new Phaser.Display.BaseShader('bubble', BUBBLE_FRAG, undefined, {
      uSeed: { type: '1f', value: 0 },
      uSpin: { type: '1f', value: 0 },
      uPop: { type: '1f', value: 0 },
      uFlash: { type: '1f', value: 0 },
      uDye: { type: '1f', value: 0.72 },
      uBody: { type: '1f', value: 0.46 },
      uDim: { type: '1f', value: 0 },
      uTint: { type: '3f', value: { x: 1, y: 1, z: 1 } },
    });
  }
  return base;
}

const SHADER_PX = 128; // film resolution; scaled to the bubble's size

export class BubbleView {
  readonly film: Phaser.GameObjects.Shader;
  readonly glyph: Phaser.GameObjects.Image;
  readonly shadow: Phaser.GameObjects.Image;
  letter = '';
  radius = 40;
  x = 0; y = 0;
  /** Film rotation, follows the physics body so rolling reads as rolling. */
  spin = 0;
  pop = 0;
  flash = 0;
  dim = 0;
  /** Squash on impact: 1 = round. */
  squash = 1;
  squashAngle = 0;
  /** Extra visual offset (giggles, hovering) that never touches physics. */
  ox = 0; oy = 0;
  /** Height of the ground under the bubble, for the contact shadow (null = none). */
  shadowY: number | null = null;
  private seed = Math.random() * 50;
  private breathe = Math.random() * 6;

  constructor(private scene: Phaser.Scene, depth: number) {
    this.shadow = scene.add.image(0, 0, 'shadow').setDepth(depth - 1).setVisible(false);
    this.film = scene.add.shader(baseShader(), 0, 0, SHADER_PX, SHADER_PX).setDepth(depth);
    this.film.setUniform('uSeed.value', this.seed);
    this.glyph = scene.add.image(0, 0, '__DEFAULT').setDepth(depth + 0.5);
    this.setVisible(false);
  }

  setLetter(ch: string, radius: number) {
    this.letter = ch;
    this.radius = radius;
    this.glyph.setTexture(glyphTexture(this.scene, ch));
    const t = isVowel(ch) ? VOWEL_TINT : CONSONANT_TINT;
    this.film.setUniform('uTint.value.x', t[0]);
    this.film.setUniform('uTint.value.y', t[1]);
    this.film.setUniform('uTint.value.z', t[2]);
    this.pop = 0; this.flash = 0; this.dim = 0; this.squash = 1; this.ox = 0; this.oy = 0; this.spin = 0;
    this.setVisible(true);
    return this;
  }

  setDepth(d: number) { this.film.setDepth(d); this.glyph.setDepth(d + 0.5); this.shadow.setDepth(d - 1); return this; }
  setVisible(v: boolean) { this.film.setVisible(v); this.glyph.setVisible(v); if (!v) this.shadow.setVisible(false); return this; }
  get visible() { return this.film.visible; }

  /** Call once per frame. */
  update(time: number, dt: number) {
    if (!this.film.visible) return;
    this.flash = Math.max(0, this.flash - dt * 3);
    this.squash += (1 - this.squash) * Math.min(1, dt * 12);
    const b = 1 + Math.sin(time * 2.3 + this.breathe) * 0.018;
    const d = this.radius * 2 * b * (1 + this.pop * 0.22);
    const sx = (d / SHADER_PX) * (2 - this.squash), sy = (d / SHADER_PX) * this.squash;
    const x = this.x + this.ox, y = this.y + this.oy;
    this.film.setPosition(x, y).setOrigin(0.5).setScale(sx, sy).setRotation(this.squash !== 1 ? this.squashAngle : 0);
    this.film.setUniform('uSpin.value', this.spin);
    this.film.setUniform('uPop.value', this.pop);
    this.film.setUniform('uFlash.value', this.flash);
    this.film.setUniform('uDim.value', this.dim);
    // The letter: always upright, a gentle sway only (a rolled b is a d).
    const gs = (this.radius * 1.9) / 256;
    this.glyph.setPosition(x, y).setScale(gs * (2 - this.squash) * 0.5 + gs * 0.5, gs * this.squash * 0.5 + gs * 0.5)
      .setRotation(Math.sin(time * 1.3 + this.seed) * 0.035)
      .setAlpha((1 - this.pop) * (1 - this.dim * 0.45));
    if (this.shadowY !== null && this.pop < 1) {
      const h = Math.max(0, this.shadowY - (y + this.radius));
      const k = Math.max(0, 1 - h / 420);
      this.shadow.setVisible(k > 0.02).setPosition(x, this.shadowY + 2)
        .setScale((this.radius * 2.2 * (0.6 + 0.4 * k)) / 128, 0.9).setAlpha(k * 0.9 * (1 - this.pop));
    } else this.shadow.setVisible(false);
  }
}
