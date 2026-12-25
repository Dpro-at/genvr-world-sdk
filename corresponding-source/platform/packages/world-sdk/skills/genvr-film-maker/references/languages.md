# Several languages on one picture

Keep **one picture clip**. Each language gets its own voice track and caption track over the same
picture; Sound and Captions → Scene language switches which one plays and is exported.

## The languages of the film

The owner may choose the languages when the film or series is made, the main one first. They are in `film.settings.languages`:
`text_voice` means captions and a voice, `text` captions only. Read them before you write lines; write the story in the main
language and make only what each language asks for. Change them with `project.settings { languages }`, up to 15. The captions and
the voice of a language do not count toward the 8 tracks of a kind. The voices are those of
the host's library (`avatar_voice voices`: saved, cloned and ready engine voices). A language is spoken by its cast
voice, else the voice chosen for the owner, else a free browser voice (en, de, es, ru, pt, fa, fr, nl, ar), else an
installed engine that speaks it. `voice` with `voice_id` picks one. With none of these the language is skipped.

## Caption-only projects

Keep one picture. Use [the silent workflow](film-file.md#optional-scene-and-language-data) when speech is deferred. Choose the active language above Program. Verify that only its captions appear. Preserve the existing title when editing a language track.

## Voice direction for later

Use this path only when the owner requests sound. Begin with the chat beside the editor. Read the film's story, look ID, cast and approved lines. Use the chosen look’s written voice direction for age, energy, pace, emotion and microphone distance. Design an original voice for each character and keep the saved reference consistent across shots. Never imitate a named performer. Leave agent-written lines pending owner approval.

The optional local Voice Designer and Multilingual Voice packages in this SDK require Apple Silicon. Check installed models and supported languages first. Voice Designer does not list Arabic. Multilingual Voice lists Arabic. Test the chosen saved voice with an approved Arabic line before relying on it. If the host lacks a design action, use an existing approved voice or leave the voice unassigned. Keep descriptions within 400 characters.

For future work, ask for owner review after each step when autonomy is `each`. Use the host’s existing avatar voice library. If the host supplies an approved file, place it with [the sound import operation](tools.md#film-operations) at the intended time and verify the returned media and clip. Import alone does not attach a language. Check language assignments, caption timing and playback before export. Avoid duplicating an existing recording. See [model availability](film-file.md#model-availability).

## Recorded dialogue

1. Write one cue per language for the same moment, e.g. `line-ar`, `line-en`, `line-de`, all
   `actor:"self"`, same `start`/`end`.
2. `dialogue_voice` each cue with a saved voice of that language (`avatar_voice voices` shows
   `language`).
3. Close Avatar Live, then `record` one take. The mouth follows the source line that played while
   recording (normally your first language); dubbing does not re-animate the face.
4. `inspect` → find the new picture clip: its **clip id** and `startSeconds`.
5. For each language: `dialogue_track {cue_id, shot_id:<clip id>, language, start:<clip startSeconds>}`.
   Without `start` the tracks land at 0 s — before the shot if it is not the first one.
6. `inspect` again: `film.languages` lists every language with its caption and voice track; every
   track's clip should start at the shot's start.
7. Remove the source cue audio after promotion so it does not play twice (an export whose peak
   reaches 0 dB usually means two voices are mixed).
8. Choose the language (Scene language), then export. The export carries that language's voice
   and captions; shared ambience stays.

## Later scenes

Use `append:true` with a global timeline `start` for the next scene's lines; earlier scenes keep
their sound and captions. Overlapping audio in the same language is refused.

## Language codes

Two- or three-letter codes, optional region (`ar`, `en`, `de`, `pt-BR`). Pick saved voices whose
`language` matches. Arabic and English are the documented generation languages; other languages
depend on the installed model (German generated offline in a Dpro test on 2026-10-19).
