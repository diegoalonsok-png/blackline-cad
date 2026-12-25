import sys, io, cairosvg
from PIL import Image, ImageDraw
from catalogo2 import *; B=B2
sel = [r for r in B if len(sys.argv) < 3 or any(r[0].startswith(p) or r[3] == p for p in sys.argv[2].split(","))]
n = int(sys.argv[3]) if len(sys.argv) > 3 else 7; c = 1540//n; H = c+16
im = Image.new("RGB", (n*c, ((len(sel)-1)//n+1)*H), "white"); d = ImageDraw.Draw(im)
for k, r in enumerate(sel):
    try:
        g = G(0, 0); r[5](g); p = Image.open(io.BytesIO(cairosvg.svg2png(g.svg(420).encode(), output_width=None, scale=(c-16)/420))).convert("RGB")
        x, y = k % n*c, k//n*H; im.paste(p, (x+(c-p.width)//2, y+(c-p.height)//2)); d.text((x+4, y+c), r[0]+f" {len(g.p)}", fill="red")
    except Exception as e: import traceback; print(r[0], traceback.format_exc().splitlines()[-3:])
im.save(sys.argv[1])
