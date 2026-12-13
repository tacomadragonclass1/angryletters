#!/usr/bin/env python3
"""Turn picked Krea 2 renders (art/raw) into game assets (public/art).

  python3 tools/art/process.py bg   art/raw/meadow_s1.png meadow     -> public/art/bg_meadow.jpg
  python3 tools/art/process.py tex  art/raw/wood_s1.png   wood       -> public/art/wood.jpg
  python3 tools/art/process.py cut  art/raw/mascot_s1.png mascot 420 -> public/art/mascot.png

`cut` removes the white background with rembg (the Cutout console's venv,
~/cutout-web/venv, which has it installed) and crops to the subject.
"""
import subprocess, sys
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / 'public' / 'art'
OUT.mkdir(parents=True, exist_ok=True)
REMBG_PY = Path.home() / 'cutout-web' / 'venv' / 'bin' / 'python'


def bg(src, world):
    im = Image.open(src).convert('RGB')
    im = im.resize((1920, round(im.height * 1920 / im.width)), Image.LANCZOS)
    im.save(OUT / f'bg_{world}.jpg', quality=86, optimize=True, progressive=True)


def tex(src, name):
    Image.open(src).convert('RGB').save(OUT / f'{name}.jpg', quality=85, optimize=True)


def cut(src, name, height):
    tmp = OUT / f'.{name}.cut.png'
    code = ("import sys; from rembg import remove, new_session; from PIL import Image; "
            "im=Image.open(sys.argv[1]).convert('RGB'); "
            "remove(im, session=new_session('u2net'), alpha_matting=False).save(sys.argv[2])")
    subprocess.run([str(REMBG_PY), '-c', code, str(src), str(tmp)], check=True)
    im = Image.open(tmp).convert('RGBA')
    tmp.unlink()
    # Drop faint halo pixels, then crop to the subject.
    a = im.getchannel('A').point(lambda v: 0 if v < 24 else v)
    im.putalpha(a)
    im = im.crop(a.getbbox())
    h = int(height)
    im = im.resize((round(im.width * h / im.height), h), Image.LANCZOS)
    im.save(OUT / f'{name}.png', optimize=True)
    print(name, im.size)


def index():
    """public/art/art.json: what exists, so the game only requests real files."""
    import json
    files = sorted(p.name for p in OUT.iterdir() if p.suffix in ('.jpg', '.png', '.json') and p.name != 'art.json')
    (OUT / 'art.json').write_text(json.dumps({'files': files}, indent=1) + '\n')
    print('art.json:', files)


if __name__ == '__main__':
    kind, *args = sys.argv[1:]
    {'bg': bg, 'tex': tex, 'cut': cut, 'index': lambda: None}[kind](*args)
    index()
