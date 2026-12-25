import { test } from "node:test";
import assert from "node:assert/strict";
import type { Cell } from "../../sdk/src/index.ts";
import { harness, seededRandom } from "../../sdk/testing/harness.ts";
import game from "./game.ts";
import { LEVELS, SIZE, choose, type Level, type Stones } from "./think.ts";

type Seat = "red" | "blue";
type H = ReturnType<typeof fresh>;
const fresh = (swap: "on" | "off" = "off", level: Level = "medium", seed = 1) => harness(game, { seed, options: { swap, level } });

/** A cell by its name, as on the board: letters along, numbers from the far edge. */
const cell = (name: string): Cell => {
  const [x, y] = [name.charCodeAt(0) - 97, Number(name.slice(1)) - 1];
  return { col: x + Math.floor(y / 2), row: 10 - y };
};
const spare = (h: H, seat: Seat) => h.table.pile(`${seat}-stones`).top()!.id;
const put = (h: H, seat: Seat, name: string) => h.move(seat, spare(h, seat), { zone: "board", cell: cell(name) });
const reason = (v: { ok: boolean }) => (v as { reason?: string }).reason ?? "";
const who = (h: H, name: string) => h.table.grid("board").top(cell(name))?.owner ?? null;
const lit = (h: H) => h.table.objects({ zone: "board", state: "won" });

/** Plays stones in turn, whoever's turn it is first. */
function play(h: H, names: string) {
  for (const name of names.split(" ")) assert.ok(put(h, h.state.turn, name).ok, name);
}

test("the board is a rhombus of 121 cells, each touching the ones it should", () => {
  const h = fresh();
  const board = h.table.grid("board");
  assert.equal(board.cells().length, SIZE * SIZE);
  for (const corner of ["a1", "k1", "a11", "k11"]) assert.ok(board.usable(cell(corner)), corner);
  assert.equal(board.usable({ col: 11, row: 10 }), false, "right of k1");
  assert.equal(board.usable({ col: 4, row: 0 }), false, "left of a11");
});

test("red goes first, and stones go on any empty cell and stay there", () => {
  const h = fresh();
  assert.equal(h.table.objects({ zone: "red-stones" }).length, 61);
  assert.equal(reason(put(h, "blue", "f6")), "It isn't your turn.");
  assert.equal(h.hints("red", spare(h, "red")).length, 121);
  assert.deepEqual(h.hints("blue", spare(h, "blue")), []);
  assert.ok(put(h, "red", "f6").ok);
  assert.equal(h.hints("blue", spare(h, "blue")).length, 120);
  assert.equal(put(h, "blue", "f6").ok, false);
  assert.equal(who(h, "f6"), "red");
  play(h, "g5");
  const mine = h.table.grid("board").top(cell("f6"))!.id;
  assert.equal(reason(h.move("red", mine, { zone: "board", cell: cell("a1") })), "A stone stays where it was put.");
  const theirs = h.table.grid("board").top(cell("g5"))!.id;
  assert.equal(reason(h.move("red", theirs, { zone: "board", cell: cell("a1") })), "That isn't one of your stones.");
  assert.equal(reason(h.move("red", spare(h, "red"), { free: [40, 0, 0] })), "Put it on one of the board's cells.");
  assert.deepEqual(h.log, ["Red plays f6", "Blue plays g5"]);
});

test("the last stone put down is marked, and only that one", () => {
  const h = fresh();
  play(h, "f6 g5 c3");
  const marked = h.table.objects({ state: "last" });
  assert.deepEqual(marked.map((o) => o.location), [{ zone: "board", cell: cell("c3") }]);
});

test("red wins from the far edge to the near one, and only the chain lights up", () => {
  const h = fresh();
  // Down column f, with a stone off to one side; blue is on a, b and k.
  play(h, "f1 a1 f2 a2 f3 a3 f4 a4 f5 a5 h3 b1 f6 b2 f7 b3 f8 b4 f9 b5 f10 k1");
  assert.equal(h.result?.winners, undefined);
  play(h, "f11");
  assert.deepEqual(h.result?.winners, ["red"]);
  assert.equal(h.result?.reason, "Red joins the near and far edges.");
  assert.equal(h.status("blue"), "Red wins");
  assert.equal(lit(h).length, 11);
  assert.equal(who(h, "h3"), "red");
  assert.ok(!lit(h).some((o) => o.id === h.table.grid("board").top(cell("h3"))!.id));
  assert.equal(put(h, "blue", "k5").ok, false, "nothing moves after the end");
});

