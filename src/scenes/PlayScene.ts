/**
 * One level of play. Owns the loop:
 *   pick a letter (phoneme) → pull and release (letter name) → physics
 *   → targets that leave the structure are eliminated (their phonemes, queued)
 *   → eligibility updates → settle → next shot … → word complete (whole word).
 *
 * The scene is reused for every level (loadLevel), so the pooled bubble
 * shaders are compiled once.
 */
import Phaser from 'phaser';
import {
  W, H, GROUND_Y, STEP_MS, CAT, Z, R_SHOT, R_BAY, R_TARGET, UI, isVowel,
} from '../config';
import { LEVELS } from '../data/levels';
import { TeacherWords } from '../logic/TeacherWords';
import { DEFAULT_DROP_Y, type LevelDef } from '../data/levelTypes';
import { SHOT_BODY } from '../data/materials';
import { WordState } from '../logic/WordState';
import { audio } from '../audio/AudioManager';
import { BubbleView } from '../render/BubbleView';
import { glyphTexture, backdropKey, WORLDS, type World } from '../render/paint';
import { Mascot } from '../game/Mascot';
import { Structure, type Block } from '../game/Structure';
import { Targets } from '../game/Targets';
import { Slingshot } from '../game/Slingshot';
import { Effects } from '../game/Effects';
import { ML } from '../game/matterLib';
import { Hud } from '../ui/Hud';
import { Progress } from '../logic/Progress';

type Body = MatterJS.BodyType;
type Phase = 'intro' | 'idle' | 'loaded' | 'aiming' | 'resolving' | 'complete';

interface Shot {
  letter: string;
  valid: boolean;
  body: Body | null;
  view: BubbleView;
  radius: number;
  age: number;
  calm: number;
  bounced: boolean;
  touched: boolean;
  /** Its sound has been played on first impact (split pieces start silent). */
  said: boolean;
  /** A flying vowel that hasn't touched anything yet can split once. */
  canSplit: boolean;
}

/** Radius of each of the three pieces a vowel splits into. */
const R_SPLIT = 27;
/** Fan angle between split pieces (radians). */
const SPLIT_FAN = 0.2;
const DOUBLE_TAP_MS = 380;

const BAY_X0 = 90, BAY_DX = 138, BAY_Y = 1005;
const SETTLE_SPEED = 0.25;
const SETTLE_TIME = 0.6;
const RESOLVE_TIMEOUT = 9;

export class PlayScene extends Phaser.Scene {
  private levelIndex = 0;
  private level!: LevelDef;
  private word!: WordState;
  private phase: Phase = 'intro';
  private structure!: Structure;
  private targets!: Targets;
  private sling!: Slingshot;
  private fx!: Effects;
  private hud!: Hud;
  private targetViews: BubbleView[] = [];
  private bayViews: BubbleView[] = [];
  /** [0] is the loaded/fired letter; [1],[2] are only used by a vowel split. */
  private shotViews: BubbleView[] = [];
  private get shotView() { return this.shotViews[0]; }
  private shots: Shot[] = [];
  /** Targets that touched the ground this step; shattered after the step (never mid-solve). */
  private groundHits = new Set<number>();
  private lastTap = 0;
  private trailT = 0;
  private loadedIndex = -1;
  private acc = 0;
  private resolveTime = 0;
  private calmFor = 0;
  private elimsThisShot = 0;
  private clouds: Phaser.GameObjects.Image[] = [];
  private bg!: Phaser.GameObjects.Image;
  private ground!: Phaser.GameObjects.Image;
  private mascot!: Mascot;
  /** Physics time scale: < 1 during a slow-motion moment. */
  private timeScale = 1;
  private slowFor = 0;
  private endLayer: Phaser.GameObjects.Container | null = null;
  private levelTimers: Phaser.Time.TimerEvent[] = [];
  private simTime = 0;
  /** Letters flying up to the word slots; destroyed on restart even mid-flight. */
  private flyers: Phaser.GameObjects.Image[] = [];

  constructor() { super('play'); }

  init(data: { level?: number }) { this.levelIndex = data.level ?? 0; }

