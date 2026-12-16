# 0.3.0-preview.25

A host can now own the avatar choice, the chat and the voice list, and the Studio follows it.

Host avatar picker: a host library may offer `choose({ target, name })`. The Look tab then shows only the character in use (its picture, or a sketch for a built-in body) and one "Change avatar…" button that opens the host's own window. A picked 3D file that is not converted yet is converted once, and a portrait is made once for a character that has none. After a change, Undo puts the previous character back. GenVR's body tiles are hidden while the host picks.

Real height: an imported character keeps its own height (a file in metres stays as made, one in centimetres is converted). Sizes outside 0.5–2.6 m are drawn 1.8 m tall, as before.

Chat beside the Studio: with `chat.beside` the Studio drops its Assistant panel so the host shows its own chat next to it; `mountStudio` reports `chatBeside`. The right dock's panels then start in the left dock once per workspace. Outside the dev server the muscle painter opens as Joints and fingers (every joint and finger, without painting, saving or baking).

Voice picker: a host that passes `voiceSettings` (with `liveBridge`) gets its voice library in Avatar › Voice, in three tabs (Mine, Ready, Examples) with search, a language filter, use with Undo, samples, Try it and Avatar Live. Standalone studios keep the voice window.

No method scans or uploads private libraries, voices or model weights. Local storage keys, project and library IDs are unchanged; older projects and layouts open as before.
