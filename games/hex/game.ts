// Hex: a game with next to no rules. Piet Hein invented it in 1942, and John Nash
// again a few years later.
//
// Rules: a rhombus of 11 by 11 hexagons. Two of its edges, across from each other,
// are Red's and the other two Blue's. Take turns putting a stone of yours on any
// empty cell; there it stays (but for a slip, taken back before the other side
// answers). Whoever joins their two edges with an unbroken chain
// of stones wins. The corners belong to both edges they're on.
//
// There are no draws: a full board always has exactly one such chain on it. And to
// block the other's every way across is to have joined your own edges.
//
// Going first is a great advantage, so there's the swap rule (which can be turned
// off): once Red has put down the first stone, Blue may take it over instead of
// playing. Red's stone goes back, Blue puts one on the cell that is to Blue's edges
// what that one was to Red's, and it's Red's turn. Whoever sat down as Red is still
// Red.
//
// The computer can play either side, at three levels: see think.ts.

import {
  button,
  defineGame,
  defineManifest,
  hexNeighbours,
  row,
  text,
  type Cell,
  type HandleCtx,
  type NamesOf,
  type Panel,
  type SeenTable,
  type UiNode,
} from "../../sdk/src/index.ts";
import { SIZE, choose, opening, swaps, type Stones } from "./think.ts";

/** Between the centres of neighbouring cells, in cm. */
const CELL = 3;
/** How many stones each player has: enough to fill the board between them, with a swap. */
const STONES = Math.ceil((SIZE * SIZE) / 2);

const RED = "#d23a32";
const BLUE = "#2f6fd0";

const image = (path: string) => ({ kind: "image", path }) as const;

/** A hexagonal stone that nearly fills its cell, so that a chain looks like one. */
const stone = <const C extends "red" | "blue">(seat: C, color: string) =>
  ({
    appearance: {
      shape: "token",
      // Corner to corner.
      diameter: Math.round(((CELL * 0.92 * 2) / Math.sqrt(3)) * 100) / 100,
      height: 0.8,
      sides: 6,
      color,
      image: `${seat}`,
    },
    // The last one put down has a dot, and the winning chain is lit up.
    states: { stone: {}, last: { image: `${seat}-last` }, won: { image: `${seat}-won` } },
    ready: true,
    physics: false,
  }) as const;

// ---------------------------------------------------------------- cells
//
// A cell has a column x, a to k from Red's left, and a line y, 1 to 11 from the far
// edge, each line half a cell further right than the one before. The table's grid
// is a rectangle of rows counted from the near edge, with the rest masked out.

const toCell = (x: number, y: number): Cell => ({ col: x + Math.floor(y / 2), row: SIZE - 1 - y });
const fromCell = ({ col, row }: Cell): { x: number; y: number } => {
  const y = SIZE - 1 - row;
  return { x: col - Math.floor(y / 2), y };
};
/** As players say it: "f6". */
const nameOf = (cell: Cell) => {
  const { x, y } = fromCell(cell);
  return `${String.fromCharCode(97 + x)}${y + 1}`;
};
/** The cell that is to one player's edges what this one is to the other's. */
const mirrored = (cell: Cell): Cell => {
  const { x, y } = fromCell(cell);
  return toCell(y, x);
};

const COLS = SIZE + Math.floor((SIZE - 1) / 2);
const MASK = Array.from({ length: SIZE }, (_, row) =>
  Array.from({ length: COLS }, (_, col) => {
    const { x } = fromCell({ col, row });
    return x >= 0 && x < SIZE ? "x" : ".";
  }).join(""),
);

const manifest = defineManifest({
  id: "org.tabletop.hex",
  name: "Hex",
  about: "Invented by Piet Hein in 1942, and again by John Nash a few years later.",
  version: "0.1.0",
  sdk: 0,
  seats: [
    { id: "red", name: "Red", color: RED, side: 0 },
    { id: "blue", name: "Blue", color: BLUE, side: 180 },
  ],
  // Wider than the board, so that its corners are in sight on a phone, and beside the panels.
  table: { size: [66, 50] },
  assets: {
    cover: image("cover.webp"),
    board: image("board.svg"),
    red: image("red.svg"),
    "red-last": image("red-last.svg"),
    "red-won": image("red-won.svg"),
    blue: image("blue.svg"),
    "blue-last": image("blue-last.svg"),
    "blue-won": image("blue-won.svg"),
  },
  prototypes: {
    board: { appearance: { shape: "board", size: [56, 36], thickness: 1, image: "board" }, fixed: true },
    "red-stone": stone("red", RED),
    "blue-stone": stone("blue", BLUE),
  },
  zones: {
    // A quarter of a cell to the right, which puts the rhombus in the middle.
    board: { kind: "grid", shape: "hex", at: [CELL / 4, 0], cols: COLS, rows: SIZE, cell: CELL, mask: MASK },
    "red-stones": { kind: "area", at: [0, 22], size: [42, 5] },
    "blue-stones": { kind: "area", at: [0, -22], size: [42, 5], rotation: 180 },
  },
  objects: [{ proto: "board", at: { free: [0, 0, 0] } }],
  options: {
    swap: { label: "Swap rule", choices: ["on", "off"], default: "on" },
    level: { label: "How well the computer plays", choices: ["easy", "medium", "hard"], default: "medium" },
  },
});

