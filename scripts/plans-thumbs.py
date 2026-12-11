#!/usr/bin/env python3
"""Blackline Plans: WebP card thumbnails (440 px, q72) for archive previews.
Cards load assets/plans-archive/v1/thumbs/<id>.webp and fall back to the full
<id>-preview.jpg when a thumbnail is missing. Run after adding previews:
    python3 scripts/plans-thumbs.py
"""
import glob, os
from PIL import Image
root = os.path.join(os.path.dirname(__file__), '..', 'assets', 'plans-archive', 'v1')
os.makedirs(os.path.join(root, 'thumbs'), exist_ok=True)
made = 0
for f in sorted(glob.glob(os.path.join(root, '*-preview.jpg'))):
    out = os.path.join(root, 'thumbs', os.path.basename(f)[:-len('-preview.jpg')] + '.webp')
    if os.path.exists(out) and os.path.getmtime(out) >= os.path.getmtime(f):
        continue
    im = Image.open(f); im.load()
    im = im.convert('L') if im.mode in ('L', 'LA', 'P', '1') else im.convert('RGB')
    im.thumbnail((440, 440), Image.LANCZOS)
    im.save(out, 'WEBP', quality=72, method=4)
    made += 1
print(made, 'thumbnails written')
