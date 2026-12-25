// A crossword well on its way, with the heap behind it.

import type { Cell } from "../../sdk/src/index.ts";
import type { Cover } from "../../sdk/testing/cover.ts";
import { harness } from "../../sdk/testing/harness.ts";
import game, { COLS } from "./game.ts";

/** Words worth seeing on a cover, the best first. */
const WORDS =
  "friends letter tiles table games crossword puzzle player winner orange lemon garden river stone paper water sugar honey bread music dance night light dream ocean island planet rocket castle dragon tiger rabbit zebra koala panda otter eagle robin tulip daisy maple cedar piano violin guitar drums happy funny quick quiet jolly vowel verse story poem novel fable joke riddle ideas smile laugh toast cocoa tea pie jam fig oak elm owl fox bee ant cat dog sun moon star sea sky ice fire wind rain snow leaf tree rose lily fern kite yarn quilt vase lamp desk door road boat tent camp lake hill cave gold jade ruby opal zinc iron wax zen yes oxen wave dove dive gate goat note tone tune tide ride rice nice line lane late rate tear near ear ran tan ton one two ten toe tie die did dig big bit".split(" ");

/** A shuffle that gives the player in front a good crossword. */
const SEED = 9;

/** The crosswords' nearest row to their players: their loose tiles are nearer. */
const NEAREST = 4;

export default {
  play() {
    const h = harness(game, { seed: SEED, seats: ["p1", "p2", "p3", "p4"] });
    for (const seat of ["p1", "p2", "p3", "p4"] as const) {
      const zone = `tiles-${seat}` as const;
      const grid = h.table.grid(zone);
      /** The tiles in the crossword. The rest wait near the player. */
      const laid = new Set<string>();
      const on = (col: number, row: number) => (grid.usable({ col, row }) ? grid.top({ col, row }) : undefined);
      const at = (col: number, row: number) => {
        const tile = on(col, row);
        return tile && laid.has(tile.id) ? tile.proto : undefined;
      };
      /** Puts a word down over the tiles that are there already, if it fits and touches no other. */
      const lay = (word: string, start: Cell, down: boolean): boolean => {
        const [right, up] = down ? [0, -1] : [1, 0];
        const cells = [...word].map((letter, i) => ({ letter, col: start.col + right * i, row: start.row + up * i }));
        const [first, last] = [cells[0]!, cells.at(-1)!];
        if (at(first.col - right, first.row - up) || at(last.col + right, last.row + up)) return false;
        const waiting = h.table.objects({ zone }).filter((o) => !laid.has(o.id));
        const moves: (() => void)[] = [];
        for (const { letter, col, row } of cells) {
          if (!grid.usable({ col, row }) || row < NEAREST) return false;
          const there = at(col, row);
          if (there === letter) continue;
          if (there || at(col + up, row + right) || at(col - up, row - right)) return false;
          const i = waiting.findIndex((o) => o.proto === letter);
          if (i < 0) return false;
          const [tile] = waiting.splice(i, 1);
          moves.push(() => {
            h.move(seat, tile!.id, { zone, cell: { col, row } });
            laid.add(tile!.id);
          });
        }
        if (!moves.length) return false;
        for (const move of moves) move();
        return true;
      };
      const words = WORDS.map((w) => w.toUpperCase());
      const first = words.find((w) => lay(w, { col: Math.floor((COLS - w.length) / 2), row: 12 }, false));
      const crossing = (word: string) =>
        [false, true].some((down) =>
          h.table.objects({ zone }).some((o) => {
            if (!("cell" in o.location) || !laid.has(o.id)) return false;
            const { col, row } = o.location.cell;
            return [...word].some((letter, i) => letter === o.proto && lay(word, down ? { col, row: row + i } : { col: col - i, row }, down));
          }),
        );
      for (const word of words) if (word !== first) crossing(word);
    }
    return h;
  },
  viewer: "p1",
  camera: { at: [0, 0, 32], distance: 56, side: 8 },
} satisfies Cover;
