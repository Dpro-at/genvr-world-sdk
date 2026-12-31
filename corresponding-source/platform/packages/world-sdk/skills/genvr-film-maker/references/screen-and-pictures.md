# Screen films, picture shots and the AI director

Use this page for a tutorial or explainer that shows a screen or still pictures, and when you work as the AI director.

Check the host first with `{kind:"commands"}` and the operation list. A feature that is missing there is not in this
Studio yet: say so and use what is there.

## Picture shots

A picture shot is a still picture shown as a silent shot with a slow camera move. Use it for a diagram, a photo the
owner gave you, or a picture you made for the film.

```json
{"kind":"picture_import","name":"Pizza in eight slices","mime":"image/png","data":"<base64>",
 "move":"in","seconds":4,"scene_id":"<scene>","plan_id":"<planned shot>"}
```

- `move`: `in` (move closer), `out` (move back), `left`, `right` (pan), `still` (hold still).
- `seconds`: 1–30 (default 4). The picture is at most 8 MB.
- With `plan_id` the picture fills that planned shot. Without it, the shot is added at the end of the film.
- The shot is made in real time. Keep the Studio visible until it returns the shot's media id.
- Use only pictures the owner gave you, pictures you made, or pictures whose licence allows it. Never a picture of a
  pupil or of a real private person.

## Picture layers

A layer is a still picture that lies above the film and keeps its transparent parts. Use it for a drawn figure over its
background, a logo, or a sign in front of the picture. It needs a host whose `picture_import` accepts `layer`.

```json
{"kind":"picture_import","name":"Runner 2","mime":"image/png","data":"<base64>","layer":true,"start":1.5,"seconds":0.15}
```

- Send a PNG or WebP with a really empty background. A painted white or checkered background is not transparent.
- Drawings that follow each other go on one track. A second figure at the same time gets its own track above.
- `layer.place` (`media`, `start`, `duration`) uses the same picture again without sending it twice. Every picture counts
  toward the film's media limit, so reuse drawings.
- Move only the layer that acts: `clip.transform`, keys, `shake` and `blur` on the figure leave the background sharp and still.
- A layer cannot fill a planned shot. Look at one frame per layer before you go on.

## Action effects

Four drawn effects play once over the length of their layer. Add them with `adjustment.add` (`effect`, `start`, `params`,
optional `duration` and `track`). Check `{kind:"commands"}` first: an older Studio does not list them.

| `effect` | Length | Main settings |
|---|---|---|
| `slash` | 0.4 s | `x`, `y` (middle of the cut), `angle`, `length`, `width`, `curve` (its sign turns the bow over), `color` |
| `sparks` | 0.6 s | `x`, `y`, `angle` and `spread` (360 = all around), `reach`, `count`, `size`, `gravity`, `color` |
| `dust` | 0.9 s | `x`, `y` (the ground point), `angle` (270 = up), `spread`, `reach`, `count`, `size`, `color` |
| `impact_wave` | 0.5 s | `x`, `y`, `size`, `flat` (1 = round, 0.3 = lying on the floor), `bend` (bends the picture), `color` |

- `x` and `y` run from 0 to 1 from the top left corner. Angles turn clockwise: 0 is right, 90 is down. Lengths are parts of the frame height.
- Start sparks, dust and the wave on the contact frame, never before it. The slash starts with the swing.
- An effect lies above everything. To put dust or a wave behind a figure, give it its own effect track (`track.add`, then
  `track.move`) between the background and the figure layers.
- Keep `bend` low, or the point away from faces: the wave bends whatever it crosses.
- Change `seed` when the same effect comes twice, or both look alike. Place drawings and effects on whole film frames.
- Add `shake` for 0.2 to 0.35 s on the same frame for a heavy hit. Look at three frames of each effect: early, middle and late.

## Screen films

Only the owner can record the screen. The browser asks them which screen or window to share, and you never see that
choice. So:

1. Plan the screen shots first: what to show, in which order, for how long.
2. Ask the owner to record each one with **Record the screen…** (in the AI director window or the Workflow).
3. Read the new recording's media id with `{kind:"inspect"}`. Fill the planned shot with `scene.plan.set`.
4. Add captions that name what happens on screen. Do not read out passwords, keys or personal data that a recording
   shows. If a recording shows one, tell the owner and ask them to record it again.

## App tutorial walkthroughs

Use this pattern for a product tour with a full application window and an animated pointer. Keep a live recording, a demo rendered with sample data and a storyboard clearly labelled in the handoff.

1. Choose one task per topic. Start with a concrete question, show the action, then show what changed. For example, save a colour decision in My Project, switch tools and retrieve the approved colour. Use a demo workspace with fictional names such as Alex and Emma. Keep real accounts, chat history and notifications out of the capture.
2. Fit the entire window inside a 16:9 frame. Reserve space below it for captions. Keep the sidebar, title bar and footer visible. Use a quiet gradient behind the window and avoid decorative details. For small controls, add a separate detail shot while keeping the full view available.
3. Start with three six-second beats per topic. Move the pointer smoothly for about a second, highlight the target, show the click at contact and hold the result long enough to read. Vary timing for real loading and longer translations. Give each beat a short caption in a separate editable cue.
4. For a rendered preview, measure the target after layout and scrolling. Apply the same scale and offset to the pointer and the window. If the target is missing, flag the shot for review. Drive captions, highlights and pointer motion from the same clock so seeking and replay restore the right state.
5. For GenVR inside Girru, check My apps, open a local space in Studio and verify the live connection and the chat provider inside that space. Confirm which tools are available before demonstrating them. Keep publishing outside the walkthrough unless requested.
6. Review playback at normal speed and full screen. Check every transition, especially after resizing or switching languages. Keep any performance claim tied to the measured operation, dataset and device. Memory lookup time alone cannot establish total response time.
7. For a local handoff, package the runnable preview, editable sources and a README with startup, rebuild and verification steps. Test from a clean extraction. Exclude credentials, profiles, private projects and recordings containing personal data. Keep demo files out of the skill commit.

## The AI director

The owner can start a run in the Studio, or you can start one:

```json
{"kind":"command","id":"director.start","args":{"idea":"How fractions work","kind":"film","minutes":3,
 "autonomy":"each","category":"lesson","world":"none","look":"<look id>","skill":"explainer"}}
```

| Field | Values |
|---|---|
| `category` | `short`, `film`, `series`, `tutorial`, `explainer`, `lesson`, `ad`, `cartoon`, `anime` |
| `world` | `place` (film in the owner's place) or `none` (no 3D world: pictures, screen and text) |
| `look` | a look id from the Studio's look list |
| `skill` | `explainer`, `tutorial`, `story`: how you build the film |

These fields are optional. When the owner chose them in the Studio, follow them. Do not change them yourself. Then work
through the run as [tools.md](tools.md#project-and-story-commands) describes: claim it, report each step, and leave approvals to the
owner.

- `explainer`: one idea per scene, pictures and text, a short recap.
- `tutorial`: real steps in order, mostly screen shots, each step named in a caption.
- `story`: characters and scenes. See [series.md](series.md) and [character-continuity.md](character-continuity.md).
