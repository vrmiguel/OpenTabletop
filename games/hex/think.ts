// How the computer chooses a cell. It imagines the rest of the board filled in at
// random, many times over. A full board always has exactly one winner, so for each
// empty cell it can count how often a stone there would have turned a loss into a
// win. The more often, the better the cell.
//
// Two stones a bridge apart, with both cells between them empty, are as good as
// joined: if one of the two is taken, the other joins them. So whoever has the
// bridge gets exactly one of its cells in every imagined board. In the same way a
// stone on the third line is as good as joined to the edge, given room enough.
//
// Only numbers in and out, so it can be tried without a table. The computer always
// joins the top (y = 0) to the bottom here: for the other side, swap x and y.

import type { Random } from "../../sdk/src/index.ts";

export const SIZE = 11;

/** Who has a stone on each cell, `x + y * SIZE`: 1 is the computer, -1 its opponent, 0 nobody. */
export type Stones = readonly (1 | -1 | 0)[];

export type Level = "easy" | "medium" | "hard";

/**
 * `boards`: how many boards each level imagines, in lots of 32. `replies`: for how
 * many of the best cells it then looks for the other side's best answer, in
 * `boards` more each. `joins`: whether it knows about bridges and the third line.
 * `slips`: how often, in 100 moves, it plays any of the better dozen cells.
 */
interface Thinking {
  boards: number;
  replies: number;
  joins: boolean;
  slips: number;
}
export const LEVELS: Record<Level, Thinking> = {
  easy: { boards: 1, replies: 0, joins: false, slips: 25 },
  medium: { boards: 2, replies: 0, joins: true, slips: 0 },
  hard: { boards: 4, replies: 4, joins: true, slips: 0 },
};

// The board has a border one cell wide, which belongs to whoever's edge it is: that
// saves looking out for the edges, and makes a bridge to an edge like any other.
const WIDE = SIZE + 2;
const CELLS = WIDE * WIDE;
const at = (x: number, y: number) => (y + 1) * WIDE + x + 1;
/** The cells of the board itself, by row. */
const INSIDE = Array.from({ length: SIZE * SIZE }, (_, i) => at(i % SIZE, Math.floor(i / SIZE)));

/** From a cell to a stone a bridge away, and to the two cells between them; the other three ways are the same, backwards. */
const BRIDGES = [
  [WIDE + 1, 1, WIDE],
  [2 * WIDE - 1, WIDE, WIDE - 1],
  [WIDE - 2, WIDE - 1, -1],
] as const;

/**
 * A stone on the third line, and what it takes to be sure of getting to the edge:
 * these eight cells empty, given as steps `along` the edge and `toward` it. It gets
 * one of `near`, and then whichever of `far` that needs.
 */
const REACH = {
  near: [[0, 1], [1, 1]],
  far: [[1, 2], [0, 2], [2, 2]],
  room: [[1, 0], [2, 1], [3, 2]],
} as const;
/** For each side and each of its edges, both ways round: the third line, and the steps along the edge and toward it. */
const EDGES = [
  { side: 1, line: (i: number) => at(i, 2), ways: [[1, -WIDE], [-1, 1 - WIDE]] },
  { side: 1, line: (i: number) => at(i, SIZE - 3), ways: [[-1, WIDE], [1, WIDE - 1]] },
  { side: -1, line: (i: number) => at(2, i), ways: [[WIDE, -1], [-WIDE, WIDE - 1]] },
  { side: -1, line: (i: number) => at(SIZE - 3, i), ways: [[-WIDE, 1], [WIDE, 1 - WIDE]] },
] as const;

/** Every bit set: a cell that's the computer's in all 32 boards of a lot. */
const ALL = -1;

function bits(n: number): number {
  n -= (n >>> 1) & 0x55555555;
  n = (n & 0x33333333) + ((n >>> 2) & 0x33333333);
  return Math.imul((n + (n >>> 4)) & 0x0f0f0f0f, 0x01010101) >>> 24;
}

/**
 * A lot of 32 boards, filled in: bit `i` of a cell says whether it's the computer's
 * in board `i`. Every other lot is the last one with all that was imagined turned
 * round, which evens luck out. The same `seed` always gives the same boards.
 */
function* lots(stones: readonly number[], { boards, joins }: Thinking, seed: number): Generator<number[]> {
  const owner: number[] = stones.map((stone) => (stone === 1 ? ALL : 0));
  const empty = INSIDE.filter((c) => stones[c] === 0);
  const pairs = joins ? sure(stones) : [];
  for (let lot = 0; lot < boards; lot++) {
    if (lot % 2) for (const c of empty) owner[c] = ~owner[c]!;
    else {
      for (const c of empty) {
        // Quick, and good enough to fill boards with (xorshift).
        seed ^= seed << 13;
        seed ^= seed >>> 17;
        seed ^= seed << 5;
        owner[c] = seed;
      }
      for (const [a, b] of pairs) owner[b] = ~owner[a]!;
    }
    yield owner;
  }
}

