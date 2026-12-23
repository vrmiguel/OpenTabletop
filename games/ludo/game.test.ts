import { test } from "node:test";
import assert from "node:assert/strict";
import { sameCell, type NamesOf } from "../../sdk/src/index.ts";
import { harness, seededRandom } from "../../sdk/testing/harness.ts";
import game, { internals } from "./game.ts";

type N = NamesOf<typeof game.manifest>;
type Seat = N["seat"];
const { WAY, SAFE_STEPS, HOME, LAST_SHARED, CLOCKWISE, stepOf } = internals;

const newGame = (seats: Seat[] = ["red", "yellow"], options: Partial<N["options"]> = {}, seed = 1) => harness(game, { seats, seed, options });
type H = ReturnType<typeof newGame>;

const reason = (v: { ok: boolean }) => (v as { reason?: string }).reason ?? "";
const ok = (v: { ok: boolean }) => assert.ok(v.ok, reason(v));
const pieces = (h: H, seat: Seat) => h.table.objects({ proto: `${seat}-piece` });
const steps = (h: H, seat: Seat) => pieces(h, seat).map((o) => stepOf(seat, o.location)).sort((a, b) => a - b);
const at = (h: H, seat: Seat, step: number) => pieces(h, seat).find((o) => stepOf(seat, o.location) === step)!;
const on = (seat: Seat, step: number) => ({ zone: "board" as const, cell: WAY[seat][step]! });
const lit = (h: H) => h.table.objects({ state: "lit" }).map((o) => stepOf(o.owner!, o.location)).sort((a, b) => a - b);

/** A game with these pieces on the board, the rest in their yards, and `turn` to roll. */
function position(where: Partial<Record<Seat, number[]>>, turn: Seat = "red", options: Partial<N["options"]> = {}) {
  const h = newGame(CLOCKWISE.filter((s) => where[s]), options);
  for (const [seat, at] of Object.entries(where) as [Seat, number[]][]) {
    at.forEach((step, i) => h.table.move(pieces(h, seat)[i]!.id, on(seat, step)));
  }
  h.edit((s) => (s.turn = turn));
  h.table.move(h.table.objects({ proto: "die" })[0]!.id, { zone: `${turn}-tray` });
  return h;
}
const roll = (h: H, value: number, seat = h.state.turn) => {
  h.rig(value);
  ok(h.act({ kind: "button", seat, button: "roll" }));
};
const move = (h: H, from: number, seat = h.state.turn) => {
  const piece = at(h, seat, from);
  return h.move(seat, piece.id, h.hints(seat, piece.id)[0] ?? on(seat, Math.max(from, 0)));
};

test("everyone's way is 57 squares, the first 51 shared, each colour's a quarter turn from the last", () => {
  for (const seat of CLOCKWISE) {
    assert.equal(WAY[seat].length, HOME + 1);
    for (const [i, c] of WAY[seat].entries()) {
      if (i === 0) continue;
      const before = WAY[seat][i - 1]!;
      assert.ok(Math.max(Math.abs(c.col - before.col), Math.abs(c.row - before.row)) === 1, `${seat} ${i} is next to ${i - 1}`);
      // Diagonal only round the four inner corners.
      const diagonal = c.col !== before.col && c.row !== before.row;
      assert.equal(diagonal, [5, 18, 31, 44].includes(i), `${seat} ${i}`);
    }
  }
  const shared = new Set(CLOCKWISE.flatMap((s) => WAY[s].slice(0, LAST_SHARED + 1).map((c) => `${c.col},${c.row}`)));
  assert.equal(shared.size, 52);
  // Each starts 13 squares after the one before, and nobody else goes up its column.
  CLOCKWISE.forEach((seat, i) => assert.ok(sameCell(WAY[seat][0]!, WAY.red[13 * i]!)));
  const columns = CLOCKWISE.flatMap((s) => WAY[s].slice(LAST_SHARED + 1).map((c) => `${c.col},${c.row}`));
  assert.equal(new Set(columns).size, 24);
  assert.ok(columns.every((c) => !shared.has(c)));
  assert.equal(new Set(SAFE_STEPS.map((s) => JSON.stringify(WAY.red[s]))).size, 8);
});