test("blue wins from left to right, round a bend", () => {
  const h = fresh();
  play(h, "a1 a6 b1 b6 c1 c5 d1 d5 e1 e4 f1 f4 g1 g4 h1 h3 i1 i3 j1 j2 a11");
  assert.equal(h.result?.winners, undefined, "j2 isn't on the edge yet");
  play(h, "k2");
  assert.deepEqual(h.result?.winners, ["blue"]);
  assert.equal(lit(h).length, 11);
});

test("side by side along the wrong diagonal isn't joined", () => {
  const h = fresh();
  // f6 and g7 are a bridge apart.
  play(h, "f1 a1 f2 a2 f3 a3 f4 a4 f5 a5 f6 a6 g7 a7 g8 a8 g9 a9 g10 a10 g11");
  assert.equal(h.result?.winners, undefined);
  play(h, "k1 g6");
  assert.deepEqual(h.result?.winners, ["red"]);
});

test("blue may swap for red's first stone, mirrored, and then it's red's turn", () => {
  const h = fresh("on");
  assert.equal(h.press("red", "swap").ok, false, "nothing to swap");
  play(h, "c5");
  assert.equal(h.status("blue"), "Your move, or swap");
  assert.equal(h.press("red", "swap").ok, false, "it's blue's to do");
  assert.ok(h.press("blue", "swap").ok);
  assert.equal(who(h, "c5"), null);
  assert.equal(who(h, "e3"), "blue");
  assert.equal(h.table.objects({ zone: "red-stones" }).length, 61);
  assert.equal(h.table.objects({ zone: "blue-stones" }).length, 60);
  assert.equal(h.state.turn, "red");
  assert.equal(h.log.at(-1), "Blue swaps: Red's c5 is now Blue's e3");
  assert.equal(h.status("red"), "Your move");
  play(h, "f6");
  assert.equal(h.press("blue", "swap").ok, false, "only straight after the first stone");
});

test("blue needn't swap, and can't when it's off", () => {
  const h = fresh("on");
  play(h, "f6 g5");
  assert.equal(h.press("blue", "swap").ok, false);
  const off = fresh("off");
  play(off, "f6");
  assert.equal(off.status("blue"), "Your move");
  assert.equal(off.press("blue", "swap").ok, false);
});

test("resigning asks first, and gives the other side the game", () => {
  const h = fresh();
  play(h, "f6");
  assert.equal(h.press("red", "resign:yes").ok, false, "not asked yet");
  assert.ok(h.press("red", "resign").ok);
  assert.ok(h.press("red", "resign:no").ok);
  assert.equal(h.result?.winners, undefined);
  h.press("red", "resign");
  assert.ok(h.press("red", "resign:yes").ok);
  assert.deepEqual(h.result?.winners, ["blue"]);
  assert.equal(h.result?.reason, "Red resigned.");
});

test("a stone can be taken back until the other side answers", () => {
  const h = fresh("on");
  play(h, "f6");
  assert.ok(h.undo("red").ok);
  assert.equal(who(h, "f6"), null);
  assert.equal(h.state.turn, "red");
  play(h, "c3 g5");
  assert.equal(h.undo("red").ok, false);
});

test("a full board always has one winner, however it's filled", () => {
  for (let seed = 1; seed <= 12; seed++) {
    const h = fresh("off", "medium", seed);
    const rnd = seededRandom(seed);
    while (!h.result) {
      const stone = spare(h, h.state.turn);
      assert.ok(h.move(h.state.turn, stone, rnd.pick(h.hints(h.state.turn, stone))).ok);
    }
    assert.equal(h.result.winners.length, 1);
  }
});

// ---------------------------------------------------------------- the computer

