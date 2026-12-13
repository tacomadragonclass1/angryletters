/**
 * Procedural painting of the world: wood, stone, glass, the backdrop, the
 * slingshot and the letter glyphs. Everything is drawn once into canvases and
 * registered as Phaser textures, keyed by material + size, so each block is
 * painted at its real size (no stretched grain) and nothing is downloaded.
 *
 * Style: soft cartoon illustration. Warm key light from the upper left, a
 * dark warm outline on every solid, one rim highlight, no pure black.
 */
import Phaser from 'phaser';
import { W, H, GROUND_Y } from '../config';

export const LETTER_FONT = 'Andika';
export const UI_FONT = 'Fredoka';

// Seeded RNG so a block of a given size always looks the same.
function rng(seed: number) {
  let s = seed >>> 0 || 1;
  return () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return ((s >>> 0) % 100000) / 100000; };
}
function hashStr(str: string) { let h = 2166136261; for (const c of str) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; }

function canvas(w: number, h: number) {
  const c = document.createElement('canvas');
  c.width = Math.ceil(w); c.height = Math.ceil(h);
  return { c, g: c.getContext('2d')! };
}

function roundRect(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  r = Math.min(r, w / 2, h / 2);
  g.beginPath();
  g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
}

function add(scene: Phaser.Scene, key: string, c: HTMLCanvasElement) {
  if (scene.textures.exists(key)) scene.textures.remove(key);
  scene.textures.addCanvas(key, c);
}

// ------------------------------------------------------------------ painted material art

/** Hand-painted material swatches (Krea 2 renders, public/art). Optional: without them blocks are fully procedural. */
const matArt: { wood?: CanvasImageSource & { width: number; height: number }; stone?: CanvasImageSource & { width: number; height: number } } = {};
export function setMaterialArt(scene: Phaser.Scene) {
  for (const k of ['wood', 'stone'] as const) {
    if (scene.textures.exists(`art_${k}`)) matArt[k] = scene.textures.get(`art_${k}`).getSourceImage() as HTMLImageElement;
  }
}

/** Fill the current clip with a region of a painted swatch, at `scale` (smaller = finer grain). */
function swatch(g: CanvasRenderingContext2D, img: NonNullable<typeof matArt.wood>, w: number, h: number, R: () => number, scale: number, alpha = 1) {
  const sw = Math.min(img.width, w / scale), sh = Math.min(img.height, h / scale);
  const sx = R() * Math.max(0, img.width - sw), sy = R() * Math.max(0, img.height - sh);
  g.save(); g.globalAlpha = alpha;
  g.drawImage(img, sx, sy, sw, sh, 0, 0, w, h);
  g.restore();
}

// ------------------------------------------------------------------ wood

/** A plank painted with its long axis horizontal, 'len' × 'th'. */
function plank(g: CanvasRenderingContext2D, len: number, th: number, R: () => number, cracked: boolean) {
  const pad = 2;
  roundRect(g, pad, pad, len - pad * 2, th - pad * 2, Math.min(9, th / 3));
  g.save(); g.clip();
  const grad = g.createLinearGradient(0, 0, 0, th);
  grad.addColorStop(0, '#e7a865'); grad.addColorStop(0.45, '#c98446'); grad.addColorStop(1, '#a25f2e');
  g.fillStyle = grad; g.fillRect(0, 0, len, th);
  const painted = !!matArt.wood;
  if (painted) {
    swatch(g, matArt.wood!, len, th, R, 0.55);
    // Re-light the swatch so every plank reads as a rounded solid: warm top, deep bottom.
    const form = g.createLinearGradient(0, 0, 0, th);
    form.addColorStop(0, 'rgba(255,220,160,0.25)'); form.addColorStop(0.5, 'rgba(255,220,160,0)'); form.addColorStop(1, 'rgba(70,30,8,0.35)');
    g.fillStyle = form; g.fillRect(0, 0, len, th);
  }
  // Grain: long wavy strokes with varying weight.
  const lines = painted ? 0 : Math.max(3, Math.round(th / 5));
  for (let i = 0; i < lines; i++) {
    const y0 = (i + 0.5 + (R() - 0.5) * 0.6) * (th / lines);
    const f = 0.006 + R() * 0.01, ph = R() * 6, amp = 1 + R() * 2.2;
    g.beginPath();
    for (let x = 0; x <= len; x += 6) {
      const y = y0 + Math.sin(x * f + ph) * amp + Math.sin(x * f * 3.1 + ph * 2) * amp * 0.35;
      x === 0 ? g.moveTo(x, y) : g.lineTo(x, y);
    }
    g.strokeStyle = `rgba(110, 52, 18, ${0.16 + R() * 0.22})`;
    g.lineWidth = 0.8 + R() * 1.8; g.stroke();
  }
  // Knots.
  const knots = !painted && len > 110 ? 1 + (R() > 0.6 ? 1 : 0) : 0;
  for (let k = 0; k < knots; k++) {
    const kx = len * (0.2 + R() * 0.6), ky = th * (0.35 + R() * 0.3), kr = Math.min(th * 0.28, 9);
    for (let ring = 3; ring >= 1; ring--) {
      g.beginPath(); g.ellipse(kx, ky, kr * ring * 0.9 + 3, kr * ring * 0.42, 0, 0, Math.PI * 2);
      g.strokeStyle = `rgba(105, 50, 18, ${0.18 + ring * 0.05})`; g.lineWidth = 1.2; g.stroke();
    }
    g.beginPath(); g.ellipse(kx, ky, kr * 0.6, kr * 0.35, 0, 0, Math.PI * 2);
    g.fillStyle = 'rgba(95, 44, 15, 0.55)'; g.fill();
  }
  // Light along the top, shade along the bottom.
  g.fillStyle = 'rgba(255, 228, 175, 0.55)'; g.fillRect(0, pad, len, Math.max(2, th * 0.09));
  g.fillStyle = 'rgba(70, 30, 8, 0.28)'; g.fillRect(0, th - pad - Math.max(3, th * 0.14), len, Math.max(3, th * 0.14));
  if (cracked) crackLines(g, len, th, R, 'rgba(60, 25, 5, 0.85)', 'rgba(255, 210, 150, 0.5)');
  g.restore();
  // Nails near the ends.
  if (len >= 140 && th >= 18) {
    for (const nx of [12, len - 12]) {
      g.beginPath(); g.arc(nx, th / 2, 2.6, 0, Math.PI * 2); g.fillStyle = '#5b5f66'; g.fill();
      g.beginPath(); g.arc(nx - 0.8, th / 2 - 0.8, 1, 0, Math.PI * 2); g.fillStyle = '#c9ced6'; g.fill();
    }
  }
  roundRect(g, pad, pad, len - pad * 2, th - pad * 2, Math.min(9, th / 3));
  g.strokeStyle = '#5a2e12'; g.lineWidth = 3; g.stroke();
}

