import { test } from "node:test";
import assert from "node:assert/strict";
import { Layout } from "./layout.ts";
import type { Manifest } from "./protocol";
import { HOP_MS, along, onWay, wayBetween } from "./walk.ts";

const cell = (col: number, row = 0) => ({ col, row });
/** A row of six, that one route goes along, and another takes a short cut through. */
const long = [cell(0), cell(1), cell(2), cell(3), cell(4), cell(5)];
const short = [cell(0), cell(4), cell(5)];
const layout = new Layout({
  seats: [],
  assets: {},
  prototypes: {},
  zones: {
    track: { kind: "grid", at: [0, 0], cols: 6, rows: 2, cell: 4, share: true, capacity: 4, routes: [long, short] },
    yard: { kind: "grid", at: [0, 20], cols: 2, rows: 2, cell: 4 },
  },
} as unknown as Manifest);
const on = (zone: string, c: { col: number; row: number }) => ({ zone, cell: c });

test("a move along a route goes through every cell on the way, by the shortest route there is", () => {
  assert.deepEqual(along([long], cell(1), cell(4)), [cell(2), cell(3), cell(4)]);
  assert.deepEqual(along([long, short], cell(0), cell(5)), [cell(4), cell(5)]);
  assert.equal(along([long], cell(4), cell(1)), null, "never backwards");
  assert.equal(along([long], cell(1), cell(1)), null);
  assert.equal(along(undefined, cell(1), cell(2)), null);
  const way = wayBetween(layout, on("track", cell(1)), on("track", cell(4)), 12)!;
  assert.deepEqual(way.through, [layout.cellCentre("track", 2, 0), layout.cellCentre("track", 3, 0)]);
  assert.equal(way.duration, 3 * HOP_MS);
});

test("anything else to or from such a grid is one leap, and elsewhere things just glide", () => {
  for (const [was, now] of [
    [on("yard", cell(0)), on("track", cell(0))],
    [on("track", cell(3)), on("yard", cell(1))],
    [on("track", cell(4)), on("track", cell(2))],
  ] as const) {
    const way = wayBetween(layout, was, now, 20)!;
    assert.deepEqual(way.through, []);
    assert.ok(way.height > 0 && way.duration > 0);
  }
  assert.equal(wayBetween(layout, on("yard", cell(0)), on("yard", cell(1)), 4), null);
  assert.equal(wayBetween(layout, { free: [0, 0, 0] }, on("yard", cell(1)), 4), null);
});

test("it stands on each cell in turn, up in the air between them, and ends where it's going", () => {
  const way = wayBetween(layout, on("track", cell(1)), on("track", cell(4)), 12)!;
  assert.deepEqual(onWay(way, 0), { leg: 0, part: 0, up: 0 });
  const middle = onWay(way, HOP_MS * 1.5);
  assert.equal(middle.leg, 1);
  assert.ok(Math.abs(middle.part - 0.5) < 1e-9 && middle.up > 1);
  for (const late of [way.duration, way.duration + 500]) {
    const end = onWay(way, late);
    assert.equal(end.leg, 2);
    assert.equal(end.part, 1);
    assert.ok(Math.abs(end.up) < 1e-9);
  }
});
