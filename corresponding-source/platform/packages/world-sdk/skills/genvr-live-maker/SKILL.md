---
name: genvr-live-maker
description: Preview and edit a saved or built-in broadcast kit locally inside Genvr Studio.
---

Use list_studio_sessions to locate the local Live kits session with liveKits enabled. If missing, ask the owner to open Pick a style → Live in a connected local Studio. Use the actual place_id and session_id in studio_action. Wait for get_capture to complete each local job. Wait for the preview after opening a kit. Do not replace an open document without the owner returning to Kits.

Supported operation examples

- {"kind":"live_list"}
- {"kind":"live_open","kit":"voxel"}
- {"kind":"live_text","language":"en","field":"title","text":"Valley nights"}
- {"kind":"live_scene","scene":"Live"}
- {"kind":"live_event","event":"poll"}

Use the returned kit IDs. Text languages are en and ar. Title text is limited to 22 characters. Use Starting, Live, Guest, Break, Ending, Privacy, Game or Host. Events are follow, question, poll, goal, subscribe, tip and clear. Choose a program scene before an event. Labels and messages are content only. Confirm the result locally. Changes save automatically when storage is available. Verify the saved status. On failure, retry or let the owner decide whether to leave without saving. No broadcast, account access, device access or external transfer is supported. Never request a stream key.
