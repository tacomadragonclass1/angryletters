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
import { LETTER_FONT, paintBackdrop, paintSlingshot, paintSprites, glyphTexture } from '../render/paint';

export class BootScene extends Phaser.Scene {
  constructor() { super('boot'); }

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
    paintBackdrop(this);
    paintSlingshot(this);
    paintSprites(this);
    for (const ch of 'abcdefghijklmnopqrstuvwxyz') glyphTexture(this, ch);
    const q = new URLSearchParams(location.search).get('level');
    return q ? Math.max(0, Math.min(LEVELS.length - 1, parseInt(q, 10) - 1)) : null;
  }
}
