# Tools: which one for what

Platform tools take `place_id` from `list_places`; local SDK tools use the current file world or selected Studio session. Read capabilities and discover tool schemas first. Refusals explain the reason.

## Reading

| Tool | Use it for |
|---|---|
| `list_places` (`from?`) | the places you may build in: id, role, version, size, view, block ground, game, title. 50 a page. |
| `get_world_summary` (`from_item?`) | the ground, every item with its instance id and (x, z), zones with size, facing and the heading that counts, rideable items, the `Directions:` line. 100 items a page (`more_items_from`). Read it before every round of changes. |
| `get_game` (`from_rule?`) | counters, rules with their index, ranking, displays, and `place_version: N`. |
| `get_ground` (`x?`, `z?`, `radius?`) | ground heights on a 21 x 21 grid (whole place, or a square around x, z), the sea level (`~` cells are under it), highest and lowest point, land share. Read it before `set_sea`, shaping, or laying a path. |
| `get_checks` | the problems of the saved place: id, code, level, message, instance ids, whether a fix exists. At most 50. |
| `search_catalog` (`query`) | items by meaning, then by words; up to 20 `id: name (caption)` lines. 20 searches a minute: search for each part once and keep the ids. |
| `get_style_guide` (`style`) | the item and place budgets and the look rules of a style. |

## Building

