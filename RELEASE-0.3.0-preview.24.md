# 0.3.0-preview.24

Hosts can preview an avatar file and draw GenVR's bodies without reaching into build chunks.

File preview: `mountAvatarFilePreview(container, { data, name, framing })` shows a GLB or VRM file the way an import would convert it, playing GenVR's own moves, before anything is saved. It returns `clips`, `play`, `turnView`, `zoomView` and `dispose`.

Character stage: `createCharacterStage` and `readCharacterRecipe` are now public exports of `3d-world-sdk/studio`, so a host can draw one body with GenVR's lights and moves (for example to make its own avatar pictures).

Plain humanoid rigs: GLB humanoids with `Chest`/`UpperChest` bones get the spine names the moves use. Rig helpers outside the `Hips` tree that move no vertex (a root control, foot IK targets) are left out on import instead of breaking it.

Body pictures: Standard robot, Classic, Simple, Starter and Human now ship a front, full-body picture (`studio-assets/bodies/<body>.webp`, 264×720) like Anime boy and Warrior. They were drawn by GenVR's own character stage; credits are in `bodies/CREDITS.md`.

No method scans or uploads private libraries, voices or model weights. Local storage keys, project and library IDs are unchanged; older projects and layouts open as before.
