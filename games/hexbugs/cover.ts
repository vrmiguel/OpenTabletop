// A hive of seventeen.

import { type Cover, playAtRandom } from "../../sdk/testing/cover.ts";
import { harness } from "../../sdk/testing/harness.ts";
import game from "./game.ts";

export default {
  play: () => playAtRandom(harness(game), 98, (h) => h.table.objects({ zone: "board" }).length >= 17),
  camera: { at: [-2, 0, 2.5], distance: 35, side: 25 },
} satisfies Cover;
