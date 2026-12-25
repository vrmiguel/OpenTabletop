// Loose Letters, for 2–4 players: a race to build a crossword of one's own out
// of letter tiles. Plays like Bananagrams, a game by Abe Nathanson.
//
// Rules: 144 letter tiles lie face down in a heap. Everyone takes some, turns
// them up, and builds a crossword in front of them, all at once. Tiles can be
// moved about at any time. Whoever has joined all of theirs into one crossword
// calls a draw: everyone takes a tile from the heap, and goes on. A tile nobody
// would want can be thrown back, for three others. When the heap has too few
// tiles to go round, the first to have joined all of theirs is done, and wins if
// everyone else accepts their words. If anyone doesn't, everyone plays on.
//
// The pack knows no words: which ones count is for the players to say, as at a
// real table. It only checks that a crossword is all in one piece.
//
// The tiles lie straight on the cloth. What keeps them in line is a grid in front
// of each player, theirs to arrange (`arrangedBy`), that isn't drawn. New tiles
// arrive on it touching no others, and are loose until they're joined on.

import {
  button,
  defineGame,
  defineManifest,
  row,
  text,
  type Cell,
  type GridZone,
  type HandleCtx,
  type NamesOf,
  type Panel,
  type Prototype,
  type SeenTable,
  zoneOf,
} from "../../sdk/src/index.ts";

/** How many tiles there are of each letter: 144 in all. */
export const LETTERS = {
  A: 13, B: 3, C: 3, D: 6, E: 18, F: 3, G: 4, H: 3, I: 12, J: 2, K: 2, L: 5, M: 3,
  N: 8, O: 11, P: 3, Q: 2, R: 9, S: 6, T: 9, U: 6, V: 3, W: 3, X: 2, Y: 3, Z: 2,
} as const;
type Letter = keyof typeof LETTERS;
const ALPHABET = Object.keys(LETTERS) as Letter[];

const SEATS = [
  // Listed so that two players sit across from each other.
  { id: "p1", name: "Player 1", color: "#c0392b", side: 0, focus: "tiles-p1" },
  { id: "p2", name: "Player 2", color: "#2c6fbb", side: 180, focus: "tiles-p2" },
  { id: "p3", name: "Player 3", color: "#2a9d5c", side: 90, focus: "tiles-p3" },
  { id: "p4", name: "Player 4", color: "#c98a1a", side: 270, focus: "tiles-p4" },
] as const;
type SeatId = (typeof SEATS)[number]["id"];

/** A tile's side and thickness, and the side of the grids' cells, in cm. */
const TILE = 2.4;
const THICK = 0.7;
const CELL = 2.6;

/** The room each player has, in tiles. */
export const COLS = 15;
const ROWS = 19;
/** Its cells, those nearest the player first, from the left. */
const CELLS: readonly Cell[] = Array.from({ length: COLS * ROWS }, (_, i) => ({ col: i % COLS, row: Math.floor(i / COLS) }));

/** How far its middle is from the table's: clear of the heap, and of the players beside it. */
const OUT = 46;

/** Where its middle is. `side` is as in SeatDef. */
const middle = (side: number): [number, number] => {
  const a = (side * Math.PI) / 180;
  return [Math.round(-Math.sin(a) * OUT) + 0, Math.round(Math.cos(a) * OUT) + 0];
};

/** A player's grid. */
const spread = (seat: SeatId) => `tiles-${seat}` as const;

const manifest = defineManifest({
  id: "org.tabletop.loose-letters",
  name: "Loose Letters",
  about: "Plays like Bananagrams, a game by Abe Nathanson.",
  version: "0.1.0",
  sdk: 0,
  seats: SEATS,
  minPlayers: 2,
  options: {
    start: { label: "Tiles to start with", choices: [21, 15, 11], default: 21 },
  },
  assets: {
    cover: { kind: "image", path: "cover.webp" },
    letters: { kind: "cardSheet", path: "letters.svg", cols: 7, rows: 4, count: 26, back: "back" },
    back: { kind: "image", path: "back.svg" },
  },
  prototypes: Object.fromEntries(
    ALPHABET.map((letter, index): [string, Prototype] => [
      letter,
      { appearance: { shape: "card", size: [TILE, TILE], thickness: THICK, sheet: "letters", index }, physics: false },
    ]),
  ) as Record<Letter, Prototype>,
  zones: {
    heap: { kind: "area", at: [0, 0], size: [37, 37], scatter: true },
    ...(Object.fromEntries(
      SEATS.map((s): [string, GridZone] => [
        spread(s.id),
        { kind: "grid", at: middle(s.side), rotation: s.side, cols: COLS, rows: ROWS, cell: CELL, arrangedBy: s.id, unmarked: true },
      ]),
    ) as Record<`tiles-${SeatId}`, GridZone>),
  },
});

