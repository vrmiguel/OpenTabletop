// How things go along a grid's routes, such as a race game's pieces round its
// track: hop by hop from cell to cell, or in one leap when they come to the
// grid or leave it. The rules have already said where they end up; this is
// only for show. Plain numbers, so it's tested without a browser.

import type { Layout } from "./layout.ts";
import type { Location, Zone } from "./protocol";

type GridZone = Extract<Zone, { kind: "grid" }>;
type Cell = { readonly col: number; readonly row: number };

/** How long one hop takes, in ms. */
export const HOP_MS = 170;
/** How high a hop goes, in cells. */
const HOP_HEIGHT = 0.35;
/** A leap takes this long, and longer the farther it goes, within reason. In ms. */
const LEAP_MS = 320;
const LEAP_MS_PER_CM = 7;
const LONGEST_LEAP_MS = 750;

/** Something's way from where it is to where the server has it now. */
export interface Way {
  /** The middles of the cells on the way, x and z, without the last: that's where it's going. */
  through: [number, number][];
  /** How high it goes between them, in cm. */
  height: number;
  /** How long it takes, in ms. */
  duration: number;
}

const same = (a: Cell, b: Cell) => a.col === b.col && a.row === b.row;

/** The cells after `from`, up to `to`, on the route that gets there soonest; null if none does. */
export function along(routes: GridZone["routes"], from: Cell, to: Cell): readonly Cell[] | null {
  let best: readonly Cell[] | null = null;
  for (const route of routes ?? []) {
    const a = route.findIndex((c) => same(c, from));
    const b = route.findIndex((c, i) => i > a && same(c, to));
    if (a < 0 || b < 0) continue;
    if (!best || b - a < best.length) best = route.slice(a + 1, b + 1);
  }
  return best;
}

/**
 * How something goes from `was` to `now`, if a grid with routes is where it
 * leaves or arrives; null if it just glides. `distance`: how far that is, in cm.
 */
export function wayBetween(layout: Layout, was: Location, now: Location, distance: number): Way | null {
  const routed = (l: Location) => {
    const zone = "cell" in l ? layout.zone(l.zone) : undefined;
    return zone?.kind === "grid" && zone.routes?.length ? zone : null;
  };
  const from = routed(was);
  const to = routed(now);
  if (!from && !to) return null;
  if (from && from === to && "cell" in was && "cell" in now) {
    const cells = along(from.routes, was.cell, now.cell);
    if (cells) {
      return {
        through: cells.slice(0, -1).map((c) => layout.cellCentre(now.zone, c.col, c.row)),
        height: from.cell * HOP_HEIGHT,
        duration: cells.length * HOP_MS,
      };
    }
  }
  return {
    through: [],
    height: Math.min(Math.max(distance * 0.3, 2), 9),
    duration: Math.min(LEAP_MS + distance * LEAP_MS_PER_CM, LONGEST_LEAP_MS),
  };
}

/**
 * Where something is `elapsed` ms along its way: between which two stops
 * (`leg` 0 is from where it set off to the first), how far from one to the
 * next (0 to 1), and how high up, in cm.
 */
export function onWay(way: Way, elapsed: number): { leg: number; part: number; up: number } {
  const legs = way.through.length + 1;
  const at = Math.min(Math.max(elapsed / way.duration, 0), 1) * legs;
  const leg = Math.min(Math.floor(at), legs - 1);
  const t = at - leg;
  // Off gently and down gently, so each cell gets its moment.
  return { leg, part: t * t * (3 - 2 * t), up: way.height * Math.sin(Math.PI * t) };
}
