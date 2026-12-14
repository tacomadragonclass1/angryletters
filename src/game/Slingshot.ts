/**
 * The slingshot: art, rubber bands, pull-back aiming and the trajectory dots.
 *
 * Aiming is deliberately forgiving: once a letter is loaded, pressing ANYWHERE
 * on the left part of the sky starts the pull, measured from where you first
 * touched (not from the pouch), so small hands don't have to hit the bubble.
 * Releasing a tiny pull cancels instead of firing a dud.
 */
import Phaser from 'phaser';
import { SLING, MAX_PULL, MIN_PULL, LAUNCH_PER_PX, GRAVITY_PER_STEP, GROUND_Y, Z } from '../config';
import { SLING_TIPS } from '../render/paint';
import type { BubbleView } from '../render/BubbleView';
import { audio } from '../audio/AudioManager';

const TEX_W = 200, TEX_H = 300;

/** public/art/slingshot.json: points in the painted image's pixels. */
interface SlingMeta {
  rest: { x: number; y: number };
  tipFront: { x: number; y: number };
  tipBack: { x: number; y: number };
  /** Polygon around the front (left) arm; it is drawn over the loaded letter. */
  frontArm: [number, number][];
}

function makeFrontArm(scene: Phaser.Scene, img: HTMLImageElement, poly: [number, number][]) {
  const c = document.createElement('canvas');
  c.width = img.width; c.height = img.height;
  const g = c.getContext('2d')!;
  g.beginPath(); poly.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath();
  g.clip(); g.drawImage(img, 0, 0);
  scene.textures.addCanvas('art_sling_front', c);
}

export class Slingshot {
  readonly rest = { x: SLING.x, y: SLING.y };
  readonly back: Phaser.GameObjects.Image;
  readonly front: Phaser.GameObjects.Image;
  private bandsBack: Phaser.GameObjects.Graphics;
  private bandsFront: Phaser.GameObjects.Graphics;
  private dots: Phaser.GameObjects.Graphics;
  readonly tipFront: { x: number; y: number };
  readonly tipBack: { x: number; y: number };
  /** Where the pouch is now (follows the pull, then springs back). */
  pouch = { x: SLING.x, y: SLING.y };
  pull = { x: 0, y: 0 };
  aiming = false;
  private grab = { x: 0, y: 0 };
  private wobble = 0;
  /** 0 = empty band strung straight across the fork, 1 = pouch open around a letter. */
  private cradle = 0;
  loaded: BubbleView | null = null;

  constructor(scene: Phaser.Scene) {
    const meta = scene.cache.json.get('art_sling_meta') as SlingMeta | undefined;
    if (meta && scene.textures.exists('art_sling')) {
      // Painted slingshot: scale so the pouch rest point sits at SLING and the base on the ground.
      const img = scene.textures.get('art_sling').getSourceImage() as HTMLImageElement;
      const k = (SLING.baseY + 8 - SLING.y) / (img.height - meta.rest.y);
      const ox = meta.rest.x / img.width, oy = meta.rest.y / img.height;
      if (!scene.textures.exists('art_sling_front')) makeFrontArm(scene, img, meta.frontArm);
      this.back = scene.add.image(SLING.x, SLING.y, 'art_sling').setOrigin(ox, oy).setScale(k).setDepth(Z.slingBack);
      this.front = scene.add.image(SLING.x, SLING.y, 'art_sling_front').setOrigin(ox, oy).setScale(k).setDepth(Z.slingFront);
      this.tipFront = { x: SLING.x + (meta.tipFront.x - meta.rest.x) * k, y: SLING.y + (meta.tipFront.y - meta.rest.y) * k };
      this.tipBack = { x: SLING.x + (meta.tipBack.x - meta.rest.x) * k, y: SLING.y + (meta.tipBack.y - meta.rest.y) * k };
    } else {
      const ox = SLING_TIPS.rest.x / TEX_W, oy = SLING_TIPS.rest.y / TEX_H;
      this.back = scene.add.image(SLING.x, SLING.y, 'slingBack').setOrigin(ox, oy).setDepth(Z.slingBack);
      this.front = scene.add.image(SLING.x, SLING.y, 'slingFront').setOrigin(ox, oy).setDepth(Z.slingFront);
      this.tipFront = { x: SLING.x + SLING_TIPS.front.x - SLING_TIPS.rest.x, y: SLING.y + SLING_TIPS.front.y - SLING_TIPS.rest.y };
      this.tipBack = { x: SLING.x + SLING_TIPS.back.x - SLING_TIPS.rest.x, y: SLING.y + SLING_TIPS.back.y - SLING_TIPS.rest.y };
    }
    this.bandsBack = scene.add.graphics().setDepth(Z.slingBack + 0.5);
    this.bandsFront = scene.add.graphics().setDepth(Z.bands);
    this.dots = scene.add.graphics().setDepth(Z.preview);
    // The slingshot base needs to stand ON the grass.
    void GROUND_Y;
  }

  /** Is this point a reasonable place to start pulling? */
  canGrab(x: number, y: number) {
    return this.loaded !== null && x < 820 && y < GROUND_Y + 10 && Math.hypot(x - this.rest.x, y - this.rest.y) < 520;
  }

  startAim(x: number, y: number) {
    this.aiming = true;
    // Grabbing ON the bubble pulls from the bubble; grabbing elsewhere pulls relative to the touch.
    const onBubble = Math.hypot(x - this.rest.x, y - this.rest.y) < 90;
    this.grab = onBubble ? { x: this.rest.x, y: this.rest.y } : { x, y };
    this.moveAim(x, y);
  }

