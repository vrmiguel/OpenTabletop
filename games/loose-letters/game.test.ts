import { test } from "node:test";
import assert from "node:assert/strict";
import type { Cell } from "../../sdk/src/index.ts";
import { harness } from "../../sdk/testing/harness.ts";
import game, { LETTERS, LOOK, wordsOf } from "./game.ts";

type Seat = "p1" | "p2" | "p3" | "p4";
type H = ReturnType<typeof fresh>;
const fresh = (seats: Seat[] = ["p1", "p2"], start: 21 | 15 | 11 = 21) => harness(game, { seed: 1, seats, options: { start } });
const reason = (v: { ok: boolean }) => (v as { reason?: string }).reason ?? "";
const zone = (seat: Seat) => `tiles-${seat}` as const;
const tiles = (h: H, seat: Seat) => h.table.objects({ zone: zone(seat) }).map((o) => ({ id: o.id, proto: o.proto, cell: (o.location as { cell: Cell }).cell }));
const heap = (h: H) => h.table.pile("heap").objects;
const cell = (col: number, row: number): Cell => ({ col, row });
const move = (h: H, seat: Seat, id: string, to: Cell) => h.move(seat, id as never, { zone: zone(seat), cell: to });

/** Lines up all of a player's tiles from row 6 on, right up against each other. New ones arrive nearer than that. */
function joinAll(h: H, seat: Seat) {
  const free = h.table.grid(zone(seat)).cells().filter((c) => c.row >= 6 && !h.table.grid(zone(seat)).top(c));
  for (const t of tiles(h, seat)) if (t.cell.row < 6) assert.ok(move(h, seat, t.id, free.shift()!).ok);
}
/** Plays on until the heap can't go round any more. */
function empty(h: H, seat: Seat, seats: number) {
  joinAll(h, seat);
  while (heap(h).length >= seats) {
    assert.ok(h.press(seat, "draw").ok);
    joinAll(h, seat);
  }
}

test("there are 144 tiles, and everyone starts with theirs face up, touching no others", () => {
  assert.equal(Object.values(LETTERS).reduce((a, b) => a + b, 0), 144);
  for (const start of [21, 15, 11] as const) {
    const h = fresh(["p1", "p2", "p3", "p4"], start);
    assert.equal(heap(h).length, 144 - 4 * start);
    assert.ok(heap(h).every((t) => !t.faceUp));
    for (const seat of ["p1", "p2", "p3", "p4"] as const) {
      assert.equal(tiles(h, seat).length, start);
      assert.ok(tiles(h, seat).every((t) => h.table.object(t.id)!.faceUp));
      assert.equal(h.status(seat), `${start} loose tiles`);
    }
    assert.deepEqual(h.active, ["p1", "p2", "p3", "p4"]);
  }
});

test("nobody is shown what's in the heap, and everyone sees what's in front of the players", () => {
  const h = fresh();
  const shown = h.view("p2");
  const inZone = (id: string) => shown.filter((o) => "zone" in o.location && o.location.zone === id);
  assert.ok(inZone("heap").every((o) => o.proto === null));
  assert.ok(inZone("tiles-p1").every((o) => o.proto !== null));
});