/**
 * Pairs of cells of which one is sure to be each side's: the two between stones a
 * bridge apart, and those between the third line and the edge. A cell can only
 * help in one place.
 */
function sure(stones: readonly number[]): [number, number][] {
  const out: [number, number][] = [];
  const taken = new Set<number>();
  stones.forEach((stone, c) => {
    if (stone === 0) return;
    for (const [to, a, b] of BRIDGES) {
      if (stones[c + to] !== stone || stones[c + a] !== 0 || stones[c + b] !== 0) continue;
      if (taken.has(c + a) || taken.has(c + b)) continue;
      taken.add(c + a).add(c + b);
      out.push([c + a, c + b]);
    }
  });
  for (const { side, line, ways } of EDGES) {
    for (let i = 0; i < SIZE; i++) {
      const c = line(i);
      if (stones[c] !== side) continue;
      for (const [along, toward] of ways) {
        const cells = (steps: readonly (readonly [number, number])[]) => steps.map(([a, t]) => c + a * along + t * toward);
        const [near, far] = [cells(REACH.near), cells(REACH.far)];
        const all = [...near, ...far, ...cells(REACH.room)];
        if (!all.every((k) => stones[k] === 0 && !taken.has(k))) continue;
        for (const k of all) taken.add(k);
        out.push([near[0]!, near[1]!], [far[0]!, far[1]!], [far[0]!, far[2]!]);
        break;
      }
    }
  }
  return out;
}

/** In which boards each cell is joined to an edge: by the computer's stones, or with `flip` set to `ALL`, by the other side's. */
function joined(owner: readonly number[], flip: 0 | typeof ALL, from: "top" | "bottom" | "left" | "right"): number[] {
  const reach = new Array<number>(CELLS).fill(0);
  for (let i = 0; i < SIZE + 1; i++) {
    if (from === "top") reach[at(i, -1)] = ALL;
    else if (from === "bottom") reach[at(i - 1, SIZE)] = ALL;
    else if (from === "left") reach[at(-1, i)] = ALL;
    else reach[at(SIZE, i - 1)] = ALL;
  }
  // Back and forth over the board until nothing more is joined. Nearly all the time
  // goes here, and packs run in an interpreter: hence the plain loops.
  let i = from === "top" || from === "left" ? 0 : INSIDE.length - 1;
  let step = i === 0 ? 1 : -1;
  for (let changed = true; changed; step = -step, i += step) {
    changed = false;
    for (; i >= 0 && i < INSIDE.length; i += step) {
      const c = INSIDE[i]!;
      const is = reach[c]!;
      const may = (owner[c]! ^ flip) & ~is;
      if (may === 0) continue;
      const more = may & (reach[c - 1]! | reach[c + 1]! | reach[c - WIDE]! | reach[c + WIDE]! | reach[c - WIDE + 1]! | reach[c + WIDE - 1]!);
      if (more === 0) continue;
      reach[c] = is | more;
      changed = true;
    }
  }
  return reach;
}

/** In which boards a stone on this cell would be joined to that edge. */
const around = (reach: readonly number[], c: number) =>
  reach[c - 1]! | reach[c + 1]! | reach[c - WIDE]! | reach[c + WIDE]! | reach[c - WIDE + 1]! | reach[c + WIDE - 1]!;

/** The boards in which what's joined to one edge gets to the `far` one. */
function through(reach: readonly number[], far: "bottom" | "right"): number {
  let won = 0;
  for (let i = 0; i < SIZE; i++) won |= reach[far === "bottom" ? at(i, SIZE - 1) : at(SIZE - 1, i)]!;
  return won;
}

/** How many more stones a side needs to join its edges through each cell, bridges not counted. */
function stonesNeeded(stones: readonly number[], side: 1 | -1): number[] {
  const from = (near: boolean) => {
    const need = new Array<number>(CELLS).fill(Infinity);
    let now: number[] = [];
    for (let i = 0; i <= SIZE; i++) {
      const k = near ? i : i - 1;
      const c = side === 1 ? at(k, near ? -1 : SIZE) : at(near ? -1 : SIZE, k);
      need[c] = 0;
      now.push(c);
    }
    for (let n = 0; now.length; n++) {
      const next: number[] = [];
      // `now` grows as it's gone through: a stone already there costs nothing.
      for (const c of now) {
        if (need[c] !== n) continue;
        for (const d of [-1, 1, -WIDE, WIDE, 1 - WIDE, WIDE - 1]) {
          const to = c + d;
          const stone = stones[to];
          if (stone === undefined || stone === -side || need[to]! <= n || !BOARD.has(to)) continue;
          const cost = n + (stone === 0 ? 1 : 0);
          if (cost >= need[to]!) continue;
          need[to] = cost;
          (stone === 0 ? next : now).push(to);
        }
      }
      now = next;
    }
    return need;
  };
  const [a, b] = [from(true), from(false)];
  return a.map((n, c) => n + b[c]! - (stones[c] === 0 ? 1 : 0));
}
const BOARD = new Set(INSIDE);

