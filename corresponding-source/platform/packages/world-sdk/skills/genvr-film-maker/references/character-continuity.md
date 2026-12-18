# Keeping a character recognisable from shot to shot

Use this when the owner says “use the same character”, specifies a cast or requests a sequence. Pair it with [the animation workflow](anime.md) and [series continuity](series.md). For a real Studio avatar, resolve the existing library ID with the live tools first. The names and fields below are local production notes, never invented Studio IDs.

## Establish the reference once

1. Inspect the approved cast and existing files. Reuse an approved drawing whenever possible. A new performance does not require a new character design. If several versions exist, use the version the owner selected. Keep private library material on the device.
2. Keep the approved full figure and face detail, plus side and rear views if available. Record fixed traits, relative heights, costume variant, handedness, important asymmetries and a neutral palette sampled from the art. Store file hashes. Preserve the master when proposing a new outfit or style. Name variants separately.
3. Record what can change for the new shot. Examples include expression, pose, view, lighting and wind. Keep character identity separate from art direction. When changing style, test one pose against the reference before producing a sheet.
4. Save the last accepted pose, exit direction, gaze target, contact hand, prop state, light direction and screen position for the next shot. Pass the approved master and that outgoing pose into the next generation if supported and authorised. If the tool cannot take references, reuse the existing cutouts or a rig. Flag any unverified resemblance.

### Local cast card template

```json
{
  "character": "pastry-chef",
  "version": 1,
  "reference": "cast/pastry-chef/v1/approved.png",
  "fixed": ["brown swept fringe", "white puffed hat with red band", "peach sleeves", "white apron", "red shoes"],
  "proportions": "Match the approved silhouette and head-to-body ratio.",
  "prop": "Black pan in the same hand, handle visible on screen right.",
  "mayChange": ["expression", "stance", "hat squash on impact"],
  "lastPose": "standing, pan down, eyes open, facing screen right"
}
```

Record hashes and real paths after choosing the images. Keep a separate card for each co-star and animal. Use a group scale chart for shared shots. Do not silently mirror a costume, hair part, print or dominant hand.

## Copyable instructions

Replace braces with real values and attach the referenced art through the authorised channel. Preserve the approved assets, prompt text, renderer version and offsets alongside the new take.

### Establish a new design only if one is needed

> Design one original {role} for {look}. Show the same character at the same standing height in front, three-quarter, profile and rear view on a plain field. Keep {fixed traits}, handedness and any asymmetry consistent. Include a separate close-up of neutral, focused and delighted expressions. Show complete feet and hands. No lettering, scenery or watermarks. Leave room around each silhouette.

### Generate the next performance

> Reference A defines the approved identity and costume. Reference B defines the opening pose only. Keep the identity, proportions, silhouette, colours and face from A. Begin precisely at B’s weight, gaze and hand position. Draw {poses} distinct phases of {action} in {columns} columns and {rows} rows in reading order. Stage the movement toward {screen direction}. Show {anticipation}, {contact}, {follow-through}, then {settle}. Keep the camera and character scale fixed. Keep {held objects} attached. Omit {independent objects} and background. Leave a margin around every extremity. Use {transparent or contrasting backing}. No labels or panels.

### Background and facial insert

> Paint the empty {location} for the same lens height, horizon, palette and light direction. Leave {action corridor} free. Place the floor at {ground line}. Keep {animated props}, cast, reflections of moving actors and foreground occluders out of the clean plate.

> Reuse A’s face and head proportions at a fixed crop. Draw eight consecutive expressions from {start} through {eye lead}, {blink} and {turn} to {end}. Preserve hairline, eye spacing, identifying marks and eyeline. Keep the light consistent. Include the same background in all cells for a full-frame insert. For an overlay provide clean alpha instead.

### Correct a failed frame

> Repair only {cell or short range}. Use the approved face and outfit from A, the entering silhouette from {previous} and the exit from {next}. Keep the foot planted at {point} and the contact at {frame}. Correct {specific defect}. Leave the other accepted drawings unchanged.

## Stage and review

- Separate the plate, main action, cut-ins, independently moving objects, foreground and sound. Use timed drawing holds and explicit joint or pivot paths. For a held prop, track its socket. At release inherit the position and direction. After contact compute the new motion from the same point. Keep the feet, pelvis and shadow consistent.
- For a toy, preserve material, bevels, joint count and contact shadows. For clay, keep texture and move on held poses. For cut paper, pivot at the pins. For manga, time the panels and the gaze. For silhouettes, read the weight in negative space. For pixel art, reuse the palette and snap to whole grid positions.
- Compare first, last, contact and extreme poses side by side. Check face, hands, limb count, planted foot, costume, light and silhouette. Verify the outgoing pose against the next opening. Reuse accepted frames and correct only the affected range. A reference improves consistency but cannot guarantee it.
- Read [the editor handoff](anime.md#hand-off-to-the-editor-one-action-at-a-time) before starting a live run. Keep one labelled step per action and reuse the step ID when completing it. Never mark an offline render as an imported, editable film.