type N = NamesOf<typeof manifest>;
type Seat = N["seat"];

type State = {
  /** Who says they're done, while the others look over their words. */
  claim: Seat | null;
  /** Who has accepted them so far. */
  accepted: Seat[];
};

/** How long the others have to look over someone's words, in ms: no answer is a yes. */
export const LOOK = 90_000;

// ---------------------------------------------------------------- crosswords

const name = (seat: Seat) => manifest.seats.find((s) => s.id === seat)!.name;
const plural = (n: number, thing: string) => `${n} ${thing}${n === 1 ? "" : "s"}`;

const key = (c: Cell) => `${c.col},${c.row}`;
/** The four cells that share a side with one. */
const beside = ({ col, row }: Cell): Cell[] => [{ col: col + 1, row }, { col: col - 1, row }, { col, row: row + 1 }, { col, row: row - 1 }];

/** A player's tiles and where they are, which everyone can see. */
function tiles(table: SeenTable<N>, seat: Seat): { letter: string; cell: Cell }[] {
  return table.objects({ zone: spread(seat) }).flatMap((o) => ("cell" in o.location ? [{ letter: o.proto ?? "?", cell: o.location.cell }] : []));
}

const heapSize = (table: SeenTable<N>) => table.pile("heap").objects.length;

/** How many of a player's tiles aren't part of their crossword: the most that hang together, side by side. */
function loose(table: SeenTable<N>, seat: Seat): number {
  const cells = tiles(table, seat).map((t) => t.cell);
  const left = new Set(cells.map(key));
  let most = 0;
  for (const cell of cells) {
    if (!left.delete(key(cell))) continue;
    const joined = [cell];
    // It grows as it's walked, by what lies beside each.
    for (const c of joined) joined.push(...beside(c).filter((b) => left.delete(key(b))));
    most = Math.max(most, joined.length);
  }
  // A tile on its own is no crossword.
  return cells.length - (most > 1 ? most : 0);
}

/** The words of a player's crossword as they read them: across from the top, then down. */
export function wordsOf(table: SeenTable<N>, seat: Seat): string[] {
  const at = new Map(tiles(table, seat).map(({ letter, cell }) => [key(cell), letter] as const));
  const words: string[] = [];
  const read = (line: Cell[]) => {
    let word = "";
    // One cell more, off the grid, ends the last word.
    for (const cell of [...line, { col: -1, row: -1 }]) {
      const letter = at.get(key(cell));
      if (letter) word += letter;
      else {
        if (word.length > 1) words.push(word);
        word = "";
      }
    }
  };
  const cols = Array.from({ length: COLS }, (_, col) => col);
  // The row farthest from the player is the top one.
  const lines = Array.from({ length: ROWS }, (_, i) => ROWS - 1 - i);
  for (const line of lines) read(cols.map((col) => ({ col, row: line })));
  for (const col of cols) read(lines.map((line) => ({ col, row: line })));
  return words;
}

/** Turns up tiles from the top of the heap in front of a player: near them, and touching no others while there's room. */
function take(table: HandleCtx<State, N>["table"], seat: Seat, count: number) {
  const taken = new Set(tiles(table, seat).map((t) => key(t.cell)));
  for (const { id } of table.pile("heap").objects.slice(-count).reverse()) {
    const free = CELLS.filter((c) => !taken.has(key(c)));
    const cell = free.find((c) => !beside(c).some((b) => taken.has(key(b)))) ?? free[0]!;
    taken.add(key(cell));
    table.flip(id, true);
    table.move(id, { zone: spread(seat), cell });
  }
}

/** The words are accepted: their player wins. */
function win(ctx: HandleCtx<State, N>, seat: Seat) {
  const words = wordsOf(ctx.table, seat);
  const longest = words.reduce((a, b) => (b.length > a.length ? b : a), "");
  ctx.timer("look", null);
  ctx.end({ winners: [seat], reason: `${name(seat)} used every tile, in ${plural(words.length, "word")}. The longest: ${longest}.` });
}

// ---------------------------------------------------------------- the game