  create() {
    this.matter.world.autoUpdate = false;
    this.matter.world.setGravity(0, 1);
    this.bg = this.add.image(0, 0, 'backdrop').setOrigin(0).setDepth(Z.sky);
    this.clouds = [0, 1, 2, 0].map((k, i) =>
      this.add.image(200 + i * 520, 110 + (i % 2) * 120, `cloud${k}`).setDepth(Z.clouds).setScale(0.8 + (i % 3) * 0.2).setAlpha(0.95));
    this.ground = this.add.image(0, GROUND_Y - 40, 'ground_meadow').setOrigin(0).setDepth(Z.ground);
    // Ground: wide static slab, top at GROUND_Y.
    this.matter.add.rectangle(W / 2, GROUND_Y + 150, W * 4, 300, {
      isStatic: true, friction: 0.9, frictionStatic: 1, restitution: 0.1, label: 'ground',
      collisionFilter: { category: CAT.GROUND, mask: 0xffff, group: 0 },
    });
    this.fx = new Effects(this);
    for (let i = 0; i < 3; i++) this.targetViews.push(new BubbleView(this, Z.targets));
    for (let i = 0; i < 5; i++) this.bayViews.push(new BubbleView(this, Z.bay));
    for (let i = 0; i < 3; i++) this.shotViews.push(new BubbleView(this, Z.shot));
    this.structure = new Structure(this, this.fx);
    this.structure.onBreak = () => this.wakeAll();
    this.targets = new Targets(this, this.targetViews);
    this.sling = new Slingshot(this);
    this.mascot = new Mascot(this);
    this.add.image(16, BAY_Y, 'bayTray').setOrigin(0, 0.5).setDepth(Z.bay - 2);
    this.hud = new Hud(this, {
      home: () => this.scene.start('menu'),
      restart: () => this.loadLevel(this.levelIndex, true),
    });

    this.matter.world.on('collisionstart', (ev: Phaser.Physics.Matter.Events.CollisionStartEvent) => this.onCollisions(ev.pairs));
    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => this.onDown(p));
    this.input.on('pointermove', (p: Phaser.Input.Pointer) => { if (this.phase === 'aiming') this.sling.moveAim(p.worldX, p.worldY); });
    this.input.on('pointerup', () => this.onUp());
    this.input.on('pointerupoutside', () => this.onUp());
    this.input.keyboard?.on('keydown-R', () => this.loadLevel(this.levelIndex, true));
    this.input.keyboard?.on('keydown-M', () => audio.toggleMute());

