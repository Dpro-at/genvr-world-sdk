# Animating a character with drawings

## Language Dialogue in E-Learning

When a user requests Language Dialogue (learn-dialogue), apply this recipe inside E-Learning. Selecting or opening a look is a preview action. Start generation only on a creation request. For another anime or cartoon look with dialogue, keep its art direction and apply the same performance checks.

1. Choose one everyday goal, level and language. For a vertical short use a 9:16 frame, title, level, episode, an illustrated stage and up to three dialogue pairs per scene. Keep the speaker name, line and optional translation outside the drawing. Support German, English and Arabic, with right-to-left shaping for Arabic. For a series keep a cast sheet, outfits, voice assignments, lesson numbers and taught vocabulary across episodes.
2. Lock the cast and make a clean background for each shot. Draw separate facial expressions, mouth shapes, shoulders, elbows, wrists, hands and props or use an available character rig. Use original fictional characters. No real student data.
3. Give each utterance a speaker, start, end and timed mouth poses. For silent previews mark syllables in the spoken language and animate a closed rest, lip closures, narrow vowels, rounded vowels and open vowels with smooth transitions. Keep listeners quiet. With approved speech, align to the actual voice and retime after dubbing. Never call silent timing audio sync.
4. Stage a specific action per scene. Animate anticipation, reach, contact, hold and release. Keep a prop still until touched. For a wave, pivot the hand about the wrist and change direction naturally. Draw in-between poses for changing silhouettes. Avoid whole-image warping. A still montage or camera move alone does not satisfy character animation.
5. Highlight exactly one active line and its translation. Preserve editable cues separately. Check the first, contact, release and last frames for seams, extra limbs, mouth timing, finger placement and legibility. Verify playback and export. If the host cannot animate joints, render an animated take offline and report which parts are baked in. If only static images are available, report a storyboard and do not claim finished animation.

Use this route for an original 2D short, an anime cut-in or a cartoon loop. The deliverables are artwork, timings and a rendered preview. Check [Studio discovery](discovery.md) before promising an editable film. This workflow can run offline without opening a world.

For a recurring character, read [Keeping a character recognisable](character-continuity.md) before generating any new artwork.

## Choosing a look and opening an example