function crate(g: CanvasRenderingContext2D, w: number, h: number, R: () => number, cracked: boolean) {
  const b = Math.max(10, Math.min(w, h) * 0.16);
  // Back panel: vertical boards, darker.
  roundRect(g, 2, 2, w - 4, h - 4, 7); g.save(); g.clip();
  const grad = g.createLinearGradient(0, 0, w, h);
  grad.addColorStop(0, '#b8743d'); grad.addColorStop(1, '#8c4f25');
  g.fillStyle = grad; g.fillRect(0, 0, w, h);
  if (matArt.wood) {
    // Vertical boards: draw the swatch rotated, then darken (it's the inside of the crate).
    g.save(); g.translate(w, 0); g.rotate(Math.PI / 2);
    swatch(g, matArt.wood, h, w, R, 0.55);
    g.restore();
    g.fillStyle = 'rgba(60,25,5,0.35)'; g.fillRect(0, 0, w, h);
  }
  const boards = Math.max(2, Math.round(w / 28));
  for (let i = 1; i < boards; i++) {
    const x = (i * w) / boards;
    g.fillStyle = 'rgba(60, 25, 5, 0.35)'; g.fillRect(x - 1.5, 0, 3, h);
  }
  for (let i = 0; i < boards * 3; i++) {
    const x = R() * w; g.strokeStyle = `rgba(90,40,10,${0.12 + R() * 0.15})`; g.lineWidth = 1;
    g.beginPath(); g.moveTo(x, 0); g.bezierCurveTo(x + 3, h * 0.3, x - 3, h * 0.7, x + 1, h); g.stroke();
  }
  g.restore();
  // Diagonal brace.
  g.save(); roundRect(g, b, b, w - 2 * b, h - 2 * b, 2); g.clip();
  g.translate(w / 2, h / 2); g.rotate(Math.atan2(h - 2 * b, w - 2 * b));
  const dl = Math.hypot(w, h);
  const { c: pc, g: pg } = canvas(dl, b * 0.95);
  plank(pg, dl, b * 0.95, R, false);
  g.drawImage(pc, -dl / 2, -b * 0.475);
  g.restore();
  // Frame: four planks.
  const frame = (x: number, y: number, len: number, th: number, vertical: boolean) => {
    const { c: fc, g: fg } = canvas(len, th);
    plank(fg, len, th, R, false);
    g.save(); g.translate(x, y);
    if (vertical) { g.translate(th, 0); g.rotate(Math.PI / 2); }
    g.drawImage(fc, 0, 0); g.restore();
  };
  frame(0, 0, w, b, false); frame(0, h - b, w, b, false);
  frame(0, b - 2, h - 2 * b + 4, b, true); frame(w - b, b - 2, h - 2 * b + 4, b, true);
  if (cracked) { g.save(); roundRect(g, 2, 2, w - 4, h - 4, 7); g.clip(); crackLines(g, w, h, R, 'rgba(50,20,4,0.9)', 'rgba(255,210,150,0.45)'); g.restore(); }
}

// ------------------------------------------------------------------ stone

