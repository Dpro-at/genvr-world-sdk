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

## Screen films

Only the owner can record the screen. The browser asks them which screen or window to share, and you never see that
choice. So:

1. Plan the screen shots first: what to show, in which order, for how long.
2. Ask the owner to record each one with **Record the screen…** (in the AI director window or the Workflow).
3. Read the new recording's media id with `{kind:"inspect"}`. Fill the planned shot with `scene.plan.set`.
4. Add captions that name what happens on screen. Do not read out passwords, keys or personal data that a recording
   shows. If a recording shows one, tell the owner and ask them to record it again.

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
