/**
 * Teacher word list. Kept in this browser only (localStorage), like Progress.
 *
 * Empty list = every level plays its own built-in word. With a list, the
 * levels keep their buildings but the word comes from the list: each new
 * level deals the next word from a shuffled deck, so every chosen word comes
 * up once before any repeats. Restarting a level (or "Again") keeps its word.
 *
 * Decoys: the level's own decoys are kept unless one is a letter of the new
 * word; that one is swapped for another of the same kind (consonant for
 * consonant, vowel for vowel), picked by the word so it's repeatable.
 */
import { isVowel } from '../config';

const KEY = 'angryletters.teacherWords.v1';
const CONSONANT_DECOYS = 'bdfgmnpst';
const VOWELS = 'aeiou';

function read(): string[] {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) || '[]');
    return Array.isArray(v) ? v.filter((w) => typeof w === 'string') : [];
  } catch { return []; }
}

let deck: string[] = [];
let deckFor = '';
let last = '';

function hash(s: string) {
  let h = 2166136261;
  for (const c of s) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); }
  return h >>> 0;
}

export const TeacherWords = {
  /** The chosen words (empty = built-in words). */
  get(): string[] { return read(); },

  set(words: string[]) {
    const clean = [...new Set(words.map((w) => w.toLowerCase()))].sort();
    try { localStorage.setItem(KEY, JSON.stringify(clean)); } catch { /* private mode */ }
    deck = [];
  },

  /** Next word from the shuffled deck, or null when no list is set. */
  next(): string | null {
    const pool = read();
    if (!pool.length) return null;
    const sig = pool.join(',');
    if (deckFor !== sig) { deck = []; deckFor = sig; }
    if (!deck.length) {
      deck = [...pool];
      for (let i = deck.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [deck[i], deck[j]] = [deck[j], deck[i]];
      }
      // Don't deal the word that was just played as the first of a new round.
      if (deck.length > 1 && deck[deck.length - 1] === last) [deck[0], deck[deck.length - 1]] = [deck[deck.length - 1], deck[0]];
    }
    last = deck.pop()!;
    return last;
  },

  /** Keep the level's decoys where they still work; swap any that are in the word. */
  decoysFor(word: string, base: [string, string]): [string, string] {
    const used = new Set([...word]);
    const out = base.map((d) => {
      if (!used.has(d)) { used.add(d); return d; }
      const kind = isVowel(d) ? VOWELS : CONSONANT_DECOYS;
      const options = [...kind].filter((c) => !used.has(c));
      const pick = options[hash(word + d) % options.length];
      used.add(pick);
      return pick;
    });
    return [out[0], out[1]];
  },
};
