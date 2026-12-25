// How the computer chooses a move. It plays the next few turns out in its head,
// both sides at their best (a negamax search with alpha-beta pruning), never
// stopping while something can be captured, and judges where that leads by the
// pieces left and where they stand.
//
// Only numbers in and out, so it can be tried without a table.

import type { Random } from "../../sdk/src/index.ts";

export const SIZE = 8;

/** Whose turn it is: 1 is black, who goes up the rows, and -1 is red. */
export type Side = 1 | -1;
/** What's on each square, `col + row * SIZE`: 1 is a man and 2 a king, below 0 if they're red's, 0 nothing. */
export type Squares = readonly number[];

export type Level = "easy" | "medium" | "hard";

/**
 * How many turns ahead each level looks, at most, and how many positions it may
 * look at in all: a count and not a time, so that it plays the same anywhere.
 * `slips` is how often, in 100 moves, it plays one it hasn't thought about.
 */
interface Thinking {
  ahead: number;
  positions: number;
  slips: number;
}
export const LEVELS: Record<Level, Thinking> = {
  easy: { ahead: 1, positions: 500, slips: 25 },
  medium: { ahead: 3, positions: 1_000, slips: 0 },
  hard: { ahead: 30, positions: 2_500, slips: 0 },
};

/** A position and whose turn it is, in a few letters: the same for two that are the same. */
export const named = (squares: Squares, side: Side): string =>
  squares.filter((_, i) => (i + Math.floor(i / SIZE)) % 2 === 0).map((v) => "RrobB"[v + 2]).join("") + (side === 1 ? "b" : "r");

// The board has a border one square wide, which saves looking out for the edges.
const WIDE = SIZE + 2;
const EDGE = 9;
const at = (square: number) => (Math.floor(square / SIZE) + 1) * WIDE + (square % SIZE) + 1;
const squareAt = (c: number) => (Math.floor(c / WIDE) - 1) * SIZE + (c % WIDE) - 1;
const rowOf = (c: number) => Math.floor(c / WIDE) - 1;
/** The dark squares. */
const DARK = Array.from({ length: SIZE * SIZE }, (_, i) => i).filter((i) => (i + Math.floor(i / SIZE)) % 2 === 0).map(at);
/** The ways a man of each side goes, then the ways only its kings do. */
const WAYS = { [1]: [WIDE - 1, WIDE + 1, -WIDE - 1, -WIDE + 1], [-1]: [-WIDE - 1, -WIDE + 1, WIDE - 1, WIDE + 1] } as const;
/** The row where each side's men are crowned. */
const CROWN = { [1]: SIZE - 1, [-1]: 0 } as const;

const MAN = 100;
const KING = 150;
/** Winning now; each turn it takes to get there costs one. */
const WIN = 100_000;
/** Moves worth this little less than the best are as good: it makes for games that aren't all the same. */
const AS_GOOD = 3;

/**
 * What a man or a king is worth on each square, seen by black. Men are worth more
 * the further they are, and on the back row, where they keep the other side from
 * crowning; kings, in the middle.
 */
const MAN_AT = new Array<number>(WIDE * WIDE).fill(0);
const KING_AT = new Array<number>(WIDE * WIDE).fill(0);
for (const c of DARK) {
  const [col, row] = [(c % WIDE) - 1, rowOf(c)];
  const inset = Math.min(col, SIZE - 1 - col, row, SIZE - 1 - row);
  MAN_AT[c] = MAN + (row === 0 ? 10 : row * 2 + (row === 6 ? 8 : 0)) + (col >= 2 && col <= 5 ? 3 : 0);
  KING_AT[c] = KING + inset * 4;
}
/** The same square seen by red. */
const turned = (c: number) => WIDE * WIDE - 1 - c;

/** A turn: the squares a piece goes to, the one it starts from first. Jumps go two rows at a time. */
type Turn = readonly number[];

/** Thrown when a search has looked at as many positions as it may. */
const ENOUGH = Symbol("enough");

