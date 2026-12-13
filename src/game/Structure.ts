/**
 * The destructible structure: Matter bodies with painted images.
 *
 * Bodies start ASLEEP, so a structure stands perfectly still until something
 * real hits it; the first valid impact wakes everything (see PlayScene).
 * Damage comes from collision impact speed only; nothing is scripted.
 */
import Phaser from 'phaser';
import { CAT, Z } from '../config';
import { MATERIALS, SHOT_DAMAGE_BOOST } from '../data/materials';
import type { BlockDef } from '../data/levelTypes';
import { blockTexture, wedgeTexture, type MaterialName } from '../render/paint';
import { audio } from '../audio/AudioManager';
import type { Effects } from './Effects';
import { ML } from './matterLib';

type Body = MatterJS.BodyType;

export interface Block {
  def: BlockDef;
  mat: MaterialName;
  body: Body;
  image: Phaser.GameObjects.Image;
  hp: number;
  maxHp: number;
  cracked: boolean;
  broken: boolean;
}

export class Structure {
  blocks: Block[] = [];
  /** Damage is ignored until the first valid shot (so nothing breaks while idle). */
  armed = false;
  /** Called when any block breaks (PlayScene wakes everything). */
  onBreak: (b: Block) => void = () => {};

  constructor(private scene: Phaser.Scene, private fx: Effects) {}

  build(defs: BlockDef[]) {
    this.clear();
    const M = this.scene.matter;
    for (const def of defs) {
      const mat = MATERIALS[def.m];
      const ang = def.angle ?? 0;
      // Authoring point is bottom-centre; the body wants its centre.
      const cx = def.x + Math.sin(ang) * (def.h / 2);
      const cy = def.y - Math.cos(ang) * (def.h / 2);
      const opts: Phaser.Types.Physics.Matter.MatterBodyConfig = {
        density: mat.density, friction: mat.friction, frictionStatic: mat.frictionStatic,
        restitution: mat.restitution, frictionAir: 0.002, isStatic: !!def.fixed,
        slop: 0.02,
        collisionFilter: { category: CAT.BLOCK, mask: CAT.GROUND | CAT.BLOCK | CAT.TARGET | CAT.SHOT, group: 0 },
      };
      let body: Body;
      let key: string;
      if (def.shape === 'wedge') {
        const top = def.top ?? def.w * 0.3;
        body = M.add.trapezoid(cx, cy, def.w, def.h, 1 - top / def.w, opts);
        // Matter centres a trapezoid on its centroid; put its base back on the line.
        M.body.setPosition(body, { x: body.position.x, y: body.position.y + (def.y - body.bounds.max.y) }, false);
        key = wedgeTexture(this.scene, def.w, def.h, top);
      } else {
        body = M.add.rectangle(cx, cy, def.w, def.h, opts);
        if (ang) M.body.setAngle(body, ang, false);
        key = blockTexture(this.scene, def.m, def.w, def.h);
      }
      const image = this.scene.add.image(body.position.x, body.position.y, key).setDepth(Z.blocks + (def.m === 'glass' ? 0.5 : 0));
      if (def.shape === 'wedge') {
        // Image is drawn on the bounding box; offset its origin to the centroid.
        const bb = body.bounds;
        image.setOrigin((body.position.x - bb.min.x + 3) / (def.w + 6), (body.position.y - bb.min.y + 3) / (def.h + 6));
      }
      const hp = mat.hp * Math.sqrt((def.w * def.h) / 2400);
      const block: Block = { def, mat: def.m, body, image, hp, maxHp: hp, cracked: false, broken: false };
      (body as unknown as { blockRef: Block }).blockRef = block;
      if (!def.fixed) ML.Sleeping.set(body, true);
      this.blocks.push(block);
    }
  }

  clear() {
    for (const b of this.blocks) {
      if (!b.broken) this.scene.matter.world.remove(b.body);
      b.image.destroy();
    }
    this.blocks = [];
    this.armed = false;
  }

  bodies(): Body[] { return this.blocks.filter((b) => !b.broken).map((b) => b.body); }

  sync() {
    for (const b of this.blocks) {
      if (b.broken) continue;
      b.image.setPosition(b.body.position.x, b.body.position.y).setRotation(b.body.angle);
    }
  }

  /**
   * Apply impact damage from a collision between `block` and `other`.
   * `rel` is the closing speed along the contact normal (px/step).
   */
  impact(block: Block, other: Body, rel: number, isShot: boolean) {
    if (block.broken) return;
    const mat = MATERIALS[block.mat];
    if (rel > 1.2) audio.hit(block.mat, rel / 10);
    if (!this.armed || block.def.fixed || block.def.unbreakable || !mat.breakable) return;
    const over = rel - mat.toughness;
    if (over <= 0) return;
    const otherMass = other.isStatic ? block.body.mass * 4 : other.mass;
    const mf = Math.sqrt(Math.min(2, Math.max(0.25, otherMass / block.body.mass)));
    const dmg = over * mf * (isShot ? SHOT_DAMAGE_BOOST : 1);
    block.hp -= dmg;
    if (block.hp <= 0) this.breakBlock(block);
    else if (!block.cracked && block.hp < block.maxHp * 0.55) {
      block.cracked = true;
      if (block.def.shape !== 'wedge') block.image.setTexture(blockTexture(this.scene, block.mat, block.def.w, block.def.h, true));
      this.fx.dust(block.body.position.x, block.body.position.y, block.mat, 0.4);
    }
  }

  breakBlock(block: Block) {
    if (block.broken) return;
    block.broken = true;
    const { x, y } = block.body.position;
    const v = block.body.velocity;
    this.scene.matter.world.remove(block.body);
    this.fx.shatter(x, y, block.def.w, block.def.h, block.body.angle, block.mat, v.x, v.y);
    audio.breakSound(block.mat);
    const big = (block.def.w * block.def.h) / 8000;
    this.scene.cameras.main.shake(110 + Math.min(150, big * 60), Math.min(0.007, 0.0015 + big * 0.002));
    block.image.destroy();
    this.onBreak(block);
  }
}
