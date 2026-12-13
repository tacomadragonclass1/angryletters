/**
 * The three target letter bubbles: real Matter circles that roll, wobble,
 * bounce and fall. This class only reports PHYSICAL facts each step; the
 * WordState decides what they mean.
 *
 * Elimination rule (tuned to be neither jumpy nor stubborn):
 *  - centre below the level's dropY line for 0.25 s continuously, or
 *  - outside the world.
 * A bubble that merely wobbles, rolls along a beam or bounces off a block is
 * never eliminated. A bubble lying on the ground is (it is below dropY).
 */
import Phaser from 'phaser';
import { CAT, GROUND_Y, R_TARGET, W, H, Z } from '../config';
import { TARGET_BODY } from '../data/materials';
import { BubbleView } from '../render/BubbleView';
import { ML } from './matterLib';
import type { TargetStatus } from '../logic/WordState';
import { audio } from '../audio/AudioManager';

type Body = MatterJS.BodyType;

export interface Target {
  id: number;
  letter: string;
  body: Body | null;
  view: BubbleView;
  belowFor: number;
  status: TargetStatus;
}

const BELOW_SECONDS = 0.25;

export class Targets {
  list: Target[] = [];
  dropY = 0;

  constructor(private scene: Phaser.Scene, private views: BubbleView[]) {}

  build(word: string, rests: { x: number; y: number }[], dropY: number) {
    this.clear();
    this.dropY = dropY;
    [...word].forEach((letter, id) => {
      const r = rests[id];
      const body = this.scene.matter.add.circle(r.x, r.y - R_TARGET - 0.5, R_TARGET, {
        ...TARGET_BODY, slop: 0.02,
        collisionFilter: { category: CAT.TARGET, mask: CAT.GROUND | CAT.BLOCK | CAT.TARGET | CAT.SHOT, group: 0 },
      });
      (body as unknown as { targetId: number }).targetId = id;
      ML.Sleeping.set(body, true);
      const view = this.views[id].setLetter(letter, R_TARGET).setDepth(Z.targets + id * 0.1);
      view.x = body.position.x; view.y = body.position.y;
      view.shadowY = GROUND_Y;
      this.list.push({ id, letter, body, view, belowFor: 0, status: 'onStructure' });
    });
  }

  clear() {
    for (const t of this.list) {
      if (t.body) this.scene.matter.world.remove(t.body);
      t.view.setVisible(false);
    }
    this.list = [];
  }

  bodies(): Body[] { return this.list.filter((t) => t.body).map((t) => t.body!); }

  /**
   * Advance the physical tracking by one step. Returns the ids whose status
   * changed to 'eliminated' this step (several at once is normal in a collapse).
   */
  step(dt: number): number[] {
    const out: number[] = [];
    for (const t of this.list) {
      if (!t.body || t.status === 'eliminated') continue;
      const { x, y } = t.body.position;
      const outside = x < -150 || x > W + 150 || y > H + 150;
      if (y > this.dropY) t.belowFor += dt; else t.belowFor = 0;
      if (outside || t.belowFor >= BELOW_SECONDS) {
        t.status = 'eliminated';
        out.push(t.id);
        continue;
      }
      t.status = t.body.speed > 1.5 ? 'falling' : 'onStructure';
    }
    return out;
  }

  /** Remove an eliminated bubble from the physics world (its view pops separately). */
  detach(id: number) {
    const t = this.list[id];
    if (t.body) { this.scene.matter.world.remove(t.body); t.body = null; }
  }

  sync(time: number, dt: number) {
    for (const t of this.list) {
      if (t.body) {
        t.view.x = t.body.position.x; t.view.y = t.body.position.y; t.view.spin = -t.body.angle;
      }
      t.view.update(time, dt);
    }
  }

  /** Bubbles bump each other / blocks: little squash + boop. */
  bumped(id: number, nx: number, ny: number, rel: number) {
    const t = this.list[id];
    if (!t || rel < 2) return;
    t.view.squash = Math.max(0.8, 1 - rel * 0.012);
    t.view.squashAngle = Math.atan2(ny, nx) + Math.PI / 2;
    audio.hit('bubble', rel / 12);
  }

  /** Decoy reaction: every remaining bubble giggles in place (visual only). */
  giggle() {
    for (const t of this.list) {
      if (t.status === 'eliminated') continue;
      const v = t.view;
      this.scene.tweens.addCounter({
        from: 0, to: 1, duration: 700,
        onUpdate: (tw) => { const k = tw.getValue() ?? 0; v.ox = Math.sin(k * 40) * 5 * (1 - k); v.oy = -Math.abs(Math.sin(k * 20)) * 8 * (1 - k); },
        onComplete: () => { v.ox = 0; v.oy = 0; },
      });
    }
  }
}
