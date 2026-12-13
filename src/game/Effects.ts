/**
 * Visual effects only. Debris here is cosmetic (no physics bodies), so a big
 * collapse never costs a Chromebook extra collision work.
 */
import Phaser from 'phaser';
import { GROUND_Y, Z, UI } from '../config';
import type { MaterialName } from '../render/paint';

type Ops = { ops: { angle: { loadConfig(c: object): void } } };

export class Effects {
  private splinters: Phaser.GameObjects.Particles.ParticleEmitter;
  private shards: Phaser.GameObjects.Particles.ParticleEmitter;
  private chunks: Phaser.GameObjects.Particles.ParticleEmitter;
  private puffs: Phaser.GameObjects.Particles.ParticleEmitter;
  private sparkles: Phaser.GameObjects.Particles.ParticleEmitter;
  private confetti: Phaser.GameObjects.Particles.ParticleEmitter;

  /** Short-lived texts/rings; cleared on restart because killed tweens never reach onComplete. */
  private transient = new Set<Phaser.GameObjects.GameObject>();
  private banner: Phaser.GameObjects.Text | null = null;

  constructor(private scene: Phaser.Scene) {
    const debris = (key: string, extra: Phaser.Types.GameObjects.Particles.ParticleEmitterConfig = {}) =>
      scene.add.particles(0, 0, key, {
        emitting: false, lifespan: { min: 700, max: 1300 }, gravityY: 1600,
        rotate: { min: 0, max: 360 }, speed: { min: 150, max: 560 }, angle: { min: 200, max: 340 },
        scale: { start: 1, end: 0.7 }, alpha: { start: 1, end: 0, ease: 'Cubic.easeIn' },
        ...extra,
      }).setDepth(Z.debris);
    this.splinters = debris('splinter', { scale: { min: 0.6, max: 1.4 } });
    this.shards = debris('shard', { scale: { min: 0.4, max: 1.3 }, speed: { min: 200, max: 700 } });
    this.chunks = debris('chunk', { scale: { min: 0.6, max: 1.5 }, speed: { min: 120, max: 420 } });
    this.puffs = scene.add.particles(0, 0, 'puff', {
      emitting: false, lifespan: { min: 600, max: 1100 }, speed: { min: 20, max: 120 },
      scale: { start: 0.35, end: 1.1 }, alpha: { start: 0.55, end: 0 }, tint: 0xf3e6d2, gravityY: -30,
    }).setDepth(Z.debris + 1);
    this.sparkles = scene.add.particles(0, 0, 'sparkle', {
      emitting: false, lifespan: 700, speed: { min: 80, max: 320 }, scale: { start: 0.7, end: 0 },
      rotate: { min: 0, max: 360 }, blendMode: 'ADD',
    }).setDepth(Z.fx);
    this.confetti = scene.add.particles(0, 0, 'confetti', {
      emitting: false, lifespan: { min: 2200, max: 3600 }, speedX: { min: -260, max: 260 }, speedY: { min: -900, max: -350 },
      gravityY: 700, rotate: { start: 0, end: 720 }, scaleX: { start: 1, end: 0.2, ease: 'Sine.easeInOut', yoyo: true } as never,
      tint: [0xff5a5f, 0xffc93c, 0x3fa7ff, 0x5ad17a, 0xb98bff, 0xffffff],
    }).setDepth(Z.overlay + 5);
  }

  /** A block broke: debris + dust, thrown along its motion. */
  shatter(x: number, y: number, w: number, h: number, angle: number, mat: MaterialName, vx: number, vy: number) {
    const area = w * h;
    const n = Math.min(26, 6 + Math.round(area / 600));
    const em = mat === 'wood' ? this.splinters : mat === 'glass' ? this.shards : this.chunks;
    const dir = Phaser.Math.RadToDeg(Math.atan2(vy, vx));
    const spread = Math.hypot(vx, vy) > 3 ? { min: dir - 70, max: dir + 70 } : { min: 200, max: 340 };
    const cos = Math.cos(angle), sin = Math.sin(angle);
    for (let i = 0; i < n; i++) {
      const lx = (Math.random() - 0.5) * w, ly = (Math.random() - 0.5) * h;
      (em as unknown as Ops).ops.angle.loadConfig({ angle: spread });
      em.emitParticleAt(x + lx * cos - ly * sin, y + lx * sin + ly * cos, 1);
    }
    (em as unknown as Ops).ops.angle.loadConfig({ angle: { min: 200, max: 340 } });
    this.dust(x, y, mat, Math.min(1.5, area / 8000));
    if (mat === 'glass') this.sparkles.emitParticleAt(x, y, 6);
  }

