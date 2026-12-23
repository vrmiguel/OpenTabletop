// Round nine, as Spades sees it: a jack bid for the king, and Hearts still thinking.

import { type Cover, playAtRandom } from "../../sdk/testing/cover.ts";
import { harness } from "../../sdk/testing/harness.ts";
import game from "./game.ts";

export default {
  play: () => playAtRandom(harness(game, { seed: 5, seats: ["p1", "p2"] }), 5, (h) => h.state.round === 9 && h.active.join() === "p2"),
  viewer: "p1",
  camera: { at: [1.5, 0, 16], distance: 26, side: -24 },
} satisfies Cover;
