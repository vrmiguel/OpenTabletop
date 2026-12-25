import { test } from "node:test";
import assert from "node:assert/strict";
import { cellName } from "../../sdk/src/index.ts";
import { harness, seededRandom } from "../../sdk/testing/harness.ts";
import game, { QUIET } from "./game.ts";
import { LEVELS, choose, named } from "./think.ts";

/** A game with only the given pieces on the board. */
function position(pieces: [seat: "black" | "red", col: number, row: number, king?: boolean][]) {
  const h = harness(game);
  for (const p of h.table.objects({ zone: "board" })) h.table.remove(p.id);
  for (const [seat, col, row, king] of pieces)
    h.table.spawn(`${seat}-piece`, { zone: "board", cell: { col, row } }, { owner: seat, state: king ? "king" : "man" });
  return h;
}

type H = ReturnType<typeof position>;

const at = (h: H, col: number, row: number) => {
  const p = h.table.grid("board").top({ col, row });
  assert.ok(p, `no piece on ${col},${row}`);
  return p.id;
};

const go = (h: H, seat: "black" | "red", from: [number, number], to: [number, number]) =>
  h.move(seat, at(h, ...from), { zone: "board", cell: { col: to[0], row: to[1] } });

test("opening moves", () => {
  const h = harness(game);
  assert.equal(h.table.objects({ zone: "board" }).length, 24);
  assert.equal(go(h, "red", [1, 5], [0, 4]).ok, false, "red cannot move first");
  assert.equal(go(h, "black", [2, 2], [2, 3]).ok, false, "no straight moves");
  assert.equal(go(h, "black", [2, 2], [3, 3]).ok, true);
  assert.equal(h.state.turn, "red");
  assert.equal(go(h, "red", [1, 5], [1, 4]).ok, false, "light squares are refused by the engine");
  assert.deepEqual(h.log, ["Black c3–d4"]);
  assert.equal(h.status("red"), "Your move");
  assert.equal(h.status("black"), "Red to move");
});