type N = NamesOf<typeof manifest>;
type Seat = N["seat"];
type Table = SeenTable<N>;
type Ctx = HandleCtx<State, N>;

type State = {
  turn: Seat;
  /** Turns taken so far, a swap included. */
  turns: number;
  /** Seats asked whether they really want to resign. */
  resigning: Seat[];
};

const SEATS = ["red", "blue"] as const;
const NAME: Record<Seat, string> = { red: "Red", blue: "Blue" };
const EDGES: Record<Seat, string> = { red: "the near and far edges", blue: "the left and right edges" };
const other = (seat: Seat): Seat => (seat === "red" ? "blue" : "red");
const supply = (seat: Seat) => (seat === "red" ? "red-stones" : "blue-stones");

/** Whether Blue may take over Red's first stone now. */
const maySwap = (options: N["options"], state: { readonly turns: number }) => options.swap === "on" && state.turns === 1;

/** Which of a seat's edges a cell is on: the first, the second, both (never, on a board this size) or neither. */
function edgesOf(seat: Seat, cell: Cell): { first: boolean; second: boolean } {
  const { x, y } = fromCell(cell);
  const along = seat === "red" ? y : x;
  return { first: along === 0, second: along === SIZE - 1 };
}

/** The shortest chain of `seat`'s stones that joins their edges, if there is one. */
function chain(table: Table, seat: Seat): Cell[] | null {
  const board = table.grid("board");
  const key = (c: Cell) => c.col + c.row * COLS;
  const mine = new Map(table.objects({ zone: "board", owner: seat }).map((o) => [key(board.cellOf(o.location)!), board.cellOf(o.location)!]));
  /** Each stone reached so far, and the one it was reached from. */
  const from = new Map<number, Cell | null>();
  const todo = [...mine.values()].filter((c) => edgesOf(seat, c).first);
  for (const c of todo) from.set(key(c), null);
  // `todo` grows as it's gone through, the nearest first.
  for (const cell of todo) {
    if (edgesOf(seat, cell).second) {
      const out: Cell[] = [];
      for (let c: Cell | null = cell; c; c = from.get(key(c))!) out.push(c);
      return out;
    }
    for (const next of hexNeighbours(cell)) {
      if (next.col < 0 || next.col >= COLS || !mine.has(key(next)) || from.has(key(next))) continue;
      from.set(key(next), cell);
      todo.push(next);
    }
  }
  return null;
}

/** Marks the stone just put down, and no other. */
function markLast(table: Ctx["table"], cell: Cell) {
  for (const o of table.objects({ zone: "board", state: "last" })) table.setState(o.id, "stone");
  table.setState(table.grid("board").top(cell)!.id, "last");
}

function passTurn({ state, setActive }: Ctx) {
  state.turns += 1;
  state.turn = other(state.turn);
  setActive([state.turn]);
}

/** Blue takes over Red's first stone. */
function swap(ctx: Ctx) {
  const { table } = ctx;
  const first = table.objects({ zone: "board" })[0]!;
  const was = table.grid("board").cellOf(first.location)!;
  const is = mirrored(was);
  table.setState(first.id, "stone");
  table.move(first.id, { zone: supply("red") });
  table.move(table.pile(supply("blue")).top()!.id, { zone: "board", cell: is });
  markLast(table, is);
  ctx.log(`Blue swaps: Red's ${nameOf(was)} is now Blue's ${nameOf(is)}`);
  passTurn(ctx);
}

// ---------------------------------------------------------------- the game