function stone(g: CanvasRenderingContext2D, w: number, h: number, R: () => number, cracked: boolean) {
  // Chipped outline: walk the rectangle with small jitter, chamfer the corners.
  const pts: [number, number][] = [];
  const ch = Math.min(10, w * 0.12, h * 0.12), m = 3;
  const edge = (x0: number, y0: number, x1: number, y1: number) => {
    const n = Math.max(2, Math.round(Math.hypot(x1 - x0, y1 - y0) / 22));
    for (let i = 0; i < n; i++) {
      const t = i / n;
      const j = i === 0 ? 0 : (R() - 0.5) * 3.2;
      const nx = -(y1 - y0), ny = x1 - x0, L = Math.hypot(nx, ny);
      pts.push([x0 + (x1 - x0) * t + (nx / L) * j, y0 + (y1 - y0) * t + (ny / L) * j]);
    }
  };
  edge(m + ch, m, w - m - ch, m); edge(w - m, m + ch, w - m, h - m - ch);
  edge(w - m - ch, h - m, m + ch, h - m); edge(m, h - m - ch, m, m + ch);
  const path = () => { g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); };
  path(); g.save(); g.clip();
  const grad = g.createLinearGradient(0, 0, w * 0.4, h);
  grad.addColorStop(0, '#c3c9d1'); grad.addColorStop(0.5, '#9aa2ad'); grad.addColorStop(1, '#78808c');
  g.fillStyle = grad; g.fillRect(0, 0, w, h);
  if (matArt.stone) {
    swatch(g, matArt.stone, w, h, R, 0.7, 0.92);
    const form = g.createLinearGradient(0, 0, w * 0.4, h);
    form.addColorStop(0, 'rgba(255,255,255,0.18)'); form.addColorStop(1, 'rgba(20,28,40,0.28)');
    g.fillStyle = form; g.fillRect(0, 0, w, h);
  }
  // Mottling.
  for (let i = 0; i < (matArt.stone ? 0 : (w * h) / 140); i++) {
    const x = R() * w, y = R() * h, r = 2 + R() * 9;
    g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2);
    g.fillStyle = R() > 0.5 ? `rgba(255,255,255,${0.04 + R() * 0.06})` : `rgba(40,48,60,${0.04 + R() * 0.07})`;
    g.fill();
  }
  // Masonry seams on big stones.
  if (w >= 110 || h >= 110) {
    const rows = Math.max(1, Math.round(h / 52)), rh = h / rows;
    g.strokeStyle = 'rgba(55, 62, 74, 0.55)'; g.lineWidth = 2.5;
    for (let r = 1; r < rows; r++) { g.beginPath(); g.moveTo(0, r * rh); g.lineTo(w, r * rh + (R() - 0.5) * 3); g.stroke(); }
    for (let r = 0; r < rows; r++) {
      const cols = Math.max(1, Math.round(w / 70)); const off = r % 2 ? 0.5 : 0;
      for (let c = 1; c <= cols; c++) {
        const x = ((c - off) * w) / cols; if (x <= 6 || x >= w - 6) continue;
        g.beginPath(); g.moveTo(x, r * rh); g.lineTo(x + (R() - 0.5) * 4, (r + 1) * rh); g.stroke();
      }
    }
  }
  // Bevel: light top-left, dark bottom-right.
  g.lineWidth = 6; g.strokeStyle = 'rgba(255,255,255,0.28)';
  g.beginPath(); g.moveTo(4, h - 8); g.lineTo(4, 4); g.lineTo(w - 8, 4); g.stroke();
  g.strokeStyle = 'rgba(30,36,48,0.3)';
  g.beginPath(); g.moveTo(w - 4, 8); g.lineTo(w - 4, h - 4); g.lineTo(8, h - 4); g.stroke();
  // Moss on the top edge.
  if (w > 50) {
    for (let x = 6; x < w - 6; x += 7 + R() * 14) {
      if (R() > 0.55) continue;
      const r = 3 + R() * 6;
      g.beginPath(); g.arc(x, 4 + r * 0.3, r, 0, Math.PI * 2);
      g.fillStyle = R() > 0.5 ? '#79b64f' : '#5f9c3f'; g.fill();
      g.beginPath(); g.arc(x - r * 0.3, 3 + r * 0.1, r * 0.45, 0, Math.PI * 2);
      g.fillStyle = 'rgba(200,240,150,0.6)'; g.fill();
    }
  }
  if (cracked) crackLines(g, w, h, R, 'rgba(35,40,50,0.9)', 'rgba(255,255,255,0.35)');
  g.restore();
  path(); g.strokeStyle = '#464d5a'; g.lineWidth = 3; g.lineJoin = 'round'; g.stroke();
}

// ------------------------------------------------------------------ glass

function glass(g: CanvasRenderingContext2D, w: number, h: number, R: () => number, cracked: boolean) {
  roundRect(g, 2, 2, w - 4, h - 4, 5);
  const grad = g.createLinearGradient(0, 0, w, h);
  grad.addColorStop(0, 'rgba(210, 242, 255, 0.62)'); grad.addColorStop(0.5, 'rgba(160, 218, 248, 0.42)');
  grad.addColorStop(1, 'rgba(120, 190, 235, 0.58)');
  g.fillStyle = grad; g.fill();
  g.save(); g.clip();
  // Diagonal glints.
  const n = Math.max(1, Math.round(Math.max(w, h) / 70));
  for (let i = 0; i < n; i++) {
    const x = ((i + 0.3 + R() * 0.4) / n) * (w + h) - h;
    g.beginPath(); g.moveTo(x, h); g.lineTo(x + h * 0.9, 0); g.lineTo(x + h * 0.9 + 10, 0); g.lineTo(x + 10, h); g.closePath();
    g.fillStyle = 'rgba(255,255,255,0.32)'; g.fill();
    g.beginPath(); g.moveTo(x + 16, h); g.lineTo(x + 16 + h * 0.9, 0); g.lineTo(x + 19 + h * 0.9, 0); g.lineTo(x + 19, h); g.closePath();
    g.fillStyle = 'rgba(255,255,255,0.22)'; g.fill();
  }
  if (cracked) crackLines(g, w, h, R, 'rgba(255,255,255,0.95)', 'rgba(60,120,170,0.5)', 1.6);
  g.restore();
  roundRect(g, 5, 5, w - 10, h - 10, 3); g.strokeStyle = 'rgba(255,255,255,0.75)'; g.lineWidth = 1.6; g.stroke();
  roundRect(g, 2, 2, w - 4, h - 4, 5); g.strokeStyle = 'rgba(52, 118, 165, 0.95)'; g.lineWidth = 2.6; g.stroke();
}

