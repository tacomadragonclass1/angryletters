import Phaser from 'phaser';
import { W, H } from './config';
import { BootScene } from './scenes/BootScene';
import { MenuScene } from './scenes/MenuScene';
import { PlayScene } from './scenes/PlayScene';

const debug = new URLSearchParams(location.search).has('debug');

new Phaser.Game({
  type: Phaser.WEBGL,
  parent: 'game',
  width: W,
  height: H,
  backgroundColor: '#233a52',
  scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
  input: { activePointers: 2 },
  physics: {
    default: 'matter',
    matter: {
      gravity: { x: 0, y: 1 },
      enableSleeping: true,
      positionIterations: 10,
      velocityIterations: 8,
      autoUpdate: false,
      debug,
    },
  },
  scene: [BootScene, MenuScene, PlayScene],
});
