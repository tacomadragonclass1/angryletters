// Gameplay checks in headless Chrome against a running build.
//   npm run build && npm run preview   (in another terminal)
//   node tools/test/check.mjs [http://127.0.0.1:4195/]
// Runs: stability (every structure stands when woken with no shot),
// decoys (never wake or break anything), multishot (no stale bodies, restart
// resets), solvability (shot sweep per level: hits + one-shot clears).
import { writeFileSync, readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const base = process.argv[2] || 'http://127.0.0.1:4195/';
const steps = [{ wait: 4500 }, ...['stability', 'decoys', 'multishot', 'solvability'].map((n) => ({ eval: readFileSync(join(here, `${n}.js`), 'utf8') }))];
const f = join(process.env.TMPDIR || tmpdir(), `al-check-${process.pid}.json`);
writeFileSync(f, JSON.stringify(steps));
const out = execFileSync('node', [join(here, 'drive.mjs'), `${base}?mute&level=1`, f], { encoding: 'utf8' });
console.log(out.split('\n').filter((l) => !l.includes('Phaser v')).join('\n').replace(/\\n/g, '\n'));