function crackLines(g: CanvasRenderingContext2D, w: number, h: number, R: () => number, dark: string, light: string, width = 2.2) {
  const cx = w * (0.3 + R() * 0.4), cy = h * (0.3 + R() * 0.4);
  const arms = 4 + Math.floor(R() * 3);
  for (let a = 0; a < arms; a++) {
    let ang = (a / arms) * Math.PI * 2 + R() * 0.6, x = cx, y = cy;
    const seg: [number, number][] = [[x, y]];
    const len = Math.max(w, h) * (0.25 + R() * 0.35);
    for (let d = 0; d < len; d += 9) { ang += (R() - 0.5) * 0.9; x += Math.cos(ang) * 9; y += Math.sin(ang) * 9; seg.push([x, y]); }
    for (const [col, off, lw] of [[light, 1.2, width * 0.8], [dark, 0, width]] as const) {
      g.beginPath(); seg.forEach(([px, py], i) => (i ? g.lineTo(px + off, py + off) : g.moveTo(px + off, py + off)));
      g.strokeStyle = col; g.lineWidth = lw; g.lineJoin = 'round'; g.stroke();
    }
  }
}

export type MaterialName = 'wood' | 'stone' | 'glass';

/** Texture key for a block; paints it on first use. */
export function blockTexture(scene: Phaser.Scene, mat: MaterialName, w: number, h: number, cracked = false): string {
  const key = `blk_${mat}_${w}x${h}${cracked ? '_c' : ''}`;
  if (scene.textures.exists(key)) return key;
  const R = rng(hashStr(`${mat}${w}${h}`) + (cracked ? 7 : 0));
  const { c, g } = canvas(w, h);
  if (mat === 'wood') {
    const isCrate = Math.min(w, h) >= 56 && Math.max(w, h) / Math.min(w, h) < 1.7;
    if (isCrate) crate(g, w, h, R, cracked);
    else if (w >= h) plank(g, w, h, R, cracked);
    else {
      const { c: pc, g: pg } = canvas(h, w);
      plank(pg, h, w, R, cracked);
      g.translate(w, 0); g.rotate(Math.PI / 2); g.drawImage(pc, 0, 0);
    }
  } else if (mat === 'stone') stone(g, w, h, R, cracked);
  else glass(g, w, h, R, cracked);
  add(scene, key, c);
  return key;
}

/** Triangle / wedge stone (fulcrums). Points are local, origin at centroid. */
export function wedgeTexture(scene: Phaser.Scene, w: number, h: number, top: number): string {
  const key = `wedge_${w}x${h}_${top}`;
  if (scene.textures.exists(key)) return key;
  const R = rng(hashStr(key));
  const { c, g } = canvas(w + 6, h + 6);
  g.translate(3, 3);
  g.beginPath(); g.moveTo(0, h); g.lineTo(w / 2 - top / 2, 0); g.lineTo(w / 2 + top / 2, 0); g.lineTo(w, h); g.closePath();
  g.save(); g.clip();
  const { c: sc } = (() => { const t = canvas(w, h); stone(t.g, w, h, R, false); return t; })();
  g.drawImage(sc, 0, 0); g.restore();
  g.beginPath(); g.moveTo(0, h); g.lineTo(w / 2 - top / 2, 0); g.lineTo(w / 2 + top / 2, 0); g.lineTo(w, h); g.closePath();
  g.strokeStyle = '#464d5a'; g.lineWidth = 3; g.lineJoin = 'round'; g.stroke();
  add(scene, key, c);
  return key;
}

// ------------------------------------------------------------------ glyphs

/** White Andika letter, dark keyline, soft shadow (same recipe as Space Battle's TextTex). */
export function glyphTexture(scene: Phaser.Scene, ch: string): string {
  const key = `glyph_${ch}`;
  if (scene.textures.exists(key)) return key;
  const S = 256;
  const { c, g } = canvas(S, S);
  const size = S * 0.74;
  g.font = `700 ${size}px ${LETTER_FONT}`;
  g.textAlign = 'center'; g.textBaseline = 'alphabetic';
  // Centre on the x-height band so g/p and d/t share a visual centre.
  const xh = g.measureText('x').actualBoundingBoxAscent;
  const y = S / 2 + xh / 2;
  g.lineJoin = 'round';
  g.shadowColor = 'rgba(10, 20, 45, 0.55)'; g.shadowBlur = size * 0.08; g.shadowOffsetY = size * 0.03;
  g.strokeStyle = '#13213f'; g.lineWidth = size * 0.14; g.strokeText(ch, S / 2, y);
  g.shadowColor = 'transparent';
  g.fillStyle = '#ffffff'; g.fillText(ch, S / 2, y);
  add(scene, key, c);
  return key;
}

// ------------------------------------------------------------------ small sprites