/** Adds the turns `piece` can jump from `c`, where it isn't on the board; `path` is how it got there. */
function jumps(board: number[], side: Side, piece: number, c: number, path: number[], out: Turn[]) {
  const ways = WAYS[side];
  const count = piece === side ? 2 : 4;
  let more = false;
  for (let i = 0; i < count; i++) {
    const over = c + ways[i]!;
    const victim = board[over]!;
    if (victim * side >= 0 || victim === EDGE) continue;
    const to = over + ways[i]!;
    if (board[to] !== 0) continue;
    more = true;
    path.push(to);
    if (piece === side && rowOf(to) === CROWN[side]) out.push(path.slice());
    else {
      board[over] = 0;
      jumps(board, side, piece, to, path, out);
      board[over] = victim;
    }
    path.pop();
  }
  if (!more && path.length > 1) out.push(path.slice());
}

/** The turns in which `side` captures something, from these squares. */
function capturesOf(board: number[], side: Side, from: readonly number[] = DARK): Turn[] {
  const out: Turn[] = [];
  const ways = WAYS[side];
  // Nearly all the time goes here, and packs run in an interpreter: hence the plain loops.
  for (let k = 0; k < from.length; k++) {
    const c = from[k]!;
    const piece = board[c]!;
    if (piece * side <= 0) continue;
    const count = piece === side ? 2 : 4;
    for (let i = 0; i < count; i++) {
      const way = ways[i]!;
      const victim = board[c + way]!;
      if (victim * side >= 0 || victim === EDGE || board[c + 2 * way] !== 0) continue;
      // It can jump: every way it can go on from there is a turn.
      board[c] = 0;
      jumps(board, side, piece, c, [c], out);
      board[c] = piece;
      break;
    }
  }
  return out;
}

/** The turns `side` can take when it can't capture anything. */
function stepsOf(board: readonly number[], side: Side): Turn[] {
  const out: Turn[] = [];
  const ways = WAYS[side];
  for (let k = 0; k < DARK.length; k++) {
    const c = DARK[k]!;
    const piece = board[c]!;
    if (piece * side <= 0) continue;
    const count = piece === side ? 2 : 4;
    for (let i = 0; i < count; i++) if (board[c + ways[i]!] === 0) out.push([c, c + ways[i]!]);
  }
  return out;
}

const captures = (turn: Turn) => Math.abs(rowOf(turn[1]!) - rowOf(turn[0]!)) === 2;

/** Takes a turn on the board. Returns what `undo` needs to take it back. */
function take(board: number[], side: Side, turn: Turn): number[] {
  const piece = board[turn[0]!]!;
  const last = turn[turn.length - 1]!;
  const taken: number[] = [piece];
  board[turn[0]!] = 0;
  if (captures(turn)) {
    for (let i = 1; i < turn.length; i++) {
      const over = (turn[i - 1]! + turn[i]!) / 2;
      taken.push(board[over]!);
      board[over] = 0;
    }
  }
  board[last] = piece === side && rowOf(last) === CROWN[side] ? 2 * side : piece;
  return taken;
}

function undo(board: number[], turn: Turn, taken: readonly number[]) {
  board[turn[turn.length - 1]!] = 0;
  for (let i = 1; i < taken.length; i++) board[(turn[i - 1]! + turn[i]!) / 2] = taken[i]!;
  board[turn[0]!] = taken[0]!;
}

/** What a position is worth to black, by what's on it. */
function judge(board: readonly number[]): number {
  let [black, red] = [0, 0];
  for (let i = 0; i < DARK.length; i++) {
    const c = DARK[i]!;
    const piece = board[c]!;
    if (piece === 0) continue;
    if (piece > 0) black += piece === 1 ? MAN_AT[c]! : KING_AT[c]!;
    else red += piece === -1 ? MAN_AT[turned(c)]! : KING_AT[turned(c)]!;
  }
  const ahead = black - red;
  const all = black + red;
  // A lead counts for more the less there is left: whoever has it does well to trade.
  const worth = ahead + Math.round((ahead * MAN * 4) / (all + MAN));
  // With few left, whoever is ahead has to go and get the others.
  if (all > 10 * MAN || Math.abs(ahead) < MAN / 2) return worth;
  return worth - Math.sign(ahead) * apart(board, ahead > 0 ? 1 : -1);
}

/** How far the kings of the side that's ahead are from the other side's pieces, all told. */
function apart(board: readonly number[], side: Side): number {
  let total = 0;
  for (const c of DARK) {
    if (board[c] !== 2 * side) continue;
    for (const d of DARK) {
      if (board[d]! * side < 0) total += Math.max(Math.abs(rowOf(c) - rowOf(d)), Math.abs((c % WIDE) - (d % WIDE)));
    }
  }
  return total;
}