test("everyone moves their own tiles at any time, and nobody else's", () => {
  const h = fresh();
  const [mine, theirs] = [tiles(h, "p1")[0]!, tiles(h, "p2")[0]!];
  assert.ok(move(h, "p2", theirs.id, cell(3, 9)).ok);
  assert.ok(move(h, "p1", mine.id, cell(3, 9)).ok);
  assert.match(reason(move(h, "p1", theirs.id, cell(4, 9))), /someone else's/);
  assert.match(reason(h.move("p1", mine.id, { zone: "tiles-p2", cell: cell(5, 9) })), /in front of you/);
  assert.match(reason(h.move("p1", mine.id, { free: [0, 0, 0] })), /in front of you/);
  assert.match(reason(move(h, "p1", heap(h)[0]!.id, cell(5, 9))), /come from the heap/);
  assert.match(reason(h.act({ kind: "flip", seat: "p1", object: mine.id })), /face up/);
});

test("a tile put on another changes places with it", () => {
  const h = fresh();
  const [a, b] = [tiles(h, "p1")[0]!, tiles(h, "p1")[1]!];
  assert.ok(move(h, "p1", a.id, cell(2, 8)).ok);
  assert.ok(move(h, "p1", b.id, cell(2, 8)).ok);
  assert.deepEqual(h.table.object(b.id)!.location, { zone: "tiles-p1", cell: cell(2, 8) });
  assert.deepEqual(h.table.object(a.id)!.location, { zone: "tiles-p1", cell: b.cell });
});

test("words move together", () => {
  const h = fresh();
  const [a, b] = tiles(h, "p1");
  move(h, "p1", a!.id, cell(2, 8));
  move(h, "p1", b!.id, cell(3, 8));
  assert.ok(h.act({ kind: "shift", seat: "p1", objects: [a!.id, b!.id], by: cell(1, 2) }).ok);
  assert.deepEqual(tiles(h, "p1").filter((t) => t.cell.row > 6).map((t) => t.cell), [cell(3, 10), cell(4, 10)]);
  assert.match(reason(h.act({ kind: "shift", seat: "p2", objects: [a!.id], by: cell(1, 0) })), /aren't yours/);
});

test("a tile thrown back brings three others, while there are three", () => {
  const h = fresh();
  const [first] = tiles(h, "p1");
  const before = heap(h).length;
  assert.ok(h.move("p1", first!.id, { zone: "heap" }).ok);
  assert.equal(tiles(h, "p1").length, 23);
  assert.equal(heap(h).length, before - 2);
  assert.ok(heap(h).every((t) => !t.faceUp));

  const late = fresh(["p1", "p2", "p3", "p4"]);
  empty(late, "p1", 4);
  while (heap(late).length >= 3) assert.ok(late.move("p2", tiles(late, "p2")[0]!.id, { zone: "heap" }).ok);
  assert.match(reason(late.move("p2", tiles(late, "p2")[0]!.id, { zone: "heap" })), /too few/);
});

test("only someone with every tile in one crossword calls a draw", () => {
  const h = fresh();
  const drawn = () => tiles(h, "p1").length + tiles(h, "p2").length;
    assert.equal(h.press("p1", "draw").ok, false, "all of them loose");
  joinAll(h, "p1");
  const apart = tiles(h, "p1").at(-1)!;
  assert.ok(move(h, "p1", apart.id, cell(14, 18)).ok);
  assert.equal(h.status("p1"), "1 loose tile");
  assert.equal(h.press("p1", "draw").ok, false, "in two pieces");
  assert.ok(move(h, "p1", apart.id, apart.cell).ok);
  assert.equal(h.status("p1"), "All joined: draw!");
  assert.equal(h.press("p2", "draw").ok, false, "someone else");
  assert.equal(drawn(), 42);
  assert.ok(h.press("p1", "draw").ok);
  assert.equal(drawn(), 44);
  assert.equal(h.status("p1"), "1 loose tile");
  assert.equal(h.press("p1", "draw").ok, false, "the new one's loose");
});

test("words are read across from the top, then down, and single letters aren't words", () => {
  const h = fresh();
  const mine = tiles(h, "p1");
  const spots = [cell(4, 15), cell(5, 15), cell(6, 15), cell(5, 14), cell(5, 13), cell(9, 8)];
  spots.forEach((to, i) => assert.ok(move(h, "p1", mine[i]!.id, to).ok));
  const [a, b, c, d, e] = mine.map((t) => t.proto);
  assert.deepEqual(wordsOf(h.table, "p1"), [`${a}${b}${c}`, `${b}${d}${e}`]);
});

test("once the heap can't go round, whoever has used every tile wins if the others accept their words", () => {
  const h = fresh(["p1", "p2", "p3"]);
  empty(h, "p1", 3);
  assert.equal(h.press("p1", "draw").ok, false);
  assert.ok(h.press("p1", "done").ok);
  assert.deepEqual(h.active, ["p2", "p3"]);
  assert.match(reason(move(h, "p2", tiles(h, "p2")[0]!.id, cell(3, 9))), /looked over/, "play stops meanwhile");
  assert.equal(h.press("p1", "accept").ok, false, "not by themselves");
  assert.ok(h.press("p2", "accept").ok);
  assert.equal(h.press("p2", "accept").ok, false, "once each");
  assert.equal(h.status("p2").endsWith("wins"), false);
  assert.ok(h.press("p3", "accept").ok);
  assert.deepEqual(h.result?.winners, ["p1"]);
});

test("if anyone doesn't accept them, everyone plays on; no answer is a yes", () => {
  const h = fresh();
  empty(h, "p1", 2);
  h.press("p1", "done");
  assert.ok(h.press("p2", "object").ok);
  assert.deepEqual(h.active, ["p1", "p2"]);
  h.clock(LOOK * 2);
  assert.equal(h.status("p2").endsWith("wins"), false, "the time to look is over with it");
  assert.ok(move(h, "p2", tiles(h, "p2")[0]!.id, cell(3, 9)).ok);
  assert.ok(h.press("p1", "done").ok);
  h.clock(LOOK - 1);
  assert.equal(h.status("p2").endsWith("wins"), false);
  h.clock(1);
  assert.deepEqual(h.result?.winners, ["p1"]);
});

test("the biggest piece is the crossword, and the rest is loose", () => {
  const h = fresh();
  const mine = tiles(h, "p1");
  const spots = [cell(4, 15), cell(5, 15), cell(6, 15), cell(9, 8), cell(9, 9)];
  spots.forEach((to, i) => assert.ok(move(h, "p1", mine[i]!.id, to).ok));
  assert.equal(h.status("p1"), "18 loose tiles");
});

test("however many tiles someone has, new ones find a place of their own", () => {
  const h = fresh();
  // One player races through the heap while the other joins nothing.
  empty(h, "p1", 2);
  assert.equal(tiles(h, "p2").length, 21 + 51);
  assert.equal(new Set(tiles(h, "p2").map((t) => `${t.cell.col},${t.cell.row}`)).size, 72);
  assert.equal(h.status("p2"), "72 loose tiles");
});