/** A position by cell names, as the computer sees it: it joins line 1 to line 11. */
function stones(mine: string, theirs: string): Stones {
  const out = new Array<1 | -1 | 0>(SIZE * SIZE).fill(0);
  const index = (name: string) => name.charCodeAt(0) - 97 + (Number(name.slice(1)) - 1) * SIZE;
  for (const n of mine.split(" ").filter(Boolean)) out[index(n)] = 1;
  for (const n of theirs.split(" ").filter(Boolean)) out[index(n)] = -1;
  return out;
}
const answers = (mine: string, theirs: string, level: Level) =>
  Array.from({ length: 8 }, (_, seed) => {
    const at = choose(stones(mine, theirs), { ...LEVELS[level], slips: 0 }, seededRandom(seed + 1));
    return `${String.fromCharCode(97 + (at % SIZE))}${Math.floor(at / SIZE) + 1}`;
  });

const F = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => `f${from + i}`).join(" ");

test("the computer finishes a chain, and otherwise breaks one", () => {
  for (const level of ["easy", "medium", "hard"] as const) {
    // One stone short on f6, with both sides of the gap blocked.
    assert.deepEqual(new Set(answers(`${F(1, 5)} ${F(7, 11)}`, "e6 g5 e7 a1 a2 a3 a4 a5 a6", level)), new Set(["f6"]), level);
    // The other side is a stone short of a4 to k4.
    const row = "a4 b4 c4 d4 e4 g4 h4 i4 j4 k4";
    assert.deepEqual(new Set(answers("f3 g3 e5 f5 a1 b1 c1 d1 e1", row, level)), new Set(["f4"]), level);
  }
});

test("when one cell of a bridge is taken, the computer plays the other", () => {
  // f4 to e6 is a bridge, over e5 and f5: the chain is safe unless this is missed.
  for (const level of ["medium", "hard"] as const) {
    const got = answers(`${F(1, 4)} e6 e7 e8 e9 e10 e11`, "f5 a5 b5 c5 d5 g5 h5 g3", level);
    assert.deepEqual(new Set(got), new Set(["e5"]), level);
  }
});

test("a computer playing blue swaps for a stone in the middle, not for one at the edge", () => {
  for (const [first, swaps] of [["f6", true], ["c3", true], ["b6", false], ["a11", false], ["f1", false]] as const) {
    const h = fresh("on");
    play(h, first);
    assert.equal(h.bot("blue")?.kind, swaps ? "button" : "move", first);
  }
  const off = fresh("off");
  play(off, "f6");
  assert.equal(off.bot("blue")?.kind, "move");
});

/** Plays a whole game: a computer in each seat, or stones put down anywhere (null). Who won. */
function match(seed: number, players: Record<Seat, Level | null>): Seat {
  const rnd = seededRandom(seed);
  // Each seat's computer has a table of its own to think at, as the level is the table's; both are kept the same.
  const tables = { red: fresh("off", players.red ?? "easy", seed), blue: fresh("off", players.blue ?? "easy", seed) };
  while (!tables.red.result) {
    const seat = tables.red.state.turn;
    const h = tables[seat];
    let to = rnd.pick(h.hints(seat, spare(h, seat)));
    if (players[seat] !== null) {
      const move = h.bot(seat);
      assert.ok(move?.kind === "move" && "cell" in move.to);
      to = move.to;
    }
    for (const t of Object.values(tables)) assert.ok(t.move(seat, spare(t, seat), to).ok);
  }
  return tables.red.result.winners[0] as Seat;
}

test("every level always beats stones put down anywhere, on either side", () => {
  for (const level of ["easy", "medium", "hard"] as const) {
    for (let seed = 1; seed <= 3; seed++) {
      assert.equal(match(seed, { red: level, blue: null }), "red", level);
      assert.equal(match(seed, { red: null, blue: level }), "blue", level);
    }
  }
});

test("each level mostly beats the one below it", () => {
  for (const [better, worse] of [["medium", "easy"], ["hard", "medium"]] as const) {
    let won = 0;
    for (let seed = 1; seed <= 5; seed++) {
      if (match(seed, { red: better, blue: worse }) === "red") won++;
      if (match(seed, { red: worse, blue: better }) === "blue") won++;
    }
    assert.ok(won >= 7, `${better} won ${won} of 10 against ${worse}`);
  }
});
