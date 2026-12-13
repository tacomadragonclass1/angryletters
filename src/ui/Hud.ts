/**
 * Heads-up display: the word being knocked down (top centre), big round
 * buttons (home, restart, sound) and a volume slider. Few words, big targets.
 */
import Phaser from 'phaser';
import { W, Z, UI, isVowel } from '../config';
import { glyphTexture } from '../render/paint';
import { audio } from '../audio/AudioManager';

const SLOT = 104;

function roundButton(scene: Phaser.Scene, x: number, y: number, draw: (g: Phaser.GameObjects.Graphics) => void, onTap: () => void) {
  const c = scene.add.container(x, y).setDepth(Z.hud);
  const g = scene.add.graphics();
  g.fillStyle(0x2b2140, 0.25).fillCircle(0, 6, 44);
  g.fillStyle(0xfff3dc, 1).fillCircle(0, 0, 42);
  g.lineStyle(5, 0x8a5a33, 1).strokeCircle(0, 0, 42);
  g.fillStyle(0xffffff, 0.6).fillEllipse(-10, -20, 40, 16);
  const icon = scene.add.graphics();
  draw(icon);
  c.add([g, icon]);
  c.setSize(100, 100).setInteractive({ useHandCursor: true });
  c.on('pointerdown', (_p: Phaser.Input.Pointer, _x: number, _y: number, ev: Phaser.Types.Input.EventData) => {
    ev.stopPropagation();
    scene.tweens.add({ targets: c, scale: 0.88, duration: 70, yoyo: true });
    onTap();
  });
  return { c, icon };
}

export class Hud {
  private slots: { bg: Phaser.GameObjects.Graphics; ghost: Phaser.GameObjects.Image; fill: Phaser.GameObjects.Image; x: number; y: number }[] = [];
  private label: Phaser.GameObjects.Text;
  private muteIcon!: Phaser.GameObjects.Graphics;
  private sliderKnob!: Phaser.GameObjects.Arc;
  private sliderX0 = 0;
  private sliderW = 170;
  readonly wordY = 78;

  constructor(private scene: Phaser.Scene, handlers: { home: () => void; restart: () => void }) {
    roundButton(scene, 70, 70, (g) => {
      // house
      g.fillStyle(0x8a5a33, 1);
      g.fillTriangle(-24, -2, 0, -24, 24, -2);
      g.fillRect(-16, -4, 32, 24);
      g.fillStyle(0xfff3dc, 1).fillRect(-6, 6, 12, 14);
    }, handlers.home);
    roundButton(scene, 176, 70, (g) => {
      // circular arrow
      g.lineStyle(7, 0x8a5a33, 1);
      g.beginPath(); g.arc(0, 0, 18, Phaser.Math.DegToRad(-60), Phaser.Math.DegToRad(230)); g.strokePath();
      g.fillStyle(0x8a5a33, 1).fillTriangle(6, -30, 18, -10, 24, -30);
    }, handlers.restart);
    this.label = scene.add.text(232, 70, '', { fontFamily: UI.font, fontSize: '30px', fontStyle: '600', color: UI.cream, stroke: UI.ink, strokeThickness: 7 })
      .setOrigin(0, 0.5).setDepth(Z.hud);

    const m = roundButton(scene, W - 70, 70, () => {}, () => { audio.toggleMute(); this.drawMute(); });
    this.muteIcon = m.icon;
    this.drawMute();
    // Volume slider.
    this.sliderX0 = W - 140 - this.sliderW;
    const track = scene.add.graphics().setDepth(Z.hud);
    track.fillStyle(0x2b2140, 0.35).fillRoundedRect(this.sliderX0 - 4, 62, this.sliderW + 8, 20, 10);
    track.fillStyle(0xfff3dc, 1).fillRoundedRect(this.sliderX0, 66, this.sliderW, 12, 6);
    this.sliderKnob = scene.add.circle(this.sliderX0 + audio.volume * this.sliderW, 72, 20, 0xffc93c).setStrokeStyle(5, 0x8a5a33).setDepth(Z.hud + 1);
    const zone = scene.add.zone(this.sliderX0 + this.sliderW / 2, 72, this.sliderW + 60, 80).setInteractive({ useHandCursor: true }).setDepth(Z.hud + 2);
    const setFrom = (p: Phaser.Input.Pointer) => {
      const v = Phaser.Math.Clamp((p.worldX - this.sliderX0) / this.sliderW, 0, 1);
      audio.setVolume(v); this.sliderKnob.x = this.sliderX0 + v * this.sliderW; this.drawMute();
    };
    zone.on('pointerdown', (p: Phaser.Input.Pointer, _x: number, _y: number, ev: Phaser.Types.Input.EventData) => { ev.stopPropagation(); setFrom(p); audio.select(); });
    zone.on('pointermove', (p: Phaser.Input.Pointer) => { if (p.isDown) setFrom(p); });
  }

