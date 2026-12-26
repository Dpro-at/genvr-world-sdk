---
name: genvr-item-maker
description: >-
  Turn a drawing into a 3D item for the Simple (cartoon) style with Blender: read the outlines from the
  drawing, build each drawn part, paint it, compare it with the drawing from the reference view and eight more angles and export three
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
| `quad` | `scripts/quad.py` | animals and other items drawn in three-quarter view: bodies, heads, limbs, paws, eyes, fur, fins |
| `soft` | `scripts/soft.py` | clouds, foam, mist, anything heaped from soft rounds, and smooth balls |
| `wet` | `scripts/wet.py` | places drawn from above: cut stones, planks, round walls, grass, flat and falling water |
| `views` | `scripts/views.py` | drawing beside model, and eight other sides, in one picture |
| `export` | `scripts/export.py` | three levels as `.glb` |

**Needs:** Blender 4.2 or newer (free), and Python with Pillow for `grid.py`. Look for Blender first (macOS:
`/Applications/Blender.app/Contents/MacOS/Blender`). If it is missing, ask the owner before installing it.
**Not possible yet:** Studio takes imported characters, but not a person's own item in a place. The result is a
`.glb` file. Say so before you start. Items of the built-in catalog go through `world-sdk/tooling/pack-drawn.mjs`.

## Eight rules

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
6. **No scenery.** Leave out grass, stones and ground of the drawing: the item must stand anywhere. Exception: a place
   that is itself the item (a pond with its stones, a bridge over its stream).
7. **Only drawings the owner may use.** Do not copy a protected character or a brand.
8. **Improve the skill on every item.** When a comparison reveals a reusable improvement, reproduce the
   problem, add the fix here or in the relevant helper, and verify both that item and an earlier one.
   Record the evidence and remaining differences. Keep individual dimensions and designs in the item folder.

## Comparing a turned pose

For a three-quarter drawing, append `--azimuth 140 --elevation 10` to the comparison command, adjusting
both angles in degrees to suit the drawing. Zero looks from negative Y, 90 from positive X. Positive
elevation looks down. Set GROUND at the projected centre of the footprint. Keep planted feet on the
same plane even when they end on different rows in the picture. Turn the head relative to the body
in the mesh. Use the same camera options on clay and colour, checking the underside for paw contacts.
Use `--clay` on the unpainted file for lit neutral geometry. For a painted file, optional `--cpu` uses
Cycles with backface culling for ink shells. Both modes leave the source file untouched.
Check bent tubes from below. If a tip looks hollow, orient each cross-section across the local path,
then taper it before the end cap. Inspect the result from both sides with outlines enabled.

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
- `rod`: a tube rounded through a few points. `birdfoot`: toes with claws. `web`: a foot with skin between the toes.
  `ball`: wattles, berries, knobs.
- **Bent necks and tails:** `TOP` and `BOT` need the same number of points, and point n of one belongs to point n of
  the other. Pair them so that the lines between them cross the body and never each other.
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
- **A group is one thing.** Feathers, scales, leaves or roof tiles that lie together share one colour run and get
  **no frame each**. Use `plume` (same colours as its neighbours, a soft seam in its own hue), not `feather`, which
  is for a single feather standing alone. A dark line belongs only round the whole group.
- `finish(name, {'Body': .006, 'B1': (.006, .014), '*': 0}, ink)`: outline thickness per part. A pair is
  (thickness, how far to push the line under): give each part of a group its own lift plus a little, so all lines
  lie under the group and only its outer contour shows. The ink is a very dark tint of the item, not black.
- `Under(a, X, Z)` remembers the colours of a painted room; paint the root of a feather with it
  (`a[:] = a + (under(x, z) - a) * k[..., None]`) and the root disappears into the plumage.
- `leaf_(name, stem, tip)`: a green leaf with veins, for a `pillow`.
- Make every room **before** `finish`; what comes later is missing and turns black.

## Animals and turned drawings (`quad.py`)

Most animals are drawn half from the front. Do not trace such an outline flat: build one symmetrical body in its own
frame and look at it with the camera of the drawing. Set `AZ`, `EL`, `GROUND`, then run `draw.py` and `quad.py`:

