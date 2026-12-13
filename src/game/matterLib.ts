/** Direct access to the Matter.js modules Phaser bundles (Sleeping and Query aren't on scene.matter). */
import Phaser from 'phaser';
type Body = MatterJS.BodyType;
interface Lib {
  Sleeping: { set(body: Body, sleeping: boolean): void };
  Query: { collides(body: Body, bodies: Body[]): { bodyA: Body; bodyB: Body; normal: { x: number; y: number }; depth: number }[] };
}
export const ML = (Phaser.Physics.Matter as unknown as { Matter: Lib }).Matter;