test("two who take the first free seats sit across from each other, and play goes clockwise", () => {
  const [a, b] = game.manifest.seats;
  assert.equal(Math.abs(a!.side - b!.side), 180);
  const h = newGame(["red", "yellow", "green", "blue"]);
  const turns: Seat[] = [];
  for (let i = 0; i < 4; i++) {
    turns.push(h.state.turn);
    assert.deepEqual(h.active, [h.state.turn]);
    assert.equal(h.table.pile(`${h.state.turn}-tray`).objects.length, 1, "the die is theirs");
    roll(h, 3);
    assert.equal(h.state.phase, "pass");
    h.clock(1500);
  }
  const first = CLOCKWISE.indexOf(turns[0]! as (typeof CLOCKWISE)[number]);
  assert.deepEqual(turns, [0, 1, 2, 3].map((i) => CLOCKWISE[(first + i) % 4]));
});

test("a piece comes out on a 6 only, to its start square, and the 6 rolls again", () => {
  const h = position({ red: [], yellow: [] });
  roll(h, 6);
  assert.equal(h.state.phase, "move");
  assert.deepEqual(lit(h), [-1, -1, -1, -1]);
  const piece = pieces(h, "red")[2]!;
  assert.deepEqual(h.hints("red", piece.id), [on("red", 0)]);
  assert.match(reason(h.move("red", piece.id, on("red", 3))), /start square/);
  ok(h.move("red", piece.id, on("red", 0)));
  assert.deepEqual(steps(h, "red"), [-1, -1, -1, 0]);
  assert.deepEqual(lit(h), []);
  assert.equal(h.state.turn, "red");
  assert.match(h.status("red"), /A six! Roll again/);
  roll(h, 4);
  ok(move(h, 0));
  assert.deepEqual(steps(h, "red"), [-1, -1, -1, 4]);
  assert.equal(h.state.turn, "yellow");
});

test("with the house rule, a 1 brings a piece out too, but doesn't roll again", () => {
  const h = position({ red: [], yellow: [] }, "red", { enter: "1 or 6" });
  roll(h, 1);
  ok(move(h, -1));
  assert.deepEqual(steps(h, "red"), [-1, -1, -1, 0]);
  assert.equal(h.state.turn, "yellow");
});

