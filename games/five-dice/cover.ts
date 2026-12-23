// A first throw with three fours in it.

import type { Cover } from "../../sdk/testing/cover.ts";
import { harness } from "../../sdk/testing/harness.ts";
import game from "./game.ts";

export default {
  play() {
    const h = harness(game, { seats: ["p1", "p2"] });
    h.rig(4, 6, 4, 1, 4);
    if (!h.press("p1", "roll").ok) throw new Error("the dice weren't thrown");
    return h;
  },
  dice: [
    { x: -4.2, z: 0.6, turn: 15 },
    { x: -0.8, z: -2.4, turn: 50 },
    { x: 0.4, z: 1.7, turn: -25 },
    { x: 3.6, z: -0.6, turn: 70 },
    { x: 5.2, z: 2.6, turn: 5 },
  ],
  camera: { at: [0.5, 0.5, 0.2], distance: 17, side: 15 },
} satisfies Cover;
