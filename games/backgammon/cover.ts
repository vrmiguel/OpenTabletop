// The middle of a game, with the dice thrown.

import { type Cover, playAtRandom } from "../../sdk/testing/cover.ts";
import { harness } from "../../sdk/testing/harness.ts";
import game from "./game.ts";

export default {
  play: () => {
    let turns = 0;
    let last = "";
    return playAtRandom(harness(game, { seed: 2 }), 2, (h) => {
      if (h.state.turn !== last) [last, turns] = [h.state.turn, turns + 1];
      return turns >= 14 && h.state.phase === "move" && h.state.dice.length === 2;
    });
  },
  dice: [{ x: 10.5, y: 1.5, z: -4, turn: 20 }, { x: 14, y: 1.5, z: -5.5, turn: 65 }],
  camera: { at: [6, 1, 1], distance: 40, side: 28 },
} satisfies Cover;
