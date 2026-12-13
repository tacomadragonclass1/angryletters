#!/usr/bin/env bash
# Render the painted art candidates with local Krea 2 (see tools/krea.py).
# Raw renders land in art/raw/ (gitignored); picked ones are processed into public/art/.
set -u
cd "$(dirname "$0")/../.."
STYLE="Hand-painted 2D casual game illustration, clean soft shading, gentle colour gradients, rich but restrained palette, children's storybook game art, crisp edges, no characters, no text"
BG="wide side-view landscape, the middle of the image is open sky above gentle ground, nothing tall in the centre or right half"
PROP="hand-painted 2D casual game prop, soft shading, crisp clean outline, centered, isolated on a plain flat pure white background, no shadow on the ground"
r() { [ -f "art/raw/$1.png" ] && { echo "skip $1"; return; }; python3 tools/krea.py "art/raw/$1.png" "$2" "$3" "$4" "$5" || echo "FAILED $1"; }

r meadow_s2   1920 1088 202 "$STYLE. $BG. A bright cheerful spring meadow: soft rolling green hills along the bottom third, a few round painterly trees, distant blue-violet mountains, big friendly sky with fluffy white clouds, warm late-morning light."
r seaside_s1  1920 1088 301 "$STYLE. $BG. A sunny seaside: soft sand dunes with tufts of beach grass along the bottom third, a calm turquoise sea on the horizon, a tiny distant lighthouse on a far headland at the far left edge, big open sky with fluffy clouds."
r seaside_s2  1920 1088 302 "$STYLE. $BG. A sunny seaside: soft sand dunes with tufts of beach grass along the bottom third, a calm turquoise sea on the horizon, a tiny distant lighthouse on a far headland at the far left edge, big open sky with fluffy clouds."
r alpine_s1   1920 1088 401 "$STYLE. $BG. An alpine valley at golden hour: grassy slopes and small pine trees along the bottom third, snowy mountain peaks in the distance, a tiny far-away castle on a distant hill at the far left edge, warm sunset sky with soft pink and gold clouds."
r alpine_s2   1920 1088 402 "$STYLE. $BG. An alpine valley at golden hour: grassy slopes and small pine trees along the bottom third, snowy mountain peaks in the distance, a tiny far-away castle on a distant hill at the far left edge, warm sunset sky with soft pink and gold clouds."
r wood_s1     1024 1024 501 "Seamless hand-painted cartoon wood texture, flat front view of light honey-brown wooden boards running horizontally, soft grain lines and a few small knots, casual game texture, even flat lighting, no shadows, fills the whole frame edge to edge."
r wood_s2     1024 1024 502 "Seamless hand-painted cartoon wood texture, flat front view of light honey-brown wooden boards running horizontally, soft grain lines and a few small knots, casual game texture, even flat lighting, no shadows, fills the whole frame edge to edge."
r stone_s1    1024 1024 601 "Seamless hand-painted cartoon stone texture, flat front view of cool blue-grey stone with soft mottling, small chips and tiny specks of moss, casual game texture, even flat lighting, no shadows, fills the whole frame edge to edge."
r stone_s2    1024 1024 602 "Seamless hand-painted cartoon stone texture, flat front view of cool blue-grey stone blocks with soft mottling and small chips, casual game texture, even flat lighting, no shadows, fills the whole frame edge to edge."
r sling_s1    1024 1024 701 "A single wooden slingshot made from a Y-shaped forked tree branch, smooth bark, red leather wraps near both tips, no rubber band, upright front view, $PROP."
r sling_s2    1024 1024 702 "A single wooden slingshot made from a Y-shaped forked tree branch, smooth bark, red leather wraps near both tips, no rubber band, upright front view, $PROP."
r mascot_s1   1024 1024 801 "A cute original cartoon owl character with big round glasses and a small red scarf, standing on two feet, cheerful open-beak smile, full body, hand-painted 2D casual game character, soft shading, crisp clean outline, centered, isolated on a plain flat pure white background."
r mascot_s2   1024 1024 802 "A cute original cartoon owl character with big round glasses and a small red scarf, standing on two feet, cheerful open-beak smile, full body, hand-painted 2D casual game character, soft shading, crisp clean outline, centered, isolated on a plain flat pure white background."
r mascot_s3   1024 1024 803 "A cute original cartoon hedgehog character wearing a tiny yellow builder's hard hat, standing on two feet, cheerful grin, full body, hand-painted 2D casual game character, soft shading, crisp clean outline, centered, isolated on a plain flat pure white background."
echo BATCH DONE
