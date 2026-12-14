/**
 * All sound goes through here.
 *
 * VOICE (letter phonemes and whole words) are the project's real
 * recordings, listed in public/asset-manifest.json. They are never
 * synthesised. Voice clips go through ONE queue, so two letter sounds can never
 * play over each other: a three-letter collapse is heard as /k/ … /a/ … /t/.
 *
 * SFX (wood, stone, glass, rubber band, boing) are synthesised in WebAudio, so
 * no sound-effect files ship and none can be missing.
 *
 * The AudioContext is created suspended and resumed on the first pointer
 * event (browser autoplay rules). `?mute` starts silent for headless tests.
 */
type Manifest = {
  phonemes: Record<string, { file: string }>;
  words: Record<string, { file: string }>;
};

const PREFS_KEY = 'angryletters.audio';
const VOICE_GAP = 0.14; // seconds of silence between queued voice clips

export type Material = 'wood' | 'stone' | 'glass';

export class AudioManager {
  readonly ctx: AudioContext;
  private master: GainNode;
  private sfxBus: GainNode;
  private voiceBus: GainNode;
  private noise: AudioBuffer;
  private manifest: Manifest | null = null;
  private buffers = new Map<string, AudioBuffer>();
  private loading = new Map<string, Promise<AudioBuffer | null>>();
  /** When the voice queue is free again (ctx time). */
  private voiceFree = 0;
  private lastSfx = new Map<string, number>();
  volume = 0.8;
  muted = false;

  constructor() {
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    const comp = this.ctx.createDynamicsCompressor();
    comp.threshold.value = -16; comp.ratio.value = 3.5;
    this.master.connect(comp).connect(this.ctx.destination);
    this.sfxBus = this.ctx.createGain(); this.sfxBus.gain.value = 0.5; this.sfxBus.connect(this.master);
    this.voiceBus = this.ctx.createGain(); this.voiceBus.gain.value = 1.35; this.voiceBus.connect(this.master);
    const n = this.ctx.sampleRate;
    this.noise = this.ctx.createBuffer(1, n, n);
    const d = this.noise.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    try {
      const p = JSON.parse(localStorage.getItem(PREFS_KEY) || '{}');
      if (typeof p.volume === 'number') this.volume = p.volume;
      if (typeof p.muted === 'boolean') this.muted = p.muted;
    } catch { /* private mode: defaults */ }
    if (new URLSearchParams(location.search).has('mute')) this.muted = true;
    this.applyVolume();
    const unlock = () => { if (this.ctx.state !== 'running') void this.ctx.resume(); };
    window.addEventListener('pointerdown', unlock, { capture: true });
    window.addEventListener('keydown', unlock, { capture: true });
  }

  // ---------- settings ----------
  setVolume(v: number) { this.volume = Math.max(0, Math.min(1, v)); if (v > 0) this.muted = false; this.applyVolume(); this.save(); }
  toggleMute() { this.muted = !this.muted; this.applyVolume(); this.save(); return this.muted; }
  private applyVolume() { this.master.gain.setTargetAtTime(this.muted ? 0 : this.volume, this.ctx.currentTime, 0.02); }
  private save() { try { localStorage.setItem(PREFS_KEY, JSON.stringify({ volume: this.volume, muted: this.muted })); } catch { /* ignore */ } }

  // ---------- loading ----------
  async loadManifest(url = 'asset-manifest.json') {
    const res = await fetch(url);
    this.manifest = await res.json();
  }

  hasWord(w: string) { return !!this.manifest?.words[w]; }
  /** Every word that has a recording. */
  wordList(): string[] { return Object.keys(this.manifest?.words ?? {}).sort(); }

  private fileFor(kind: 'phoneme' | 'word', key: string): string | null {
    const m = this.manifest; if (!m) return null;
    const e = kind === 'phoneme' ? m.phonemes[key] : m.words[key];
    return e ? e.file : null;
  }