    this.exposeForTests();
    this.loadLevel(this.levelIndex);
  }

  // ------------------------------------------------------------------ level

  /** `sameWord`: a restart keeps the word it had (only matters with a teacher word list). */
  loadLevel(i: number, sameWord = false) {
    this.levelIndex = Phaser.Math.Wrap(i, 0, LEVELS.length);
    const base = LEVELS[this.levelIndex];
    const word = sameWord && this.level?.id === base.id ? this.level.word : TeacherWords.next();
    // Only words with a recording: anything else falls back to the level's own word.
    this.level = word && word !== base.word && audio.hasWord(word)
      ? { ...base, word, decoys: TeacherWords.decoysFor(word, base.decoys), bay: undefined }
      : base;
    void audio.preload([this.level.word]);
    for (const t of this.levelTimers) t.remove(false);
    this.levelTimers = [];
    this.tweens.killAll();
    this.endLayer?.destroy(); this.endLayer = null;
    for (const sh of [...this.shots]) this.removeShot(sh);
    for (const v of this.shotViews) v.setVisible(false);
    this.groundHits.clear();
    for (const f of this.flyers) f.destroy();
    this.flyers = [];
    this.fx.clearTransient();
    this.sling.cancelAim(); this.sling.loaded = null; this.loadedIndex = -1;
    audio.stopVoice();

    const order = this.level.bay ?? shuffled([...new Set(this.level.word), ...this.level.decoys], this.level.word);
    this.word = new WordState(this.level.word, this.level.decoys, order);
    this.structure.build(this.level.blocks);
    this.targets.build(this.level.word, this.level.targets, this.level.dropY ?? DEFAULT_DROP_Y);
    this.hud.setLevel(this.levelIndex + 1, this.level.name);
    this.setWorld(this.level.world ?? WORLDS[Math.min(WORLDS.length - 1, Math.floor(this.levelIndex / 4))]);
    this.timeScale = 1; this.slowFor = 0;
    this.hud.setWord(this.level.word);
    this.bayViews.forEach((v, k) => {
      const ch = this.word.bay[k];
      if (!ch) { v.setVisible(false); return; }
      v.setLetter(ch, R_BAY);
      v.x = BAY_X0 + k * BAY_DX; v.y = BAY_Y; v.shadowY = null;
    });
    this.acc = 0; this.calmFor = 0; this.resolveTime = 0; this.elimsThisShot = 0;
    this.intro();
  }

  private setWorld(world: World) {
    const key = backdropKey(this, world);
    this.bg.setTexture(key);
    if (key !== 'backdrop') this.bg.setDisplaySize(1920, 1920 * this.bg.height / this.bg.width);
    else this.bg.setScale(1);
    this.ground.setTexture(`ground_${world}`);
    // The painted skies have their own clouds.
    for (const c of this.clouds) c.setVisible(key === 'backdrop');
  }

  /** Brief slow motion for a big moment (physics only; the UI keeps normal speed). */
  private slowMo(seconds = 0.7, scale = 0.35) { this.timeScale = scale; this.slowFor = seconds; }

  private intro() {
    this.phase = 'intro';
    // Structure drops in (visual offset only; bodies are asleep in place).
    const imgs = this.structure.blocks.map((b) => b.image);
    for (const [k, img] of imgs.entries()) {
      img.setAlpha(0);
      this.tweens.add({ targets: img, alpha: 1, duration: 260, delay: 40 * k });
    }
    this.targets.list.forEach((t, k) => {
      t.view.pop = 1;
      this.tweens.add({
        targets: t.view, pop: 0, duration: 380, delay: 300 + imgs.length * 40 + k * 160, ease: 'Cubic.easeOut',
        onStart: () => { audio.select(); t.view.flash = 1; },
      });
    });
    this.bayViews.forEach((v, k) => {
      if (!v.visible) return;
      v.squash = 0.6;
      this.tweens.add({ targets: v, squash: 1, duration: 400, delay: 200 + k * 70, ease: 'Back.easeOut' });
    });
    this.later(500 + imgs.length * 40 + 3 * 160, () => { if (this.phase === 'intro') this.phase = 'idle'; });
  }

  private later(ms: number, fn: () => void) { const t = this.time.delayedCall(ms, fn); this.levelTimers.push(t); return t; }

  // ------------------------------------------------------------------ input

  private bayIndexAt(x: number, y: number) {
    for (let k = 0; k < this.bayViews.length; k++) {
      if (!this.word.bay[k]) continue;
      if (Math.hypot(x - (BAY_X0 + k * BAY_DX), y - BAY_Y) < R_BAY * 1.25) return k;
    }
    return -1;
  }

  private onDown(p: Phaser.Input.Pointer) {
    const x = p.worldX, y = p.worldY;
    if (this.phase === 'resolving') {
      const now = this.time.now;
      if (now - this.lastTap < DOUBLE_TAP_MS) { this.trySplit(); this.lastTap = 0; } else this.lastTap = now;
      return;
    }
    if (this.phase === 'idle' || this.phase === 'loaded') {
      const k = this.bayIndexAt(x, y);
      if (k >= 0) { this.select(k); return; }
    }
    if (this.phase === 'loaded' && this.sling.canGrab(x, y)) {
      this.phase = 'aiming';
      this.sling.startAim(x, y);
    }
  }

  private onUp() {
    if (this.phase !== 'aiming') return;
    const v = this.sling.release();
    if (!v) { this.phase = 'loaded'; return; }
    this.fire(v.vx, v.vy);
  }

  /** Tap a bay letter: load it (or swap, or tap again to put it back). */
  select(k: number) {
    const ch = this.word.bay[k];
    if (this.loadedIndex === k) { this.unload(); return; }
    if (this.loadedIndex >= 0) this.unload(true);
    this.loadedIndex = k;
    const bv = this.bayViews[k];
    bv.setVisible(false);
    this.tweens.killTweensOf(this.shotView);
    const v = this.shotView.setLetter(ch, R_SHOT).setDepth(Z.shot);
    v.shadowY = null;
    v.x = bv.x; v.y = bv.y;
    this.phase = 'loaded';
    this.sling.loaded = null;
    audio.select();
    audio.phoneme(ch, { interrupt: true });
    this.mascot.react('select');
    const from = { x: bv.x, y: bv.y };
    this.tweens.addCounter({
      from: 0, to: 1, duration: 320, ease: 'Sine.easeInOut',
      onUpdate: (tw) => {
        const t = tw.getValue() ?? 0;
        v.x = Phaser.Math.Linear(from.x, this.sling.pouch.x, t);
        v.y = Phaser.Math.Linear(from.y, this.sling.pouch.y, t) - Math.sin(t * Math.PI) * 140;
      },
      onComplete: () => { if (this.loadedIndex === k) { this.sling.loaded = v; v.squash = 0.8; } },
    });
  }

  private unload(instant = false) {
    const k = this.loadedIndex;
    if (k < 0) return;
    this.loadedIndex = -1;
    this.sling.loaded = null;
    this.sling.cancelAim();
    this.shotView.setVisible(false);
    const bv = this.bayViews[k];
    bv.setVisible(true);
    if (!instant) { bv.squash = 0.7; audio.select(); }
    if (this.phase === 'loaded' || this.phase === 'aiming') this.phase = 'idle';
  }

  // ------------------------------------------------------------------ firing

  fire(vx: number, vy: number) {
    const k = this.loadedIndex;
    if (k < 0) return;
    const letter = this.word.bay[k];
    const valid = this.word.isEligible(letter);
    const at = this.sling.pullPoint;
    this.sling.loaded = null;
    this.loadedIndex = -1;
    const view = this.shotView;
    const shot = this.spawnShot(letter, valid, view, at.x, at.y, vx, vy, R_SHOT);
    shot.canSplit = isVowel(letter);
    view.squash = 0.75;
    this.word.recordShot(letter, valid);
    if (valid) this.structure.armed = true;
    audio.launch();
    this.mascot.react('launch');
    // Ammunition is never used up: the bay letter comes straight back.
    const bv = this.bayViews[k];
    this.later(250, () => { bv.setVisible(true); bv.squash = 0.6; });
    this.phase = 'resolving';
    this.lastTap = 0;
    this.resolveTime = 0; this.calmFor = 0; this.elimsThisShot = 0;
  }

  private spawnShot(letter: string, valid: boolean, view: BubbleView, x: number, y: number, vx: number, vy: number, radius: number): Shot {
    const body = this.matter.add.circle(x, y, radius, {
      ...SHOT_BODY, label: 'shot',
      collisionFilter: valid
        ? { category: CAT.SHOT, mask: CAT.GROUND | CAT.BLOCK | CAT.TARGET, group: 0 }
        : { category: CAT.DECOY, mask: CAT.GROUND, group: 0 },
    });
    this.matter.body.setVelocity(body, { x: vx, y: vy });
    view.x = x; view.y = y; view.shadowY = GROUND_Y;
    view.squashAngle = Math.atan2(vy, vx) + Math.PI / 2;
    const shot: Shot = { letter, valid, body, view, radius, age: 0, calm: 0, bounced: false, touched: false, said: false, canSplit: false };
    this.shots.push(shot);
    return shot;
  }

  /**
   * Vowel super power: double-tap while a vowel is still in the air and it
   * bursts into three smaller bubbles fanning out. Decoy vowels split too
   * (into three harmless boings). The pieces make no letter sound.
   */
  trySplit() {
    const s = this.shots.find((sh) => sh.canSplit && sh.body && !sh.touched && !sh.bounced);
    if (!s || !s.body) return false;
    const { x, y } = s.body.position;
    const v = s.body.velocity;
    const speed = Math.hypot(v.x, v.y), ang = Math.atan2(v.y, v.x);
    s.canSplit = false;
    this.matter.world.remove(s.body);
    s.body = null;
    this.shots = this.shots.filter((sh) => sh !== s);
    for (let i = 0; i < 3; i++) {
      const a = ang + (i - 1) * SPLIT_FAN;
      const view = i === 0 ? s.view : this.shotViews[i].setLetter(s.letter, R_SPLIT).setDepth(Z.shot);
      if (i === 0) view.radius = R_SPLIT;
      // Offset sideways so the pieces don't start on top of each other.
      const ox = -Math.sin(ang) * (i - 1) * (R_SPLIT * 1.2), oy = Math.cos(ang) * (i - 1) * (R_SPLIT * 1.2);
      const child = this.spawnShot(s.letter, s.valid, view, x + ox, y + oy, Math.cos(a) * speed, Math.sin(a) * speed, R_SPLIT);
      child.said = true; // the pieces say nothing
      child.age = s.age;
      view.flash = 1; view.squash = 0.7;
    }
    audio.split();
    this.fx.sparkle(x, y, 14);
    this.fx.dust(x, y, 'glass', 0.6);
    return true;
  }

  private removeShot(sh: Shot, withPop = false) {
    if (sh.body) this.matter.world.remove(sh.body);
    sh.body = null;
    this.shots = this.shots.filter((x) => x !== sh);
    const v = sh.view;
    if (withPop) {
      audio.pop();
      this.fx.dust(v.x, v.y, 'glass', 0.5);
      this.tweens.add({ targets: v, pop: 1, duration: 320, onComplete: () => v.setVisible(false) });
    } else v.setVisible(false);
  }

  private shotFor(body: Body): Shot | undefined {
    return this.shots.find((sh) => sh.body === body);
  }

  // ------------------------------------------------------------------ physics

  private wakeAll() {
    for (const b of this.structure.bodies()) ML.Sleeping.set(b, false);
    for (const b of this.targets.bodies()) ML.Sleeping.set(b, false);
  }

  private onCollisions(pairs: Phaser.Types.Physics.Matter.MatterCollisionPair[]) {
    for (const pair of pairs) {
      const A = (pair.bodyA.parent ?? pair.bodyA) as Body, B = (pair.bodyB.parent ?? pair.bodyB) as Body;
      const n = pair.collision.normal;
      const rel = Math.abs((A.velocity.x - B.velocity.x) * n.x + (A.velocity.y - B.velocity.y) * n.y);
      const shA = this.shotFor(A), shB = this.shotFor(B);
      for (const [sh, other] of [[shA, B], [shB, A]] as const) {
        if (!sh) continue;
        this.sayImpact(sh);
        sh.canSplit = false;
        if (other.label === 'ground') { if (rel > 2) this.fx.landDust(sh.view.x); }
        else if (!sh.touched) { sh.touched = true; this.wakeAll(); }
        sh.view.squash = Math.max(0.72, 1 - rel * 0.02);
        sh.view.squashAngle = Math.atan2(n.y, n.x) + Math.PI / 2;
      }
      const blockA = (A as unknown as { blockRef?: Block }).blockRef, blockB = (B as unknown as { blockRef?: Block }).blockRef;
      if (blockA) this.structure.impact(blockA, B, rel, !!shB?.valid);
      if (blockB) this.structure.impact(blockB, A, rel, !!shA?.valid);
      const tA = (A as unknown as { targetId?: number }).targetId, tB = (B as unknown as { targetId?: number }).targetId;
      if (tA !== undefined) { this.targets.bumped(tA, n.x, n.y, rel); if (B.label === 'ground') this.groundHits.add(tA); }
      if (tB !== undefined) { this.targets.bumped(tB, n.x, n.y, rel); if (A.label === 'ground') this.groundHits.add(tB); }
    }
  }

  /** The projectile's own sound, once, on its first impact (anything: block, bubble, force field, ground). */
  private sayImpact(s: Shot) {
    if (s.said) return;
    s.said = true;
    audio.phoneme(s.letter);
  }

  /** Decoys pass through the solver; this bounces them off by hand, so they can never push anything. */
  private decoyStep() {
    const others = [...this.structure.bodies(), ...this.targets.bodies()];
    for (const s of this.shots) if (!s.valid && s.body) this.bounceDecoy(s, s.body, others);
  }

  private bounceDecoy(s: Shot, body: Body, others: Body[]) {
    const hits = ML.Query.collides(body, others);
    for (const c of hits) {
      const other = c.bodyA === body || c.bodyA.parent === body ? c.bodyB : c.bodyA;
      let nx = c.normal.x, ny = c.normal.y;
      const ox = body.position.x - other.position.x, oy = body.position.y - other.position.y;
      if (nx * ox + ny * oy < 0) { nx = -nx; ny = -ny; }
      const v = body.velocity;
      const vn = v.x * nx + v.y * ny;
      this.matter.body.setPosition(body, { x: body.position.x + nx * (c.depth + 0.5), y: body.position.y + ny * (c.depth + 0.5) }, false);
      if (vn < 0) {
        const e = 0.75;
        this.matter.body.setVelocity(body, { x: v.x - (1 + e) * vn * nx, y: v.y - (1 + e) * vn * ny });
      }
      s.view.squash = 0.7; s.view.squashAngle = Math.atan2(ny, nx) + Math.PI / 2;
      if (!s.bounced) {
        s.bounced = true;
        s.canSplit = false;
        this.sayImpact(s);
        const cx = body.position.x - nx * s.radius, cy = body.position.y - ny * s.radius;
        audio.boing();
        this.mascot.react('decoy');
        this.fx.shield(cx, cy);
        this.fx.comic(cx, cy - 70, Phaser.Utils.Array.GetRandom(['BOING!', 'BOINK!', 'NOPE!', 'BOING!']), '#bfe9ff');
        this.targets.giggle();
      }
      break;
    }
  }

  private physicsStep() {
    const dt = STEP_MS / 1000;
    this.simTime += dt;
    this.matter.world.step(STEP_MS);
    this.decoyStep();

    // Letters that touched the ground shatter like glass.
    for (const id of this.groundHits) this.eliminate(id, true);
    this.groundHits.clear();
    for (const id of this.targets.step(dt)) this.eliminate(id);

    for (const s of [...this.shots]) {
      if (!s.body) continue;
      s.age += dt;
      const { x, y } = s.body.position;
      const out = x < -200 || x > W + 200 || y > H + 200;
      s.calm = s.body.speed < 0.35 ? s.calm + dt : 0;
      const decoyDone = !s.valid && ((s.bounced && (y > GROUND_Y - s.radius - 6)) || s.age > 4);
      if (out) this.removeShot(s, false);
      else if (s.calm > 0.7 || s.age > 8 || decoyDone) {
        if (!s.valid) audio.fizzle();
        this.removeShot(s, true);
      }
    }

    if (this.phase === 'resolving') {
      this.resolveTime += dt;
      let moving = 0;
      for (const b of [...this.structure.bodies(), ...this.targets.bodies()]) {
        if (b.isStatic || b.isSleeping) continue;
        moving = Math.max(moving, b.speed, b.angularSpeed * 40);
      }
      this.calmFor = moving < SETTLE_SPEED ? this.calmFor + dt : 0;
      if ((this.shots.length === 0 && this.calmFor >= SETTLE_TIME) || this.resolveTime > RESOLVE_TIMEOUT) this.resolveShot();
    }
  }

  /** Physics has settled: reconcile, then hand control back. */
  private resolveShot() {
    // Anything still in the air at timeout is judged where it lies.
    for (const id of this.targets.step(0)) this.eliminate(id);
    for (const sh of [...this.shots]) this.removeShot(sh, true);
    if (this.word.complete) return; // completion already under way
    if (this.elimsThisShot === 0) this.mascot.react('miss');
    this.phase = 'idle';
  }

  private eliminate(id: number, shatter = false) {
    if (!this.word.setStatus(id, 'eliminated')) return;
    this.word.creditElimination();
    this.elimsThisShot++;
    const t = this.targets.list[id];
    const { x, y } = t.view;
    this.targets.detach(id);
    this.mascot.react('hit');
    if (shatter) {
      this.cameras.main.shake(140, 0.004);
      t.view.setVisible(false);
      this.fx.bubbleShatter(x, y, isVowel(t.letter));
      audio.bubbleBreak();
    } else {
      audio.pop();
      this.fx.sparkle(x, y, 10);
      this.tweens.add({ targets: t.view, pop: 1, duration: 360, onComplete: () => t.view.setVisible(false) });
    }
    audio.phoneme(t.letter);
    // The letter flies up into its slot in the word.
    const flyer = this.add.image(x, y, glyphTexture(this, t.letter)).setScale((R_TARGET * 1.9) / 256).setDepth(Z.hud + 5);
    this.flyers.push(flyer);
    const dest = this.hud.slotPos(id);
    const ctrl = { x: (x + dest.x) / 2, y: Math.min(y, dest.y) - 160 };
    const curve = new Phaser.Curves.QuadraticBezier(new Phaser.Math.Vector2(x, y), new Phaser.Math.Vector2(ctrl.x, ctrl.y), new Phaser.Math.Vector2(dest.x, dest.y));
    this.tweens.addCounter({
      from: 0, to: 1, duration: 700, ease: 'Sine.easeInOut',
      onUpdate: (tw) => { const p = curve.getPoint(tw.getValue() ?? 0); flyer.setPosition(p.x, p.y); },
      onComplete: () => { flyer.destroy(); this.flyers = this.flyers.filter((f) => f !== flyer); this.hud.fillSlot(id); this.fx.sparkle(dest.x, dest.y, 6); },
    });
    if (this.elimsThisShot === 2) this.slowMo();
    if (this.elimsThisShot === 2) this.fx.comic(W / 2, 300, 'Double!', '#ffd84a', 84, undefined, true);
    if (this.elimsThisShot === 3) this.fx.comic(W / 2, 300, this.word.validShots === 1 ? 'ONE SHOT!' : 'Triple!', '#ff8fb8', 96, undefined, true);
    this.refreshBay();
    if (this.word.complete) this.beginComplete();
  }

  /** Letters that are no longer on the structure lose their power: dim them. Decoys are never marked. */
  private refreshBay() {
    this.bayViews.forEach((v, k) => {
      const ch = this.word.bay[k];
      if (!ch) return;
      const spent = !this.word.isDecoy(ch) && !this.word.isEligible(ch);
      this.tweens.add({ targets: v, dim: spent ? 1 : 0, duration: 400 });
    });
  }

  // ------------------------------------------------------------------ completion

  private beginComplete() {
    this.phase = 'complete';
    this.later(600, () => this.mascot.react('win'));
    if (this.loadedIndex >= 0) this.unload(true);
    const wait = () => {
      if (audio.voiceBusyFor() > 0.05) { this.later(120, wait); return; }
      this.later(450, () => this.showEndCard());
    };
    this.later(800, wait);
  }

  private showEndCard() {
    const stars = this.word.stars();
    Progress.record(this.level.id, stars);
    const layer = this.add.container(0, 0).setDepth(Z.overlay);
    this.endLayer = layer;
    const shade = this.add.rectangle(W / 2, H / 2, W, H, 0x1b2440, 0).setInteractive();
    layer.add(shade);
    this.tweens.add({ targets: shade, fillAlpha: 0.45, duration: 400 });
    this.fx.celebrate();
    audio.fanfare();

    // The word, big, built from coloured tiles.
    const word = this.level.word;
    const tile = 200, gap = 26;
    const x0 = W / 2 - ((word.length - 1) * (tile + gap)) / 2, y = 380;
    [...word].forEach((ch, i) => {
      const c = this.add.container(x0 + i * (tile + gap), y).setScale(0);
      const g = this.add.graphics();
      const col = isVowel(ch) ? 0xe2564c : 0x4a8fe6;
      g.fillStyle(0x10162b, 0.35).fillRoundedRect(-tile / 2, -tile / 2 + 12, tile, tile, 44);
      g.fillStyle(col, 1).fillRoundedRect(-tile / 2, -tile / 2, tile, tile, 44);
      g.fillStyle(0xffffff, 0.22).fillRoundedRect(-tile / 2 + 12, -tile / 2 + 10, tile - 24, tile * 0.32, 30);
      g.lineStyle(8, 0xffffff, 0.95).strokeRoundedRect(-tile / 2, -tile / 2, tile, tile, 44);
      const gl = this.add.image(0, 0, glyphTexture(this, ch)).setScale(0.86);
      c.add([g, gl]);
      layer.add(c);
      this.tweens.add({ targets: c, scale: 1, duration: 420, delay: 120 + i * 130, ease: 'Back.easeOut' });
    });
    // Say the word once the tiles land.
    this.later(120 + word.length * 130 + 380, () => {
      audio.word(word);
      layer.each((o: Phaser.GameObjects.GameObject) => {
        if (o instanceof Phaser.GameObjects.Container) this.tweens.add({ targets: o, y: y - 24, duration: 160, yoyo: true, ease: 'Sine.easeOut' });
      });
    });

    // Stars.
    for (let i = 0; i < 3; i++) {
      const sx = W / 2 + (i - 1) * 150, sy = 610 - (i === 1 ? 24 : 0);
      layer.add(this.add.image(sx, sy, 'starEmpty').setScale(0.9));
      if (i < stars) {
        const s = this.add.image(sx, sy, 'star').setScale(0);
        layer.add(s);
        this.tweens.add({ targets: s, scale: 0.9, angle: { from: -40, to: 0 }, duration: 380, delay: 1300 + i * 260, ease: 'Back.easeOut',
          onStart: () => { audio.star(i); this.fx.sparkle(sx, sy, 8); } });
      }
    }
    const score = this.add.text(W / 2, 712, `${this.word.score().toLocaleString()}`, {
      fontFamily: UI.font, fontSize: '46px', fontStyle: '700', color: '#ffe27a', stroke: UI.ink, strokeThickness: 9,
    }).setOrigin(0.5).setAlpha(0);
    layer.add(score);
    this.tweens.add({ targets: score, alpha: 1, delay: 2000, duration: 300 });

    const button = (x: number, label: string, big: boolean, fn: () => void) => {
      const w = big ? 330 : 230, h = big ? 120 : 96;
      const c = this.add.container(x, 870).setScale(0);
      const g = this.add.graphics();
      g.fillStyle(0x10162b, 0.35).fillRoundedRect(-w / 2, -h / 2 + 10, w, h, h / 2);
      g.fillStyle(big ? 0x5ad17a : 0xfff3dc, 1).fillRoundedRect(-w / 2, -h / 2, w, h, h / 2);
      g.fillStyle(0xffffff, 0.35).fillRoundedRect(-w / 2 + 16, -h / 2 + 8, w - 32, h * 0.32, h / 4);
      g.lineStyle(6, big ? 0x2a8a4a : 0x8a5a33, 1).strokeRoundedRect(-w / 2, -h / 2, w, h, h / 2);
      const t = this.add.text(0, 2, label, { fontFamily: UI.font, fontSize: big ? '54px' : '40px', fontStyle: '700', color: big ? '#ffffff' : '#6b4226', stroke: big ? '#2a8a4a' : '#fff3dc', strokeThickness: big ? 8 : 2 }).setOrigin(0.5);
      c.add([g, t]);
      c.setSize(w, h).setInteractive({ useHandCursor: true });
      c.on('pointerdown', (_p: unknown, _x: unknown, _y: unknown, ev: Phaser.Types.Input.EventData) => { ev.stopPropagation(); audio.select(); fn(); });
      layer.add(c);
      this.tweens.add({ targets: c, scale: 1, duration: 350, delay: 2300, ease: 'Back.easeOut' });
      return c;
    };
    button(W / 2 - 330, 'Again', false, () => this.loadLevel(this.levelIndex, true));
    const next = button(W / 2 + 60, 'Next ▶', true, () => this.loadLevel(this.levelIndex + 1));
    this.later(3200, () => { if (this.endLayer === layer) this.tweens.add({ targets: next, scale: 1.06, duration: 600, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' }); });
    button(W / 2 + 400, 'Levels', false, () => this.scene.start('menu'));
  }

  // ------------------------------------------------------------------ frame

  update(time: number, delta: number) {
    const dt = Math.min(delta, 100) / 1000;
    if (this.slowFor > 0) { this.slowFor -= dt; if (this.slowFor <= 0) this.timeScale = 1; }
    this.acc += Math.min(delta, 100) * this.timeScale;
    let n = 0;
    while (this.acc >= STEP_MS && n < 4) { this.physicsStep(); this.acc -= STEP_MS; n++; }
    if (n === 4) this.acc = 0;

    const t = time / 1000;
    this.structure.sync();
    this.sling.update(dt);
    this.mascot.update(dt);
    this.targets.sync(t, dt);
    this.trailT += dt;
    for (const sh of this.shots) {
      if (!sh.body) continue;
      const b = sh.body;
      sh.view.x = b.position.x; sh.view.y = b.position.y; sh.view.spin = -b.angle;
      // A vowel that can still split leaves a sparkle trail: "I have a power".
      if (sh.canSplit && this.trailT > 0.045) this.fx.trail(b.position.x, b.position.y);
    }
    if (this.trailT > 0.045) this.trailT = 0;
    for (const v of this.shotViews) v.update(t, dt);
    for (const v of this.bayViews) v.update(t, dt);
    for (const [i, c] of this.clouds.entries()) {
      c.x += dt * (8 + i * 3);
      if (c.x > W + 260) c.x = -260;
    }
  }

  // ------------------------------------------------------------------ test hooks

  private exposeForTests() {
    (window as unknown as { __al: unknown }).__al = {
      scene: this,
      get phase() { return (window as unknown as { __al: { scene: PlayScene } }).__al.scene.phase; },
      state: () => ({
        level: this.level.id, phase: this.phase,
        targets: this.word.targets.map((t) => ({ ...t, pos: this.targets.list[t.id].body?.position ? { x: Math.round(this.targets.list[t.id].body!.position.x), y: Math.round(this.targets.list[t.id].body!.position.y) } : null })),
        eligible: this.word.bay.map((ch) => [ch, this.word.isEligible(ch)]),
        blocks: this.structure.blocks.length, broken: this.structure.blocks.filter((b) => b.broken).length,
        validShots: this.word.validShots, decoyShots: this.word.decoyShots, complete: this.word.complete,
        shot: this.shots.length > 0, shots: this.shots.length, stars: this.word.stars(),
      }),
      audio,
      load: (i: number) => this.loadLevel(i),
      split: () => this.trySplit(),
      selectLetter: (ch: string) => { const k = this.word.bay.indexOf(ch); if (k >= 0) this.select(k); return k; },
      /** Fire the loaded letter with a given pull (dx, dy back from the pouch). */
      shoot: (dx: number, dy: number) => {
        this.tweens.killTweensOf(this.shotView); this.sling.loaded = this.shotView; this.phase = 'aiming';
        this.sling.startAim(this.sling.rest.x, this.sling.rest.y); this.sling.moveAim(this.sling.rest.x + dx, this.sling.rest.y + dy);
        this.onUp();
      },
      wakeAll: () => { this.structure.armed = false; this.wakeAll(); },
      /** Run N physics steps synchronously (headless tests; rAF is throttled there). */
      run: (steps: number) => { for (let i = 0; i < steps; i++) this.physicsStep(); this.structure.sync(); },
    };
  }
}

/** Deterministic shuffle so a level's bay is the same every time it's played. */
function shuffled<T>(arr: T[], seedStr: string): T[] {
  let h = 2166136261;
  for (const c of seedStr) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); }
  const out = [...arr];
  for (let i = out.length - 1; i > 0; i--) {
    h ^= h << 13; h ^= h >>> 17; h ^= h << 5;
    const j = (h >>> 0) % (i + 1);
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}
