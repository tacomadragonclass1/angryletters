# Asset manifest

Machine-readable version: `public/asset-manifest.json` (regenerate with
`python3 tools/import_assets.py`). The game loads every recording through that
file, so a recording is swapped by replacing the file and re-running the script.

## What was reused, and from where

| Asset | Source | Status in Angry Letters |
|---|---|---|
| **Letter phonemes** (26, `a.wav`…`z.wav`) | `cvcspacebattle/public/audio/phonemes` | ✅ used: loading a letter, the projectile's first impact, eliminated targets |
| **CVC word recordings** (146 short-vowel CVC words) | `cvcspacebattle/public/audio/words` | ✅ used: word completion |
| **Letter-bubble look** (soap-film shader, blue consonant / red vowel tint, Andika letters with dark keyline) | `cvcspacebattle/src/render/Bubble.ts` + `TextTex.ts` (shader originally from Bubble CVC) | ✅ ported to a 2D Phaser shader, `src/render/bubbleShader.ts` |
| **Audio manager pattern** (WebAudio buses, voice ducking, synthesised SFX, `?mute`) | `cvcspacebattle/src/core/Audio.ts` | ✅ rewritten around a single voice queue, `src/audio/AudioManager.ts` |

### Phonemes

Human recordings from Pronunciation Studio (pronunciationstudio.com), used
under their non-profit educational permission. They are byte-identical to the
sets that ship in Bubble CVC and Phonics Farm (three.js).

Two other phoneme sets exist and were **not** used:
- `lowvisionbraille/audio/phonemes` and `phonicsfarm/assets/audio/phonemes`
  are the s5k/ipa recordings (their `manifest.json` says so). They are different
  files from the Space Battle set.

### Word recordings

"Amy A" voice (Fish Audio Drama 3). In Space Battle every take was
speech-recognition checked, then reviewed by ear one word at a time (keep /
swap / toss). Only 3-letter consonant-vowel-consonant words are imported
(`for` is excluded as r-controlled). `hat`, `and` and `the` were tossed in that
review and have no recording, so don't build a level on `hat`.

The level words are cat sun pig dog bed hut mop jet fin nap kid web, and all
twelve have recordings.

### Letter names: not used

By design the game never says letter NAMES. A projectile is heard as its
phoneme twice: when it is loaded into the slingshot, and when it first hits
something (block, bubble, force field or ground). Launch is a whoosh only.

## Synthesised (no files)

All sound effects (wood knock/break, stone thud, glass tinkle/shatter, rubber
stretch, launch, boing, pop, fanfare) are WebAudio synthesis, as in Space
Battle and Bubble CVC. All artwork apart from the bubble shader is painted
procedurally at load time (`src/render/paint.ts`): wood grain, crates, stone,
glass, backdrop, slingshot, particles.
