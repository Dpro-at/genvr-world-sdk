# 0.3.0-preview.23

My characters can use a host's own avatar library.

VRM files: `.vrm` characters are accepted wherever GLB and FBX are. Their humanoid bones (VRM 1.0 and 0.x) are mapped to the clip bone names, so the same motions play on them. VRM imports use provider `file`; the id, provider and source page are checked together.

Host libraries: `UserAvatarStorage` gains optional `source` (the line shown under the panel title), `restore` (when present, Forget happens at once with an Undo notice instead of the Delete… confirm), `faces` (the host's 2D avatars, shown as face cards marked "shown in chat, not in 3D worlds"), and `waiting` / `waitingFile` (3D files the host received elsewhere; the panel converts each once and saves the result linked to the host's item through the optional `avatar` field). With `recipes`, `saveRecipe` and `undoRecipe`, Save in the avatar editor writes the host's library item (a new version of the same character each time, with Undo); `avatar_studio` reports where it saved and `undo_save` is its Undo. Hosts without these methods behave as before.

No method scans or uploads private libraries, voices or model weights. Local storage keys, project and library IDs and voice assignments are unchanged; older projects and layouts open as before.
