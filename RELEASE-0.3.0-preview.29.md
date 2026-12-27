# 3D World SDK 0.3.0-preview.29

Two fixes for agents that build in an open place.

- **Ponds dug by an agent are reported correctly.** The tool `add_water` made the pond but answered "Building is off here.", so agents stopped or tried again. It now says that the water was added. A point outside the place is still refused.
- **Reading a place needs no question.** More tools that only read a place are marked read-only (`readOnlyHint`). A host can run them without asking the person each time. Building tools are not marked.

Items, places and the Studio are the same as in 0.3.0-preview.28. Existing projects keep their content.