export function paintSprites(scene: Phaser.Scene) {
  // Soft round puff (dust, smoke, glows).
  {
    const { c, g } = canvas(128, 128);
    const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.45, 'rgba(255,255,255,0.55)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 128, 128); add(scene, 'puff', c);
  }
  // Contact shadow ellipse.
  {
    const { c, g } = canvas(128, 40);
    const gr = g.createRadialGradient(64, 20, 0, 64, 20, 64);
    gr.addColorStop(0, 'rgba(30,40,20,0.45)'); gr.addColorStop(1, 'rgba(30,40,20,0)');
    g.setTransform(1, 0, 0, 0.3125, 0, 0); g.fillStyle = gr; g.fillRect(0, 0, 128, 128); add(scene, 'shadow', c);
  }
  // Splinter.
  {
    const { c, g } = canvas(26, 8);
    roundRect(g, 1, 1, 24, 6, 3); g.fillStyle = '#c98446'; g.fill(); g.strokeStyle = '#5a2e12'; g.lineWidth = 1.5; g.stroke();
    add(scene, 'splinter', c);
  }
  // Glass shard.
  {
    const { c, g } = canvas(24, 24);
    g.beginPath(); g.moveTo(2, 22); g.lineTo(12, 2); g.lineTo(22, 16); g.closePath();
    g.fillStyle = 'rgba(200,240,255,0.8)'; g.fill(); g.strokeStyle = 'rgba(60,130,180,0.9)'; g.lineWidth = 1.5; g.stroke();
    add(scene, 'shard', c);
  }
  // Stone chunk.
  {
    const { c, g } = canvas(22, 22);
    g.beginPath(); g.moveTo(3, 8); g.lineTo(10, 2); g.lineTo(19, 6); g.lineTo(20, 16); g.lineTo(9, 20); g.lineTo(2, 15); g.closePath();
    g.fillStyle = '#9aa2ad'; g.fill(); g.strokeStyle = '#464d5a'; g.lineWidth = 2; g.stroke(); add(scene, 'chunk', c);
  }
  // Sparkle star.
  {
    const { c, g } = canvas(48, 48);
    g.translate(24, 24); g.beginPath();
    for (let i = 0; i < 8; i++) { const r = i % 2 ? 6 : 22; const a = (i / 8) * Math.PI * 2; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
    g.closePath(); g.fillStyle = '#ffffff'; g.fill(); add(scene, 'sparkle', c);
  }
  // Confetti.
  { const { c, g } = canvas(14, 8); g.fillStyle = '#fff'; roundRect(g, 0, 0, 14, 8, 2); g.fill(); add(scene, 'confetti', c); }
  // Big rating star.
  {
    const { c, g } = canvas(140, 140);
    g.translate(70, 72); g.beginPath();
    for (let i = 0; i < 10; i++) { const r = i % 2 ? 27 : 62; const a = -Math.PI / 2 + (i / 10) * Math.PI * 2; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
    g.closePath(); g.lineJoin = 'round';
    const gr = g.createLinearGradient(0, -60, 0, 60); gr.addColorStop(0, '#fff1a1'); gr.addColorStop(0.5, '#ffd23c'); gr.addColorStop(1, '#f39a12');
    g.fillStyle = gr; g.fill(); g.strokeStyle = '#a85a07'; g.lineWidth = 6; g.stroke();
    add(scene, 'star', c);
    const e = canvas(140, 140); e.g.translate(70, 72); e.g.beginPath();
    for (let i = 0; i < 10; i++) { const r = i % 2 ? 27 : 62; const a = -Math.PI / 2 + (i / 10) * Math.PI * 2; e.g.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
    e.g.closePath(); e.g.lineJoin = 'round'; e.g.fillStyle = 'rgba(40,60,90,0.35)'; e.g.fill(); e.g.strokeStyle = 'rgba(255,255,255,0.5)'; e.g.lineWidth = 5; e.g.stroke();
    add(scene, 'starEmpty', c === e.c ? c : e.c);
  }
}

// ------------------------------------------------------------------ slingshot

/** Slingshot, split so the loaded letter sits BETWEEN the back and front arms. */
export function paintSlingshot(scene: Phaser.Scene) {
  const Wd = 200, Hd = 300; // origin: pouch rest point at (100, 70)
  const bark = (g: CanvasRenderingContext2D, pts: [number, number][], width: number) => {
    g.lineCap = 'round'; g.lineJoin = 'round';
    const stroke = (w: number, col: string, dx = 0, dy = 0) => {
      g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x + dx, y + dy) : g.moveTo(x + dx, y + dy)));
      g.strokeStyle = col; g.lineWidth = w; g.stroke();
    };
    stroke(width + 7, '#4a2410');
    stroke(width, '#8e4f22');
    stroke(width * 0.55, '#a9622f', -width * 0.12, 0);
    stroke(width * 0.16, '#d08c4f', -width * 0.28, 0);
  };
  const wrap = (g: CanvasRenderingContext2D, x: number, y: number, ang: number) => {
    g.save(); g.translate(x, y); g.rotate(ang);
    for (let i = 0; i < 3; i++) { roundRect(g, -17, -14 + i * 9, 34, 8, 3); g.fillStyle = i % 2 ? '#6b2f1c' : '#7d3a22'; g.fill(); g.strokeStyle = '#3a160b'; g.lineWidth = 1.5; g.stroke(); }
    g.restore();
  };
  const back = canvas(Wd, Hd), front = canvas(Wd, Hd);
  // Trunk + right (back) arm.
  bark(back.g, [[100, 296], [102, 230], [104, 190], [118, 150], [134, 104], [138, 60]], 30);
  bark(back.g, [[100, 300], [100, 280]], 40);
  wrap(back.g, 137, 78, 0.08);
  // Left (front) arm.
  bark(front.g, [[103, 196], [92, 160], [74, 118], [64, 64]], 28);
  wrap(front.g, 66, 82, -0.14);
  add(scene, 'slingBack', back.c);
  add(scene, 'slingFront', front.c);
}
/** Fork tips in slingshot-texture coordinates (origin top-left of the 200×300 canvas). */
export const SLING_TIPS = { front: { x: 64, y: 70 }, back: { x: 138, y: 66 }, rest: { x: 100, y: 70 } };

