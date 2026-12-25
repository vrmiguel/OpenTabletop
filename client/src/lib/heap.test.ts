import assert from "node:assert/strict";
import { test } from "node:test";
import { heap } from "./heap.ts";

const FOOT = [2.4, 2.4] as const;
const SIZE = [36, 30] as const;
const ids = Array.from({ length: 100 }, (_, i) => (i * 7919 + 1000).toString(16));

test("a heap stays in its area, spread out and turned every way", () => {
  const lying = heap(ids, SIZE, FOOT, 0.6);
  for (const { x, z } of lying) assert.ok(Math.abs(x) + 1.2 <= 18 && Math.abs(z) + 1.2 <= 15);
  for (const [i, half] of [18, 15].entries()) {
    const along = lying.map((l) => (i ? l.z : l.x));
    assert.ok(Math.min(...along) < -half / 2 && Math.max(...along) > half / 2);
  }
  assert.ok(new Set(lying.map((l) => Math.floor(l.turn / 45))).size === 8);
});

test("nothing goes through anything else", () => {
  const lying = heap(ids, SIZE, FOOT, 0.6);
  // Nearer than a tile is wide, however they're turned, two overlap.
  for (const [i, a] of lying.entries()) {
    for (const b of lying.slice(0, i)) {
      if (Math.hypot(a.x - b.x, a.z - b.z) < 2.4) assert.ok(Math.abs(a.under - b.under) >= 0.6);
    }
  }
  assert.ok(lying.some((l) => l.under === 0) && lying.some((l) => l.under > 0));
});

test("taking one away moves none of the others, though some come down", () => {
  const before = heap(ids, SIZE, FOOT, 0.6);
  const after = heap(ids.toSpliced(20, 1), SIZE, FOOT, 0.6);
  for (const [i, lying] of before.toSpliced(20, 1).entries()) {
    assert.deepEqual({ ...after[i], under: 0 }, { ...lying, under: 0 });
    assert.ok(after[i]!.under <= lying.under);
  }
});