```python
AZ, EL, GROUND = 32., 10., 1010.                       # turned to the viewer, camera above, row of the feet
trunk('Body', [(318,860,40,36), ...], 24)               # middle line in the picture, half height, half width; tail to neck
H = Frame(955, 335, 20, 8, 4)                           # head: middle in the picture, yaw, pitch, roll
skull('Head', H, [(-196,-50,110,90), ...], 26)          # rings along the head: how far forward, top, bottom, half width
eye3('Eye', 'Head', 920, 312, 54, 13, H.mir, look=H.f * .35)   # drawn place, size, bulge; the far eye comes by itself
limb('Fore R', [(640,690,-140,62), ...])                # drawn place, side distance (negative: near side), radius
# PAINT
a, t, v, x, z, gx, gy, gz = tex('Body', 560, 400)       # colours; angle (0 back, 180 belly); share along; place in the picture
fur(a, x, z, [(820,480), ...], 'f0cfa0', 1, 4)          # a region with the outline you read from the drawing
```

- **Find AZ** from pairs: both eyes, ears or feet. 0 is seen from the front (use `across(cx)` as mirror), about 30-35
  is the usual three-quarter view. Compare with `views.py --azimuth AZ --elevation EL`.
- `trunk` bodies, necks, tails in the middle · `swept` anything along a line in space · `snake` long bodies ·
  `card` + `fins` flat drawn pieces (ears, fins, wings) · `skirt` manes · `paw`, `hoof`, `nails` feet ·
  `ball` knobs · `hold(part, px, row)` a point on the skin with its direction, to put something on it.
- `swept` parts that curl (tail tips, tentacles) need `face=(0,1,0)`, else they twist.
- Limbs start **inside** the body with a small radius; feet with `flat_at` lie on the ground at any drawn place.
- What is painted by picture place lands on both sides. Marks of the front only: multiply with `(t < 180)` or a side mask.
- `spots`, `hair`, `stroke`: drawn marks, each at its own place. No random spots where the drawing has counted ones.
- **Paint faces in head coordinates**, not in picture coordinates: `p = points - H.o; u = p @ H.f; side = abs(p @ H.s); w = p @ H.d`.
  Both cheeks match and nothing shines through on the back of the head. Muzzle patches get an arched upper edge. Call
  `nape` before `Under` when a mark still shows behind.
- The far eye, ear or chin sinks into wool or a thick neck: `H.o = H.o + VIEW * 60` to `150` moves the head towards the
  viewer and keeps its place in the drawing.
- Legs end **inside** the hoof or paw (one more limb point about 40 lower), a collar is a ring round the cross-section of the
  neck, nostrils are small parts of their own, and the normal of a turned ear contains `VIEW`, or the ear becomes a spike.
- Birds: two wattles stand apart on the left and right of the beak; a neck cape follows the body and loses its line at the top.
- `wool` (`soft.py`) makes a fleece of rounds on a rounded box, painted with `billow`.

## Clouds, foam and other soft heaps (`soft.py`)

```python
heap('Cloud', [(400,620,180,150), ...], front=[...], mass=[([(700,640,120), ...], -120, 760)])   # rounds read from the drawing, banks in front
# PAINT
a, x, y, z, M, g, t = heaped('Cloud', 1000, 1000, 'ffffff f4f8ff dce8fc b4ccf0')
```

- `heap` joins the rounds into one skin. `heaped` paints the light like a painter: the upper round first, then the next
  one in front, each with a light upper edge and a shade thrown on the one behind. Light from the 3D shape alone looks
  like a turtle shell (hard cells) or like plain fog (too smooth).
- Put a few big filler rounds behind the drawn ones, or the sky shows through. `globe` for sun, moon and balloons.
- `place(name, w, h)` gives every painted dot its spot and direction in space, for any part with its own unwrapping.

## Water, stones, wood and walls (`wet.py`)

Ground scenes are drawn from above: `EL` about 35 for ponds and rivers, 20 to 25 for waterfalls, wells and bridges.
Run `draw.py`, `quad.py`, `soft.py`, then `wet.py`.

```python
sheet('Water', [(140,560), ...], 10.)                    # flat water with the drawn outline, 10 above the ground
boulder('Rock', 440, 450, 310, 185); harden('Rock')      # each stone: drawn middle, foot row, width, height
tussock('Blade', 600, 330, 290, 190); grow('Blade')      # one clump: root, width, height
# PAINT
facets('Rock', 1000, 430, STONE); lawn('Blade')          # flat facets with light edges; grass
flow(b, x, z, LEFT, RIGHT, 90, ['84dcff', 'ffffff'], 6)  # marks that follow the stream between its two banks
```

- **Water is flat marks, not shapes.** Still water: `still` (short level strokes). A river: `flow`. A line of light with a dark
  band beside it where water meets the bank. `ringmark` only where the drawing has a ring round a stone or post.