export default defineGame(manifest, {
  setup({ table, setActive }): State {
    for (const seat of SEATS) {
      for (let i = 0; i < STONES; i++) table.spawn(`${seat}-stone`, { zone: supply(seat) }, { owner: seat, state: "stone" });
    }
    setActive(["red"]);
    return { turn: "red", turns: 0, resigning: [] };
  },

  handle(intent, ctx) {
    const { table, state } = ctx;
    if (intent.kind === "button") {
      const { seat } = intent;
      if (intent.button === "swap") return swap(ctx);
      state.resigning = state.resigning.filter((s) => s !== seat);
      if (intent.button === "resign") state.resigning.push(seat);
      if (intent.button === "resign:yes") {
        ctx.end({ winners: [other(seat)], reason: `${NAME[seat]} resigned.`, points: { [other(seat)]: 1 } });
      }
      return;
    }
    if (intent.kind !== "move") return ctx.reject("Put your stones on the board.");
    const seat = state.turn;
    if (intent.seat !== seat) return ctx.reject("It isn't your turn.");
    const object = table.object(intent.object);
    if (!object || object.owner !== seat) return ctx.reject("That isn't one of your stones.");
    const board = table.grid("board");
    if (board.cellOf(intent.from)) return ctx.reject("A stone stays where it was put.");
    const to = board.cellOf(intent.to);
    if (!to) return ctx.reject("Put it on one of the board's cells.");
    if (board.top(to)) return ctx.reject("There's a stone there already.");

    ctx.perform();
    markLast(table, to);
    ctx.log(`${NAME[seat]} plays ${nameOf(to)}`);

    const won = chain(table, seat);
    if (won) {
      for (const cell of won) table.setState(board.top(cell)!.id, "won");
      ctx.end({ winners: [seat], reason: `${NAME[seat]} joins ${EDGES[seat]}.`, points: { [seat]: 1 } });
      return;
    }
    passTurn(ctx);
    // In case of a slip: until the other side answers.
    ctx.provisional();
  },

  hints(seat, object, { table, state, result }) {
    const o = table.object(object);
    const board = table.grid("board");
    if (result || seat !== state.turn || o?.owner !== seat || board.cellOf(o.location)) return [];
    const taken = new Set(table.objects({ zone: "board" }).map((s) => nameOf(board.cellOf(s.location)!)));
    return board.cells().filter((cell) => !taken.has(nameOf(cell))).map((cell) => ({ zone: "board" as const, cell }));
  },

  bot(seat, { table, state, options, random }) {
    // It thinks of its own edges as the top and bottom ones: Blue's board is turned over.
    const index = (cell: Cell) => {
      const { x, y } = fromCell(seat === "red" ? cell : mirrored(cell));
      return x + y * SIZE;
    };
    const board = table.grid("board");
    const stones = new Array<Stones[number]>(SIZE * SIZE).fill(0);
    for (const o of table.objects({ zone: "board" })) stones[index(board.cellOf(o.location)!)] = o.owner === seat ? 1 : -1;
    if (maySwap(options, state) && swaps(stones.indexOf(-1))) return { kind: "button", button: "swap" };
    const at = state.turns === 0 && options.swap === "on" ? opening(random) : choose(stones, options.level, random);
    const cell = toCell(at % SIZE, Math.floor(at / SIZE));
    return { kind: "move", object: table.pile(supply(seat)).top()!.id, to: { zone: "board", cell: seat === "red" ? cell : mirrored(cell) } };
  },

  status(seat, { state, options, result }) {
    if (result) return `${NAME[result.winners[0]!]} wins`;
    if (seat !== state.turn) return `${NAME[state.turn]} to move`;
    return maySwap(options, state) ? "Your move, or swap" : "Your move";
  },

  ui(seat, { state, options, result }) {
    const panels: Panel[] = [
      {
        id: "rules",
        title: "How to play",
        place: "right",
        body: [
          text("Take turns putting a stone on any empty cell. Stones never move.", "muted"),
          text("Join your two edges with an unbroken chain to win. They're the ones in your colour.", "strong"),
          text("There are no draws: the only way to stop the other chain is to finish yours.", "muted"),
          ...(options.swap === "on"
            ? [text("Going first is a big advantage, so after Red's first stone, Blue may swap: it becomes Blue's, mirrored to suit Blue's edges, and Red plays again.", "muted")]
            : []),
          text(manifest.about, "muted"),
        ],
      },
    ];
    if (result || seat === null) return panels;
    const actions: UiNode[] = state.resigning.includes(seat)
      ? [text("Resign the game?", "strong"), row(button("resign:yes", "Yes, resign"), button("resign:no", "Play on"))]
      : [
          ...(seat === state.turn && maySwap(options, state) ? [button("swap", "Swap: take Red's stone", { primary: true })] : []),
          button("resign", "Resign"),
        ];
    panels.push({ id: "actions", place: "bottom", body: actions });
    return panels;
  },
});
