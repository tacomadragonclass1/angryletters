/**
 * The mascot standing beside the slingshot. One painted image, animated only
 * with squash, hops and tilts, so it costs nothing and never blocks play.
 * If the art is missing the mascot simply isn't there.
 */
import Phaser from 'phaser';
import { GROUND_Y, Z } from '../config';

export type MascotMood = 'select' | 'launch' | 'hit' | 'decoy' | 'miss' | 'win';

export class Mascot {
  private img: Phaser.GameObjects.Image | null = null;
  private baseScale = 1;
  private t = 0;
  private hop = 0;      // current hop height (px)
  private busy = 0;     // seconds of reaction left (idle bob pauses)

  constructor(private scene: Phaser.Scene, x = 540, height = 170) {
    if (!scene.textures.exists('art_mascot')) return;
    this.img = scene.add.image(x, GROUND_Y + 6, 'art_mascot').setOrigin(0.5, 1).setDepth(Z.slingBack - 1);
    this.baseScale = height / this.img.height;
    this.img.setScale(this.baseScale);
  }

  update(dt: number) {
    if (!this.img) return;
    this.t += dt;
    this.busy = Math.max(0, this.busy - dt);
    if (this.busy <= 0) {
      const b = Math.sin(this.t * 2.4);
      this.img.setScale(this.baseScale * (1 + b * 0.012), this.baseScale * (1 - b * 0.018));
    }
    this.img.y = GROUND_Y + 6 - this.hop;
  }

  react(mood: MascotMood) {
    const img = this.img;
    if (!img) return;
    const tw = this.scene.tweens;
    tw.killTweensOf(img); tw.killTweensOf(this);
    img.setAngle(0).setScale(this.baseScale);
    this.hop = 0;
    const s = this.baseScale;
    const jump = (h: number, d: number, repeat = 0) => {
      tw.add({ targets: img, scaleY: s * 0.82, scaleX: s * 1.12, duration: 90, yoyo: true });
      tw.add({ targets: this, hop: h, duration: d, delay: 90, yoyo: true, ease: 'Quad.easeOut', repeat, repeatDelay: 80 });
    };
    switch (mood) {
      case 'select': this.busy = 0.5; jump(18, 160); break;
      case 'launch': this.busy = 0.5; tw.add({ targets: img, angle: 8, duration: 120, yoyo: true, ease: 'Sine.easeOut' }); break;
      case 'hit': this.busy = 0.9; jump(60, 260); tw.add({ targets: img, angle: { from: -6, to: 6 }, duration: 130, yoyo: true, repeat: 1 }); break;
      case 'decoy': this.busy = 0.8; tw.add({ targets: img, angle: { from: -10, to: 10 }, duration: 90, yoyo: true, repeat: 3, onComplete: () => img.setAngle(0) }); break;
      case 'miss': this.busy = 0.8; tw.add({ targets: img, scaleY: s * 0.9, scaleX: s * 1.06, duration: 260, yoyo: true, hold: 200 }); break;
      case 'win': this.busy = 3; jump(90, 300, 3); break;
    }
  }
}
