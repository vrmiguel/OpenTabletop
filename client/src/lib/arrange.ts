// Arranging things on a grid of one's own (`arrangedBy`): which grid that is,
// what a box drawn over it catches, and where a group moved together lands.
// Plain numbers, so it's tested without a browser.

import { type Layout, turn } from "./layout.ts";
import type { Cell, ClientObject, Location, Vec2, Zone } from "./protocol";

type OnGrid = Extract<Location, { cell: Cell }>;

/** The place, if it's a cell of a grid that's `viewer`'s to arrange. */
export function ownCell(layout: Layout, location: Location, viewer: string | null | undefined): OnGrid | null {
  if (!viewer || !("cell" in location)) return null;
  const zone: Zone | undefined = layout.zone(location.zone);
  return zone?.kind === "grid" && zone.arrangedBy === viewer ? location : null;
}

/** The grid of the viewer's own round a point on the table: between its cells, where it has none, or just past its edge. */
export function ownGrid(layout: Layout, [x, z]: Vec2, viewer: string | null | undefined): string | null {
  if (!viewer) return null;
  for (const [id, zone] of Object.entries(layout.manifest.zones)) {
    if (zone.kind !== "grid" || zone.arrangedBy !== viewer) continue;
    const [w, d] = layout.zoneSize(id);
    const [right, near] = turn([x - zone.at[0], z - zone.at[1]], -(zone.rotation ?? 0));
    if (Math.abs(right) <= (w + zone.cell) / 2 && Math.abs(near) <= (d + zone.cell) / 2) return id;
  }
  return null;
}

/** How many columns and rows further one cell is than another of its grid, or null for one of another. */
export function stepsTo(from: Location, to: Location): Cell | null {
  if (!("cell" in from) || !("cell" in to) || from.zone !== to.zone) return null;
  return { col: to.cell.col - from.cell.col, row: to.cell.row - from.cell.row };
}

/** A cell a moved thing would land on, and whether it can: it's there, and nothing that stays is on it. */
export interface Landing {
  location: OnGrid;
  free: boolean;
}

/** Where the things in `group` land if they move `by` together. */
export function landings(layout: Layout, objects: readonly ClientObject[], group: ReadonlySet<string>, by: Cell): Landing[] {
  const key = (l: OnGrid) => `${l.zone} ${l.cell.col} ${l.cell.row}`;
  const staying = new Set(objects.flatMap((o) => ("cell" in o.location && !group.has(o.id) ? [key(o.location)] : [])));
  return objects.flatMap((o) => {
    if (!group.has(o.id) || !("cell" in o.location)) return [];
    const { zone: id, cell } = o.location;
    const to = { col: cell.col + by.col, row: cell.row + by.row };
    const zone = layout.zone(id);
    if (zone?.kind !== "grid" || to.col < 0 || to.row < 0 || to.col >= zone.cols || to.row >= zone.rows) return [];
    if (zone.mask?.[to.row]?.[to.col] === ".") return [];
    const location: OnGrid = { zone: id, cell: to };
    return [{ location, free: !staying.has(key(location)) }];
  });
}

/** Whether a point is in the box drawn from one corner to the other. */
export function inBox([x, y]: readonly [number, number], a: readonly [number, number], b: readonly [number, number]): boolean {
  return x >= Math.min(a[0], b[0]) && x <= Math.max(a[0], b[0]) && y >= Math.min(a[1], b[1]) && y <= Math.max(a[1], b[1]);
}

/** Which way an arrow key moves what's chosen, as its player sees it. */
export const ARROWS: Partial<Record<string, Cell>> = {
  ArrowLeft: { col: -1, row: 0 },
  ArrowRight: { col: 1, row: 0 },
  ArrowUp: { col: 0, row: 1 },
  ArrowDown: { col: 0, row: -1 },
};
