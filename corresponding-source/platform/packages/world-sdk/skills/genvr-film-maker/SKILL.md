---
name: genvr-film-maker
description: >-
  Use for planning, creating, editing or exporting films and episodes in GenVR Studio
  or preparing portable .genvrfilm projects. Covers Workflow shot plans, owner review,
  live Studio MCP recording, linking takes to scenes, multilingual dialogue and captions,
  sound, export and screen tutorials. Also use for GenVR anime and cartoon work involving recurring
  characters, poses, backgrounds and contact timing.
---

# GenVR film maker

For a product demo, follow [App tutorial walkthroughs](references/screen-and-pictures.md#app-tutorial-walkthroughs) for full-window framing, pointer timing and portable previews.

For Language Dialogue in E-Learning and for speaking anime or cartoon characters, follow [the performance and lip timing recipe](references/anime.md#language-dialogue-in-e-learning) when creating a film.

For new shots, start with [Plan and review](#plan-and-review). For anime or drawn characters, use [Animating a character](references/anime.md) for staging and timing.
You can prepare the art and a timed preview offline. For work inside the editor, discover
the connected host and verify which layers it can actually import, play, edit and export.
For a live world recording, build the world first with `genvr-world-builder`. Build and
Filming share the same live world.

The guide has parts. Read the one you need:

| Part | File | Read it when |
|---|---|---|
| `workflow` | this file | always, first |
| `discovery` | [references/discovery.md](references/discovery.md) | every session: find all tools, how Dpro/MCP connect, update this skill |
| `tools` | [references/tools.md](references/tools.md) | choosing an operation, or an operation refuses |
| `languages` | [references/languages.md](references/languages.md) | dubbing / captions in more than one language |
| `series` | [references/series.md](references/series.md) | several scenes, episodes or a recurring cast |
| `character` | [references/character-continuity.md](references/character-continuity.md) | reuse the same character, costume and props across shots or styles |
| `anime` | [references/anime.md](references/anime.md) | generate backgrounds and timed character poses, check contact or plan an editable 2D shot |
| `film-file` | [references/film-file.md](references/film-file.md) | package a silent shot, prepare scene metadata or open a .genvrfilm example in Studio |
| `lessons` | [references/lessons.md](references/lessons.md) | a lesson or school topic: lesson plan, parts, quiz, owner-only checking |
| `screen` | [references/screen-and-pictures.md](references/screen-and-pictures.md) | picture shots, screen recordings, tutorial/explainer films, AI director fields |
| `mistakes` | [references/mistakes.md](references/mistakes.md) | before exporting, and when something looks wrong |

## What you can and cannot do

- You control the **live, already open Studio** through the host's live connection. Check
  the connection once using the [session setup](references/tools.md#load-once). Offline film files can be prepared without a live recording session.
- Characters, motions and voices come from the **host's private library** and the built-in ones.
  List them (`user_avatar_library`, `list_avatar_motions`, `avatar_voice` `voices`) and use only returned IDs.
- Private library files (characters, motions, voice references) stay on the device. Never upload,
  publish or embed them anywhere, and never claim a film may be published: publishing and licence
  questions (for example third-party character/motion sources) are the owner's decision.
- Voice generation needs the host's local voice runtime. A failed or missing voice job is not speech.
- Mouth motion is baked into the recorded picture. Changing dialogue later means recording a new take.
- Imported characters need compatible facial controls for visible mouth movement; the Standard robot
  and the built-in human support it. Main characters with a look of their own act side by side; each different one takes time to load.

## Plan and review

1. Inspect the selected project, existing scenes, shot plans, recordings, look and languages. Reuse approved work. A request to caption, retime or export an existing film does not require a new shoot or a new plan.
2. Before making new pictures, video or sound for a shot, create or reuse its scene and write the shots in story order. Use [`scene.plan.add` and the other planning commands](references/tools.md#planned-shots) when available. If the owner asks to see a proposal before any project edits, keep it in chat first. For offline projects or older hosts, follow [the file workflow](references/film-file.md#plan-first-then-fill-the-shots).
3. **Show the plan in chat and wait for the owner's approval before generation or recording.** Include the action, camera, seconds per shot, total duration, intended sound or silence and any reused takes. If asked for changes, revise and show the affected plan again. Resume an already approved, unchanged plan without asking twice. Studio approvals for script lines and director steps remain separate.
4. After each take, verify scene membership and link the recording to the plan with `scene.plan.set` when supported. Inspect the saved result before moving on. If generation fails, leave the plan open for retry.

Example review message

> The 6.4-second scene stays silent. First, a wide shot follows the chef tossing a pancake for 2 seconds. Then a 1.4-second close-up shows the catch. We hold the chef's reaction in a medium shot for 3 seconds. Shall I animate these three shots?

## Live recording workflow

0. **Initialize once per session.** Use [Load once](references/tools.md#load-once) and the [discovery guide](references/discovery.md). Keep schemas available across shots.
1. **Check the selected Studio.** Reuse `place_id` and `session_id` for every `studio_action`. Use `inspect_studio` for the current world, actor and camera.
   A film can hold several worlds: use [`film_worlds`](references/tools.md#worlds-of-a-film) to list them, add one, open one and choose the world of each scene. Open a scene's world before you film it.
2. **[Plan and review](#plan-and-review).** Fit each live take within the host's recording limit (up to 30 s here). A longer planned duration does not extend that limit.
3. **Cast.** Plan it before the first scene: main characters, extras and animals with [`get_film_cast` and `film_cast`](references/tools.md#cast-of-a-film).
   When My avatar plays a part, `user_avatar_library` `list` → `assign` the character to `self`. Change the actor
   only before recording; recorded video keeps its actor.
4. **Choose actions.** `list_avatar_motions` (query by name/category). Preview with `present_avatar`
   `{event:{kind:"animation",target:"self",animation:"<id>",duration:<ms ≥ 200>}}` and expressions with
   `kind:"expression"`. Use the returned IDs in cues.
5. **Write the dialogue.** For silent work use [caption-only tracks](references/film-file.md#optional-scene-and-language-data) and skip voice generation. For approved speech, use `avatar_voice` `voices` → pick a saved voice per character and language.
   Set the cues with `studio_action {operation:{kind:"cues",cues:[...]}}` (id, actor, label, action,
   start, end, text, volume; optional `at`/`to` positions). Generate each line's audio with
   `{kind:"dialogue_voice",cue_id,voice_id,language}` and check `{kind:"dialogue_preview",cue_id}`.
6. **Camera and light.** `set_camera` presets or timed path stops; `{kind:"lighting"}` for spotlights.
7. **Close Avatar Live** (`present_avatar {event:{kind:"display",open:false}}`) — recording needs the
   rendered world viewport.
8. **Record.** Timed: `{kind:"record"}`. Manual: `{kind:"manual_record",action:"start"}` … act …
   `{kind:"manual_record",action:"stop"}`. Every operation returns a `job_id`: poll `get_capture`
   `{place_id,job_id}` until `done` **from the same MCP client process** that started it.
9. **Link and check the take.** Use `{kind:"inspect"}` to match the picture clip, its `startSeconds` and its **media ID**. [Fill the planned shot](references/tools.md#planned-shots) with that media ID. Check cues, sound and captions against the timeline.
10. **Languages (optional).** One picture, one voice + caption track per language — see
    [references/languages.md](references/languages.md).
11. **Sound.** Ambience gain with `clip.set` on `soundType:"ambience"` clips only; import music/effects
    with `sound_import`. Never change dialogue gain to fix ambience.
12. **Export.** Shot: `{kind:"export",shot_id:"<picture CLIP id>",width,height}`; full film: omit
    `shot_id`. A film in several sizes: one export per `size`, and per `part` for stories, after
    [checking the framing](references/tools.md#video-sizes-and-stories). The active dialogue language decides the exported voice and captions. Read the
    result path/MIME from `get_capture`, then report duration, size and language that were actually checked.
13. **Report honestly**: what was recorded and exported, which IDs, what failed and why. Save the project.
14. **Update the skill** with anything new you verified this session (see discovery, step 3).

## Verifying a live recording

- The correct take appears on the timeline and fills the intended plan entries. Sound matches the brief, including silence.
- Each requested language has aligned captions and, if requested, a verified voice track.
- The export file was produced and its duration/streams were checked.
- No private file left the device and nothing was published.
