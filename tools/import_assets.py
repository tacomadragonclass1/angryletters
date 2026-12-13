#!/usr/bin/env python3
"""Copy reused recordings from sibling projects and write the asset manifest.

Run from the repo root:  python3 tools/import_assets.py [path/to/cvcspacebattle]

Sources (nothing here is synthesised):
  phonemes  <- cvcspacebattle/public/audio/phonemes/*.wav
               Human recordings, Pronunciation Studio, non-profit educational
               permission. Same files Bubble CVC and Phonics Farm (three.js) ship.
  words     <- cvcspacebattle/public/audio/words/*.mp3
               "Amy A" voice (Fish Audio Drama 3), every take ASR-checked and
               hand-reviewed in that project. Only CVC words are imported.
  letters   <- public/audio/letters/*.{wav,mp3} if present (letter NAMES).
               No approved letter-name recordings exist yet; see docs/ASSETS.md.
"""
import hashlib, json, re, shutil, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SRC = Path(sys.argv[1]) if len(sys.argv) > 1 else ROOT.parent / 'cvcspacebattle'
OUT = ROOT / 'public' / 'audio'
CVC = re.compile(r'^[bcdfghjklmnpqrstvwxyz][aeiou][bcdfghjklmnpqrstvwxyz]$')

def sha(p): return hashlib.sha256(p.read_bytes()).hexdigest()[:16]

man = {'phonemes': {}, 'letterNames': {}, 'words': {}, 'sources': {
    'phonemes': 'cvcspacebattle/public/audio/phonemes (Pronunciation Studio, human)',
    'words': 'cvcspacebattle/public/audio/words (Amy A, Fish Audio Drama 3, ASR-checked + reviewed)',
    'letterNames': 'none approved yet; drop <letter>.wav or .mp3 into public/audio/letters',
}}
for p in sorted((SRC / 'public/audio/phonemes').glob('*.wav')):
    shutil.copy2(p, OUT / 'phonemes' / p.name)
    man['phonemes'][p.stem] = {'file': f'audio/phonemes/{p.name}', 'sha': sha(p)}
for p in sorted((SRC / 'public/audio/words').glob('*.mp3')):
    if not CVC.match(p.stem) or p.stem in ('for',): continue  # r-controlled, not short vowel
    shutil.copy2(p, OUT / 'words' / p.name)
    man['words'][p.stem] = {'file': f'audio/words/{p.name}', 'sha': sha(p)}
for p in sorted((OUT / 'letters').glob('*')):
    if p.suffix in ('.wav', '.mp3', '.ogg'):
        man['letterNames'][p.stem] = {'file': f'audio/letters/{p.name}', 'sha': sha(p)}
(ROOT / 'public' / 'asset-manifest.json').write_text(json.dumps(man, indent=1) + '\n')
print(len(man['phonemes']), 'phonemes,', len(man['words']), 'CVC words,', len(man['letterNames']), 'letter names')
