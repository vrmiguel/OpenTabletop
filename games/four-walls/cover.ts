// Three players' walls closing in.

import { type Cover, playAtRandom } from "../../sdk/testing/cover.ts";
import { harness } from "../../sdk/testing/harness.ts";
import game from "./game.ts";

export default {
  play: () => playAtRandom(harness(game), 56, (h) => h.table.objects({ zone: "walls-across" }).length + h.table.objects({ zone: "walls-along" }).length >= 24),
  camera: { at: [0, 1, -1], distance: 39, side: 25 },
} satisfies Cover;