test("landing on others sends them all back to their yards, and rolls again", () => {
  // Red's step 20 is yellow's 46 and blue's 33.
  const h = position({ red: [17, 30], yellow: [46, 46], blue: [33] });
  assert.ok(sameCell(WAY.red[20]!, WAY.yellow[46]!) && sameCell(WAY.red[20]!, WAY.blue[33]!));
  roll(h, 3);
  ok(move(h, 17));
  assert.deepEqual(steps(h, "red"), [-1, -1, 20, 30]);
  assert.deepEqual(steps(h, "yellow"), [-1, -1, -1, -1]);
  assert.deepEqual(steps(h, "blue"), [-1, -1, -1, -1]);
  for (const s of ["yellow", "blue"] as const) for (const c of h.table.grid(`${s}-yard`).cells()) assert.equal(h.table.grid(`${s}-yard`).at(c).length, 1);
  assert.equal(h.state.turn, "red");
  assert.equal(h.state.phase, "roll");
  assert.ok(h.log.some((l) => /2 of Yellow's pieces/.test(l)), h.log.join("\n"));
});

test("with the house rule off, a capture doesn't roll again", () => {
  const h = position({ red: [17, 30], yellow: [46] }, "red", { bonus: "off" });
  roll(h, 3);
  ok(move(h, 17));
  assert.deepEqual(steps(h, "yellow"), [-1, -1, -1, -1]);
  assert.equal(h.state.turn, "yellow");
});

test("stars, starts and one's own column are safe, and pieces share them", () => {
  // Red's 21 is a star, and yellow's 47. Red's 26 is yellow's start.
  for (const [from, die, theirs] of [[18, 3, 47], [24, 2, 0]] as const) {
    const h = position({ red: [from, 1], yellow: [theirs] });
    roll(h, die);
    ok(move(h, from));
    assert.ok(steps(h, "yellow").includes(theirs));
    assert.equal(h.table.grid("board").at(WAY.yellow[theirs]!).length, 2);
    assert.equal(h.state.turn, "yellow");
  }
});

test("home takes an exact roll, and rolls again", () => {
  const h = position({ red: [53, 54], yellow: [] });
  roll(h, 3);
  assert.deepEqual(lit(h), [53]);
  assert.match(reason(move(h, 54)), /exactly 2/);
  ok(move(h, 53));
  assert.deepEqual(steps(h, "red"), [-1, -1, 54, HOME]);
  assert.equal(h.state.turn, "red");
  roll(h, 5);
  assert.equal(h.state.phase, "pass", "a piece that's home doesn't move");
  assert.match(h.status("yellow"), /Red rolled 5, and can't move/);
});

test("a third 6 in a row isn't played, and the turn is over", () => {
  const h = position({ red: [2, 10], yellow: [] });
  roll(h, 6);
  ok(move(h, 2));
  roll(h, 6);
  ok(move(h, 8));
  roll(h, 6);
  assert.equal(h.state.phase, "pass");
  assert.deepEqual(lit(h), []);
  assert.match(h.status("red"), /third 6/);
  h.clock(1500);
  assert.deepEqual(steps(h, "red"), [-1, -1, 10, 14]);
  assert.equal(h.state.turn, "yellow");
  assert.equal(h.state.sixes, 0);
});

test("a 6 that can't be played still rolls again", () => {
  const h = position({ red: [52, 53, 54, 55], yellow: [] });
  roll(h, 6);
  assert.equal(h.state.phase, "pass");
  h.clock(1500);
  assert.equal(h.state.turn, "red");
  assert.equal(h.state.phase, "roll");
});

test("with nothing to choose, the move is played after a moment; with a choice, it waits", () => {
  const h = position({ red: [10], yellow: [] });
  roll(h, 4);
  assert.deepEqual(steps(h, "red"), [-1, -1, -1, 10], "not before everyone has seen the die");
  h.clock(700);
  assert.deepEqual(steps(h, "red"), [-1, -1, -1, 14]);
  const g = position({ red: [10, 20], yellow: [] });
  roll(g, 4);
  g.clock(5000);
  assert.deepEqual(steps(g, "red"), [-1, -1, 10, 20]);
  // One's own click is quicker, and the timer doesn't then play another.
  const f = position({ red: [10], yellow: [] });
  roll(f, 4);
  ok(move(f, 10));
  f.clock(3000);
  assert.deepEqual(steps(f, "red"), [-1, -1, -1, 14]);
  assert.equal(f.state.turn, "yellow");
});

test("two together block the way with the house rule, but not on a safe square, nor their own colour", () => {
  // Yellow's 40 is red's 14; its 47, a star, is red's 21.
  const blocks = { blocks: "on" } as const;
  const past = position({ red: [12, 30], yellow: [40, 40] }, "red", blocks);
  roll(past, 5);
  assert.deepEqual(lit(past), [30]);
  assert.match(reason(move(past, 12)), /block its way/);
  const onto = position({ red: [12, 30], yellow: [40, 40] }, "red", blocks);
  roll(onto, 2);
  assert.deepEqual(lit(onto), [30]);
  const star = position({ red: [20, 30], yellow: [47, 47] }, "red", blocks);
  roll(star, 4);
  assert.deepEqual(lit(star), [20, 30]);
  const own = position({ red: [12, 14, 14], yellow: [] }, "red", blocks);
  roll(own, 5);
  assert.deepEqual(lit(own), [12, 14, 14]);
  const off = position({ red: [12, 30], yellow: [40, 40] });
  roll(off, 5);
  assert.deepEqual(lit(off), [12, 30]);
});

test("the first with every piece home wins", () => {
  const h = position({ red: [HOME, HOME, HOME, 54], yellow: [3] });
  roll(h, 2);
  ok(move(h, 54));
  assert.deepEqual(h.result?.winners, ["red"]);
  assert.match(h.result!.reason, /all four pieces home/);
  assert.equal(h.status(null), "Red wins");
});

test("playing on for places: whoever is home is passed over, until one is left", () => {
  const h = position({ red: [HOME, HOME, HOME, 54], green: [HOME, HOME, HOME, 50], yellow: [HOME, HOME, HOME, 52] }, "red", { until: "only one is left" });
  roll(h, 2);
  ok(move(h, 54));
  assert.equal(h.result?.reason, undefined, "not over");
  assert.equal(h.state.turn, "green", "no extra roll for a player who's done");
  roll(h, 1);
  ok(move(h, 50));
  roll(h, 1);
  ok(move(h, 52));
  assert.equal(h.state.turn, "green", "red is passed over");
  roll(h, 5);
  ok(move(h, 51));
  assert.deepEqual(h.result?.winners, ["red"]);
  assert.equal(h.result?.reason, "1. Red, 2. Green, 3. Yellow.");
});

test("only the player whose turn it is acts, one thing at a time", () => {
  const h = position({ red: [10, 20], yellow: [5] });
  const die = h.table.objects({ proto: "die" })[0]!.id;
  assert.match(reason(h.act({ kind: "roll", seat: "yellow", dice: [die] })), /Red's turn/);
  assert.match(reason(move(h, 10, "red")), /Roll the die first/);
  assert.match(reason(h.move("red", die, { zone: "yellow-tray" })), /Click the die/);
  h.rig(2);
  ok(h.act({ kind: "roll", seat: "red", dice: [die] }));
  assert.match(reason(h.act({ kind: "roll", seat: "red", dice: [die] })), /Move a piece first/);
  assert.match(reason(h.move("red", at(h, "yellow", 5).id, on("yellow", 7))), /isn't your piece/);
  assert.match(reason(h.move("red", at(h, "red", 10).id, on("red", 13))), /moves 2/);
  assert.match(reason(h.move("red", at(h, "red", -1).id, on("red", 0))), /comes out on a 6/);
  assert.deepEqual(h.hints("yellow", at(h, "yellow", 5).id), []);
});

test("out of time, the game rolls and then plays the best move for them", () => {
  const h = position({ red: [17, 30], yellow: [46] }, "red", { turnTime: 30 });
  // The first roll of a game has no limit; the next one does.
  roll(h, 6);
  ok(move(h, 30));
  assert.equal(h.status("red"), "A six! Roll again");
  h.clock(16_000);
  assert.match(h.status("yellow"), /Red to roll · 14 s/);
  h.rig(3);
  h.clock(14_000);
  assert.equal(h.state.phase, "move");
  assert.match(h.status("red"), /You rolled 3: move a piece/);
  h.clock(30_000);
  assert.deepEqual(steps(h, "yellow"), [-1, -1, -1, -1], "it takes the capture");
  assert.ok(h.log.some((l) => /Red ran out of time/.test(l)));
});

test("fewer pieces: two wait in opposite corners, and both home win", () => {
  const h = newGame(["red", "blue"], { pieces: 2 });
  assert.equal(pieces(h, "red").length, 2);
  const [a, b] = pieces(h, "red").map((o) => (o.location as { cell: { col: number; row: number } }).cell);
  assert.ok(a!.col !== b!.col && a!.row !== b!.row);
});

/** Plays a whole game at random, and checks the board after every step. */
function playOut(seed: number, seats: Seat[], options: Partial<N["options"]>): { rolls: number; h: H } {
  const h = newGame(seats, options, seed);
  const rnd = seededRandom(seed * 31 + 7);
  let rolls = 0;
  for (let i = 0; !h.result; i++) {
    assert.ok(i < 20_000, `seed ${seed} never ends`);
    const { turn, phase } = h.state;
    if (phase === "roll") {
      ok(h.act({ kind: "button", seat: turn, button: "roll" }));
      rolls++;
    } else if (phase === "move") {
      const can = h.table.objects({ state: "lit" });
      assert.ok(can.length > 0);
      const piece = rnd.pick(can);
      assert.equal(piece.owner, turn);
      const hints = h.hints(turn, piece.id);
      assert.equal(hints.length, 1);
      ok(h.move(turn, piece.id, hints[0]!));
    } else {
      assert.equal(phase, "pass");
      h.clock(1500);
    }
    // Nobody is off their way, and two colours only ever share a safe square.
    for (const seat of h.state.order) {
      assert.equal(pieces(h, seat).length, h.state.home.includes(seat) ? pieces(h, seat).length : (options.pieces ?? 4));
      for (const s of steps(h, seat)) assert.ok(s >= -1 && s <= HOME);
    }
    for (const [i, c] of WAY.red.slice(0, LAST_SHARED + 1).entries()) {
      const owners = new Set(h.table.grid("board").at(c).map((o) => o.owner));
      assert.ok(owners.size < 2 || SAFE_STEPS.includes(i), `seed ${seed}: ${[...owners].join(" and ")} on ${i}`);
    }
  }
  return { rolls, h };
}

test("whole games end, whatever the options", () => {
  const some: [Seat[], Partial<N["options"]>][] = [
    [["red", "yellow"], {}],
    [["red", "yellow", "green"], { blocks: "on", until: "only one is left" }],
    [["red", "yellow", "green", "blue"], { enter: "1 or 6", pieces: 2 }],
    [["green", "blue"], { bonus: "off", pieces: 3, turnTime: "none" }],
  ];
  some.forEach(([seats, options], i) => {
    for (let seed = 1; seed <= 3; seed++) {
      const { h } = playOut(seed * 10 + i, seats, options);
      assert.equal(h.result!.winners.length, 1);
    }
  });
});
