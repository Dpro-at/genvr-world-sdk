---
name: genvr-item-maker
description: >-
  Turn a drawing into a 3D item for the Simple (cartoon) style with Blender: read the outlines from the
  drawing, build each drawn part, paint it, compare it with the drawing from eight sides and export three
  light levels as .glb. Use when someone wants a new item, animal, plant, vehicle or prop that the catalog
  does not have, when a model does not look like its picture, or before judging a finished item. The same
  text and its scripts are served to outside agents by the MCP tool get_item_guide.
---

# Genvr item maker

One drawing in, one model out, that looks like the drawing. Blender does the building; these scripts drive it
from the command line, so no window has to be open.

| Part (`get_item_guide`) | File | What it does |
|---|---|---|
| `workflow` | this file | the way of working, read first |
| `grid` | `scripts/grid.py` | the drawing with numbered lines, to read outlines from |
| `draw` | `scripts/draw.py` | ways to build a shape: soft bodies, plates, tubes, rings |
| `brush` | `scripts/brush.py` | ways to paint: colour runs, strokes, drawn feathers, outlines |
| `views` | `scripts/views.py` | drawing beside model, and seven other sides, in one picture |
| `export` | `scripts/export.py` | three levels as `.glb` |

**Needs:** Blender 4.2 or newer (free), and Python with Pillow for `grid.py`. Look for Blender first (macOS:
`/Applications/Blender.app/Contents/MacOS/Blender`). If it is missing, ask the owner before installing it.
**Not possible yet:** Studio takes imported characters, but not a person's own item in a place. The result is a
`.glb` file. Say so before you start. Items of the built-in catalog go through `world-sdk/tooling/pack-drawn.mjs`.

## Seven rules

1. **One item at a time.** Show it, wait for the owner's yes, then start the next. No batches.
2. **Every outline comes from this drawing.** Never start from a ready body, a kit of parts or the last item.
   Two birds share tools, not shapes.
3. **Draw what is drawn.** Each feather, plank, window or leaf you can count in the drawing is its own part, or
   its own painted mark, in the same place and order. Replacing them with balls, circles, random strokes or a
   repeated pattern is the most common failure.
4. **Look, do not measure.** An overlap score of the outer line says nothing about the inside. Never report it
   as proof of a match. Compare with your eyes, part by part, and write down what differs.
5. **All sides count.** A drawing shows one side; people walk round the item. Design the front, back and top in
   the same colours and marks.
6. **No scenery.** Leave out grass, stones and ground of the drawing: the item must stand anywhere.
7. **Only drawings the owner may use.** Do not copy a protected character or a brand.

## The way

1. **Cut out the item** as `picture.png`. Blurry? Enlarge it, never redraw it.
2. **Read it.** `python3 grid.py picture.png grid.png`, then close-ups of the head, hands, joints and every
   crowded place: `python3 grid.py picture.png close.png 1000 20 1400 320`. The picture is always taken as 1400
   wide; write down the numbers on the lines. List the parts from back to front, with colours.
3. **Think about depth** before building: how wide is each part seen from the front, which part lies on which,
   where does the item touch the ground (`GROUND`, a row of the picture)?
4. **Build** `item.py` with `draw.py` (see below). Look at the plain shape from all sides first. Wrong shape is
   never saved by paint.
5. **Paint** `paint.py` with `brush.py`: big light-to-dark runs, then regions, then drawn marks, then lines.
6. **Compare:** `blender -b colour.blend -P views.py -- picture.png <GROUND> compare.png`. Name the three
   biggest differences, fix them, compare again. Usually three to five rounds. Stop when the differences left
   are smaller than the ones between two drawings by the same hand.
7. **Show the owner** the comparison and say plainly what still differs. Wait for the answer.
8. **Export** after the yes: `blender -b colour.blend -P export.py -- 01 0.25 0.75 0.45 0.2` (name, metres for
   1000 picture pixels, share of triangles kept for near, middle and far). Near stays under 30,000 triangles,
   far near 12,000 or less. Look at all three levels again.

