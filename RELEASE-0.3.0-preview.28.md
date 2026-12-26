# 3D World SDK 0.3.0-preview.28

One hundred more items for Simple worlds, and a guide that teaches agents to make their own.

## 100 more Simple items

Each one is painted from its own drawing and has three levels of detail.

- **Birds (20):** sparrow, robin, pigeon, parrot, owl, eagle, falcon, crow, hummingbird, woodpecker, toucan, seagull, pelican, stork, flamingo, swan, peacock, turkey, penguin and ostrich.
- **Wild animals (20):** among them fox, wolf, bear, deer, lion, tiger, elephant, giraffe, zebra, panda, koala, monkey and kangaroo.
- **Sea animals and insects (20):** among them whale, dolphin, shark, octopus, turtle, seahorse, jellyfish, butterfly, bee, ladybird and dragonfly.
- **Sky (20):** sun, moons, stars, rainbow, many clouds, thunderstorm, hot-air balloon and kite.
- **Water (20):** pond, lake, rivers, waterfalls, spring, fountain, well, sea waves, foam, jetty and bridges.

These are first versions. They are models to place in a world: animals do not walk or fly, and water does not flow yet. Walking onto the bridges and the jetty from flat ground is not checked; they are higher than a normal step.

## Item maker

`skills/genvr-item-maker` teaches an agent to turn one drawing into one Simple item with Blender on the same computer: read the outlines, build each part, paint, compare from all sides, export three levels. Agents read it with the tool `get_item_guide`. Blender is not included, and Studio cannot place a person's own item yet.

Existing projects keep their content.
