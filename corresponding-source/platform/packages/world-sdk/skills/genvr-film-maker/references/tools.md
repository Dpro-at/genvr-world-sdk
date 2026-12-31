# Film tools

## Load once

At the start of a live Studio session, resolve these names together if the client supports deferred tools. Intersect the list with the current MCP grants. Loading schemas does not invoke any actions.

```text
get_studio_capabilities list_studio_sessions select_studio_session inspect_studio
studio_action get_capture list_capture_sessions
film_worlds get_film_cast film_cast user_avatar_library list_avatar_motions present_avatar avatar_voice
get_camera set_camera reset_camera capture_photo record_video
get_design_guide get_avatar_guide
```

1. Check capabilities, list the sessions and select the intended one. Keep the same MCP client open. Record the returned place and session IDs. If no session is available, use the [offline project guide](film-file.md) for file work.
2. Run `studio_action` once with the following shape, substituting the active IDs. Poll the returned job through `get_capture`. Keep the returned editor schemas in memory for that server version, session and grant set.

   ```json
   {"place_id":"<place>","session_id":"<session>","operation":{"kind":"commands"}}
   ```

3. Reuse those schemas for every shot. Refresh after a reconnect, tool-list change, a different Studio session, a grant or version change, or a stale-schema error. Refresh **state** with `inspect` before using current project IDs. Check a failed operation before retrying to avoid duplicate edits.

The bundled SDK 0.3.0-preview.25 returned the names above from `tools/list` on 2026-12-17. This verifies the server definitions. Live access depends on the selected host. `sound_import` is a `studio_action` operation, so request only the parent tool. The same applies to `record`, `dialogue_track`, `language`, `command`, `batch` and `export`. The guide tools are reference material. Use `list_capture_sessions` for capture discovery and `record_video` for a standalone silent capture. Use the editor's `record` operation for a timeline shot.

## Host-only commands

The matching film registry marks these commands as host-only (`lesson.check` only where the host has lessons). Never submit them directly, in a batch or as part of a suggestion.

| Commands | What to do |
|---|---|
| `media.add`, `media.replace` | Use a supported recording operation or open a packaged film in a separate project. |
| `line.approve`, `director.approve`, `suggestion.mark` | Leave approval and keep/drop decisions to the owner in Studio. |
| `take.add`, `take.keep`, `take.remove`, `shot.take.remove` | Leave voice takes and deleting shot takes to the owner. |
| `lesson.check` | Only the owner marks a lesson part checked. Say the part is ready and ask them. See [lessons.md](lessons.md). |

## Calling the editor

All `studio_action` calls use `{place_id, session_id, operation:{kind:..., ...}}`. Poll `get_capture {place_id, job_id}` in the same client for a returned job until `done` or `failed`. For an editor command use `operation: {kind:"command", id:"scene.add", args:{name:"Hang time"}}`. For a supported batch use `operation: {kind:"batch", steps:[{id,args}], atomic:true}`. Check each ID and argument schema against the cached list. Use `inspect` to confirm the result and read generated IDs.

## Cast of a film

A film has main characters, extras and animals. Plan them before the first scene.

- **Main characters** have a name, a look, a voice and lines. They belong to the film, go into every world and keep the same look in every scene.
- **Extras** and **animals** are groups. They belong to the world they were placed in, move by themselves, have no lines and never look into the camera. A shot filmed again shows them in the same places.

`get_film_cast` reads the main characters, the groups, and the owner's library: id, name, set, `person` or the kind of animal. `film_cast { operation, ... }` changes them (the Avatar tab and Items › People and Animals):

| Operation | What it does |
|---|---|
| `main { main_characters: [{ cast, name?, character? }] }` | names the main characters and gives each one of the library's characters, all in one call. Each then plays itself: use its cast id as `actor` in cues (`at`, `to`, action, `face:…`, voice) |
| `place { kind, characters, x, z, count?, act?, radius?, name? }` | puts a new group in the open world. People `walk`, `talk`, `sit`, `watch`; animals `fly`, `rest`, `wander`, `follow` |
| `place { group, ...what changes }` | fills or changes a group, also one planned on the start page |

