# Create-card pictures (P9-17, decision 96)

512 x 512 WebP copies of the owner's pictures in `docs/reference/create-cards/` (made by the owner with ChatGPT, 2026-09-26; the output may be used commercially). All show the same lake scene, so the cards differ only in look. URLs are listed in `lib/create-card-images.ts`.

| File | Card | Original |
|---|---|---|
| style-realistic.webp | Realistic | 03-style-realistic.webp |
| style-anime.webp | Cartoon | 02-style-cartoon.webp |
| style-blocky.webp | Simple | 04-style-simple.webp |
| style-voxel.webp | Voxel | 01-style-voxel.webp |
| style-flat-cartoon.webp | Flat cartoon | 05-style-flat-cartoon.webp |
| world-free.webp | World: 3D | 06-world-3d.webp |
| world-side.webp | World: 2D side view | 07-world-2d-side.webp |
| world-top.webp | World: 2D top-down | 08-world-2d-top.webp |

## Building shapes (`building/`)

One 600 x 494 WebP per shape of a company building, named by the shape id in `@genvr/world` `BUILDING_SHAPES`, shown in
World › Building. They are pictures of the GenVR buildings themselves.

To replace one, resize the new original to 512 px (WebP, quality about 80) and keep the file name.

## Film looks (`looks/`)

One 384 x 384 WebP (quality 74) per film look, named by the look id in `@genvr/film` `FILM_LOOKS`, shown on the
Films side of the create page. The pictures are not in the repository yet: each is added once its origin and licence
are confirmed. Until then a card shows a plain tile with the look's name (Screen looks draw their own cover).
To add one, resize the original to 384 px, save it as `looks/<id>.webp` and remove it from the ignore list below.