// ------------------------------------------------------------------ backdrop

function hillPath(g: CanvasRenderingContext2D, base: number, amp: number, seed: number, w: number, h: number) {
  const R = rng(seed);
  const f = [0.002 + R() * 0.002, 0.005 + R() * 0.004, 0.011 + R() * 0.006];
  const p = [R() * 6, R() * 6, R() * 6];
  g.beginPath(); g.moveTo(0, h);
  for (let x = 0; x <= w; x += 8) {
    const y = base - amp * (0.55 * Math.sin(x * f[0] + p[0]) + 0.3 * Math.sin(x * f[1] + p[1]) + 0.15 * Math.sin(x * f[2] + p[2]));
    g.lineTo(x, y);
  }
  g.lineTo(w, h); g.closePath();
}
function hillY(base: number, amp: number, seed: number, x: number) {
  const R = rng(seed);
  const f = [0.002 + R() * 0.002, 0.005 + R() * 0.004, 0.011 + R() * 0.006];
  const p = [R() * 6, R() * 6, R() * 6];
  return base - amp * (0.55 * Math.sin(x * f[0] + p[0]) + 0.3 * Math.sin(x * f[1] + p[1]) + 0.15 * Math.sin(x * f[2] + p[2]));
}

function tree(g: CanvasRenderingContext2D, x: number, y: number, s: number, R: () => number, tone: number) {
  g.fillStyle = `rgba(92, 60, 40, ${0.9})`;
  g.fillRect(x - 3 * s, y - 22 * s, 6 * s, 24 * s);
  const greens = tone ? ['#4f9a4a', '#62b256', '#86c96a'] : ['#3f8a52', '#4fa060', '#79c07a'];
  const blobs = [[0, -40, 20], [-14, -30, 15], [14, -30, 15], [0, -56, 14]];
  for (const [i, col] of greens.entries()) {
    for (const [bx, by, br] of blobs) {
      const off = i * 3;
      g.beginPath(); g.arc(x + (bx - off * 0.6) * s, y + (by - off) * s, (br - i * 3.5) * s, 0, Math.PI * 2);
      g.fillStyle = col; g.fill();
    }
  }
  void R;
}

export const WORLDS = ['meadow', 'seaside', 'alpine'] as const;
export type World = typeof WORLDS[number];

const GROUND_PALETTE: Record<World, { soil: string[]; speck: string[]; lip: string[]; tufts: string[]; tuftN: number; dots: string[]; dotN: number }> = {
  meadow:  { soil: ['#8c5b34', '#7a4c2b', '#5a361f'], speck: ['rgba(170,125,85,0.45)', 'rgba(50,28,14,0.35)'], lip: ['#8fd35f', '#4e9a3a'], tufts: ['#6fbf4a', '#9ad968'], tuftN: 520, dots: ['#ffffff', '#ffd84a', '#ff9ec4', '#b9a6ff'], dotN: 40 },
  seaside: { soil: ['#e2bd82', '#cfa266', '#a97c48'], speck: ['rgba(255,240,210,0.5)', 'rgba(120,85,45,0.3)'], lip: ['#f6e0a8', '#e8c98a'], tufts: ['#a7c464', '#c9da86'], tuftN: 140, dots: ['#ffffff', '#f7b8a8', '#ffe2b8'], dotN: 30 },
  alpine:  { soil: ['#7a5a42', '#62483a', '#43322a'], speck: ['rgba(190,170,150,0.4)', 'rgba(30,22,18,0.35)'], lip: ['#7cc457', '#3f8a3c'], tufts: ['#5aa444', '#8ccc63'], tuftN: 560, dots: ['#ffffff', '#c7b6ff', '#ffe27a'], dotN: 26 },
};

/**
 * The ground band (grass lip + soil) in front of the backdrop. Its top edge is
 * exactly GROUND_Y, the physics ground, so it stays procedural even over a
 * painted backdrop. Drawn with its top 40 px above GROUND_Y.
 */
