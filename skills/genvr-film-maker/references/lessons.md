# Lesson films (E-Learning)

Use this page when the owner asks for a lesson, a tutorial for a class or a school topic. A lesson is an ordinary film
with a lesson plan on top: each part of the plan is one scene.

First check the host: `{kind:"commands"}` must list `lesson.new`. If it does not, this Studio has no lessons yet. Make an
ordinary film with scenes instead and say so.

## Rules that always apply

- **No pupils.** Never put a pupil's name, photo, voice or class list in a lesson, a caption or a prompt. Example
  people are invented and stay generic.
- **Checking is the owner's job.** `lesson.check` is owner-only, and MCP refuses it. Never claim a part is checked.
  When a part is ready, say so and ask the owner to check it in the Lesson panel.
- **No spoken voices in examples.** Example lessons are silent, with captions. Make voices only when the owner asks.
- **Sources are real.** Add only sources you actually used (`sources`, at most 8). Never invent a book or a link.
- **Our own look.** Never copy or name another studio, series, artist or character.

## Start a lesson

One step makes the lesson, its parts and one scene per part:

```json
{"kind":"command","id":"lesson.new","args":{
  "subject":"mathematik","school":"ms","grade":6,"topic":"Fractions in everyday life",
  "goals":["Read a fraction","Compare two fractions"],"minutes":5,"lang":"en"}}
```

| Field | Values |
|---|---|
| `subject` | `mathematik`, `deutsch`, `englisch`, `sachunterricht`, `biologie`, `physik`, `chemie`, `geschichte`, `geographie`, `digitale-grundbildung`, `informatik`, `musik`, `kunst`, `sport`, `other` (then give `subjectName`) |
| `school` | `vs`, `ms`, `ahs-u`, `ahs-o`, `pts`, `bs`, `bhs` |
| `grade` | 1–13 |
| `topic` | up to 120 characters |
| `goals` | up to 8 goals, each up to 300 characters |
| `minutes` | 1–30 (default 5) |
| `licence` | `cc-by` (default), `cc-by-sa`, `class` |
| `lang` | `de` (default) or `en`: the language of the part names |
| `parts` | optional list of part kinds; otherwise the film's look picks them |

When the owner also wants other languages, send `project.settings` with the languages and `lesson.new` in one
`batch`, so one Undo takes back both.

## Parts

Part kinds: `intro`, `explain`, `terms`, `example`, `quiz`, `word`, `step`, `task`, `recap`. At most 30 parts.

| Command | Use |
|---|---|
| `lesson.part.add { kind, title?, text?, index? }` | Add a part and its scene. |
| `lesson.part.set { part, title?, text?, quiz?, terms?, sources?, answered? }` | Write a part. `quiz` (`question`, `answer`, `pause` 1–30 seconds) only for a quiz part. `terms` up to 12. |
| `lesson.part.move { part, index }` | Reorder. |
| `lesson.part.remove { part }` | Remove a part. |
| `lesson.part.ask { part, prompt }` | The owner's request to revise a part. After you revise it, send `lesson.part.set { part, answered: true }`. |
| `lesson.set { … }` | Change the lesson's details (any field of `lesson.new` except `parts`). |

Read the lesson with `project.inspect`. Each part names its scene. Then plan and fill the shots of that scene, the same
way as for any film (see [Plan and review](../SKILL.md#plan-and-review)).

## Good lesson shots

- One idea per part. Keep text on screen short. Captions carry the words.
- A quiz part shows the question, waits `pause` seconds, then shows the answer. Leave that time silent.
- Pictures and screen recordings work well in a lesson. See [screen-and-pictures.md](screen-and-pictures.md).
- In the recap, repeat the goals in the same words as `goals`.
