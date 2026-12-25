# 3D World SDK 0.3.0-preview.27

One film, several video sizes. Choose wide, tall, square, portrait and cinema in Film settings › Video, edit the main size and adjust what stays in view in the others. Export makes one file for each size.

Films made as stories are cut into parts of up to 15, 30 or 60 seconds. Every cut can be moved, and each part is exported as a numbered file.

New films and series start with their sizes, quality, look and story length already chosen. `createWork` in the project API makes the same start for embedded hosts and agents. Projects now remember whether they are a game, a film or a series.

The Export and Add menus above the timeline are no longer cut off. Existing projects keep their content.

A film or series can be made in a 3D world. Start with a new, empty world (Simple, Realistic or Voxel) or with copies of your own games, and use several worlds in one film. The open world's name is at the top of Filming, where you can change it, and every scene can have its own world. Agents do the same with `film_worlds`. An empty voxel world now starts really flat.

A film has a cast. Choose how many main characters and extras it begins with. The Avatar tab lists everybody: main characters with a look and voices of their own, groups of extras, animals, and My avatar. Items › People and Items › Animals put a group on the ground, with a ring for its place, how many there are and what they do. A scene says who is in it and who is behind them, and one of a group can become a main character. Agents read the cast with `get_film_cast` and change it with `film_cast`; tools that only read are marked, so a host need not ask before them. Films made before open unchanged. Birds use a character's own moves; beating wings are not included yet.