export function paintGround(scene: Phaser.Scene, world: World) {
  const P = GROUND_PALETTE[world];
  const top = GROUND_Y - 40, h = H - top;
  const { c, g } = canvas(W, h);
  const R = rng(hashStr(world) + 5);
  g.translate(0, -top);
  const soil = g.createLinearGradient(0, GROUND_Y, 0, H);
  soil.addColorStop(0, P.soil[0]); soil.addColorStop(0.25, P.soil[1]); soil.addColorStop(1, P.soil[2]);
  g.fillStyle = soil; g.fillRect(0, GROUND_Y + 10, W, H - GROUND_Y);
  for (let i = 0; i < 260; i++) {
    const x = R() * W, y = GROUND_Y + 30 + R() * (H - GROUND_Y - 30), r = 2 + R() * 6;
    g.beginPath(); g.ellipse(x, y, r * 1.4, r, 0, 0, Math.PI * 2);
    g.fillStyle = R() > 0.5 ? P.speck[0] : P.speck[1]; g.fill();
  }
  const lip = g.createLinearGradient(0, GROUND_Y - 14, 0, GROUND_Y + 24);
  lip.addColorStop(0, P.lip[0]); lip.addColorStop(1, P.lip[1]);
  g.fillStyle = lip;
  g.beginPath(); g.moveTo(0, GROUND_Y + 22);
  for (let x = 0; x <= W; x += 14) g.lineTo(x, GROUND_Y + 18 + Math.sin(x * 0.07) * 4 + R() * 5);
  g.lineTo(W, GROUND_Y - 4); g.lineTo(0, GROUND_Y - 4); g.closePath(); g.fill();
  g.fillRect(0, GROUND_Y - 4, W, 6);
  for (let i = 0; i < P.tuftN; i++) {
    const x = R() * W, th = (world === 'seaside' ? 14 : 8) + R() * 18, lean = (R() - 0.5) * 10;
    g.beginPath(); g.moveTo(x - 3, GROUND_Y + 2); g.quadraticCurveTo(x + lean * 0.4, GROUND_Y - th * 0.5, x + lean, GROUND_Y - th); g.quadraticCurveTo(x + 1, GROUND_Y - th * 0.4, x + 3, GROUND_Y + 2);
    g.fillStyle = R() > 0.5 ? P.tufts[0] : P.tufts[1]; g.fill();
  }
  for (let i = 0; i < P.dotN; i++) {
    const x = R() * W, y = GROUND_Y - 4 - R() * 8;
    const col = P.dots[Math.floor(R() * P.dots.length)];
    if (world === 'seaside') {
      // shells
      g.beginPath(); g.ellipse(x, y + 10, 5, 3.5, 0, Math.PI, 0); g.fillStyle = col; g.fill();
      g.strokeStyle = 'rgba(150,100,70,0.6)'; g.lineWidth = 1; g.stroke();
      continue;
    }
    for (let k = 0; k < 5; k++) { const a = (k / 5) * Math.PI * 2; g.beginPath(); g.arc(x + Math.cos(a) * 3.2, y + Math.sin(a) * 3.2, 2.6, 0, Math.PI * 2); g.fillStyle = col; g.fill(); }
    g.beginPath(); g.arc(x, y, 2, 0, Math.PI * 2); g.fillStyle = '#f2a23a'; g.fill();
  }
  add(scene, `ground_${world}`, c);
}

/** Painted backdrop for a world if its art loaded, otherwise the procedural one. */
export function backdropKey(scene: Phaser.Scene, world: World) {
  return scene.textures.exists(`art_bg_${world}`) ? `art_bg_${world}` : 'backdrop';
}

