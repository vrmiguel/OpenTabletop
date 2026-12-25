// The objects after a change the server sent, instead of all of them again.

import type { ClientObject, ObjectsChange } from "./protocol";

/**
 * Takes the `gone` away, then for each of `now`, replaces the one with its id where
 * it is, or if there is none, puts it in before the first with a greater id. The
 * order counts: it says how things in an area or a stack lie.
 */
export function change(objects: readonly ClientObject[], { gone, now }: ObjectsChange): ClientObject[] {
  const left = new Set(gone);
  const out = objects.filter((o) => !left.has(o.id));
  for (const object of now) {
    const there = out.findIndex((o) => o.id === object.id);
    if (there >= 0) {
      out[there] = object;
      continue;
    }
    const at = out.findIndex((o) => o.id > object.id);
    out.splice(at < 0 ? out.length : at, 0, object);
  }
  return out;
}
