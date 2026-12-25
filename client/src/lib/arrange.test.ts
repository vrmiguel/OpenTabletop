import assert from "node:assert/strict";
import { test } from "node:test";
import { inBox, landings, ownCell, ownGrid, stepsTo } from "./arrange.ts";
import { Layout } from "./layout.ts";
import type { ClientObject, Location } from "./protocol.ts";

const mat = (arrangedBy: string) => ({ kind: "grid", at: [0, 0], cols: 4, rows: 2, cell: 2, arrangedBy, mask: ["xxxx", "xxx."] }) as const;
const layout = new Layout({
  id: "mats",
  name: "Mats",
  version: "0.0.0",
  sdk: 0,
  seats: [{ id: "a", name: "A", color: "#000", side: 0 }],
  assets: {},
  prototypes: {},
  zones: { mine: mat("a"), theirs: mat("b"), bag: { kind: "area", at: [0, 0], size: [1, 1] } },
});
const at = (zone: string, col: number, row = 0): Location => ({ zone, cell: { col, row } });
const tile = (id: string, location: Location): ClientObject => ({ id, proto: null, owner: null, state: null, faceUp: true, value: null, location });

test("only a cell of the viewer's own grid is theirs to arrange", () => {
  assert.ok(ownCell(layout, at("mine", 0), "a"));
  assert.equal(ownCell(layout, at("theirs", 0), "a"), null);
  assert.equal(ownCell(layout, at("mine", 0), null), null);
  assert.equal(ownCell(layout, { zone: "bag" }, "a"), null);
});

test("a box can start anywhere on one's own grid: on its cells, where it has none, and just past its edge", () => {
  for (const at of [[0, 0], [3, -1], [4.9, 0]] as const) assert.equal(ownGrid(layout, at, "a"), "mine", `${at}`);
  assert.equal(ownGrid(layout, [5.1, 0], "a"), null);
  assert.equal(ownGrid(layout, [0, 3.1], "a"), null);
  assert.equal(ownGrid(layout, [0, 0], null), null);
});

test("steps are from cell to cell of one grid", () => {
  assert.deepEqual(stepsTo(at("mine", 3, 0), at("mine", 1, 1)), { col: -2, row: 1 });
  assert.equal(stepsTo(at("mine", 3), at("theirs", 1)), null);
  assert.equal(stepsTo({ zone: "bag" }, at("mine", 1)), null);
});

test("a group lands clear of itself, not of what stays, and not off the grid", () => {
  const objects = [tile("x", at("mine", 0)), tile("y", at("mine", 1)), tile("z", at("mine", 3)), tile("w", { zone: "bag" })];
  const land = (col: number, row: number) =>
    landings(layout, objects, new Set(["x", "y", "w"]), { col, row }).map((l) => `${l.location.cell.col},${l.location.cell.row}${l.free ? "" : "!"}`);
  assert.deepEqual(land(1, 0), ["1,0", "2,0"]);
  assert.deepEqual(land(2, 0), ["2,0", "3,0!"]);
  assert.deepEqual(land(-1, 0), ["0,0"]);
  assert.deepEqual(land(2, 1), ["2,1"], "the last cell of the second row is masked");
});

test("a box catches what's in it, whichever corner it was drawn from", () => {
  assert.ok(inBox([5, 5], [0, 0], [10, 10]) && inBox([5, 5], [10, 0], [0, 10]));
  assert.ok(!inBox([11, 5], [0, 0], [10, 10]));
});