  dust(x: number, y: number, mat: MaterialName, amount = 1) {
    this.puffs.setParticleTint(mat === 'glass' ? 0xe8f7ff : mat === 'stone' ? 0xd7dbe0 : 0xf0dcc0);
    this.puffs.emitParticleAt(x, y, Math.max(2, Math.round(6 * amount)));
  }

  landDust(x: number) { this.puffs.setParticleTint(0xe9dcc2); this.puffs.emitParticleAt(x, GROUND_Y - 6, 4); }

  sparkle(x: number, y: number, n = 8) { this.sparkles.emitParticleAt(x, y, n); }

  /** A target letter bubble hit the ground: it breaks like glass, in its own colour. */
  bubbleShatter(x: number, y: number, vowel: boolean) {
    const tint = vowel ? 0xff7a7a : 0x7ab8ff;
    const ops = (this.shards as unknown as Ops).ops;
    ops.angle.loadConfig({ angle: { min: 190, max: 350 } });
    this.shards.setParticleTint(tint);
    for (let i = 0; i < 16; i++) {
      const a = Math.random() * Math.PI * 2, r = Math.random() * 40;
      this.shards.emitParticleAt(x + Math.cos(a) * r, y + Math.sin(a) * r, 1);
    }
    this.shards.setParticleTint(0xffffff);
    for (let i = 0; i < 8; i++) this.shards.emitParticleAt(x + (Math.random() - 0.5) * 60, y + (Math.random() - 0.5) * 60, 1);
    ops.angle.loadConfig({ angle: { min: 200, max: 340 } });
    this.sparkles.emitParticleAt(x, y, 10);
    this.puffs.setParticleTint(0xeaf6ff);
    this.puffs.emitParticleAt(x, y + 20, 4);
    // A bright ring where it burst.
    const g = this.track(this.scene.add.graphics().setDepth(Z.fx).setPosition(x, y));
    const st = { r: 30, a: 1 };
    this.scene.tweens.add({ targets: st, r: 90, a: 0, duration: 320, ease: 'Cubic.easeOut',
      onUpdate: () => { g.clear(); g.lineStyle(6, tint, st.a); g.strokeCircle(0, 0, st.r); },
      onComplete: () => g.destroy() });
  }

  /** Little sparkle behind a vowel that can still split. */
  trail(x: number, y: number) {
    this.sparkles.emitParticleAt(x + (Math.random() - 0.5) * 30, y + (Math.random() - 0.5) * 30, 1);
  }

  celebrate() {
    for (let i = 0; i < 6; i++) {
      this.scene.time.delayedCall(i * 140, () => this.confetti.emitParticleAt(300 + Math.random() * 1320, 1100, 22));
    }
  }

  /** Comic word that pops up and floats away ("BOING!", "Double!"). */
  comic(x: number, y: number, text: string, color = '#ffffff', size = 64, stroke = '#2b2140', isBanner = false) {
    if (isBanner && this.banner) { this.banner.destroy(); this.transient.delete(this.banner); }
    const t = this.scene.add.text(x, y, text, {
      fontFamily: UI.font, fontSize: `${size}px`, fontStyle: '700', color, stroke, strokeThickness: size * 0.16,
    }).setOrigin(0.5).setDepth(Z.fx + 2).setScale(0.2).setAngle(Phaser.Math.Between(-10, 10));
    t.setShadow(0, 6, 'rgba(0,0,0,0.25)', 6, true, true);
    this.transient.add(t);
    if (isBanner) this.banner = t;
    this.scene.tweens.add({ targets: t, scale: 1, duration: 260, ease: 'Back.easeOut' });
    this.scene.tweens.add({ targets: t, y: y - 90, alpha: 0, delay: 650, duration: 600, ease: 'Sine.easeIn', onComplete: () => { t.destroy(); this.transient.delete(t); if (this.banner === t) this.banner = null; } });
  }

  private track<T extends Phaser.GameObjects.GameObject>(o: T): T {
    this.transient.add(o);
    o.once('destroy', () => this.transient.delete(o));
    return o;
  }

  /** Remove every short-lived effect object (level restart). */
  clearTransient() {
    for (const o of [...this.transient]) o.destroy();
    this.transient.clear();
    this.banner = null;
  }

  /** A shimmering ring where a decoy bounced off: "this letter has no power here". */
  shield(x: number, y: number) {
    const g = this.track(this.scene.add.graphics().setDepth(Z.fx).setPosition(x, y));
    const st = { r: 20, a: 0.9 };
    this.scene.tweens.add({
      targets: st, r: 120, a: 0, duration: 520, ease: 'Cubic.easeOut',
      onUpdate: () => { g.clear(); g.lineStyle(8, 0xbfe9ff, st.a); g.strokeCircle(0, 0, st.r); g.lineStyle(3, 0xffffff, st.a); g.strokeCircle(0, 0, st.r * 0.8); },
      onComplete: () => g.destroy(),
    });
  }
}
