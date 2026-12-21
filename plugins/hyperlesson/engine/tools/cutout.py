# flat background -> transparent: flood fill from border pixels that match the top-left corner colour
# usage: cutout.py in.png out.png [tolerance]
import sys
from collections import deque
from PIL import Image, ImageFilter
src, out = sys.argv[1], sys.argv[2]
tol = int(sys.argv[3]) if len(sys.argv) > 3 else 28
im = Image.open(src).convert("RGBA")
w, h = im.size
px = im.load()
ref = px[2, 2]
def isbg(c): return abs(c[0]-ref[0]) <= tol and abs(c[1]-ref[1]) <= tol and abs(c[2]-ref[2]) <= tol
mask = Image.new("L", (w, h), 0); mp = mask.load()
seen = bytearray(w * h); q = deque()
for x in range(w): q.extend([(x, 0), (x, h-1)])
for y in range(h): q.extend([(0, y), (w-1, y)])
while q:
    x, y = q.popleft(); i = y*w + x
    if seen[i]: continue
    seen[i] = 1
    if not isbg(px[x, y]): continue
    mp[x, y] = 255
    for nx, ny in ((x+1,y),(x-1,y),(x,y+1),(x,y-1)):
        if 0 <= nx < w and 0 <= ny < h and not seen[ny*w+nx]: q.append((nx, ny))
soft = mask.filter(ImageFilter.GaussianBlur(0.7))
a = im.getchannel("A")
a = Image.eval(Image.merge("L", (a,)), lambda v: v)
from PIL import ImageChops
a = ImageChops.multiply(a, Image.eval(soft, lambda v: 255 - v))
im.putalpha(a)
bbox = im.getbbox()
if bbox: im = im.crop(bbox)
im.save(out); print(out, im.size)
