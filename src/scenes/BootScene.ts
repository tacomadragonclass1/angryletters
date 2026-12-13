/**
 * Loads fonts and recordings, paints every texture, then shows the menu
 * (or jumps straight into a level with ?level=N).
 */
import Phaser from 'phaser';
import '@fontsource/andika/700.css';
import '@fontsource/fredoka/600.css';
import '@fontsource/fredoka/700.css';
import { W, H, UI } from '../config';
import { audio } from '../audio/AudioManager';
import { LEVELS } from '../data/levels';
import { LETTER_FONT, paintBackdrop, paintGround, paintSlingshot, paintSprites, glyphTexture, setMaterialArt, WORLDS } from '../render/paint';

export class BootScene extends Phaser.Scene {
  constructor() { super('boot'); }

  /**
   * Painted art (public/art). art.json lists the files that exist; every one is
   * optional, and anything missing falls back to procedural art.
   */
  preload() {
    this.load.json('art_index', 'art/art.json');
  }

  private loadArt(): Promise<void> {
    const idx = this.cache.json.get('art_index') as { files?: string[] } | undefined;
    const files = new Set(idx?.files ?? []);
    const want: [string, string][] = [
      ...WORLDS.map((w) => [`art_bg_${w}`, `bg_${w}.jpg`] as [string, string]),
      ['art_wood', 'wood.jpg'], ['art_stone', 'stone.jpg'], ['art_mascot', 'mascot.png'], ['art_sling', 'slingshot.png'],
    ];
    let n = 0;
    for (const [key, f] of want) if (files.has(f)) { this.load.image(key, `art/${f}`); n++; }
    if (files.has('slingshot.json')) { this.load.json('art_sling_meta', 'art/slingshot.json'); n++; }
    if (!n) return Promise.resolve();
    return new Promise((res) => { this.load.once('complete', () => res()); this.load.start(); });
  }

  create() {
    const t = this.add.text(W / 2, H / 2, 'Loading…', { fontFamily: 'sans-serif', fontSize: '42px', color: UI.cream }).setOrigin(0.5);
    void this.load_().then((jump) => {
      t.destroy();
      if (jump !== null) this.scene.start('play', { level: jump });
      else this.scene.start('menu');
    }).catch((e) => { t.setText('Could not load the game.\n' + String(e)); console.error(e); });
  }

  private async load_(): Promise<number | null> {
    await Promise.all([
      document.fonts.load(`700 200px ${LETTER_FONT}`),
      document.fonts.load(`700 60px ${UI.font}`),
      document.fonts.load(`600 30px ${UI.font}`),
    ]);
    await audio.loadManifest();
    await audio.preload(LEVELS.map((l) => l.word));
    await this.loadArt();
    setMaterialArt(this);
    paintBackdrop(this);
    for (const w of WORLDS) paintGround(this, w);
    paintSlingshot(this);
    paintSprites(this);
    for (const ch of 'abcdefghijklmnopqrstuvwxyz') glyphTexture(this, ch);
    const q = new URLSearchParams(location.search).get('level');
    return q ? Math.max(0, Math.min(LEVELS.length - 1, parseInt(q, 10) - 1)) : null;
  }
}
