# The drawing with a numbered grid, to read outlines from.  python3 grid.py <drawing> <out.png> [x0 y0 x1 y1 to look closer]
# The drawing is made 1400 wide first: the numbers on the lines are the numbers to write down. Needs Pillow.
import sys
from PIL import Image, ImageDraw
im = Image.open(sys.argv[1]).convert('RGBA'); im = Image.alpha_composite(Image.new('RGBA', im.size, 'white'), im).convert('RGB')
im = im.resize((1400, round(im.height * 1400 / im.width)), Image.LANCZOS)
x0, y0, x1, y1 = map(int, sys.argv[3:7]) if len(sys.argv) > 6 else (0, 0, *im.size)
k = 1400 / (x1 - x0); step = 100 if k < 1.5 else 50 if k < 3 else 20; im = im.crop((x0, y0, x1, y1)).resize((1400, round((y1 - y0) * k)), Image.LANCZOS); d = ImageDraw.Draw(im)
for x in range(-(-x0 // (step // 2)) * (step // 2), x1, step // 2):
    d.line([((x - x0) * k, 0), ((x - x0) * k, im.height)], fill=(200, 40, 40) if x % step == 0 else (150, 150, 150))
    if x % step == 0: d.text(((x - x0) * k + 3, 2), str(x), fill='black')
for y in range(-(-y0 // (step // 2)) * (step // 2), y1, step // 2):
    d.line([(0, (y - y0) * k), (im.width, (y - y0) * k)], fill=(200, 40, 40) if y % step == 0 else (150, 150, 150))
    if y % step == 0: d.text((2, (y - y0) * k + 2), str(y), fill='black')
im.save(sys.argv[2])