## Building

`P3(x, y, z)`: x and z are picture numbers, y is the distance to the side. x points to the item's front (the
drawing looks right; mirror it if it looks left). A skeleton:

```python
import os
HERE = os.path.dirname(os.path.abspath(__file__)); GROUND = 1178.        # row where the feet stand
exec(open(TOOLS + '/draw.py').read())                                   # TOOLS: folder of these scripts
TOP = [(400,742), ...]; BOT = [(410,956), ...]                           # back line and belly line, tail to nose
def Yb(x, z): return puff(x, z) * .9                                     # half width; make the face narrower here
outline(TOP, BOT, (1228,160), 6); body()                                 # last point: tip of the nose
wingbed(80, 1060, 440, 960)                                              # smooth surface Yw a wing lies on
plate('W0 L', [(394,772), ...], lambda x, z: Yw(x, z) + 6, 8, .3, 5, 1)  # one feather: outline, lift, thickness, swell, cap, side
# PAINT
```

- `outline` + `body`: one soft form with exactly this side view. `plate`: flat drawn pieces, one per feather,
  scale or panel; raise each next layer by at least 3 or the layers cut into each other.
- `tube`: legs, fingers, branches, ropes (centre points with radius). `horn`: beaks, horns, claws. `loft`:
  rings along a line. `dome`: eyes.
  `pillow`: a closed form in the middle, swelled from its own outline (hooked beak, open jaw, fruit); `SWELL[name](x, z)`
  is its half width, to draw a dark line where it leaves the body. `tuft`: small hair or feather tips.
- For machines and buildings use plain Blender shapes with bevels for straight parts, and keep wheels, doors,
  rotors and wings as their own objects with the pivot at the real axle or hinge, so that they can move.
- Name both sides (`Leg L`, `Leg R`). The first word of a name chooses its paint, so both sides share it.

## Painting

`room('Leg', w, h)` gives a piece of the 1024 picture as `a` (colours) with `u, v` (0..1); one room per first
word. For the body, `X, Z = rib(u, v); Y = Yb(X, Z)` says which point of the drawing each dot is, so regions
are drawn with the same picture numbers: `mix(a, 'd9ccd9', soft(dist(curve(P), X, Z), 4))`.

- `bands` light to dark runs · `tongue` one drawn breast feather · `chest` the same on the front or back, where
  the side view sees nothing · `feather` a whole plate with shaft and fine lines.
- Pick colours from the drawing, not from memory. Three to five tones per region; light from above.
- Soft edges inside a region, clear edges between regions. Fill gaps between two regions with a colour between
  them, or the base shines through.
- `finish(name, {'Body': .006, '*': .0016}, ink)`: outline thickness per part. Outer lines thick, inner lines
  thin, and the ink is a very dark tint of the item, not black.
- Make every room **before** `finish`; what comes later is missing and turns black.

## When it looks wrong

| You see | Do this |
|---|---|
| Generic, "like any bird" | outlines were guessed: read them again from close-ups |
| Feathers melt or have jagged edges | layers too close: raise each by 3 or more, swell less |
| Marks smeared on the front | they were painted from the side: use `chest` |
| Pattern looks like fish scales everywhere | keep only the marks the drawing has; let the base show between them |
| Feathers look glued on | let their roots sink into the body (lower lift towards the root) and fade the root to the body colour |
| Tail or wing is a thin blade from above | lean each feather outwards like a roof: lift grows from the upper to the lower edge |
| Corners on the head or beak | more points: `outline(..., 6)`, more rings |
| Wide mouth or beak from the front | make the face narrower in `Yb`, and the parts with it |
| Black toes or eyes | room missing or made after `finish` |
| Water as balls, rings and even waves | sheets that bend and tear, a few drawn foam shapes, no repeats |