- `drape` + `falling` for a fall, `puffs` + `heaped` for the foam at its foot. `slab`, `post`, `arc`, `ringwall`, `cut` for planks,
  posts, blocks. Every plank and block is its own piece; all pieces of one name are joined by `harden`.
- `crown` and `hang`: plants on top of a stone and down its side. `pads`, `padcol`: floating leaves.
- **Look from the side before you finish.** A stone, a pool or a post can fit the drawing and still hang in the air behind it.
  Put a cliff under whatever lies high, and stand posts at the corners of the deck as built, not only as drawn.

## When it looks wrong

| You see | Do this |
|---|---|
| Every feather has its own frame and its own shine, the wing falls apart | one `plume` colour run for the group, line pairs in `finish`, so one contour for all |
| Black stripes seen from behind or above | full outline shells under a group: use the line pairs, they are flat rims |
| Two thin lines side by side round a wing | the base plate and its line are apart: small push (.002) and a wider painted edge |
| Pale or dark step at the root of a feather | root has another colour than what it grows from: use `Under` |
| Generic, "like any bird" | outlines were guessed: read them again from close-ups |
| Feathers melt or have jagged edges | layers too close: raise each by 3 or more, swell less |
| Marks smeared on the front | they were painted from the side: use `chest` |
| Pattern looks like fish scales everywhere | keep only the marks the drawing has; let the base show between them |
| Feathers look glued on | let their roots sink into the body (lower lift towards the root) and fade the root to the body colour |
| Tail or wing is a thin blade from above | lean each feather outwards like a roof: lift grows from the upper to the lower edge |
| The drawing is a three-quarter view, side plates do not fit | build one whole symmetrical body in its own frame (forward, side, down); find the camera angle from pairs in the drawing (both eyes, both ears, both feet); carry every drawn point through that camera onto the body or wing surface and mirror it; compare with `views.py --azimuth A --elevation E` |
| The corner of an open beak or mouth disappears in the cheek | the head is wider there than the beak: make the head a little narrower at the beak, write the beak colours as one function of the place in the drawing, and use it on the beak and on the head |
| Corners on the head or beak | more points: `outline(..., 6)`, more rings |
| Wide mouth or beak from the front | make the face narrower in `Yb`, and the parts with it |
| A line runs down the middle of the breast from the front | tufts there carry their own contour: paint breast feathers on the body (`tongue`, `chest`), keep plates for the wing, crest and tail |
| Holes or slivers of the lower layer in a feather | two layers have the same or nearly the same lift: give every plate its own whole step, a wider one after the base plate |
| A fan or raised wing is a thin blade from the front | let the lift grow with the distance from its root, like a half open umbrella, and put the folded wing outside it with `np.maximum` |
| Many parallel feathers cost too many triangles | one sheet with a scalloped outline, the feathers painted as sectors from the root |
| The drawing faces left | build it as drawn (with a negative AZ) and give `export.py` 180 as the last number; 90 when it faces the viewer. Check in the level picture that all animals look the same way |
| The far eye is missing or a black sliver | turn it a little to the front: `look=H.f * .5` to `1.2`, `lift` 6 to 8; on a knob give `eye3` a (point, direction) pair |
| A part is one dark colour | it is inside out, only its outline shell shows: begin and end it with small rings, not with a flat end on the ground |
| Wings or fins show big dark patches | several `card`s share one first word but have different outlines: give each its own word |
| A mane looks like single leaves | layers of `skirt`, one inside the other, outline 0, instead of separate locks |
| All legs stand in one plane, thin from the side | let the side distance grow towards the feet |
| A spiral (shell, horn) shows no turns | radius of the tube about half its distance from the middle, inner turns nearer to the viewer, and a dark seam painted where one turn lies on the next |
| `AssertionError` with a room name | the 1024 picture is full: smaller rooms, `fins(..., sc)` .4 |
| Black toes or eyes | room missing or made after `finish` |
| Water as balls, rings and even waves | sheets that bend and tear, a few drawn foam shapes, no repeats |
| Stones look like cut glass | light edges only on the top, few facets, a warm front tone (`facets(..., front=.17)`) |
| Built walls much darker than drawn | walls face the viewer, not the sky: `front=.28` to `.30` |
| Tips of grass poke through a stone | the clump stands behind it: let its blades lean back, not to the viewer |
| A lotus or crown of petals is a ball of spikes | fewer, wider petals (`blade(..., petal=True)`), each ring steeper than the one outside it |
| Large items look cut open in the level picture | the check camera stands inside them: distance must grow with the size |
