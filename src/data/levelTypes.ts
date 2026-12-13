/**
 * Level definition format. A level is DATA: the word, the decoys and a list
 * of physical pieces. The game code never mentions a specific level.
 *
 * Coordinates are world pixels (1920×1080, ground top at GROUND_Y = 930).
 * Blocks are authored by their BOTTOM-CENTRE so stacking is easy to read:
 *   { m: 'wood', x: 1300, y: 930, w: 24, h: 200 }   // a post standing on the ground
 * Targets are authored by the point their bubble rests on (bottom of bubble).
 */
import { GROUND_Y, R_TARGET } from '../config';
import type { MaterialName, World } from '../render/paint';

export interface BlockDef {
  m: MaterialName;
  /** bottom-centre */
  x: number; y: number;
  w: number; h: number;
  /** radians, rotation about the block's centre */
  angle?: number;
  /** never moves (anchors, cliff ledges) */
  fixed?: boolean;
  /** overrides material breakability */
  unbreakable?: boolean;
  /** 'wedge' = trapezoid fulcrum, `top` = width of its flat top */
  shape?: 'box' | 'wedge';
  top?: number;
}

export interface LevelDef {
  id: string;
  /** Short fun name shown on the level card. */
  name: string;
  /** Scenery. Default: meadow for levels 1-4, seaside 5-8, alpine 9-12. */
  world?: World;
  word: string;
  decoys: [string, string];
  /** Bay order; defaults to a fixed shuffle of word letters + decoys. */
  bay?: string[];
  blocks: BlockDef[];
  /** Resting points (bubble bottom) for each word letter, in word order. */
  targets: { x: number; y: number }[];
  /**
   * A target whose centre stays below this line has left the structure.
   * Default: a bubble's height above the ground plus a little rubble.
   */
  dropY?: number;
}

export const DEFAULT_DROP_Y = GROUND_Y - R_TARGET * 2 - 26;

/** Helpers for authoring. Each returns the y of the piece's TOP, so you can stack. */
export class Builder {
  blocks: BlockDef[] = [];
  box(m: MaterialName, x: number, y: number, w: number, h: number, extra: Partial<BlockDef> = {}) {
    this.blocks.push({ m, x, y, w, h, ...extra });
    return y - h;
  }
  /** Two posts and a beam across them. Returns the beam's top. */
  table(m: MaterialName, x: number, y: number, span: number, postH: number, beam: MaterialName = m, postW = 24, beamH = 24, overhang = 20) {
    this.box(m, x - span / 2, y, postW, postH);
    this.box(m, x + span / 2, y, postW, postH);
    return this.box(beam, x, y - postH, span + postW + overhang * 2, beamH);
  }
}