  private drawMute() {
    const g = this.muteIcon; g.clear();
    g.fillStyle(0x8a5a33, 1);
    g.fillRect(-22, -9, 12, 18);
    g.fillTriangle(-12, -9, 6, -24, 6, 24); g.fillTriangle(-12, 9, 6, 24, 6, -24);
    if (audio.muted || audio.volume === 0) {
      g.lineStyle(6, 0xd2453b, 1); g.lineBetween(12, -12, 30, 12); g.lineBetween(30, -12, 12, 12);
    } else {
      g.lineStyle(5, 0x8a5a33, 1);
      g.beginPath(); g.arc(8, 0, 14, -0.8, 0.8); g.strokePath();
      g.beginPath(); g.arc(8, 0, 24, -0.8, 0.8); g.strokePath();
    }
  }

  setLevel(n: number, name: string) { this.label.setText(`${n}  ${name}`); }

  /** Lay out empty slots for a word: faint ghost letters. */
  setWord(word: string) {
    for (const s of this.slots) { s.bg.destroy(); s.ghost.destroy(); s.fill.destroy(); }
    this.slots = [];
    const x0 = W / 2 - ((word.length - 1) * SLOT) / 2;
    [...word].forEach((ch, i) => {
      const x = x0 + i * SLOT, y = this.wordY;
      const bg = this.scene.add.graphics().setDepth(Z.hud);
      bg.fillStyle(0x2b2140, 0.28).fillRoundedRect(x - 46, y - 46 + 6, 92, 92, 22);
      bg.fillStyle(0xfff8ea, 0.88).fillRoundedRect(x - 46, y - 46, 92, 92, 22);
      bg.lineStyle(4, isVowel(ch) ? 0xd2453b : 0x3b7fd6, 0.9).strokeRoundedRect(x - 46, y - 46, 92, 92, 22);
      const ghost = this.scene.add.image(x, y, glyphTexture(this.scene, ch)).setScale(0.4).setAlpha(0.18).setTint(0x2b2140).setDepth(Z.hud + 1);
      const fill = this.scene.add.image(x, y, glyphTexture(this.scene, ch)).setScale(0.4).setDepth(Z.hud + 2).setVisible(false);
      this.slots.push({ bg, ghost, fill, x, y });
    });
  }

  slotPos(i: number) { return { x: this.slots[i].x, y: this.slots[i].y }; }

  /** A letter arrived in its slot. */
  fillSlot(i: number) {
    const s = this.slots[i];
    s.fill.setVisible(true).setScale(0.15);
    s.fill.setTint(isVowel(this.wordLetter(i)) ? 0xffd2d2 : 0xd6e8ff);
    this.scene.tweens.add({ targets: s.fill, scale: 0.4, duration: 380, ease: 'Back.easeOut', onComplete: () => s.fill.clearTint() });
    s.ghost.setVisible(false);
    s.bg.clear();
    s.bg.fillStyle(0x2b2140, 0.28).fillRoundedRect(s.x - 46, s.y - 40, 92, 92, 22);
    const col = isVowel(this.wordLetter(i)) ? 0xe2564c : 0x4a8fe6;
    s.bg.fillStyle(col, 1).fillRoundedRect(s.x - 46, s.y - 46, 92, 92, 22);
    s.bg.fillStyle(0xffffff, 0.25).fillRoundedRect(s.x - 40, s.y - 42, 80, 30, 14);
    s.bg.lineStyle(4, 0xffffff, 0.9).strokeRoundedRect(s.x - 46, s.y - 46, 92, 92, 22);
  }
  private wordLetter(i: number) { return this.slots[i].ghost.texture.key.slice(-1); }

  /** For the end card: the slot images, so they can fly to centre stage. */
  slotObjects() { return this.slots; }
}