/** The whole static backdrop, painted once at world size. */
export function paintBackdrop(scene: Phaser.Scene) {
  const { c, g } = canvas(W, H);
  // Sky.
  const sky = g.createLinearGradient(0, 0, 0, GROUND_Y);
  sky.addColorStop(0, '#5fb6ea'); sky.addColorStop(0.45, '#9fd8f5'); sky.addColorStop(0.8, '#e6f5f7'); sky.addColorStop(1, '#fdf0cf');
  g.fillStyle = sky; g.fillRect(0, 0, W, H);
  // Sun glow (upper right, behind the structure: warm backlight on the target).
  const sun = g.createRadialGradient(1500, 190, 10, 1500, 190, 520);
  sun.addColorStop(0, 'rgba(255, 250, 220, 0.95)'); sun.addColorStop(0.12, 'rgba(255, 240, 190, 0.55)'); sun.addColorStop(1, 'rgba(255, 240, 190, 0)');
  g.fillStyle = sun; g.fillRect(0, 0, W, H);
  g.beginPath(); g.arc(1500, 190, 58, 0, Math.PI * 2); g.fillStyle = 'rgba(255, 253, 235, 0.95)'; g.fill();

  // Distant mountains: cool, low contrast (atmospheric perspective).
  const layers = [
    { base: 610, amp: 150, seed: 11, top: '#b9d3ea', bot: '#cfe3ef' },
    { base: 690, amp: 110, seed: 23, top: '#9cc3dc', bot: '#c4dde6' },
  ];
  for (const L of layers) {
    hillPath(g, L.base, L.amp, L.seed, W, H);
    const gr = g.createLinearGradient(0, L.base - L.amp, 0, L.base + 120);
    gr.addColorStop(0, L.top); gr.addColorStop(1, L.bot); g.fillStyle = gr; g.fill();
  }
  // Snow caps on the farthest range.
  g.save(); hillPath(g, 610, 150, 11, W, H); g.clip();
  for (let x = 0; x < W; x += 4) {
    const y = hillY(610, 150, 11, x);
    if (y < 520) { g.fillStyle = 'rgba(255,255,255,0.55)'; g.fillRect(x, y, 4, (520 - y) * 0.45 + 6); }
  }
  g.restore();

  // Rolling meadow hills with soft top light.
  const meadows = [
    { base: 790, amp: 70, seed: 37, top: '#9fd27a', bot: '#7fbd62', trees: 14, ts: 0.85 },
    { base: 860, amp: 55, seed: 51, top: '#86c766', bot: '#64ad4f', trees: 9, ts: 1.15 },
  ];
  const R = rng(99);
  for (const [i, L] of meadows.entries()) {
    hillPath(g, L.base, L.amp, L.seed, W, H);
    const gr = g.createLinearGradient(0, L.base - L.amp, 0, L.base + 80);
    gr.addColorStop(0, L.top); gr.addColorStop(1, L.bot); g.fillStyle = gr; g.fill();
    g.save(); hillPath(g, L.base, L.amp, L.seed, W, H); g.clip();
    g.lineWidth = 10; g.strokeStyle = 'rgba(235,255,200,0.35)';
    g.beginPath(); for (let x = 0; x <= W; x += 8) { const y = hillY(L.base, L.amp, L.seed, x) + 4; x ? g.lineTo(x, y) : g.moveTo(x, y); } g.stroke();
    g.restore();
    for (let t = 0; t < L.trees; t++) {
      const x = R() * W;
      // Keep the slingshot and the structure zones clear of busy trees.
      if (i === 1 && ((x > 180 && x < 520) || (x > 1000 && x < 1850))) continue;
      tree(g, x, hillY(L.base, L.amp, L.seed, x) + 6, L.ts * (0.8 + R() * 0.5), R, i);
    }
  }
  // Little windmill on the far meadow, for charm.
  {
    const x = 760, y = hillY(790, 70, 37, 760) + 4;
    g.fillStyle = '#f3ead8'; g.beginPath(); g.moveTo(x - 16, y); g.lineTo(x - 9, y - 70); g.lineTo(x + 9, y - 70); g.lineTo(x + 16, y); g.closePath(); g.fill();
    g.fillStyle = '#c9584a'; g.beginPath(); g.moveTo(x - 13, y - 70); g.lineTo(x, y - 88); g.lineTo(x + 13, y - 70); g.closePath(); g.fill();
    g.fillStyle = '#8a5a44'; g.fillRect(x - 4, y - 18, 8, 18);
    g.strokeStyle = '#8a6a55'; g.lineWidth = 4;
    for (let k = 0; k < 4; k++) { const a = 0.4 + (k * Math.PI) / 2; g.beginPath(); g.moveTo(x, y - 74); g.lineTo(x + Math.cos(a) * 44, y - 74 + Math.sin(a) * 44); g.stroke(); }
  }

  add(scene, 'backdrop', c);

  // Clouds, separate so they can drift.
  for (let k = 0; k < 3; k++) {
    const Rc = rng(300 + k);
    const cw = 420, ch = 170;
    const { c: cc, g: cg } = canvas(cw, ch);
    const puffs: [number, number, number][] = [];
    for (let i = 0; i < 9; i++) puffs.push([70 + Rc() * (cw - 140), 70 + Rc() * 50, 32 + Rc() * 38]);
    puffs.push([cw / 2, 80, 60]);
    // Shadow pass, then body, then top light.
    for (const [x, y, r] of puffs) { cg.beginPath(); cg.arc(x, y + 10, r, 0, Math.PI * 2); cg.fillStyle = 'rgba(170, 196, 222, 0.9)'; cg.fill(); }
    for (const [x, y, r] of puffs) { cg.beginPath(); cg.arc(x, y, r * 0.95, 0, Math.PI * 2); cg.fillStyle = '#fbfdff'; cg.fill(); }
    for (const [x, y, r] of puffs) { cg.beginPath(); cg.arc(x - r * 0.2, y - r * 0.25, r * 0.55, 0, Math.PI * 2); cg.fillStyle = 'rgba(255,255,255,0.9)'; cg.fill(); }
    cg.globalCompositeOperation = 'destination-in';
    const fade = cg.createLinearGradient(0, 0, 0, ch); fade.addColorStop(0, 'rgba(0,0,0,1)'); fade.addColorStop(0.82, 'rgba(0,0,0,1)'); fade.addColorStop(1, 'rgba(0,0,0,0)');
    cg.fillStyle = fade; cg.fillRect(0, 0, cw, ch);
    add(scene, `cloud${k}`, cc);
  }

  // Bay tray: a carved wooden shelf set into the soil.
  {
    const tw = 700, th = 140;
    const { c: tc, g: tg } = canvas(tw, th);
    const Rt = rng(777);
    const { c: pc, g: pg } = canvas(tw - 8, th - 20);
    plank(pg, tw - 8, th - 20, Rt, false);
    tg.shadowColor = 'rgba(30,15,5,0.5)'; tg.shadowBlur = 16; tg.shadowOffsetY = 6;
    tg.drawImage(pc, 4, 6);
    tg.shadowColor = 'transparent';
    // Five shallow cups.
    for (let i = 0; i < 5; i++) {
      const x = 74 + i * 138, y = th / 2;
      const gr = tg.createRadialGradient(x, y + 6, 10, x, y + 6, 60);
      gr.addColorStop(0, 'rgba(60,28,8,0.55)'); gr.addColorStop(1, 'rgba(60,28,8,0)');
      tg.fillStyle = gr; tg.beginPath(); tg.ellipse(x, y + 8, 62, 50, 0, 0, Math.PI * 2); tg.fill();
    }
    add(scene, 'bayTray', tc);
  }
}
