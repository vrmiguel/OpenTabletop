// How the computer chooses a column. It plays the next few moves out in its
// head, both sides at their best (a negamax search with alpha-beta pruning), and
// judges where that leads by the lines of four each side could still fill.
//
// Only numbers in and out, so it can be tried without a table.

import type { Random } from "../../sdk/src/index.ts";

export const COLS = 7;
export const ROWS = 6;

/** Who has a disc in each hole, by [col][row]: 1 is the computer, -1 its opponent, 0 nobody. */
export type Holes = readonly (readonly (1 | -1 | 0)[])[];

export type Level = "easy" | "medium" | "hard";

/**
 * How many moves ahead each level looks, at most, and how many positions it may
 * look at in all: a count and not a time, so that it plays the same anywhere.
 * `slips` is how often, in 100 moves, it plays one it hasn't thought about.
 */
const LEVELS: Record<Level, { ahead: number; positions: number; slips: number }> = {
  easy: { ahead: 2, positions: 1_000, slips: 30 },
  medium: { ahead: 4, positions: 3_000, slips: 0 },
  hard: { ahead: COLS * ROWS, positions: 6_000, slips: 0 },
};

/** Every line of four holes, and for each hole the lines it's on. A hole is `col * ROWS + row`. */
const LINES_AT: number[][] = Array.from({ length: COLS * ROWS }, () => []);
const LINES = (() => {
  let line = 0;
  for (const [dc, dr] of [[1, 0], [0, 1], [1, 1], [1, -1]] as const) {
    for (let col = 0; col < COLS; col++) {
      for (let row = 0; row < ROWS; row++) {
        const [endCol, endRow] = [col + 3 * dc, row + 3 * dr];
        if (endCol >= COLS || endRow >= ROWS || endRow < 0) continue;
        for (let k = 0; k < 4; k++) LINES_AT[(col + k * dc) * ROWS + row + k * dr]!.push(line);
        line++;
      }
    }
  }
  return line;
})();

/**
 * What's on a line is one number: the computer's discs on it, and five for each
 * of its opponent's. This is what each such line is worth to the computer:
 * nothing once both have a disc on it, as neither can fill it.
 */
const THEIRS = 5;
const WORTH = (() => {
  const worth = new Array<number>(4 * THEIRS + 5).fill(0);
  [0, 1, 5, 25, 0].forEach((w, discs) => {
    worth[discs] = w;
    worth[discs * THEIRS] = -w;
  });
  return worth;
})();
/** Winning now; each move it takes to get there costs one. */
const WIN = 100_000;
/** The middle columns are on the most lines, so they're looked at first: it saves looking at others. */
const ORDER = [3, 2, 4, 1, 5, 0, 6];

/**
 * A frame that discs go into and come out of again. Nearly all the thinking time
 * goes here, and packs run in an interpreter: hence the plain loops.
 */
class Frame {
  readonly heights = new Array<number>(COLS).fill(0);
  discs = 0;
  /** What all the lines are worth to the computer. */
  worth = 0;
  readonly lines = new Array<number>(LINES).fill(0);

  /** What `worth` would be with a disc of `side`'s in this column, or null if that makes four in a line. */
  after(col: number, side: 1 | -1): number | null {
    const at = LINES_AT[col * ROWS + this.heights[col]!]!;
    const lines = this.lines;
    const disc = side === 1 ? 1 : THEIRS;
    let worth = this.worth;
    for (let i = 0; i < at.length; i++) {
      const line = lines[at[i]!]!;
      if (line === 3 * disc) return null;
      worth += WORTH[line + disc]! - WORTH[line]!;
    }
    return worth;
  }

  /** Drops a disc for `side`, which makes the lines worth `worth`: see `after`. */
  drop(col: number, side: 1 | -1, worth: number) {
    const at = LINES_AT[col * ROWS + this.heights[col]!++]!;
    const lines = this.lines;
    const disc = side === 1 ? 1 : THEIRS;
    for (let i = 0; i < at.length; i++) lines[at[i]!]! += disc;
    this.discs++;
    this.worth = worth;
  }

  /** Takes the top disc of a column, which is `side`'s, out again; the lines were worth `worth` before it. */
  lift(col: number, side: 1 | -1, worth: number) {
    const at = LINES_AT[col * ROWS + --this.heights[col]!]!;
    const lines = this.lines;
    const disc = side === 1 ? 1 : THEIRS;
    for (let i = 0; i < at.length; i++) lines[at[i]!]! -= disc;
    this.discs--;
    this.worth = worth;
  }
}

/** Thrown when a search has looked at as many positions as it may. */
const ENOUGH = Symbol("enough");

/** The best columns for the computer, whose move it is: all that turn out equally well. */
export function best(holes: Holes, ahead: number, positions: number): number[] {
  const frame = new Frame();
  holes.forEach((column, col) => {
    for (const side of column) if (side !== 0) frame.drop(col, side, frame.after(col, side) ?? 0);
  });

  /** What dropping a disc in `col` is worth to `side`, looking `ahead` moves on from there; between `low` and `high` exactly. */
  const drop = (col: number, side: 1 | -1, ahead: number, low: number, high: number): number => {
    const after = frame.after(col, side);
    if (after === null) return WIN - frame.discs;
    if (frame.discs === COLS * ROWS - 1) return 0;
    if (ahead === 0) return side * after;
    const before = frame.worth;
    frame.drop(col, side, after);
    const worth = -search(side === 1 ? -1 : 1, ahead, -high, -low);
    frame.lift(col, side, before);
    return worth;
  };

  /** What the position is worth to `side`, who is to move, `ahead` moves on. */
  const search = (side: 1 | -1, ahead: number, low: number, high: number): number => {
    if (positions-- <= 0) throw ENOUGH;
    for (let i = 0; i < COLS; i++) {
      const col = ORDER[i]!;
      if (frame.heights[col] === ROWS) continue;
      const worth = drop(col, side, ahead - 1, low, high);
      if (worth >= high) return worth;
      if (worth > low) low = worth;
    }
    return low;
  };

  /** The columns, the best of the last look first. */
  let columns = ORDER.filter((col) => frame.heights[col]! < ROWS);
  let found = columns;
  // One move ahead, then two, and so on: when it has to stop, it has the last whole look.
  for (let depth = 1; depth <= Math.min(ahead, COLS * ROWS - frame.discs); depth++) {
    let top = -WIN;
    let equal: number[] = [];
    try {
      for (const col of columns) {
        // From just below the best, so that one as good is told apart from a worse one.
        const worth = drop(col, 1, depth - 1, top - 1, WIN);
        if (worth > top) [top, equal] = [worth, [col]];
        else if (worth === top) equal.push(col);
      }
    } catch (e) {
      if (e !== ENOUGH) throw e;
      break;
    }
    found = equal;
    columns = [...equal, ...columns.filter((col) => !equal.includes(col))];
    // Won or lost whatever happens: looking further won't change it.
    if (Math.abs(top) > WIN / 2) break;
  }
  return found;
}

/** The column the computer drops its disc into; there must be one with room. */
export function choose(holes: Holes, level: Level, random: Random): number {
  const { ahead, positions, slips } = LEVELS[level];
  if (random.int(1, 100) <= slips) return random.pick(ORDER.filter((col) => holes[col]!.includes(0)));
  return random.pick(best(holes, ahead, positions));
}