  moveAim(x: number, y: number) {
    let dx = x - this.grab.x, dy = y - this.grab.y;
    const d = Math.hypot(dx, dy);
    if (d > MAX_PULL) { dx *= MAX_PULL / d; dy *= MAX_PULL / d; }
    // Keep the pouch above the ground.
    if (this.rest.y + dy > GROUND_Y - 40) dy = GROUND_Y - 40 - this.rest.y;
    const before = Math.hypot(this.pull.x, this.pull.y);
    this.pull = { x: dx, y: dy };
    const after = Math.hypot(dx, dy);
    if (Math.abs(after - before) > 6) audio.stretch(after / MAX_PULL);
  }

  /** Release. Returns launch velocity (px/step), or null if the pull was too small. */
  release(): { vx: number; vy: number } | null {
    this.aiming = false;
    const d = Math.hypot(this.pull.x, this.pull.y);
    const v = d >= MIN_PULL ? { vx: -this.pull.x * LAUNCH_PER_PX, vy: -this.pull.y * LAUNCH_PER_PX } : null;
    this.wobble = v ? 1 : 0.4;
    this.pull = { x: 0, y: 0 };
    this.dots.clear();
    return v;
  }

  cancelAim() { this.aiming = false; this.pull = { x: 0, y: 0 }; this.dots.clear(); }

  /** Launch point = pouch position at release. */
  get pullPoint() { return { x: this.rest.x + this.pull.x, y: this.rest.y + this.pull.y }; }

  update(dt: number) {
    // Pouch: follows the pull, or springs back with a damped wobble.
    if (this.aiming) {
      this.pouch.x = this.rest.x + this.pull.x; this.pouch.y = this.rest.y + this.pull.y;
    } else {
      this.wobble = Math.max(0, this.wobble - dt * 2.2);
      const k = Math.sin(this.wobble * 26) * this.wobble * 26;
      this.pouch.x = this.rest.x + k; this.pouch.y = this.rest.y + k * 0.25;
    }
    if (this.loaded) {
      this.loaded.x = this.pouch.x; this.loaded.y = this.pouch.y;
    }
    this.cradle += ((this.loaded || this.aiming ? 1 : 0) - this.cradle) * Math.min(1, dt * 14);
    this.drawBands();
    if (this.aiming) this.drawPreview();
  }

  private drawBands() {
    const p = this.pouch;
    const stretch = Math.hypot(p.x - this.rest.x, p.y - this.rest.y) / MAX_PULL;
    const width = 14 - stretch * 6;
    const band = (g: Phaser.GameObjects.Graphics, tip: { x: number; y: number }, pouchSide: number) => {
      g.lineStyle(width + 4, 0x3a160b, 1); g.lineBetween(tip.x, tip.y, p.x + pouchSide, p.y);
      g.lineStyle(width, 0x9b3b26, 1); g.lineBetween(tip.x, tip.y, p.x + pouchSide, p.y);
      g.lineStyle(width * 0.3, 0xd0664a, 0.9); g.lineBetween(tip.x, tip.y - width * 0.25, p.x + pouchSide, p.y - width * 0.25);
    };
    this.bandsBack.clear(); this.bandsFront.clear();
    const c = this.cradle, half = 22 * c;
    band(this.bandsBack, this.tipBack, half);
    // The rubber between the two pouch ends, so the band is one piece across
    // the fork even with nothing loaded (a loaded letter covers it).
    const mid = width * (1 - 0.3 * c);
    this.bandsBack.lineStyle(mid + 4, 0x3a160b, 1).lineBetween(p.x - half - 2, p.y, p.x + half + 2, p.y);
    this.bandsBack.lineStyle(mid, 0x9b3b26, 1).lineBetween(p.x - half - 2, p.y, p.x + half + 2, p.y);
    // Leather pouch: a flat patch on the empty band, opening to cradle the bubble from behind.
    const ang = Math.atan2(p.y - this.rest.y, p.x - this.rest.x);
    const facing = Math.hypot(p.x - this.rest.x, p.y - this.rest.y) > 8 ? ang : Math.PI;
    const off = 30 * c, pw = 34 + (1 - c) * 26, ph = 70 - (1 - c) * 44;
    const cx = p.x + Math.cos(facing) * off, cy = p.y + Math.sin(facing) * off;
    this.bandsBack.fillStyle(0x3a1d10, 1).fillEllipse(cx, cy, pw, ph);
    this.bandsBack.fillStyle(0x6b3a22, 1).fillEllipse(cx - Math.cos(facing) * 2 * c, cy - Math.sin(facing) * 2 * c, pw - 10, ph - 12);
    // Front band stops at the pouch's edge rather than lying across the leather.
    band(this.bandsFront, this.tipFront, -Math.max(half, (pw / 2 - 4) * (1 - c)));
  }

  /** Same integrator as Matter (fixed step, no air drag on the shot), so the dots are honest. */
  private drawPreview() {
    const g = this.dots; g.clear();
    const d = Math.hypot(this.pull.x, this.pull.y);
    if (d < MIN_PULL) return;
    let x = this.rest.x + this.pull.x, y = this.rest.y + this.pull.y;
    let vx = -this.pull.x * LAUNCH_PER_PX, vy = -this.pull.y * LAUNCH_PER_PX;
    const steps = 52;
    for (let i = 1; i <= steps; i++) {
      vy += GRAVITY_PER_STEP; x += vx; y += vy;
      if (y > GROUND_Y) break;
      if (i % 4 === 0) {
        const k = 1 - i / steps;
        g.fillStyle(0xffffff, 0.75 * k).fillCircle(x, y, 4 + 5 * k);
      }
    }
  }
}