1. `get_film_cast` first. The start page may already have made "Character 1…" and "Extras" that wait for looks: use them, do not add new ones.
2. Name all main characters and give them their looks with one `main` call. An animal that talks is a main character too.
3. Open the world, build it, then `place` its extras and animals. Up to 60 in a group and 80 in a world; about six different characters are enough, each one more makes the world slower to open.
4. Say in each scene who is in it (`who`) and who is behind them (`groups`).
5. When the library has no fitting character or animal, say so and name the Store's downloads. Do not use a person as an animal.

Birds hop and land with a character's own moves; wings that beat are not there yet.

## Worlds of a film

A film or series made in 3D can hold several worlds of any look (Simple, Realistic, Voxel). The cast belongs to the film
and goes into every world. Each scene is filmed in one world. This is the world menu at the top of Filming and in a scene's Place.

Call the live tool `film_worlds { operation, ... }`:

| Operation | What it does |
|---|---|
| `list` | the worlds of the film (id, title, look, size, which one is open, its scenes) and `mine`: the owner's own games that can be added |
| `new { title?, style, size? }` | a new, empty world on flat ground; `style` blocky (Simple), realistic or voxel; `size` tiny (50 m, a room or one street), compact (150 m, the default), small (500 m), medium, large, huge or max; choose the smallest that holds the scene |
| `add_mine { projects }` | copies of the owner's games, by project id from `mine`; the games stay as they are |
| `open { world }` | save and go to that world. The Studio window connects again a moment later with a new session |
| `scene { scene, world }` | the world a scene is filmed in |
| `rename { world, title }` | the name of a world |
| `remove { world }` | take out a world that is not open and that no scene uses. Its copy is lost: ask the owner first |

1. `list` first. When a place of the story is missing, ask the owner: a new empty world, or one of their games.
2. `new` or `add_mine`, then `scene` for every scene that happens there.
3. `open` the scene's world, wait for the new session (`list_studio_sessions`) and run `inspect_studio` before building or filming.
   Build it with the `genvr-world-builder` tools: they always work on the open world.
4. A `record` with a `scene_id` whose world is not open is refused and names the world to open. Shots already filmed stay when a scene gets another world.

Outside the Studio, a host may make the film with its worlds at once. In Girru that is `genvr_spaces` `create` with `made_in: 3d_world`
and a look for a new world, or `worlds` for the owner's games.

## Session and library

| Tool | Use |
|---|---|
| `get_studio_capabilities` | what the live connection can do (filming, voice, avatarLive, privateLibrary, sharing) |
| `list_studio_sessions` / `select_studio_session` | the open Studio window; gives `placeId` and session id |
| `inspect_studio` | world style/kind, actor, animation, camera, `availableWorlds` |
| `user_avatar_library` | `list` characters (built-in + private), `assign` to `self` or a host agent, `play` a private motion. The bundled server exposes these three actions. The source also defines `delete` for imports, which requires the owner’s Delete in Studio. Only use it when the live schema lists it and the owner requested removal. |
| `list_avatar_motions` | `query`, `category`, `offset`, `limit`; each entry has `id`, `source` (`native` or `private-host-library`) |
| `present_avatar` | preview `animation` (duration ms ≥ 200), `expression`, `effect`, `notification`, `card`, `display` |
| `avatar_voice` | `voices`, `models`, `assign`, `speak` (async job → `job`), `replay`, `playback`, `recordings` |
| `set_camera` / `get_camera` / `reset_camera` | presets and timed path stops |
| `capture_photo` | PNG of the live view (job) |

## Film operations

Choose `operation.kind` within `studio_action`.