Inspect the film that actually opened. A picker with installed examples can open an editable film. Without an example it can start empty. Read `film.settings.look` when available and preserve the existing cast, plan, clips and sound. Reuse an approved plan for the same work. Opening an example alone does not request new media. Keep the active project safe before switching. Check the [file guide](film-file.md#plan-first-then-fill-the-shots) for older hosts.

For a new sequence, [plan the shots](tools.md#planned-shots) first. Describe poses, contact frames and holds inside the proposed shots. Show the plan in chat and wait for approval before generating character sheets, plates, recordings or sound. A continuous action can use multiple planned beats linked to the same recording.

Choose the representation deliberately. Drawn cels use registered pictures and timed holds. The host's own 2D character system uses its own supported controls. Rigged three.js characters use their compatible skeleton, motions and expression controls. A cel sheet cannot provide a rig or editable body joints. Ask before changing the representation of an approved character.

## Plan a readable action

1. Preserve the approved media, sources and timings in a versioned folder. Verify the copy before replacing anything. Keep private references local. Check cost and permission before using paid generation.
2. Write the action in one sentence. Mark anticipation, contact, consequence and recovery on an integer frame clock. Decide which foot stays planted and where the viewer should look. Pick the loop boundary or the cut back to the first shot.
3. Pick one approved character reference. Record proportions, costume, palette, key light, facing direction and camera height. Keep a prop that leaves a hand on its own layer. Give each story its own performance.
4. Draw a clean plate for each location. Match the perspective and light of the character, leave room for the action and mark the ground line. Inspect for baked-in actors and duplicate props. Separate any foreground occluder, moving vehicle or shadow.
5. Draw the body keys, inspect them in order, then add breakdowns where a silhouette change is hard to read. A portrait insert can carry a blink, gaze shift and reaction. Mark the cut in and out so a full-frame close-up replaces the wide view.

Example art direction for the body sheet

> Draw the same original athlete in 16 consecutive poses in a square 4 × 4 grid, in reading order. Keep the camera, kit and light fixed. Show the approach, knee bend, jump, backswing, palm strike, follow-through and soft landing. Leave clear margins around the hands and feet. Use solid lime outside the figure and keep lime out of the costume. Omit the ball, scenery, lettering, grid lines, speed streaks and cast shadow.

Example plate direction

> Empty indoor volleyball court in afternoon light. Aim across the court at player height. Leave the left approach and upper centre open. Light from high left. Show floor lines in perspective. Leave the net, athletes and ball for separate layers.

## Prepare and register the cels

- Keep the original sheets. Prefer clean alpha where available. For a keyed sheet, sample its backing colour, soften the alpha at edges and suppress spill. Inspect hair and hands on both light and dark. Remove stray islands cautiously. Check each crop and adjust uneven row or column boundaries by hand.
- Number cells from zero, left to right then down. Record the source, cell, native size and pivot for each pose. In a planted pose register the supporting foot. For a jump use the hips and a continuous travel path. In a close-up match the eyes. Retain the full cell or compensate for any trim.
- Hold drawings for different lengths. Use new drawings for turns, changes of weight, hands, expressions and overlap. Animate translation, camera and secondary elements independently. Watch the actor against a fixed background first.
- Store timed exposures as half-open ranges `[from, toExclusive)`. Share an image when a held pose returns. A 6.4 s loop at 20 fps has 128 output frames, numbered 0–127. The number of drawings is smaller. Choose another cadence when the performance calls for it.

## Contact example from Sports anime

The 1024 px preview cuts from the approach to a face insert at frame 23, then back to the wide at 45. Keep the strike in one unbroken wide shot. The plant, take-off, strike and landing can be reviewed separately.

| Output frames | Body cell or insert | Check |
|---|---|---|
| 0–22 | Approach | Feet track the floor |
| 23–44 | Portrait | Gaze leads the cut |
| 45–76 | Body 03–09 | Ball approaches the rising hand |
| 77–78 | Body 10 | Palm touches the ball at 3.85 s |
| 79–93 | Body 11–12 | Ball clears the tape and the arm follows through |
| 94–127 | Body 13–15 and 14 | Knees absorb the landing |

Compute the hand from the pose pivot, scale, rotation and translation in scene coordinates. At frame 77 the source palm is (246, 24), pivot (144, 163), scale 2.1, ball radius 39. The centre at contact is the transformed palm plus (0.94r, −0.34r). With `m = frame − 77`, add `(2.55m, 1.04m(m+20))` on approach and `(31m, 12m+0.43m²)` after the hit. Both paths meet at zero. Change spin on impact. Apply the same camera to player, ball and net. Check frames 76, 77 and 78, plus the crossing at the net. Recalculate for a different drawing, size or frame rate.

## Hand off to the editor one action at a time

**Host work still needed in the reviewed preview.** The film model accepts image media on picture tracks, but `media.add` is host-only and the reviewed picture renderer loads video. A host image import operation (proposed `media_import`) and still-image drawing in preview and export are prerequisites. Do not issue speculative operations. If either is missing, deliver the cels, timings and offline preview and explain the gap.

Once discovery and a small import/playback/export test confirm support, follow this sequence in an authorised working copy.

1. Reuse **AI director** for progress, **Workflow** for the picture shot, the timeline for clips and **History** for revisions. Inspect the active session and the available command schema. Use the supported director start and claim flow. Respect the owner's autonomy setting. Use `each` when the owner wants per-step review.
2. Add the plate on V1, timed transparent body cels on V2 and portrait inserts on V3. Leave a gap in V2 under a full-frame insert. Keep props, effects and sound independent where supported. Verify alpha on any rendered overlay. Start with one short per film. Budget for 120 media items, 128 MiB, 200 clips per track and eight tracks per kind in the reviewed version.
3. For each visible action send a labelled `director.step` in the running state, for example “Sports · jump”. Import each distinct image once through the verified host route. Use returned IDs. Send separately labelled edit commands so History preserves the stages. A single batch merges history. Start with key poses, then in-betweens, then contact and secondary motion.
4. Read shot boundaries from the shot list and individual poses from the exposure table. Convert absolute boundaries to film ticks, then subtract for duration. At 20 fps each frame uses 12,700,800,000 ticks. An image has source duration zero. The clip sets the hold. Map the source pivot to the editor's transform origin and units. Use `clip.transform` for placement and `key.add` with clip-local times for moving placements. Keep drawing changes discrete.
5. Inspect the resulting clip IDs and times and check the visible pose. Use the returned step ID to complete the same step. Keep steps at action level within the host limit. Mark the step done only after verification. Wait for the owner's approval in per-step mode. Respect pause, stop and manual edits. On failure mark the step failed and report the last confirmed action. Re-inspect before retrying to avoid duplicate clips.
6. Reopen the working copy. Retime one drawing, undo it and verify adjacent layers and sound. Compare preview with export at the contact and the loop seam before calling it editable.

## Review and deliver

Inspect the first, last and contact frames, a storyboard strip and full playback at normal speed and half speed. Look for slipping feet, edge spill, repeated objects, clipped extremities, jump cuts and drift. Check duration, frame count, dimensions, loop behaviour and any intended audio. Keep source art, registration, exposure tables, render instructions and a versioned preview together. Report what actually played in the editor separately from offline renders.

