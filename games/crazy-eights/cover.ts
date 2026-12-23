// Some way into a game for two, seen over the first player's cards: three of them
// are eights.

import { type Cover, playAtRandom } from "../../sdk/testing/cover.ts";
import { harness } from "../../sdk/testing/harness.ts";
import game from "./game.ts";

export default {
  play: () => playAtRandom(harness(game, { seed: 112, seats: ["p1", "p2"] }), 112, (h) => h.table.pile("discard").objects.length >= 5 && h.active[0] === "p1" && !h.state.choosing),
  viewer: "p1",
  camera: { at: [-1, 1, 22], distance: 31, side: -28 },
} satisfies Cover;