  private load(file: string): Promise<AudioBuffer | null> {
    const hit = this.loading.get(file);
    if (hit) return hit;
    const p = fetch(file)
      .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(String(r.status)))))
      .then((b) => this.ctx.decodeAudioData(b))
      .then((buf) => { this.buffers.set(file, buf); return buf; })
      .catch((e) => { console.warn('[audio] missing', file, e); return null; });
    this.loading.set(file, p);
    return p;
  }

  /** Preload every phoneme and the given words. */
  async preload(words: string[]) {
    const files: string[] = [];
    for (const ch of 'abcdefghijklmnopqrstuvwxyz') {
      const a = this.fileFor('phoneme', ch); if (a) files.push(a);
    }
    for (const w of words) { const f = this.fileFor('word', w); if (f) files.push(f); }
    await Promise.all(files.map((f) => this.load(f)));
  }

  // ---------- voice (queued, never overlapping) ----------
  /**
   * Queue a recording. `interrupt` clears anything not yet started (used for a
   * bay tap, so a fast tapper hears the letter they just touched, not a backlog).
   * Returns the ctx time at which the clip ends.
   */
  private voice(kind: 'phoneme' | 'word', key: string, opts: { interrupt?: boolean; delay?: number } = {}): number {
    const file = this.fileFor(kind, key);
    const buf = file ? this.buffers.get(file) : undefined;
    const now = this.ctx.currentTime;
    if (opts.interrupt) this.stopVoice();
    if (!buf) return Math.max(now, this.voiceFree);
    const start = Math.max(now + (opts.delay ?? 0), this.voiceFree);
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    src.connect(this.voiceBus);
    src.start(start);
    this.active.push(src);
    src.onended = () => { this.active = this.active.filter((s) => s !== src); };
    // Duck effects under the voice so the letter is always the clearest sound.
    this.sfxBus.gain.setTargetAtTime(0.28, start, 0.03);
    this.sfxBus.gain.setTargetAtTime(0.5, start + buf.duration, 0.12);
    this.voiceFree = start + buf.duration + VOICE_GAP;
    return start + buf.duration;
  }
  private active: AudioBufferSourceNode[] = [];
  stopVoice() {
    for (const s of this.active) { try { s.stop(); } catch { /* already stopped */ } }
    this.active = [];
    this.voiceFree = this.ctx.currentTime;
  }

  phoneme(ch: string, opts?: { interrupt?: boolean; delay?: number }) { return this.voice('phoneme', ch, opts); }
  word(w: string, opts?: { interrupt?: boolean; delay?: number }) { return this.voice('word', w, opts); }
  /** Seconds until the voice queue is empty. */
  voiceBusyFor() { return Math.max(0, this.voiceFree - this.ctx.currentTime); }

  // ---------- synthesised effects ----------
  private gate(name: string, minGap: number) {
    const now = this.ctx.currentTime;
    if (now - (this.lastSfx.get(name) ?? -1) < minGap) return false;
    this.lastSfx.set(name, now);
    return this.ctx.state === 'running' && !this.muted;
  }

  private env(g: GainNode, t: number, peak: number, attack: number, decay: number) {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay);
  }

  private tone(type: OscillatorType, f0: number, f1: number, dur: number, peak: number, when = 0, attack = 0.005) {
    const t = this.ctx.currentTime + when;
    const o = this.ctx.createOscillator(); o.type = type;
    o.frequency.setValueAtTime(f0, t);
    o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    const g = this.ctx.createGain(); this.env(g, t, peak, attack, dur);
    o.connect(g).connect(this.sfxBus); o.start(t); o.stop(t + attack + dur + 0.05);
  }

  private hiss(filter: BiquadFilterType, f0: number, f1: number, q: number, dur: number, peak: number, when = 0, attack = 0.004) {
    const t = this.ctx.currentTime + when;
    const s = this.ctx.createBufferSource(); s.buffer = this.noise;
    s.playbackRate.value = 0.7 + Math.random() * 0.6;
    const f = this.ctx.createBiquadFilter(); f.type = filter; f.Q.value = q;
    f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + dur);
    const g = this.ctx.createGain(); this.env(g, t, peak, attack, dur);
    s.connect(f).connect(g).connect(this.sfxBus); s.start(t, Math.random() * 0.5); s.stop(t + attack + dur + 0.05);
  }

  select() { if (!this.gate('select', 0.05)) return; this.tone('sine', 420, 880, 0.12, 0.35); this.tone('sine', 880, 1320, 0.08, 0.12, 0.04); }
  stretch(amount: number) {
    if (!this.gate('stretch', 0.07)) return;
    this.tone('sawtooth', 90 + amount * 160, 70 + amount * 150, 0.06, 0.05 + amount * 0.05);
  }
  launch() {
    if (!this.gate('launch', 0.1)) return;
    this.tone('triangle', 160, 60, 0.25, 0.5);
    this.hiss('bandpass', 600, 2400, 1.2, 0.35, 0.35, 0, 0.03);
  }
  hit(mat: Material | 'bubble', strength: number) {
    const s = Math.max(0.05, Math.min(1, strength));
    if (!this.gate('hit-' + mat, 0.045)) return;
    if (mat === 'wood') { this.tone('sine', 210 + Math.random() * 40, 120, 0.12, 0.45 * s); this.hiss('lowpass', 2400, 400, 0.7, 0.06, 0.25 * s); }
    else if (mat === 'stone') { this.tone('sine', 95, 55, 0.22, 0.6 * s); this.hiss('lowpass', 900, 200, 0.6, 0.12, 0.35 * s); }
    else if (mat === 'glass') { for (let i = 0; i < 3; i++) this.tone('sine', 2600 + Math.random() * 2200, 2400, 0.18, 0.08 * s, i * 0.012); }
    else { this.tone('sine', 300 + Math.random() * 120, 520, 0.08, 0.2 * s); }
  }
  breakSound(mat: Material) {
    if (!this.gate('break-' + mat, 0.06)) return;
    if (mat === 'wood') {
      this.hiss('bandpass', 1800, 500, 1.4, 0.25, 0.7);
      this.tone('square', 140, 70, 0.1, 0.12);
      for (let i = 0; i < 4; i++) this.hiss('bandpass', 2600, 900, 3, 0.05, 0.3, 0.03 + i * 0.045);
    } else if (mat === 'stone') {
      this.tone('sine', 70, 40, 0.5, 0.8);
      this.hiss('lowpass', 1200, 120, 0.5, 0.5, 0.6);
    } else {
      this.hiss('highpass', 5000, 2500, 0.8, 0.45, 0.5);
      for (let i = 0; i < 9; i++) this.tone('sine', 2200 + Math.random() * 4200, 2000, 0.25 + Math.random() * 0.2, 0.09, i * 0.018);
    }
  }
  boing() {
    if (!this.gate('boing', 0.12)) return;
    const t = this.ctx.currentTime;
    const o = this.ctx.createOscillator(); o.type = 'sine';
    o.frequency.setValueAtTime(260, t);
    o.frequency.exponentialRampToValueAtTime(620, t + 0.08);
    o.frequency.exponentialRampToValueAtTime(240, t + 0.55);
    const lfo = this.ctx.createOscillator(); lfo.frequency.value = 22;
    const lg = this.ctx.createGain(); lg.gain.value = 40; lfo.connect(lg).connect(o.frequency);
    const g = this.ctx.createGain(); this.env(g, t, 0.55, 0.01, 0.55);
    o.connect(g).connect(this.sfxBus); o.start(t); lfo.start(t); o.stop(t + 0.62); lfo.stop(t + 0.62);
  }
  /** A letter bubble hits the ground and breaks: glassy, but brighter than a glass block. */
  bubbleBreak() {
    if (!this.gate('bubbleBreak', 0.05)) return;
    this.hiss('highpass', 6000, 3000, 0.8, 0.3, 0.4);
    for (let i = 0; i < 7; i++) this.tone('sine', 3000 + Math.random() * 3500, 2600, 0.2 + Math.random() * 0.15, 0.1, i * 0.015);
    this.tone('sine', 900, 1800, 0.06, 0.2);
  }
  /** Vowel super power: the bubble bursts into three. */
  split() {
    if (!this.gate('split', 0.2)) return;
    this.tone('sine', 600, 1800, 0.12, 0.3);
    this.tone('triangle', 900, 2400, 0.1, 0.18, 0.05);
    this.hiss('bandpass', 2000, 6000, 2, 0.15, 0.25);
  }
  pop() { if (!this.gate('pop', 0.04)) return; this.tone('sine', 500, 1500, 0.06, 0.35); this.hiss('highpass', 3000, 6000, 1, 0.04, 0.2); }
  fizzle() { if (!this.gate('fizzle', 0.1)) return; this.hiss('bandpass', 1400, 300, 2, 0.4, 0.25); this.tone('sine', 500, 180, 0.3, 0.15); }
  chime(i: number) { this.tone('sine', [523.25, 659.25, 783.99, 1046.5][i % 4], 0, 0, 0); }
  star(i: number) {
    if (this.ctx.state !== 'running' || this.muted) return;
    const f = [659.25, 783.99, 1046.5][i] ?? 1046.5;
    this.tone('triangle', f, f, 0.5, 0.3); this.tone('sine', f * 2, f * 2, 0.35, 0.12, 0.02);
  }
  fanfare() {
    if (this.ctx.state !== 'running' || this.muted) return;
    const notes = [523.25, 659.25, 783.99, 1046.5, 783.99, 1046.5];
    notes.forEach((f, i) => { this.tone('triangle', f, f, 0.28, 0.25, i * 0.11); this.tone('sine', f * 2, f * 2, 0.2, 0.08, i * 0.11); });
  }
  whistle() { if (!this.gate('whistle', 0.3)) return; this.tone('sine', 900, 1500, 0.15, 0.1); this.tone('sine', 1500, 700, 0.25, 0.1, 0.15); }
}

export const audio = new AudioManager();
