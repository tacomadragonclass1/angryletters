# Art pipeline

Angry Letters mixes **painted art** (local Krea 2 renders) with **procedural
art** (drawn in code at load time). The rule for which is which:

| Painted (Krea 2) | Procedural (code) |
|---|---|
| Backdrops: one per world. They're mood, so no exact shapes matter. | Ground band: its top edge IS the physics ground (`GROUND_Y`) |
| Wood and stone *material swatches* | Block shapes, outlines, bevels, cracks, so any size works and cracks can appear |
| Slingshot, mascot (cut out with rembg) | Glass, rubber bands, particles, HUD |
| | **Letter bubbles**: the soap-film shader from CVC Space Battle, never replaced |

Every painted file is **optional**. `public/art/art.json` lists what exists;
anything missing falls back to the procedural version, so the game always runs.

## Worlds

| Levels | World | Backdrop |
|---|---|---|
| 1–4 | meadow | spring hills, round trees, blue-violet mountains |
| 5–8 | seaside | dunes, beach grass, turquoise sea, lighthouse |
| 9–12 | alpine | golden-hour valley, snowy peaks, pines, distant castle |

A level can override with `world: 'seaside'` in `src/data/levels.ts`.

## Making new art

1. Start ComfyUI the normal way (`systemctl --user start comfyui.service`, or
   just open the Krea 2 console). `tools/krea.py` refuses to run if another model
   family holds the GPU.
2. Add or edit a line in `tools/art/render_batch.sh` and run it. Renders land in
   `art/raw/` (gitignored). They go to ComfyUI's temp folder, never `output/`,
   so nothing is pushed to Google Drive.
3. Pick a render and process it:

       python3 tools/art/process.py bg  art/raw/meadow_s1.png meadow     # → public/art/bg_meadow.jpg
       python3 tools/art/process.py tex art/raw/wood_s1.png   wood       # → public/art/wood.jpg
       python3 tools/art/process.py cut art/raw/mascot_s1.png mascot 420 # → public/art/mascot.png (background removed)

   Each run rewrites `public/art/art.json`.

### Style prompt

All renders share one style line so they look like one game:

> Hand-painted 2D casual game illustration, clean soft shading, gentle colour
> gradients, rich but restrained palette, children's storybook game art, crisp
> edges, no characters, no text

Backdrops add: *the middle of the image is open sky above gentle ground,
nothing tall in the centre or right half*, which keeps the structures readable.

### Slingshot metadata

`public/art/slingshot.json` gives points in the painted image's pixels: the
pouch rest point, both fork tips (where the bands attach), and a polygon around
the front arm, which is drawn over the loaded letter.