| kind | Fields | Notes |
|---|---|---|
| `inspect` | — | film tracks, clips (`id`, `media`, `startSeconds`, `endSeconds`), media, cues, actors |
| `commands` | — | discover editor command schemas before `command`/`batch` |
| `cues` | `cues[]`, optional `shot_id` | draft cues; each: `id`, `actor`, `label`, `action`, `start`, `end` (> start, ≤ 180 s), `text`, `volume` 0–2, optional `audio`, `voice`, `at`, `to[]` |
| `dialogue_voice` | `cue_id`, `voice_id`, `language`, optional `shot_id` | generates the line with a saved voice; line length sets the cue end |
| `dialogue_preview` | `cue_id`, optional `shot_id` | listen with mouth motion |
| `record` | optional `shot_id`, `settings`, `world_sound`, `live_actors`, `scene_id` | timed take with the draft cues; with `scene_id` the new shot joins that scene and the scene's own sound is used |
| `manual_record` | `action: start / stop`, optional `seconds` 1–30 (default 30) | live take: the person moves the character; `seconds` is the longest it runs; wait for stop's job before editing |
| `dialogue_track` | `cue_id`, `shot_id` (**clip id**), `language`, `start`, `append` | promotes a cue's audio + text to that language's voice + caption tracks |
| `sound_import` | `name`, `mime`, base64 `data` (≤ 8 MB decoded) | imports at the playhead; returns `media` and `clip` |
| `picture_import` | `name`, `image/png`/`jpeg`/`webp`, base64 `data` (≤ 8 MB decoded), `move` (`in`, `out`, `left`, `right`, `still`), `seconds` 1–30, optional `scene_id`, `plan_id` | a picture shot: the still picture as a silent shot with a slow camera move, added at the end; fills the planned shot when `plan_id` is given; made in real time, keep the Studio visible; returns the shot's media id. With `layer: true` (and optional `start`, `track`; `seconds` from 0.01) it lies above the film as a layer with its transparent parts. See [screen-and-pictures.md](screen-and-pictures.md) |
| `lighting` | optional `lights[]` | read or replace up to four spotlights |
| `export` | optional `episode` (chapter or episode ID; default the open one), optional `shot_id` (**clip id**) or `range: 'marked'`, `width` 320–3840, `height` 240–2160, optional `language`, `captions: 'picture' / 'none'`, `size` (`wide` 16:9, `tall` 9:16, `square` 1:1, `portrait` 4:5, `cinema` 21:9; replaces width and height), `part` (story part number) | full film, one shot or the marked In/Out; `language` keeps only that language's captions and voice (call once per language for one file each); WebM ≤ 40 MB |
| `voice` | `language`, optional `voice_id` (from `avatar_voice voices`) | speaks that language's captions onto its voice track; without `voice_id` the voice that fits: the cast's, the owner's chosen one, a free one, or an installed engine; returns `voice` (who spoke) |
| `language` | `action: 'make_missing'`, `what: captions / voices / both`, optional `languages[]` | fills what Film settings asks for: captions from the film's voice, dubbed voice for text + voice languages; returns `done`, `skipped` (with the reason) and `status` |
| `undo` / `redo` | — | one editor step each |

### Planned shots

