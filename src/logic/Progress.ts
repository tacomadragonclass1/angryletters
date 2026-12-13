/** Best stars per level, kept in this browser only (no accounts, no server). */
const KEY = 'angryletters.progress.v1';

function read(): Record<string, number> {
  try { return JSON.parse(localStorage.getItem(KEY) || '{}'); } catch { return {}; }
}

export const Progress = {
  stars(id: string): number { return read()[id] ?? 0; },
  record(id: string, stars: number) {
    const all = read();
    if ((all[id] ?? 0) >= stars) return;
    all[id] = stars;
    try { localStorage.setItem(KEY, JSON.stringify(all)); } catch { /* private mode */ }
  },
};
