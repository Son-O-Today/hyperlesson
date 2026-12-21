# contact sheet: python sheet.py out.png cell cols img1 img2 ...  (labels = file names)
import sys
from PIL import Image, ImageDraw
out, cell, cols = sys.argv[1], int(sys.argv[2]), int(sys.argv[3]); files = sys.argv[4:]
rows = (len(files) + cols - 1) // cols
S = Image.new("RGB", (cols * cell, rows * (cell + 18)), (90, 90, 90))
d = ImageDraw.Draw(S)
for i, f in enumerate(files):
    im = Image.open(f).convert("RGBA"); im.thumbnail((cell - 6, cell - 6))
    bg = Image.new("RGBA", im.size, (200, 200, 200, 255)); bg.alpha_composite(im)
    x, y = (i % cols) * cell, (i // cols) * (cell + 18)
    S.paste(bg.convert("RGB"), (x + 3, y + 3)); d.text((x + 3, y + cell), f.split("/")[-1][:40], fill=(255, 255, 255))
S.save(out)