test("the board itself can't be picked up", () => {
  const h = harness(game);
  const board = h.table.objects({ proto: "board" })[0]!;
  assert.match((h.move("black", board.id, { free: [5, 0, 5] }) as { reason: string }).reason, /can't be picked up/);
});

test("captures are compulsory", () => {
  const h = position([["black", 2, 2], ["black", 6, 2], ["red", 3, 3], ["red", 7, 7]]);
  const quiet = go(h, "black", [6, 2], [7, 3]);
  assert.equal(quiet.ok, false);
  assert.match((quiet as { reason: string }).reason, /capture/);
  assert.deepEqual(h.hints("black", at(h, 2, 2)), [{ zone: "board", cell: { col: 4, row: 4 } }]);
  assert.equal(go(h, "black", [2, 2], [4, 4]).ok, true);
  assert.equal(h.table.pile("taken-by-black").objects.length, 1);
});

test("a multi-jump keeps the turn until it ends", () => {
  const h = position([["black", 0, 0], ["red", 1, 1], ["red", 3, 3], ["red", 7, 7]]);
  assert.ok(go(h, "black", [0, 0], [2, 2]).ok);
  assert.equal(h.state.turn, "black");
  assert.equal(h.status("black"), "Keep jumping");
  assert.ok(go(h, "black", [2, 2], [4, 4]).ok);
  assert.equal(h.state.turn, "red");
  assert.equal(h.state.jumping, null);
});

test("being crowned ends the turn, even with a jump available", () => {
  // As a king on d8, the piece could jump e7 next; crowning stops it.
  const h = position([["black", 1, 5], ["red", 2, 6], ["red", 4, 6], ["red", 0, 6]]);
  assert.ok(go(h, "black", [1, 5], [3, 7]).ok);
  assert.equal(h.table.grid("board").top({ col: 3, row: 7 })?.state, "king");
  assert.equal(h.state.turn, "red");
});

test("a player with no legal move loses", () => {
  // Black on a1 is boxed in by b2 and c3.
  const h = position([["black", 0, 0], ["red", 1, 1], ["red", 2, 2], ["red", 7, 7]]);
  h.edit((s) => (s.turn = "red"));
  assert.ok(go(h, "red", [7, 7], [6, 6]).ok);
  assert.deepEqual(h.result?.winners, ["red"]);
  assert.equal(h.status("black"), "Red wins");
  assert.equal(go(h, "red", [6, 6], [5, 5]).ok, false, "nothing moves after the end");
});

// ---------------------------------------------------------------- draws

/** Two kings each going to and fro in a corner of their own. */
const shuffle = (h: H, moves: number) => {
  const ways = { black: [[0, 0], [1, 1]], red: [[7, 7], [6, 6]] } as const;
  for (let i = 0; i < moves && !h.result; i++) {
    const seat = h.state.turn;
    const [a, b] = ways[seat];
    const there = Math.floor(i / 2) % 2;
    assert.ok(go(h, seat, [...(there ? b : a)], [...(there ? a : b)]).ok);
  }
};

test("the same position for the third time is a draw", () => {
  const h = position([["black", 0, 0, true], ["red", 7, 7, true]]);
  // The first time it's counted is after black's first move.
  shuffle(h, 8);
  assert.equal(h.result, null);
  shuffle(h, 1);
  assert.deepEqual(h.result, { winners: [], reason: "The same position, three times." });
  assert.equal(h.status("black"), "Draw");
});

test("40 moves each without a capture or a man moved are a draw", () => {
  const h = position([["black", 0, 0, true], ["red", 7, 7, true], ["black", 7, 1]]);
  h.edit((s) => (s.history = Array.from({ length: QUIET - 1 }, (_, i) => `${i}`)));
  assert.ok(go(h, "black", [0, 0], [1, 1]).ok);
  assert.equal(h.state.history.length, QUIET);
  assert.ok(go(h, "red", [7, 7], [6, 6]).ok);
  assert.match(h.result!.reason!, /40 moves each/);
});

test("a man's move or a capture starts the count again", () => {
  const h = position([["black", 0, 0, true], ["red", 7, 7, true], ["black", 7, 1]]);
  h.edit((s) => (s.history = ["a", "b", "c"]));
  assert.ok(go(h, "black", [7, 1], [6, 2]).ok);
  assert.equal(h.state.history.length, 1);
});

// ---------------------------------------------------------------- the computer

type Level = "easy" | "medium" | "hard";

/** The move each level makes in a position drawn from the top row down: `b` and `r` are men, `B` and `R` kings. */
function answer(rows: string[], side: 1 | -1, level: Level, { jumping = null as number | null, before = new Set<string>(), seed = 1 } = {}): string {
  const squares = rows.toReversed().flatMap((row) => [...row].map((c) => ({ b: 1, B: 2, r: -1, R: -2 })[c] ?? 0));
  const { from, to } = choose(squares, side, jumping, before, { ...LEVELS[level], slips: 0 }, seededRandom(seed));
  const name = (i: number) => cellName({ col: i % 8, row: Math.floor(i / 8) });
  return `${name(from)}-${name(to)}`;
}

test("of two captures the computer takes the one that goes on to a second", () => {
  const rows = [
    "........",
    "........",
    ".r......",
    "........",
    ".r.r....",
    "..b.....",
    "........",
    "........",
  ];
  for (const level of ["easy", "medium", "hard"] as const) assert.equal(answer(rows, 1, level), "c3-a5", level);
  // In the middle of it, only the piece that's jumping can go on.
  const after = ["........", "........", ".r......", "b.......", "...r....", "..b.....", "........", "........"];
  assert.equal(answer(after, 1, "hard", { jumping: 32 }), "a5-c7");
});

test("the computer gives a piece away to take two", () => {
  // To d4, where e5 has to take it and lands on c3: from d2 it's then taken, and c5 after it.
  const rows = [
    ".......r",
    "........",
    "........",
    "..r.r...",
    "........",
    "..b.b...",
    "...b....",
    "....b...",
  ];
  for (const level of ["medium", "hard"] as const) {
    for (let seed = 1; seed <= 5; seed++) assert.equal(answer(rows, 1, level, { seed }), "c3-d4", level);
  }
  // The same for red, with the board turned round.
  const turned = rows.toReversed().map((row) => [...row].toReversed().map((c) => ({ b: "r", r: "b" })[c] ?? c).join(""));
  assert.equal(answer(turned, -1, "hard"), "f6-e5");
});

test("a computer that's ahead doesn't go back to a position there has been", () => {
  const rows = ["........", "........", "........", "........", "...B....", "........", ".B......", "R......."];
  const first = answer(rows, 1, "hard");
  const [from, to] = first.split("-").map((s) => s.charCodeAt(0) - 97 + (Number(s[1]) - 1) * 8) as [number, number];
  const squares = rows.toReversed().flatMap((row) => [...row].map((c) => ({ B: 2, R: -2 })[c] ?? 0));
  [squares[from], squares[to]] = [0, squares[from]!];
  assert.notEqual(answer(rows, 1, "hard", { before: new Set([named(squares, -1)]) }), first);
});

/** Plays a whole game: a computer in each seat, or any move at all (null). Who won, if anyone. */
function match(seed: number, players: Record<"black" | "red", Level | null>): string | null {
  const rnd = seededRandom(seed);
  // Each seat's computer has a table of its own to think at, as the level is the table's; both are kept the same.
  const tables = {
    black: harness(game, { seed, options: { level: players.black ?? "easy" } }),
    red: harness(game, { seed, options: { level: players.red ?? "easy" } }),
  };
  while (!tables.black.result) {
    const seat = tables.black.state.turn;
    const h = tables[seat];
    const all = h.table.objects({ owner: seat, zone: "board" }).flatMap((o) => h.hints(seat, o.id).map((to) => ({ object: o.id, to })));
    const move = players[seat] === null ? rnd.pick(all) : h.bot(seat);
    assert.ok(move && "object" in move && "to" in move);
    const from = h.table.object(move.object)!.location;
    assert.ok("cell" in from);
    for (const t of Object.values(tables)) assert.ok(t.move(seat, t.table.grid("board").top(from.cell)!.id, move.to).ok);
  }
  return tables.black.result.winners[0] ?? null;
}

test("every level beats someone who makes any move at all, on either side", () => {
  for (const level of ["easy", "medium", "hard"] as const) {
    let won = 0;
    for (let seed = 1; seed <= 3; seed++) {
      if (match(seed, { black: level, red: null }) === "black") won++;
      if (match(seed, { black: null, red: level }) === "red") won++;
    }
    assert.ok(won >= (level === "easy" ? 4 : 6), `${level} won ${won} of 6`);
  }
});

test("each level mostly beats the one below it, and seldom loses", () => {
  for (const [better, worse] of [["medium", "easy"], ["hard", "medium"]] as const) {
    let [won, lost] = [0, 0];
    for (let seed = 1; seed <= 5; seed++) {
      for (const seat of ["black", "red"] as const) {
        const winner = match(seed, seat === "black" ? { black: better, red: worse } : { black: worse, red: better });
        if (winner === seat) won++;
        else if (winner) lost++;
      }
    }
    // Good play often ends in a draw.
    assert.ok(won - lost >= 4 && lost <= 1, `${better} won ${won} and lost ${lost} of 10 against ${worse}`);
  }
});

test("the computer has nothing to do once the game is over", () => {
  const h = position([["black", 0, 0, true], ["red", 7, 7, true]]);
  shuffle(h, 9);
  assert.equal(h.bot("red"), null);
});
