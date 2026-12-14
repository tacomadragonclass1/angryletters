/**
 * Teacher Menu: pick which words the levels use. A plain HTML overlay over the
 * game canvas (checkbox-style chips scroll and read better as DOM than in
 * Phaser). Only words that have a recording are listed, grouped by short vowel.
 */
import { TeacherWords } from '../logic/TeacherWords';
import { audio } from '../audio/AudioManager';

const VOWELS = ['a', 'e', 'i', 'o', 'u'] as const;

const CSS = `
.tm { position: fixed; inset: 0; z-index: 10; display: flex; align-items: center; justify-content: center;
  background: rgba(27,36,64,.55); font-family: Fredoka, system-ui, sans-serif; color: #2b2140; touch-action: auto; }
.tm-panel { width: min(1100px, calc(100vw - 24px)); height: min(860px, calc(100vh - 24px)); display: flex; flex-direction: column;
  background: #fff8ea; border: 6px solid #6b3a1c; border-radius: 26px; box-shadow: 0 10px 0 rgba(43,33,64,.35); overflow: hidden; }
.tm-head { display: flex; align-items: center; gap: 12px; padding: 12px 18px; background: #e8ab6c; border-bottom: 4px solid #6b3a1c; }
.tm-head h2 { margin: 0; font-size: 30px; font-weight: 700; color: #4a2410; flex: 1; }
.tm-body { flex: 1; overflow-y: auto; padding: 8px 18px 18px; touch-action: pan-y; overscroll-behavior: contain; }
.tm-hint { margin: 6px 0 4px; font-size: 17px; color: #5a4a6a; }
.tm-sec { margin-top: 14px; }
.tm-sec-head { display: flex; align-items: center; gap: 12px; margin-bottom: 8px; }
.tm-sec-head h3 { margin: 0; font-size: 24px; font-weight: 700; }
.tm-sec-head h3 b { color: #e0414f; }
.tm-count { font-size: 16px; color: #7a6a8a; }
.tm-chips { display: flex; flex-wrap: wrap; gap: 8px; }
.tm button { font: inherit; cursor: pointer; border-radius: 14px; }
.tm-chip { min-width: 84px; padding: 8px 12px; font-size: 26px; font-weight: 700; letter-spacing: 1px;
  background: #fff; border: 3px solid #d8c8b0; color: #b0a4bc; }
.tm-chip .c { color: inherit; } .tm-chip .v { color: inherit; }
.tm-chip.on { background: #fff; border-color: #2b2140; box-shadow: 0 3px 0 #2b2140; }
.tm-chip.on .c { color: #2f7de0; } .tm-chip.on .v { color: #e0414f; }
.tm-btn { padding: 8px 16px; font-size: 19px; font-weight: 600; background: #fff; border: 3px solid #6b3a1c; color: #4a2410; }
.tm-btn.go { background: #3fae55; border-color: #1f6b30; color: #fff; font-size: 22px; padding: 8px 22px; }
.tm-foot { display: flex; align-items: center; gap: 10px; padding: 10px 18px; border-top: 3px solid #e3d3bc; background: #fbefdc; flex-wrap: wrap; }
.tm-status { flex: 1; font-size: 19px; min-width: 200px; }
`;

let open = false;

export function openTeacherMenu(onClose: () => void) {
  if (open) return;
  open = true;
  if (!document.getElementById('tm-css')) {
    const st = document.createElement('style'); st.id = 'tm-css'; st.textContent = CSS; document.head.appendChild(st);
  }
  const all = audio.wordList().filter((w) => /^[a-z]{3}$/.test(w) && VOWELS.includes(w[1] as typeof VOWELS[number]));
  const picked = new Set(TeacherWords.get().filter((w) => all.includes(w)));

  const root = document.createElement('div');
  root.className = 'tm';
  root.innerHTML = `
    <div class="tm-panel" role="dialog" aria-label="Teacher Menu">
      <div class="tm-head"><h2>Teacher Menu: words</h2><button class="tm-btn go" data-act="done">Done</button></div>
      <div class="tm-body">
        <p class="tm-hint">Tap words to use them. Each level keeps its building but takes the next word from your list, shuffled, so every word comes up before any repeats. Pick nothing to play each level's own word.</p>
        ${VOWELS.map((v) => `
          <div class="tm-sec" data-v="${v}">
            <div class="tm-sec-head"><h3>Short <b>${v}</b></h3><button class="tm-btn" data-act="sec" data-v="${v}">All ${v}</button><span class="tm-count"></span></div>
            <div class="tm-chips">${all.filter((w) => w[1] === v).map((w) =>
              `<button class="tm-chip" data-w="${w}" aria-pressed="false"><span class="c">${w[0]}</span><span class="v">${w[1]}</span><span class="c">${w[2]}</span></button>`).join('')}
            </div>
          </div>`).join('')}
      </div>
      <div class="tm-foot">
        <span class="tm-status"></span>
        <button class="tm-btn" data-act="all">Pick all</button>
        <button class="tm-btn" data-act="none">Clear</button>
      </div>
    </div>`;

  const refresh = () => {
    root.querySelectorAll<HTMLButtonElement>('.tm-chip').forEach((b) => {
      const on = picked.has(b.dataset.w!);
      b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on));
    });
    for (const v of VOWELS) {
      const words = all.filter((w) => w[1] === v);
      const n = words.filter((w) => picked.has(w)).length;
      root.querySelector(`.tm-sec[data-v="${v}"] .tm-count`)!.textContent = `${n} of ${words.length}`;
      root.querySelector(`[data-act="sec"][data-v="${v}"]`)!.textContent = n === words.length ? `None ${v}` : `All ${v}`;
    }
    root.querySelector('.tm-status')!.textContent = picked.size
      ? `${picked.size} word${picked.size === 1 ? '' : 's'} picked`
      : 'No list: each level plays its own word';
  };

  const close = () => {
    TeacherWords.set([...picked]);
    root.remove();
    open = false;
    window.removeEventListener('keydown', onKey, true);
    onClose();
  };
  const onKey = (e: KeyboardEvent) => { e.stopPropagation(); if (e.key === 'Escape') close(); };
  window.addEventListener('keydown', onKey, true);

  root.addEventListener('click', (e) => {
    const t = (e.target as HTMLElement).closest('button');
    if (!t) { if (e.target === root) close(); return; }
    const w = t.dataset.w;
    if (w) {
      if (picked.has(w)) picked.delete(w);
      else { picked.add(w); void audio.preload([w]).then(() => audio.word(w, { interrupt: true })); }
    } else {
      const act = t.dataset.act;
      if (act === 'done') { close(); return; }
      if (act === 'all') all.forEach((x) => picked.add(x));
      if (act === 'none') picked.clear();
      if (act === 'sec') {
        const words = all.filter((x) => x[1] === t.dataset.v);
        const full = words.every((x) => picked.has(x));
        words.forEach((x) => (full ? picked.delete(x) : picked.add(x)));
      }
    }
    refresh();
  });
  // Keep taps inside the menu from reaching the game canvas underneath.
  for (const ev of ['pointerdown', 'pointerup', 'touchstart', 'mousedown'] as const) root.addEventListener(ev, (e) => e.stopPropagation());

  refresh();
  document.body.appendChild(root);
}