/**
 * The best turns for `side`, whose turn it is: all that turn out about equally
 * well. A turn that leads to one of the positions `before` is worth a draw.
 */
function best(board: number[], side: Side, turns: Turn[], { ahead, positions }: Thinking, before: ReadonlySet<string>): Turn[] {
  /** For each turn from here, the last quiet move there that was too good to allow: likely to be again. */
  const killers: number[] = [];

  /** What the position is worth to `side`, who is to move, `ahead` turns on; `far` is how far it is from the real one. */
  const search = (side: Side, ahead: number, far: number, low: number, high: number): number => {
    if (positions-- <= 0) throw ENOUGH;
    let turns = capturesOf(board, side);
    const quiet = turns.length === 0;
    // A position is only judged once nothing's about to be taken.
    if (ahead <= 0 && quiet) return side * judge(board);
    if (quiet) {
      turns = stepsOf(board, side);
      if (turns.length === 0) return far - WIN;
      const killer = turns.findIndex((t) => t[0]! * 100 + t[1]! === killers[far]);
      if (killer > 0) [turns[0], turns[killer]] = [turns[killer]!, turns[0]!];
    }
    for (let i = 0; i < turns.length; i++) {
      const turn = turns[i]!;
      const taken = take(board, side, turn);
      const worth = -search(side === 1 ? -1 : 1, ahead - 1, far + 1, -high, -low);
      undo(board, turn, taken);
      if (worth >= high) {
        if (quiet) killers[far] = turn[0]! * 100 + turn[1]!;
        return worth;
      }
      if (worth > low) low = worth;
    }
    return low;
  };

  const start = board.slice();
  let found = turns;
  // One turn ahead, then two, and so on: when it has to stop, it has the last whole look.
  for (let depth = 1; depth <= ahead; depth++) {
    let top = -WIN;
    const worths = new Map<Turn, number>();
    try {
      for (const turn of turns) {
        const taken = take(board, side, turn);
        const squares = DARK.reduce<number[]>((all, c) => ((all[squareAt(c)] = board[c]!), all), new Array<number>(SIZE * SIZE).fill(0));
        const seen = before.has(named(squares, side === 1 ? -1 : 1));
        // From a little below the best, so that those about as good are told apart from worse ones.
        const worth = seen ? 0 : -search(side === 1 ? -1 : 1, depth - 1, 1, -WIN, AS_GOOD + 1 - top);
        undo(board, turn, taken);
        worths.set(turn, worth);
        top = Math.max(top, worth);
      }
    } catch (e) {
      if (e !== ENOUGH) throw e;
      // It stopped in the middle of a turn.
      start.forEach((piece, c) => (board[c] = piece));
      break;
    }
    // Won or lost: then only the quickest way there, or the slowest, will do.
    const settled = Math.abs(top) > WIN / 2;
    found = turns.filter((t) => worths.get(t)! >= top - (settled ? 0 : AS_GOOD));
    turns = [...turns].sort((a, b) => worths.get(b)! - worths.get(a)!);
    // Looking further won't change it.
    if (settled) break;
  }
  return found;
}

/**
 * The move the computer makes for `side`: from one square to another. There must be
 * one. With `jumping`, the piece on that square has to go on jumping. `before` has
 * the names of the positions there have been.
 */
export function choose(
  squares: Squares,
  side: Side,
  jumping: number | null,
  before: ReadonlySet<string>,
  level: Level | Thinking,
  random: Random,
): { from: number; to: number } {
  const thinking = typeof level === "string" ? LEVELS[level] : level;
  const board = new Array<number>(WIDE * WIDE).fill(EDGE);
  squares.forEach((piece, i) => (board[at(i)] = piece));
  let turns = capturesOf(board, side, jumping === null ? DARK : [at(jumping)]);
  if (turns.length === 0) turns = stepsOf(board, side);
  // Nothing to think about.
  const any = turns.length === 1 || random.int(1, 100) <= thinking.slips;
  const [from, to] = random.pick(any ? turns : best(board, side, turns, thinking, before));
  return { from: squareAt(from!), to: squareAt(to!) };
}
