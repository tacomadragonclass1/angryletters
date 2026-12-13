# Angry Letters

A physics slingshot game that teaches CVC words. Letter bubbles are the
ammunition, and the target is a wobbly structure with a three-letter word
resting on it in bubbles.

- **Tap a letter** in the bay: it jumps into the slingshot and you hear its **sound** (/k/).
- **Pull back and let go** (anywhere in the sky works). When it **hits** something, you hear its sound again.
- Only letters that are **still on the structure** have power. The others are decoys:
  they **boing** off a force field and can't break anything.
- Knock a letter bubble off and it **shatters like glass** when it hits the ground. You hear
  **that letter's sound** and it flies up into the word.
- **Vowel super power:** double-tap while a vowel is flying (it sparkles) and it bursts into
  three smaller bubbles. The pieces make no sound. A decoy vowel splits into three harmless boings.
- Clear all three and the word is **spoken**, with stars.

Levels 1–2 are easy to clear in one shot. From level 3 on, the letters are spread
over separate structures and protected by stone, so most need several shots. A
one-shot clear is still possible (the physics decides), just rare.

## Run it

    npm install
    npm run dev                 # http://127.0.0.1:5195
    npm run build && npm run preview   # production build on http://127.0.0.1:4195

URL flags: `?level=N` jumps to a level, `?mute` starts silent, `?debug` draws physics bodies.
Keys: `R` restarts, `M` mutes.

## Deploy (GitHub Pages)

`.github/workflows/deploy.yml` builds and publishes on every push to `main`.
In the repo settings, set **Pages → Source: GitHub Actions** once. The build
uses relative paths (`base: './'`), so it works from a `user.github.io/repo/`
subpath.

## Add a level

All content lives in `src/data/levels.ts`. A level is a word, two decoys, a
list of blocks and three resting points:

```ts
level({ id: 'cat', name: 'First Flight', word: 'cat', decoys: ['m', 's'],
  targets: [{ x: 1310, y: 736 }, { x: 1405, y: 736 }, { x: 1500, y: 736 }] },
(b) => { b.table('wood', 1405, G, 280, 170); }),
```

- The word needs a recording in `public/audio/words/` (see `docs/ASSETS.md`).
- Blocks are placed by their **bottom-centre**; `b.box()` returns the top y so you can stack.
- Materials (`wood`, `stone`, `glass`) are tuned in `src/data/materials.ts`.
- Then run the checks (below). A structure must stand by itself when woken.

## Check it

With `npm run preview` running:

    npm run check

It drives the real game in headless Chrome:
- **stability**: every structure stands with no shot fired.
- **decoys**: decoys never wake or break anything.
- **multishot**: repeated shots leave no stale bodies, and restart resets everything.
- **solvability**: 128 shots per level (consonant, and vowel split mid-flight): hit %, one-shot clear %, and how often each letter was knocked off (every letter must be reachable).

`tools/test/drive.mjs` also takes scripted mouse and touch steps (`TOUCH=1`
emulates a touchscreen).

## Layout

| Folder | What |
|---|---|
| `src/logic/` | Educational state (`WordState`: targets, eligibility, completion) and saved stars. No Phaser. |
| `src/game/` | Physics: structure + damage, target bubbles + elimination, slingshot, effects |
| `src/audio/` | Audio manager: one voice queue (never overlapping), synthesised SFX, volume/mute |
| `src/render/` | Bubble shader + view, procedural painting |
| `src/ui/` | HUD |
| `src/scenes/` | Boot, Menu, Play |
| `src/data/` | Levels and materials |

Elimination rule: a target is out once its centre has been below the level's
`dropY` line for 0.25 s, or it has left the world. Wobbling, rolling along a
beam or bouncing is never enough.

## Credits

Letter sounds are human recordings from Pronunciation Studio
(pronunciationstudio.com), used under their non-profit educational permission.
Word recordings and the bubble look are reused from CVC Space Battle.
