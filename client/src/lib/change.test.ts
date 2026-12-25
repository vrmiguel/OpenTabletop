import assert from "node:assert/strict";
import { test } from "node:test";
import { change } from "./change.ts";
import type { ClientObject, Location } from "./protocol.ts";

const at = (col: number): Location => ({ zone: "board", cell: { col, row: 0 } });
const object = (id: string, location: Location): ClientObject => ({
  id,
  proto: null,
  owner: null,
  state: null,
  faceUp: true,
  value: null,
  location,
});
const ids = (objects: readonly ClientObject[]) => objects.map((o) => o.id).join("");

test("what moved is replaced where it is in the list, and the rest is left alone", () => {
  const before = [object("a", at(0)), object("c", at(1)), object("b", at(1))];
  const after = change(before, { gone: [], now: [object("c", at(5))] });
  assert.equal(ids(after), "acb");
  assert.deepEqual(after[1]!.location, at(5));
  assert.equal(after[0], before[0]);
  assert.deepEqual(before[1]!.location, at(1));
});

test("what's gone goes, and what's new comes in by its id", () => {
  const before = ["b", "d", "f"].map((id) => object(id, at(0)));
  const after = change(before, { gone: ["d"], now: ["a", "e", "g"].map((id) => object(id, at(1))) });
  assert.equal(ids(after), "abefg");
});
