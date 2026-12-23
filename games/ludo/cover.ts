// The four of them well on their way round.

import { type Cover, playAtRandom } from "../../sdk/testing/cover.ts";
import { harness } from "../../sdk/testing/harness.ts";
import game from "./game.ts";

/** How many pieces are on the way round, neither in their yard nor home. */
const out = (objects: readonly { location: object }[]) => objects.filter((o) => "cell" in o.location && "zone" in o.location && o.location.zone === "board").length;

export default {
  play: () => playAtRandom(harness(game, { seed: 2 }), 1, (h) => out(h.table.objects()) >= 9),
  camera: { at: [0, 1, 2], distance: 44, side: 28 },
} satisfies Cover;
