// A field two screens wide (32 x 14 tiles = 512 x 224) for a scrolling camera: rpg-level.mjs's first screen, its right border
// opened, and a second screen with a pond, rocks and a second chest. Same tiles, palettes and legend; only the map is new.
//   node ../scripts/tilemap.mjs rpg-wide.mjs out-dir --view 128,0      (whole-map counts, and the window a camera at x 128 sees)
// Original art, written for this skill. Public domain: use it as you like.
import { spec as first } from "./rpg-level.mjs";
export { palettes } from "./rpg-level.mjs";

const EAST = [
  "tttttttttttttttt",
  "gggggttggggggttt",
  "ggfggttgggrggggt",
  "ggggggggggggbggt",
  "gbgggggwwwwggggt",
  "gggggggwwwwwgfgt",
  "ggrggggwwwwggggt",
  "gggggfgggggggggt",
  "ggggggggggggcggt",
  "ppppppppppppppgt",
  "ggggggggfggggggt",
  "gfgggbgggggrggtt",
  "ggggggggggtttttt",
  "tttttttttttttttt",
];
// open the first screen's right-hand tree border (except the top and bottom rows) and run the path through
const WEST = first.map.map((r, y) => (y === 0 || y === 13 ? r : y === 9 ? "pppppppppppppppp" : r.slice(0, 15) + "g"));
export const spec = { ...first, variants: 2, map: WEST.map((r, y) => r + EAST[y]), objects: [...first.objects, { x: 28, y: 8, w: 1, h: 1, pal: "struct", draw: first.objects[1].draw }] };
