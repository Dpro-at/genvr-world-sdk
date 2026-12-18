# From a scene plan to a Studio project

Start with the story, look and existing cast references. For each place and moment, describe the characters' jobs, poses, props, contacts and camera moves. Keep agent-written lines as drafts. Reuse approved references across shots. See [Anime](anime.md) and [Character continuity](character-continuity.md).

## Plan first, then fill the shots

Write steps 1–4 before generating any new artwork, video or audio. **Show the ordered shots and total duration in chat. Wait for the owner's approval before step 5.** If the owner revises the plan, show the changes for review. A caption or metadata edit on an existing take can reuse the approved picture and audio.

Match one scene to one place and moment. For a series, use the same episode number on its scenes and script lines. Current limits are 180 seconds per export, 200 episodes, 60 scenes, 40 cast members, 500 script lines and 12 languages per project. Split a longer work into separate exports.

Use [Load once](tools.md#load-once) for a live session. The table maps project fields to [editor commands](tools.md#calling-the-editor). File timeline positions and durations use integer ticks. The written plan's `seconds` stays in seconds even in the file.

| Step | File | Live operation |
|---|---|---|
| 1. Story and look | `settings.story`, `settings.look` when supported, `settings.languages`, `settings.director.autonomy` | [`project.settings`](tools.md#project-and-story-commands) after inspection |
| 2. Cast | `cast[]` with stable IDs, actor, role, personality, arc and writer | [`cast.add`, `cast.set`](tools.md#project-and-story-commands) |
| 3. Scenes and shots | `scenes[]` with place, time, cast jobs and ordered `plan[]` entries | Create or reuse each scene, then [`scene.plan.add`](tools.md#planned-shots) for each missing shot. Revise with `scene.plan.set`, reorder with `scene.plan.move` or drop an entry with `scene.plan.remove`. |
| 4. Draft script | `lines[]` with translated text, cast ID and episode | [`line.write`, `line.set`](tools.md#project-and-story-commands). Only the owner approves. |
| 5. Approved takes | `media[]`, packaged assets, scene `shots[]`, `plan[].shot` and picture clips | [`record` with `scene_id`](tools.md#film-operations) or `scene.shot` for an unassigned recording, then [`scene.plan.set` with `shot`](tools.md#planned-shots) for each filled entry. |
| 6. Captions | One tagged caption track per language | [`subtitles.set`](tools.md#caption-commands) for silent text. For recorded speech see [`dialogue_track` and `language`](tools.md#caption-commands). |
| 7. Edit and deliver | Picture clips, markers and packaged media | [`clip.trim`, `clip.move`](tools.md#project-and-story-commands), then [`export`](tools.md#film-operations) for each required language |

Use [the host-only list](tools.md#host-only-commands) before planning any automation. For a rendered drawing, a character reference identifies the artwork. An offline cast entry using `actor: 'self'` reserves the lead slot. Confirm the live actor mapping before recording a new take. A cast entry does not rig the rendered video.

Each offline plan entry needs a stable unique `id`, `name`, `action` and `seconds`. Include `camera` for staging. Omit `shot` until the recording exists. For one uncut performance, several entries may point to the same media ID while the scene lists that ID once. Keep the approved take intact. A plan edit alone does not cut the video.

Check the target SDK before saving. Older readers may reject new fields. If the reader lacks `plan`, keep the plan in a companion document and tell the owner it will not appear as Workflow cards. If it lacks `settings.look`, keep the ID in the story or companion document. Preserve the original project and verify a round trip with the intended reader.

## Create a silent, portable example

Use a version of `@genvr/film` with planned shots and look IDs. The example packages an existing silent, constant-rate 1024 × 1024 H.264 MP4 as a Uint8Array after plan approval. Verify the input first. Here 128 frames at 20 fps run for 6.4 seconds. Match dimensions, rate and frame count to the real source. Keep the artwork and timing sheets separately. A rendered video on V1 supports timeline editing but does not expose joints or paint layers.

```js
import { emptyFilm, DEFAULT_FILM_SETTINGS, frame, check, writeFilmFile, readFilmFile } from '@genvr/film';

function draftShot(title, story, look, action, camera) {
  const film = emptyFilm();
  film.rate = { num: 20, den: 1 };
  film.size = { width: 1024, height: 1024 };
  film.settings = { ...structuredClone(DEFAULT_FILM_SETTINGS), name: title,
    story, look, worldSound: false, director: { autonomy: 'each' } };
  film.scenes = [{ id: 's1', name: title, episode: 1, place: '', when: '',
    instructions: story, who: [], spots: [], shots: [],
    sound: { mode: 'own', ambience: 0, steps: 0 },
    plan: [{ id: 'p1', name: title, seconds: 6.4, action, camera }] }];
  return film;
}

// Show the draft to the owner. Call this only after approval and input verification.
function packShot(approvedDraft, bytes) {
  const film = structuredClone(approvedDraft);
  const title = film.settings.name, scene = film.scenes[0];
  const t = frame(film.rate), duration = 128 * t;
  film.media.push({ id: 'm1', kind: 'video', asset: 'a1', name: title, duration,
    camera: null, cues: [], hasSound: false });
  scene.shots.push('m1');
  scene.plan[0].shot = 'm1';
  film.tracks[0].clips.push({ id: 'shot1', type: 'media', name: title, media: 'm1',
    start: 0, in: 0, duration, volume: 1 });
  film.tracks[2].clips.push({ id: 'title1', type: 'caption', style: 'subtitle',
    text: title, start: 0, duration: 20 * t });
  film.markers.push({ id: 'start1', label: 'Opening', at: 0, color: 'blue' });
  if (check(film).length) throw Error('Review film invariants');
  const file = writeFilmFile(film, [{ id: 'a1', type: 'video/mp4', bytes }]);
  const reopened = readFilmFile(file);
  const saved = reopened.project.scenes[0];
  if (check(reopened.project).length || reopened.assets.length !== 1 ||
      saved.plan[0].shot !== 'm1' || saved.shots[0] !== 'm1' ||
      reopened.project.tracks[0].clips[0].media !== 'm1')
    throw Error('Review packaged media');
  return file;
}
```

Save the bytes to a new `.genvrfilm` path. Compare the embedded MP4 hash with the input. Reopen in Workflow and verify the planned action, timing, camera and placement. Preserve previous versions.

## Optional scene and language data

For a populated Scenes panel, add a scene to `film.scenes` before packing. Give it an ID, name, place, time in `when`, instructions, episode, spots and a sound policy. For silent scenes use `{ mode: 'own', ambience: 0, steps: 0 }`. List media IDs in story order in `shots`, for example `['m1']`. Each shot belongs to a single scene. Each `who` entry links a cast ID to a job. Bind cast members only to known actors. Leave unassigned voices empty. A clip on the timeline alone does not populate Scenes.

For a multilingual project, put the primary language first in `settings.languages` with `level: 'text'` for captions. Use one caption track per language with matching `lang` values such as `en`, `ar` and `de`. For each script line, link the cast ID and episode, store translations in `text`, and use `by: 'agent'` and `status: 'draft'`. Only the owner approves. Align translated clips to the same start and duration inside the shot. Check right-to-left Arabic in Program and check the language selected for export. Keep the examples silent until sound is requested.

### Sports timing example

For a 20 fps volleyball shot, the draft line “This one’s mine!” appears in frames 28–71. The title ends at frame 25, the jump begins at 45, the line clears at 72, contact occurs at 77 and the player lands at 94. Keep English, Arabic and German clips aligned in the half-open interval [1.40, 3.60) seconds. The line remains a draft even when visible in the preview.

```js
// film already holds the lead cast member and a single silent picture clip.
const text = { en: 'This one’s mine!', ar: 'الكرة لي!', de: 'Den hab ich!' };
const step = frame(film.rate);
film.settings.languages = Object.keys(text).map(lang => ({ lang, level: 'text' }));
film.lines = [{ id: 'call-41', cast: film.cast[0].id, episode: 1,
  text, status: 'draft', by: 'agent' }];
// Assign these to the three language tracks alongside their translated title.
for (const track of film.tracks.filter(t => t.kind === 'caption' && t.lang)) {
  track.hidden = track.lang !== 'en';
  track.clips.push({ id: 'call-' + track.lang, type: 'caption', style: 'subtitle',
    text: text[track.lang], start: 28 * step, duration: 44 * step });
}
```

Check one visible caption track at a time. In the editor, select Scenes to verify the recording and cast, then use the language picker above Program at 2.50 seconds. Inspect Arabic glyph joining, direction and punctuation. Verify any requested export independently.

## Open in the editor

Use a separate Studio project for each example. For a supported SDK host, initialize Studio with a dedicated project ID and a same-origin `filmExample` URL. Allow saved edits to reopen. Never replace an active project silently. A direct download also lets the owner open the file in Filming. Select Edit when the timeline is ready, start playback once and confirm that the Program monitor advances and displays the expected shot. Keep the original file available for recovery.

## Model availability

Check installed models and hardware compatibility first. Prefer installed local tools. Keep all silent projects free of generated audio. See [future voice work](languages.md#voice-direction-for-later) for the optional local path.

If a required service is missing, state which part of the plan remains open. When supported, the owner can add a named credential in Girru → Credentials (Vault). Respect the paid-models switch, keep character references private, reuse only authorized style directions, and quote the provider's cost before requesting approval. The agent uses the saved name only. Never request a key in chat or include a key in a film, prompt or log. Wait for explicit approval of each paid generation and its inputs.
