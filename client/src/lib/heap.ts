// A loose heap: where things lie in an area that scatters them (`scatter`).
// Each lies where its id says, so taking one away leaves the rest where they are
// (what lay on it comes down), and shuffling, which gives each a new id, stirs
// the heap. Only for show. Plain numbers, so it's tested without a browser.

import type { Vec2 } from "./protocol";

/** Where something lies in its area's own frame: `under` is how high what it lies on is. */
export interface Lying {
  x: number;
  z: number;
  /** Degrees clockwise. */
  turn: number;
  under: number;
}

/** Things this near each other's height never quite touch, or their faces would flicker. */
const APART = 0.02;

/**
 * Where these lie, in the ellipse that fits in an area of `size`, each `foot`
 * wide and deep and `thick`. The first lie at the bottom.
 */
export function heap(ids: readonly string[], size: Vec2, foot: Vec2, thick: number): Lying[] {
  const corner = Math.hypot(foot[0], foot[1]) / 2;
  const [rx, rz] = [Math.max(0, size[0] / 2 - corner), Math.max(0, size[1] / 2 - corner)];
  const down: { lying: Lying; box: Box }[] = [];
  return ids.map((id) => {
    const random = numbers(id);
    const [round, out, turn] = [random() * 2 * Math.PI, Math.sqrt(random()), random() * 360];
    const [x, z] = [rx * out * Math.cos(round), rz * out * Math.sin(round)];
    const box = boxOf(x, z, turn, foot);
    let under = 0;
    for (const other of down) {
      const top = other.lying.under + thick + APART;
      if (top > under && Math.hypot(x - other.lying.x, z - other.lying.z) < 2 * corner && overlap(box, other.box)) under = top;
    }
    const lying = { x, z, turn, under };
    down.push({ lying, box });
    return lying;
  });
}

/** A turned rectangle: its middle, and its half-sides as vectors. */
interface Box {
  at: Vec2;
  sides: readonly [Vec2, Vec2];
}

function boxOf(x: number, z: number, turn: number, [w, d]: Vec2): Box {
  const [c, s] = [Math.cos((turn * Math.PI) / 180), Math.sin((turn * Math.PI) / 180)];
  return { at: [x, z], sides: [[(c * w) / 2, (s * w) / 2], [(-s * d) / 2, (c * d) / 2]] };
}

const dot = (a: Vec2, b: Vec2) => a[0] * b[0] + a[1] * b[1];

/** Whether two rectangles overlap: they do unless seen apart along one of their sides. */
function overlap(a: Box, b: Box): boolean {
  const between: Vec2 = [b.at[0] - a.at[0], b.at[1] - a.at[1]];
  return [...a.sides, ...b.sides].every((axis) => {
    const reach = [...a.sides, ...b.sides].reduce((sum, side) => sum + Math.abs(dot(side, axis)), 0);
    return Math.abs(dot(between, axis)) < reach;
  });
}

/** Numbers from 0 to 1 that only depend on `id`. */
function numbers(id: string): () => number {
  let h = 2166136261;
  for (let i = 0; i < id.length; i++) h = Math.imul(h ^ id.charCodeAt(i), 16777619);
  return () => {
    h = (h + 0x6d2b79f5) | 0;
    let t = Math.imul(h ^ (h >>> 15), 1 | h);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
