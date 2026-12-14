/**
 * Title + level picker. Every level is open (a teacher can jump to any word);
 * stars show what's been done on this device.
 */
import Phaser from 'phaser';
import { W, Z, UI, isVowel } from '../config';
import { LEVELS } from '../data/levels';
import { Progress } from '../logic/Progress';
import { BubbleView } from '../render/BubbleView';
import { backdropKey } from '../render/paint';
import { GROUND_Y } from '../config';
import { audio } from '../audio/AudioManager';
import { TeacherWords } from '../logic/TeacherWords';
import { openTeacherMenu } from '../ui/TeacherMenu';

export class MenuScene extends Phaser.Scene {
  private bubbles: BubbleView[] = [];
  private clouds: Phaser.GameObjects.Image[] = [];

  constructor() { super('menu'); }

  create() {
    this.bubbles = [];
    const key = backdropKey(this, 'meadow');
    const bg = this.add.image(0, 0, key).setOrigin(0).setDepth(Z.sky);
    if (key !== 'backdrop') bg.setDisplaySize(1920, 1920 * bg.height / bg.width);
    this.add.image(0, GROUND_Y - 40, 'ground_meadow').setOrigin(0).setDepth(Z.ground);
    this.clouds = key === 'backdrop' ? [0, 1, 2].map((k, i) => this.add.image(300 + i * 640, 120 + (i % 2) * 90, `cloud${k}`).setDepth(Z.clouds)) : [];
    this.add.rectangle(W / 2, 540, W, 1080, 0x1b2440, 0.18).setDepth(Z.hills);

    // Title: "ANGRY" in chunky type, "LETTERS" as bubble letters.
    const angry = this.add.text(W / 2, 120, 'ANGRY', {
      fontFamily: UI.font, fontSize: '120px', fontStyle: '700', color: '#ffcf3f', stroke: '#6b2a1a', strokeThickness: 20,
    }).setOrigin(0.5).setDepth(Z.hud).setAngle(-3);
    angry.setShadow(0, 10, 'rgba(40,20,10,0.35)', 0, true, true);
    const word = 'letters';
    [...word].forEach((ch, i) => {
      const v = new BubbleView(this, Z.hud).setLetter(ch, 62);
      v.x = W / 2 + (i - (word.length - 1) / 2) * 132; v.y = 268;
      this.bubbles.push(v);
      void isVowel;
    });

    // Teacher Menu: a small wooden button top-right, plus a line saying when a word list is on.
    const listNote = this.add.text(W / 2, 368, '', {
      fontFamily: UI.font, fontSize: '30px', fontStyle: '600', color: UI.cream, stroke: '#2b2140', strokeThickness: 8,
    }).setOrigin(0.5).setDepth(Z.hud);
    const showList = () => {
      const n = TeacherWords.get().length;
      listNote.setText(n ? `Teacher word list: ${n} word${n === 1 ? '' : 's'}` : '');
    };
    showList();
    const tb = this.add.container(W - 150, 62).setDepth(Z.hud);
    const tg = this.add.graphics();
    tg.fillStyle(0x2b2140, 0.35).fillRoundedRect(-120, -36 + 6, 240, 72, 22);
    tg.fillStyle(0xe8ab6c, 1).fillRoundedRect(-120, -36, 240, 72, 22);
    tg.lineStyle(5, 0x6b3a1c, 1).strokeRoundedRect(-120, -36, 240, 72, 22);
    tb.add([tg, this.add.text(0, 0, 'Teacher', { fontFamily: UI.font, fontSize: '36px', fontStyle: '700', color: '#4a2410' }).setOrigin(0.5)]);
    tb.setSize(240, 72).setInteractive({ useHandCursor: true });
    tb.on('pointerdown', () => {
      audio.select();
      this.input.enabled = false;
      openTeacherMenu(() => { this.input.enabled = true; showList(); });
    });

    // Level cards: 6 × 2 wooden signs.
    const cols = 6, cw = 250, ch = 230, gx = 28, gy = 30;
    const x0 = W / 2 - ((cols - 1) * (cw + gx)) / 2, y0 = 520;
    LEVELS.forEach((lv, i) => {
      const x = x0 + (i % cols) * (cw + gx), y = y0 + Math.floor(i / cols) * (ch + gy);
      const c = this.add.container(x, y).setDepth(Z.hud);
      const g = this.add.graphics();
      g.fillStyle(0x2b2140, 0.35).fillRoundedRect(-cw / 2, -ch / 2 + 10, cw, ch, 30);
      g.fillStyle(0xd99355, 1).fillRoundedRect(-cw / 2, -ch / 2, cw, ch, 30);
      g.fillStyle(0xe8ab6c, 1).fillRoundedRect(-cw / 2 + 10, -ch / 2 + 10, cw - 20, ch - 20, 22);
      for (let k = 0; k < 5; k++) { g.lineStyle(2, 0x9a5a2c, 0.25); g.lineBetween(-cw / 2 + 18, -ch / 2 + 40 + k * 38, cw / 2 - 18, -ch / 2 + 44 + k * 38); }
      g.lineStyle(6, 0x6b3a1c, 1).strokeRoundedRect(-cw / 2, -ch / 2, cw, ch, 30);
      const num = this.add.text(0, -40, String(i + 1), { fontFamily: UI.font, fontSize: '92px', fontStyle: '700', color: '#fff8ea', stroke: '#6b3a1c', strokeThickness: 12 }).setOrigin(0.5);
      const name = this.add.text(0, 40, lv.name, { fontFamily: UI.font, fontSize: '28px', fontStyle: '600', color: '#4a2410' }).setOrigin(0.5);
      c.add([g, num, name]);
      const got = Progress.stars(lv.id);
      for (let s = 0; s < 3; s++) c.add(this.add.image((s - 1) * 52, 86, s < got ? 'star' : 'starEmpty').setScale(0.34));
      c.setSize(cw, ch).setInteractive({ useHandCursor: true });
      c.on('pointerdown', () => {
        audio.select();
        this.tweens.add({ targets: c, scale: 0.92, duration: 80, yoyo: true, onComplete: () => this.scene.start('play', { level: i }) });
      });
      c.setScale(0);
      this.tweens.add({ targets: c, scale: 1, duration: 380, delay: 200 + i * 45, ease: 'Back.easeOut' });
    });
  }

  update(time: number, delta: number) {
    const t = time / 1000, dt = delta / 1000;
    this.bubbles.forEach((v, i) => { v.oy = Math.sin(t * 1.6 + i * 0.7) * 10; v.update(t, dt); });
    for (const c of this.clouds) { c.x += dt * 10; if (c.x > W + 260) c.x = -260; }
  }
}