Use [Load once](#load-once) and inspect `film.scenes` before editing. A scene holds the written plan in `plan[]` and the actual recording IDs in `shots[]`. An older film can omit `plan`. In a host without the planning commands, keep the plan in chat or in a [compatible offline project](film-file.md#plan-first-then-fill-the-shots). Never report a card as saved without checking it.

These are editor command IDs for `operation.kind: "command"`. Each individual command is one undo step. The table uses `?` for optional fields.

| Command | Arguments | Effect |
|---|---|---|
| `scene.plan.add` | `{scene, name, seconds, action?, camera?, index?, shot?}` | Insert at a zero-based index or append. Save the returned plan ID. Omit `shot` for new work. |
| `scene.plan.set` | `{scene, plan, name?, action?, seconds?, camera?, shot?}` | Change just the supplied fields. Use a video media ID for `shot`, or `null` to clear the link and keep the take. |
| `scene.plan.move` | `{scene, plan, index}` | Move the entry within the written plan. The recorded clips stay in place. |
| `scene.plan.remove` | `{scene, plan}` | Delete only this plan entry. Its recording and timeline placement remain. |

A scene accepts up to 50 entries. Use a name of 1–60 characters, action up to 600, camera up to 120 and a finite duration of 0.5–180 seconds. An omitted action defaults to empty. Include the action and camera when drafting. Indices are integers from 0 to 50, capped at the end of the list. A live take has its own shorter limit.

1. Reuse an existing scene or run `scene.add` and read its ID from the completed job's `result`. For each missing shot, add an entry in story order. Keep the returned ID with its scene. To revise an existing entry, use its ID from `film.scenes[].plan[].id`. Inspect before retrying an interrupted operation.
2. **Show the ordered plan in chat and wait for approval.** Include what happens, the camera, timing, total duration, any dialogue and intended sound. A plan-only request ends here. A director run in `auto` or `end` mode does not imply consent to generate a new plan. Check any paused director step separately.
3. After approval, make one take at a time. For a new timed recording use `record` with `scene_id`. Inspect the new picture clip and match its `media` to a video in `film.media`. A successful new recording with `scene_id` already joins that scene. If a separate recording is unassigned, run `scene.shot {scene, media}` once. Repeating this command can reorder a scene or take the recording out of another one.
4. Use `scene.plan.set {scene, plan, shot}` with the **video media ID**. This link alone does not place media in the scene or on the timeline. Verify the scene's `shots`, the entry's `shot` and the picture clip's `media`. Multiple beats of one continuous performance may share one take. Add the recording to the scene only once. If a recording is deleted, inspect the affected entries before refilling them.

Example operations inside [the Studio envelope](#calling-the-editor), with illustrative IDs. Send the first command, read the plan ID and obtain approval before making the recording.

```json
{"kind":"command","id":"scene.plan.add","args":{"scene":"sc1","name":"Catch","action":"The keeper catches the ball and steadies herself.","seconds":3,"camera":"Wide, locked"}}
```

After the take, suppose the plan ID is `p1`, the scene already contains video `m7`, and the timeline clip is `c9`. Fill the card with this command.

```json
{"kind":"command","id":"scene.plan.set","args":{"scene":"sc1","plan":"p1","shot":"m7"}}
```

Use `c9` for a single-clip export. Leave an unrecorded entry unlinked. Never substitute a placeholder ID or a still image for the video.

### Caption commands

For silent translated text use `subtitles.set {lang,name,show,lines:[{start,end,text}]}` with times in seconds. First inspect the existing lines. This command replaces the language track's entire list, so preserve titles and earlier lines. Set `show:true` for the main language and `false` for other new tracks. Use `caption.add` for an individual title on a known track. Use `dialogue_track` for a recorded cue with voice or `language` with `action:"make_missing"` when the required source and model exist. Read skipped reasons before promising results.

### Project and story commands

Film settings (set once for the whole film; read them first with `inspect` → `film.settings`):
`command` `project.settings` with any part of `{ kind: 'film'|'series', name, languages: [{ lang, level: 'text'|'text_voice' }]
(first = main language), story, shotSeconds 1–30, worldSound, roomVoices, caption: { size, place, inExport },
titles: { intro, episodeCard, credits, creditsText }, director: { autonomy: 'auto'|'end'|'each'|'before_filming' } }`. Parts merge; it is one
undo step. The size you edit in is `project.size`; see [Video sizes and stories](#video-sizes-and-stories). If the settings schema lists `look`, preserve the selected look ID. Use a supported ID from the host when changing it. The clip command `look.apply` is a separate colour adjustment.

#### Video sizes and stories

One film can be made in several sizes. You edit the main size; the others follow it, each with its own framing.
Read `film.sizes` and `film.storyParts` with `inspect` first. Each command is one undo step.

| Command | Arguments | Effect |
|---|---|---|
| `project.sizes` | `{main, more?: [], quality?: 'hd' / 'fullhd' / '4k'}` | Main size plus up to four more. Changing the main size starts the framing again. |
| `size.framing` | `{size, clip?, zoom?, x?, y?, reset?}` | What stays in view in a further size, for the whole film or one picture clip. The main size is not framed. |
| `clip.fill` | `{clip, on}` | The picture fills the frame instead of showing bars. |
| `stories.set` | `{seconds: 15 / 30 / 60 / null}` | The longest a part may be; the film is cut into parts by itself. `null` turns stories off. |
| `stories.cut` | `{part, at}` | Moves the end of a part (film seconds); `at: null` gives the cut back to the program. The last part ends with the film. |

Ask which sizes are wanted when the brief does not say. Check every further size with a `frame` using `size` before
exporting, and move the framing when a face or a caption is cut off. Then export once per size, and with stories once
per `part` as well. Report the files one by one.

Cast and script (`command`; read `film.cast`, `film.lines`, `film.languageStatus` with `inspect`):
- `cast.add { name, actor? (without it the character plays itself; 'self' = my avatar, or a scene actor id), linesBy?: { kind: 'agent', name } | { kind: 'owner' }, role?, personality?, arc? }` → character id.
- `cast.set { cast, ...same fields }`, `cast.voice { cast, lang, voice: { kind: 'ai', voiceId, name } | { kind: 'person', name } | null }`,
  `cast.remove { cast, confirm: true }` (confirm is needed when it has lines; its lines go too).
- `group.add { kind: 'people'|'animals', name, count?, looks?, act?, at?: { x, z }, radius?, world? }`, `group.set { group, ...any of those }`, `group.remove { group }`,
  `group.promote { group, name, look? }` makes one of a group a main character with the same look → character id. Looks come from [`film_cast`](#cast-of-a-film).
- `line.write { cast, text: { ar: '…', en: '…' }, episode? }` and `line.set { line, text?, episode? }`: an agent may write **only**
  for characters whose `linesBy` is an agent; every agent write is a draft. `line.approve` is owner-only (MCP refuses it).
- `line.place { line, lang, start?, seconds? }`: an **approved** line becomes a draft cue of the next take (then `dialogue_voice`, `record`).

Scenes and links (`command`; read `film.scenes`, `film.links` with `inspect`):
- `scene.add { name, world?, place?, when?, instructions?, who?: [{ cast, job }], groups?: [{ group, job }] (behind them; without it every group of the scene's world), spots?: [{ name, x, z }], sound?: { mode: 'world'|'own', ambience 0–100, steps 0–100 }, episode? }` → scene id;
  `world` is an id from [`film_worlds`](#worlds-of-a-film). `scene.set { scene, ...any of those }` (sound merges), `scene.move { scene, index }`, `scene.remove { scene, confirm }`.
- For new footage, [write and review the plan](#planned-shots) before recording. Use `scene.shot { scene, media, remove?, index? }` for actual scene membership. A video belongs to one scene. A new recording with `scene_id` joins it automatically.
- Write exact cues with the scene's named spots: put `at` / `to` on the spot's x/z so the sheet shows the spot name.
- `link.add { from: { media, at }, to: { media, at }, kind: continue|flashback|back|jump|loop, returnAt? (flashback: required), look: cut|blur|fade|old_film }`,
  `link.set { link, ... , returnAt: null to clear }`, `link.remove { link }`. Links are stored and shown in Workflow; playback through links comes later.

AI suggestions (the owner asks in the shot panel: read `film.requests` with `inspect`):
- Answer with `suggestion.add { kind: transition|colour|effect, clip (clip id), label, request?, steps: [{ id, args }] }`.
  Steps may only be transition.add/set/remove, look.apply, effect.add/set/remove, property.set/clear, clip.blend, and each
  step's `args.clip` must be the same clip. Nothing changes until the owner keeps it; keep/drop (`suggestion.mark`) is
  owner-only. `suggestion.ask` and `suggestion.forget` exist too.
- Voice takes of a person (`film.takes`, without audio) are recorded, kept and deleted only in the Studio.
- Camera and lights of a shot: `set_camera` and `lighting` as before; "Camera of this shot" = `media[].camera`.

Long films, seasons and episodes (`film.episodes`; the open one is `film.open`; scenes have `episode` = the place in that list, from 1):
- A film longer than 10 minutes is divided into **chapters** of at most 10 minutes; a series has **seasons** and **episodes** of up to
  1 hour each (10 seasons, 200 episodes in all). A whole film may be 4 hours. Chapters and episodes use the same commands.
- Only one chapter or episode is open; the timeline, `cues`, `record` and `export` work on that one. Switch with
  `episode.open { episode }`. Characters, voices, recordings and scenes belong to the whole work. `inspect` shows the open one;
  `project.inspect { episode }` reads another one without opening it.
- `work.plan { seconds?, seasons?, episodes? }` sets the length of a film, or seasons, episodes in each season and the seconds of
  one episode. It makes the empty chapters or episodes and refuses to drop one that holds work. Ask the owner when the length or the
  numbers are not clear; do not guess a two-hour film.
- `episode.add { title, season?, seconds?, outline?, cast? }`, `episode.set { episode, ... }`, `episode.move { episode, index, season? }`
  (index inside the season, from 0), `episode.remove { episode, confirm }` (its scenes move to the first one, its recordings stay).
- Read the series story (`film.settings.story`) and the episode outline before writing lines.
- Export one chapter or episode for each call with `{kind:"export", episode:"<id>"}`. The owner joins a whole film or season in the
  Export window, where a long export can be paused.

Scene states (`film.scenes[].state`, `film.scenes[].preparation`): `idea` → `preparing` → `ready` → `filming` → `filmed`. They follow
the content by themselves; nobody sets them. A scene is ready when its text, characters, voices, place and camera are there. Voices are
not needed when nobody speaks. The owner sees the same states as cards in Workflow › Board.
- Lines of a scene: `line.write { cast, text, scene }`, or `line.set { line, scene }` for an older line.
- Takes: recording again with `shot_id` keeps the earlier take. `shot.take { media, take }` chooses one;
  only the owner deletes takes.

AI director (`film.director`) — you direct with the same commands as everything above, and report each step:
1. The owner starts a run in the Studio (or you `director.start { idea, kind, episodes, minutes, autonomy }`). `film.director.idea` says which scenes are meant;
   write them for the open chapter or episode unless it says otherwise.
2. `director.claim { agent: '<your name>' }` while it is `waiting_for_agent`.
3. For every step: `director.step { label, op, state: running|done|failed, note?, step? }` (`op` = the command or kind you used,
   e.g. `cast.add`, `line.write`, `scene.add`, `studio_action · record`). Send `op: 'finish', state: 'done'` at the end.
4. With autonomy `each` every done step waits for the owner's Approve (with `end` only the finish); the run is `paused`
   until then — check `film.director.status` before the next step. Approving is owner-only.
5. With autonomy `before_filming` write every scene first (text, characters, lines, place, planned shots with camera), then
   report `director.step { label, op: 'prepared', state: 'done' }` and stop. `record` is refused until the owner allows filming on
   the board. Then film the scenes in order and report each one.
6. `director.pause {}` / `director.pause { resume: true }` / `director.stop {}` work for you too.
Never publish, share or upload during a run; the owner does that.

Editor commands used often: `clip.trim`, `clip.move`, `clip.split`, `clip.set` (volume), `clip.fade`,
`clip.remove`, `clip.soundType`, `track.set`, `transition.add/set/remove`.

## IDs you must not mix up

- **scene ID** (`film.scenes[].id`) identifies the scene. **Plan ID** (`film.scenes[].plan[].id`) identifies one written entry in that scene.
- **media ID** (`film.media[].id`) identifies the recording. Use it for `scene.shot.media` and `scene.plan.set`'s `shot`.
- **clip id** (`film.tracks[].clips[].id`): its placement on the timeline. `export` and
  `dialogue_track` want the **clip id**; a media id answers "Clip not found in this browser project."
