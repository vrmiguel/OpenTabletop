// Fireworks well under way, by players who know their cards: whoever has one that
// goes on plays it, and otherwise discards, or gives a clue while there are plenty.

import type { Cover } from "../../sdk/testing/cover.ts";
import { buttonsIn } from "../../sdk/src/index.ts";
import { harness } from "../../sdk/testing/harness.ts";
import game from "./game.ts";

const PILES = { R: "red", Y: "yellow", G: "green", B: "blue", W: "white" } as const;

export default {
  play() {
    const h = harness(game, { seed: 3, seats: ["p1", "p2", "p3"] });
    const lit = () => Object.values(PILES).reduce((sum, pile) => sum + h.table.pile(pile).objects.length, 0);
    while (lit() < 15) {
      const seat = h.active[0]!;
      const cards = h.table.pile(`hand-${seat}`).objects;
      const next = cards.find(({ proto }) => Number(proto[1]) === h.table.pile(PILES[proto[0] as keyof typeof PILES]).objects.length + 1);
      if (next) h.move(seat, next.id, { zone: "play" });
      else if (!h.move(seat, cards[0]!.id, { zone: "discard" }).ok) {
        const clue = () => h.press(seat, buttonsIn(h.ui(seat)).find((b) => /^(target|clue):/.test(b.id) && !b.disabled)!.id);
        while (h.active[0] === seat) clue();
      }
      if (h.result) throw new Error("the game ended before the moment to show");
    }
    return h;
  },
  camera: { at: [0, 0, -3], distance: 33, side: 20 },
} satisfies Cover;
