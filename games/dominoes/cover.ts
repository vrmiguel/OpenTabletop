// A long line, some way into a round.

import { type Cover, playAtRandom } from "../../sdk/testing/cover.ts";
import { harness } from "../../sdk/testing/harness.ts";
import game from "./game.ts";

export default {
  play: () => playAtRandom(harness(game, { seed: 101, seats: ["p1", "p2"] }), 101, (h) => h.table.objects().filter((t) => "free" in t.location).length >= 15),
  camera: { at: [-8, 0, 9], distance: 42, side: 20 },
} satisfies Cover;