export default defineGame(manifest, {
  setup({ table, seats, options, setActive }): State {
    for (const letter of ALPHABET) for (let i = 0; i < LETTERS[letter]; i++) table.spawn(letter, { zone: "heap" }, { faceUp: false });
    table.shuffle("heap");
    for (const seat of seats) take(table, seat, options.start);
    setActive(seats);
    return { claim: null, accepted: [] };
  },

  handle(intent, ctx) {
    const { table, state, seats } = ctx;
    if (intent.kind === "settled") return;
    if (intent.kind === "timeout") {
      if (state.claim) win(ctx, state.claim);
      return;
    }
    const { seat } = intent;

    if (state.claim) {
      const claimant = state.claim;
      if (intent.kind !== "button" || seat === claimant) return ctx.reject(`${name(claimant)}'s words are being looked over.`);
      if (intent.button === "accept") {
        state.accepted.push(seat);
        ctx.log(`${name(seat)} accepts ${name(claimant)}'s words`);
        const waiting = seats.filter((s) => s !== claimant && !state.accepted.includes(s));
        if (waiting.length === 0) return win(ctx, claimant);
        return ctx.setActive(waiting);
      }
      ctx.log(`${name(seat)} doesn't accept ${name(claimant)}'s words: everyone plays on`);
      ctx.timer("look", null);
      state.claim = null;
      state.accepted = [];
      return ctx.setActive(seats);
    }

    switch (intent.kind) {
      case "button": {
        // Both buttons are only there to press for someone who's finished.
        if (intent.button === "draw") {
          ctx.log(`${name(seat)} has used every tile: everyone draws one`);
          for (const s of seats) take(table, s, 1);
          return;
        }
        ctx.log(`${name(seat)} is done: ${wordsOf(table, seat).join(", ")}`);
        state.claim = seat;
        ctx.timer("look", LOOK);
        return ctx.setActive(seats.filter((s) => s !== seat));
      }
      case "flip":
        return ctx.reject("Tiles stay face up.");
      case "roll":
        return ctx.reject("There's nothing to roll.");
      case "shift":
        // The engine has checked that they're this player's, and stay in front of them.
        return;
      case "move": {
        const from = zoneOf(intent.from);
        if (from === "heap") return ctx.reject("Tiles come from the heap when someone has used all of theirs.");
        if (from !== spread(seat)) return ctx.reject("That's someone else's tile.");
        const to = zoneOf(intent.to);
        if (to === "heap") {
          if (heapSize(table) < 3) return ctx.reject("The heap has too few tiles left to swap.");
          ctx.perform();
          table.flip(intent.object, false);
          table.shuffle("heap");
          take(table, seat, 3);
          return ctx.log(`${name(seat)} throws a tile back and draws three`);
        }
        if (to !== spread(seat) || !("cell" in intent.to)) return ctx.reject("Keep your tiles in front of you, or throw one back on the heap.");
        // On another tile, the two change places.
        const there = table.grid(spread(seat)).top(intent.to.cell);
        ctx.perform();
        if (there && there.id !== intent.object) table.move(there.id, intent.from);
        return;
      }
    }
  },

  status(seat, { table, state, seats, result }) {
    if (result) return `${name(result.winners[0]!)} wins`;
    if (state.claim) {
      if (seat === state.claim) return "The others are looking over your words";
      return seat && !state.accepted.includes(seat) ? `Look over ${name(state.claim)}'s words` : `${name(state.claim)}'s words are being looked over`;
    }
    const left = heapSize(table);
    if (!seat) return `${plural(left, "tile")} left in the heap`;
    const apart = loose(table, seat);
    if (apart) return plural(apart, "loose tile");
    return left >= seats.length ? "All joined: draw!" : "All joined: say you're done!";
  },

  ui(seat, { table, state, seats, result }) {
    const left = heapSize(table);
    const panels: Panel[] = [
      {
        id: "players",
        title: `${plural(left, "tile")} in the heap`,
        place: "left",
        body: [
          {
            kind: "table",
            head: ["", "Loose", "Tiles"],
            rows: seats.map((s) => [name(s), loose(table, s), tiles(table, s).length]),
          },
        ],
      },
      {
        id: "how",
        title: "How to play",
        place: "right",
        body: [
          text("Everyone plays at once. Join all your tiles into one crossword: drag them side by side, and they line up."),
          text("To move a whole word, draw a box around it from an empty spot, then drag it. The arrow keys work too."),
          text("Used them all? Draw: everyone gets another tile. Don't want one? Drag it onto the heap and get three others."),
          text("When the heap can't go round any more, the first to use all their tiles wins, if the others accept their words."),
          text(manifest.about, "muted"),
        ],
      },
    ];
    if (result || !seat) return panels;
    if (state.claim) {
      if (seat === state.claim || state.accepted.includes(seat)) return panels;
      panels.push({
        id: "look",
        title: `${name(state.claim)} is done. Are these all words?`,
        place: "bottom",
        body: [
          text(wordsOf(table, state.claim).join(", "), "strong"),
          row(button("accept", "They're fine", { primary: true }), button("object", "No, play on")),
        ],
      });
      return panels;
    }
    const disabled = loose(table, seat) > 0;
    const last = left < seats.length;
    panels.push({ id: "go", place: "bottom", body: [last ? button("done", "I'm done!", { primary: true, disabled }) : button("draw", "Everyone draws", { primary: true, disabled })] });
    return panels;
  },
});