| Tool | Use it for | Notes |
|---|---|---|
| `place_item` | one item at (x, z) with `turn` (degrees, 0 faces +z), `size` (0.2 to 10), `color`, `on` (stand it on another item) | Height is worked out: it rests on the ground or on `on`. Parts: `stretch` (`sizes`). |
| `scatter_items` | up to 60 of up to 8 items mixed in a circle (radius 1 to 200 m) | Decoration only. Scattered items get no physics bodies: players and vehicles pass through them. |
| `move_item` | move, turn or resize one placed item | Give only what changes. A gate's facing is its turn. |
| `remove_items` | up to 100 instance ids at once | |
| `place_items` (`items`) | up to 200 items in one change: `itemId`, `x`, `z`, optional `y` (exact; else it rests), `turn`, `size`, `stretch`, `lean` (degrees toward its front), `params` (generator parameters within the item's limits) | One write; nothing is placed when one item is refused. |
| `place_picture` (`file`, `name`, `as`; `width`, `x`, `z`) | an own PNG, JPEG or WebP (at most 1.5 MB, 32 in a world) as a standing `piece`, or as the surface of a `wall`, `floor` or `ceiling`; optional `height`, `y`, `faces`, `repeat` (metres of one tile), `opening` (window or door of a wall), `lit`, `pixels` | One write and one Undo; the file must lie in the picture folder (`GENVR_PICTURE_DIR`, else the world folder); people walk through it. With `drawings` ({columns, rows, rest, plays, fps, pause}) a piece is a figure that moves: the file is one sheet of whole drawings (at most 4 MB). `as: "room"` takes one 16:9 picture of a whole room (seen straight from the front, transparent where the window is, at most 4 MB) and makes a room with thin walls from it; `inRoom` {box, depth} then puts a piece on the same spot of that picture, at its own depth. |
| `set_zone` | make a placed item an `area` (inside it) or a `gate` (crossed going forward), with a `tag`; `visible` shows it while playing; `off` ends it | Any item can be a zone. The item's scale sets the zone size (see `sizes`). |
| `set_travel` (`items`) | let players choose where to go: items as a `place` (name, icon, note), a `board` (stand at it, press E, pick, be there) or a `slide` (slides down its `path` first) | Up to 100 in one change. Put the place item flat on the floor where players should arrive, facing the way they should look. Works in Test world; online rooms do not carry it out yet. |
| `set_agent_spots` (`items`) | a desk for every agent of the company (`use: desk`, `department`) and places to `talk`, `play` or `rest`; a `ball` between play spots is kicked around; a `sign` (a flat upright item, `name`, `department`) shows whose room it is and the agents with a desk near it | Up to 100 in one change, one item per agent, turned the way they should look. `seat` is the seat height above the item's base; without it they stand. Agents with work sit and type, the others walk over, meet and come back by doors and stairs: keep ways at least 1 m wide and 1.8 m high. |
| `change_building` (`shape?`, `rooms?`, `departments?`) | give the company's building another shape, another kind of `rooms` (mixed, cool, cute, scary, nature, world) or both at once. Shapes: round, rectangle, hexagon, pentagon, twins (two buildings), corner (L), tower, mix (round and long); the same rooms, desks and departments, with what the owner put into them | One step: one undo brings the old building back. Another kind of rooms gives every room new furniture and colours; things the owner added stay, changes to the drawn furniture itself do not. The company's own place grows by itself when agents are hired, so do not call it for that; in another place give `departments` with the new numbers to add the missing rooms. In a place without a building give `departments` (agents per department, by the name the agents carry) and it makes one; it needs flat ground and a small place (500 m) or larger for many agents. When the answer names things that now stand inside the building, tell the owner and ask before moving them. |
| `set_ride` | make a placed item rideable: `model` ground, water or air; seats, max_speed, accel, turn, grip, climb, ceiling, camera, reach, exit, return_seconds, `tag` | `model: null` ends it. A new model starts from that model's preset numbers. |

## The place and its world

| Tool | Use it for |
|---|---|
| `create_place` (`style`, `world_kind?`, `title?`, `size?`) | a new private place of this account, any style; realistic places start as a `valley`, `island` (sea all round), `plain` or `mountains` world; `size` tiny 50 m, compact 150 m, small 500 m (default) to max 8000 m; the shaped worlds need small or larger. Answers with the new `place_id`. |
| `view_agent` (`operation` list, see, you or edit; `agent?` id or name; `from?` eyes or behind) | shows the owner the place without tools, through the eyes of an agent or from behind it | Live Studio only; it changes nothing. The agent goes on with its day; the owner can walk as it with W A S D and look around with the mouse. `edit` brings the tools back. |
| `place_play` (`operation` get or set; `view` free or side, `moves?`, `orientation?`, `devices?`) | how the open place is played, like Place settings: 3D or a 2D side view, the side moves (double-jump, wall-jump, dash), the phone screen and the devices it is made for (at least one). Live Studio only; it is saved with the place. |
| `get_film_cast`, `film_cast` (`operation` main, place) | the people and animals of an open film: put extras and animals in the open world with x, z and a radius. Build the ground, streets and houses first, then place them where nothing blocks the way. Live Studio only; see the film guide. |
| `film_worlds` (`operation` list, open, new, add_mine, rename, remove, scene) | the worlds of an open film or series. The building tools always work on the open one, so `open` the right world first. Live Studio only; see the film guide. |
| `make_world` (`kind`, `seed?`) | turn the place into a starter world of a kind (hills, woods, trees and rocks around the spawn). Not for block ground. |
| `set_sea` (`level`) | the sea fills everything below this height (m); `null` takes it away. |
| `set_story` | scroll-page camera stops |
| `sculpt_terrain` (`x`, `z`, `radius`, `operation`, `strength?`) | raise, lower, flatten or smooth the ground in a circle (radius 1 to 100 m). |
| `paint_terrain` (`x`, `z`, `radius`, `soil` or `material`) | grass, dirt, sand, rock or snow (or a named ground material in realistic places). |
| `cover_ground` (`x`, `z`, `radius`, `cover`) | plants or pebbles, `cleared` (nothing grows), `default`. Needs a world (`make_world`). |
| `set_ground_heights` | Up to129×129 points,2m spacing, base64 int16 centimetres above base. Query the host schema for fields; one undo restores the tile. |
| `paint_ground_rule` (box `x1`..`z2`, `soil`/`material` or `cover`, `height?`, `slope?`, `depth_below_sea?`) | paint where a rule holds in a box up to 512 m, e.g. rock over 35 degrees. |
| `set_sky` (`preset`, `cycle_minutes?`, `time_of_day?`, `sun_azimuth?`, `wind_direction?`, `wind_speed?`) / `set_weather` (`preset`) | day, sunset, night, storm, a cycle, a fixed hour, the sun path, the wind (from, degrees from north; m/s) / clear, rain, snow, storm, fog, sandstorm. |

Walls, roads, rivers, blocks: see `sizes`. Check the host tool list for `add_water` and `set_style`.

## The game

| Tool | Use it for |
|---|---|
| `set_game` | make the place a game or change it: `teams` (none or two), `minutes` (0.5 to 30), `health`, `respawn_seconds`, `min_players`, `tools` (item ids players hold); `remove: true` makes it an ordinary world again. A new game starts with a clock, a point per knock-out and highest score wins. |
| `set_rules` | Add/remove counters, rules and HUD without replacing unrelated entries. Read get_game first; use its expected_version and current indexes. Whole counters/rules/hud lists replace their previous lists. |

## Scripts

| Tool | Use it for |
|---|---|
| `get_script_api` (`part?`) | the Script API, limits and examples; `part: 'types'` gives the `.d.ts`. Read it before writing a script. |
| `get_scripts` (`script_id?`, `from_line?`) | the place's scripts, or one source with line numbers. |
| `test_script` | a dry run on the place's real game, nothing saved: the actions asked for, accepted or refused, counters after, its log. |
| `set_script` | add, change, switch on or off, or remove one script; answers with its Checks. A saved change restarts the match in open rooms. |
| `get_script_logs` (`since?`) | the script log of the open room; empty when no room is open. |

## Fixing and undoing

| Tool | Use it for |
|---|---|
| `apply_check_fix` (`finding_id`) | apply one finding's automatic fix as one change. Refused when the finding is gone or has no fix. |
| `undo_last_change` | undo your own latest change, step by step. Refused when someone else changed the place since (then undo in the studio). |

## When a tool refuses

- **"The place is being changed by someone else right now"**: a builder is working in the studio. Wait, read again.
- **"The game changed since it was read"**: `set_rules` by index or whole list on a changed game. Read `get_game`
  again and use the fresh indexes.
- **"Place not found."**: wrong id, or the token does not cover that place. Use an id from `list_places`.
- **Rate limits**: 120 requests a minute per token, 30 changes a minute and 2000 a day per account, 20 searches a
  minute. Batch your thinking, not your calls: plan the layout first, then place.
- **One change** holds at most 200 commands: a `scatter_items` of 60 is fine; do not try to place a city in one call.
