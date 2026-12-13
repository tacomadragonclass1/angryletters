/**
 * The EDUCATIONAL state of a level, kept apart from the physics.
 *
 * Physics reports where each target bubble is; this class decides what that
 * means for the lesson: which letters are still on the structure, which
 * projectiles are therefore live, and when the word is complete. It has no
 * Phaser or Matter imports so it can be reasoned about (and tested) alone.
 */
export type TargetStatus = 'onStructure' | 'falling' | 'eliminated';

export interface TargetSlot {
  /** Stable id: index into the word (0..2). Repeated letters stay separate. */
  id: number;
  letter: string;
  status: TargetStatus;
}

export class WordState {
  readonly word: string;
  readonly targets: TargetSlot[];
  /** Ammunition, in bay order. Never consumed. */
  readonly bay: string[];
  readonly decoys: string[];
  validShots = 0;
  decoyShots = 0;
  /** Letters eliminated by each valid shot, for scoring "double!"/"triple!". */
  shotLog: number[] = [];

  constructor(word: string, decoys: string[], bayOrder?: string[]) {
    this.word = word.toLowerCase();
    this.targets = [...this.word].map((letter, id) => ({ id, letter, status: 'onStructure' as TargetStatus }));
    for (const d of decoys) {
      if (this.word.includes(d)) throw new Error(`decoy "${d}" occurs in "${word}"`);
    }
    this.decoys = decoys.map((d) => d.toLowerCase());
    const unique = [...new Set(this.word)];
    this.bay = bayOrder ?? [...unique, ...this.decoys];
    for (const ch of [...unique, ...this.decoys]) {
      if (!this.bay.includes(ch)) throw new Error(`bay is missing "${ch}"`);
    }
  }

  /** A projectile letter is live while at least one matching target remains. */
  isEligible(letter: string): boolean {
    return this.targets.some((t) => t.letter === letter && t.status !== 'eliminated');
  }

  isDecoy(letter: string) { return this.decoys.includes(letter); }

  remaining(): TargetSlot[] { return this.targets.filter((t) => t.status !== 'eliminated'); }

  get complete() { return this.targets.every((t) => t.status === 'eliminated'); }

  /**
   * Move a target to a new status. Elimination is permanent: a letter that has
   * genuinely left the structure never comes back, whatever it bounces off.
   * Returns true only on the transition INTO eliminated.
   */
  setStatus(id: number, status: TargetStatus): boolean {
    const t = this.targets[id];
    if (t.status === 'eliminated') return false;
    t.status = status;
    return status === 'eliminated';
  }

  recordShot(letter: string, valid: boolean) {
    if (valid) { this.validShots++; this.shotLog.push(0); } else this.decoyShots++;
    void letter;
  }

  /** Credit an elimination to the most recent valid shot. */
  creditElimination() {
    if (this.shotLog.length) this.shotLog[this.shotLog.length - 1]++;
  }

  /** 3 stars for one or two shots, then fewer. Decoys never cost stars. */
  stars(): number {
    const n = this.validShots;
    return n <= 2 ? 3 : n <= 4 ? 2 : 1;
  }

  score(): number {
    let s = 0;
    for (const k of this.shotLog) s += k * 1000 * k; // 1, 4, 9 thousand
    return s + Math.max(0, 6 - this.validShots) * 500;
  }
}
