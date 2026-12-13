/**
 * Physical materials. Tune feel here, not in the gameplay code.
 *
 * hp is per 100×24 px of area (scaled by sqrt(area) so a big beam is tougher
 * than a small chock). Damage = impact speed above `toughness`, so slow
 * settling contacts never wear a block down.
 */
export interface MaterialDef {
  density: number;
  friction: number;
  frictionStatic: number;
  restitution: number;
  hp: number;
  toughness: number;
  /** Stone props are usually load-bearing scenery; set breakable per block. */
  breakable: boolean;
}

export const MATERIALS: Record<'wood' | 'stone' | 'glass', MaterialDef> = {
  wood:  { density: 0.0022, friction: 0.7, frictionStatic: 0.9, restitution: 0.08, hp: 14, toughness: 2.4, breakable: true },
  stone: { density: 0.0055, friction: 0.85, frictionStatic: 1.0, restitution: 0.04, hp: 60, toughness: 4.0, breakable: true },
  glass: { density: 0.0016, friction: 0.35, frictionStatic: 0.5, restitution: 0.12, hp: 3.2, toughness: 1.4, breakable: true },
};

/** Letter bubbles: lively but not slippery-as-soap. */
export const TARGET_BODY = { density: 0.0011, friction: 0.06, frictionStatic: 0.4, frictionAir: 0.004, restitution: 0.42 };
export const SHOT_BODY = { density: 0.004, friction: 0.25, frictionStatic: 0.4, frictionAir: 0, restitution: 0.35 };
/** How much harder a launched letter hits than a falling plank of the same speed. */
export const SHOT_DAMAGE_BOOST = 1.7;
