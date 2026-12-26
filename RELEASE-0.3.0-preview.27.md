# 3D World SDK 0.3.0-preview.27

One film, several video sizes. Choose wide, tall, square, portrait and cinema in Film settings › Video, edit the main size and adjust what stays in view in the others. Export makes one file for each size.

Films made as stories are cut into parts of up to 15, 30 or 60 seconds. Every cut can be moved, and each part is exported as a numbered file.

New films and series start with their sizes, quality, look and story length already chosen. `createWork` in the project API makes the same start for embedded hosts and agents. Projects now remember whether they are a game, a film or a series.

The Export and Add menus above the timeline are no longer cut off. Existing projects keep their content.

A film or series can be made in a 3D world. Start with a new, empty world (Simple, Realistic or Voxel) or with copies of your own games, and use several worlds in one film. The open world's name is at the top of Filming, where you can change it, and every scene can have its own world. Agents do the same with `film_worlds`. An empty voxel world now starts really flat.

A film has a cast. Choose how many main characters and extras it begins with. The Avatar tab lists everybody: main characters with a look and voices of their own, groups of extras, animals, and My avatar. Items › People and Items › Animals put a group on the ground, with a ring for its place, how many there are and what they do. A scene says who is in it and who is behind them, and one of a group can become a main character. Agents read the cast with `get_film_cast` and change it with `film_cast`; tools that only read are marked, so a host need not ask before them. Films made before open unchanged. Birds use a character's own moves; beating wings are not included yet.

A film can have up to 15 languages, chosen when it is made: the main one first, each with captions only or with a voice. Inside a host with its own voices, films are dubbed with them.

Long films have chapters and series have seasons and episodes. One is open at a time, and the cast, voices and recordings belong to the whole work. Workflow › Board shows every scene as a card, from idea to filmed.

## A building for a company

`createCompany({ title, people })` makes a voxel place with a desk for everybody. The building has halls, wide stairs, open floors, gardens, lit rooms and the name of each team at its gate. World › Building, or the tool `change_building`, gives it one of eight shapes (round, rectangle, hexagon, pentagon, twins, corner, tower, mix) and one of six kinds of rooms (mixed, cool, cute, scary, nature, world). Desks, departments and the things you added stay, and one undo brings the old building back. Opened with the host's `agents`, it adds desks, rooms and floors when people are added. Agents with work sit at their desks and type; the others walk around and meet in the yard. `companyPicture(project)` gives a host the building's boxes for a picture.

## Named places and boards

Give a spot a name and players can go there. Stand at a board, press E and pick a place, or take a slide. Agents set this up with `set_travel`. It works in Test world; online rooms do not carry it out yet.

## See a place as an agent

The You menu in Test world, or the live tool `view_agent`, shows the place through an agent's eyes or from behind, and W A S D walks as that agent. A host can pass `onAgentChat` to open an agent's chat from the place.

## Characters with their own moves

A character file marked as complete brings its own moves, face shapes and part colours with it. Moves longer than 120 seconds are refused. Other GLB and VRM files import as before. A host's file preview can frame the whole body, the upper half or the head.

## Simple nature

The Simple style has 34 trees (cartoon, anime, low poly, palms, fruit, autumn, snowy and holiday), 20 ground plants, a mountain people can climb, and 20 stones, fences and dirt lanes. Most have choices such as shape, leaves, height, snow, fence or variation, and `set_resource_params` changes them for agents. New empty worlds can also be 50 m or 150 m wide.

## Aircraft and boats: first versions

Fourteen painted models for Simple worlds: small plane, passenger plane, jet, biplane, helicopter, drone, glider, airship and rocket; sailing boat, rowing boat, fishing boat, speedboat and ferry. These are first versions and will be improved. They are still models to place in a world: propellers and rotors do not turn by themselves.