/** The stones with a border round them. */
function bordered(stones: Stones): number[] {
  const out = new Array<number>(CELLS).fill(0);
  for (let i = -1; i <= SIZE; i++) {
    out[at(-1, i)] = out[at(SIZE, i)] = -1;
  }
  for (let i = -1; i <= SIZE; i++) out[at(i, -1)] = out[at(i, SIZE)] = 1;
  stones.forEach((s, i) => (out[INSIDE[i]!] = s));
  return out;
}

/** In how many of the boards the computer wins, all told and with a stone on each cell. */
function imagine(stones: readonly number[], thinking: Thinking, seed: number): { won: number; with: number[] } {
  const gains = new Array<number>(CELLS).fill(0);
  let won = 0;
  for (const owner of lots(stones, thinking, seed)) {
    const top = joined(owner, 0, "top");
    const wins = through(top, "bottom");
    won += bits(wins);
    if (wins === ALL) continue;
    const bottom = joined(owner, 0, "bottom");
    for (const c of INSIDE) if (stones[c] === 0) gains[c]! += bits(around(top, c) & around(bottom, c) & ~wins);
  }
  return { won, with: gains.map((g) => won + g) };
}

/** In how many boards the computer still wins once the other side has put its best stone down. */
function answered(stones: readonly number[], thinking: Thinking, seed: number): number {
  const losses = new Array<number>(CELLS).fill(0);
  let won = 0;
  for (const owner of lots(stones, thinking, seed)) {
    const left = joined(owner, ALL, "left");
    const wins = ~through(left, "right");
    won += bits(wins);
    if (wins === 0) continue;
    const right = joined(owner, ALL, "right");
    for (const c of INSIDE) if (stones[c] === 0) losses[c]! += bits(around(left, c) & around(right, c) & wins);
  }
  return won - Math.max(...losses);
}

/** How far a cell is from the nearest edge: 0 along it. */
const inset = (cell: number) => {
  const [x, y] = [cell % SIZE, Math.floor(cell / SIZE)];
  return Math.min(x, y, SIZE - 1 - x, SIZE - 1 - y);
};

/** Whether the computer takes the other side's first stone for its own: one well inside the board is worth more than a turn. */
export const swaps = (first: number): boolean => inset(first) >= 2;

/** Its own first stone, when that might be taken: on the second line, not worth having or giving away. */
export const opening = (random: Random): number =>
  random.pick([[2, 1], [1, 3], [8, 9], [9, 7]].map(([x, y]) => x! + y! * SIZE));

/** The cell the computer puts its stone on, `x + y * SIZE`; there must be an empty one. */
export function choose(stones: Stones, level: Level | Thinking, random: Random): number {
  const thinking = typeof level === "string" ? LEVELS[level] : level;
  const board = bordered(stones);
  const seed = random.int(1, 0x7fffffff);
  const empty = INSIDE.filter((c) => board[c] === 0);
  const place = (c: number) => INSIDE.indexOf(c);

  const { won, with: wins } = imagine(board, thinking, seed);
  const most = thinking.boards * 32;
  // Won or lost for certain, as far as it can see: what's left is to get there in as
  // few stones as it takes, or to make that as hard as it can.
  const settled = won === most ? 1 : Math.max(...empty.map((c) => wins[c]!)) === 0 ? -1 : 0;
  const need = settled === 0 ? null : stonesNeeded(board, settled);
  const worth = (c: number) => (need ? -need[c]! : wins[c]!);

  const best = random.shuffle(empty).sort((a, b) => worth(b) - worth(a));
  if (random.int(1, 100) <= thinking.slips) return place(best[random.int(0, Math.min(best.length, 12) - 1)]!);
  if (thinking.replies === 0) return place(best[0]!);

  let found = best[0]!;
  let top = -1;
  for (const c of best.slice(0, thinking.replies)) {
    board[c] = 1;
    const left = answered(board, thinking, seed);
    board[c] = 0;
    if (left > top) [found, top] = [c, left];
  }
  return place(found);
}
