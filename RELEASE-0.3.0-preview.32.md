# 3D World SDK 0.3.0-preview.32

More for drawn films, two fixes for film effects, and a quicker start for Live.

- **Picture layers.** A still picture with a clear background can lie above the film as its own layer, so a figure and its background move apart. `layer.place` places one that is already in the film; `picture_import` with `layer` adds one from a file.
- **Action effects.** `slash`, `sparks`, `dust` and `impact_wave` are drawn by the film engine and play once over their length. Agents add them with `adjustment.add`; they are not in the editor menus yet.
- **Fixed: upside-down effects.** On devices without WebGPU, effects over the whole film and transitions between layers came out upside down. With WebGPU, the centre of Shockwave and Light burst was mirrored from top to bottom.
- **Fixed: exporting a film without words.** A film made only from pictures, with no words or voice in its language yet, could not be exported. It now gives one file, the film as it plays.
- **Hosts.** A host can add a Send button to the export window that receives the finished film. Without a host handler the button does not appear.
- **Live.** A host can open a new Live directly on a chosen look with `openLive: { kit }`. An unknown look shows all of them.

The Live looks, games, items and places are the same as in 0.3.0-preview.31. Existing projects keep their content.
