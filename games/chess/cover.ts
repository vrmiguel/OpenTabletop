// The Opera Game (Morphy, Paris 1858), after 12. O-O-O: every white piece is out,
// and Black, just mated in five more moves, hasn't castled.

import type { Cover } from "../../sdk/testing/cover.ts";
import { harness } from "../../sdk/testing/harness.ts";
import game from "./game.ts";

const MOVES = "e2e4 e7e5 g1f3 d7d6 d2d4 c8g4 d4e5 g4f3 d1f3 d6e5 f1c4 g8f6 f3b3 d8e7 b1c3 c7c6 c1g5 b7b5 c3b5 c6b5 c4b5 b8d7 e1c1";

const cell = (square: string) => ({ col: square.charCodeAt(0) - 97, row: Number(square[1]) - 1 });

export default {
  play() {
    const h = harness(game);
    for (const move of MOVES.split(" ")) {
      const [from, to] = [cell(move.slice(0, 2)), cell(move.slice(2))];
      const seat = h.active[0]!;
      const moved = h.move(seat, h.table.grid("board").top(from)!.id, { zone: "board", cell: to });
      if (!moved.ok) throw new Error(`${move}: ${JSON.stringify(moved)}`);
    }
    return h;
  },
  camera: { at: [1, 1, -4.5], distance: 38, side: 160 },
} satisfies Cover;
