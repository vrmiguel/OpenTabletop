// Things on their way along a grid's routes. Which way and how high is
// `lib/walk`; the server has already said where they end up. What leaves the
// place a walker is going to waits until it gets there: a captured piece is
// sent back when it's landed on, not before.

import * as THREE from "three";
import { type Way, onWay } from "../lib/walk";

interface Walk {
  way: Way;
  startedAt: number;
  /** Where it was drawn when it set off. */
  from: THREE.Vector3;
}

export class Walks {
  /** By alias. */
  readonly #walks = new Map<string, Walk>();

  /** Sends something, drawn at `root` now, on its way, after waiting `delay` ms. */
  start(alias: string, root: THREE.Object3D, way: Way, delay: number) {
    this.#walks.set(alias, { way, startedAt: performance.now() + delay, from: root.position.clone() });
  }

  /** It's somewhere else now, or someone has picked it up. */
  stop(alias: string) {
    this.#walks.delete(alias);
  }

  /** Puts something where it is by now, on its way to `end`; false if it isn't walking. */
  follow(alias: string, root: THREE.Object3D, end: { x: number; y: number; z: number }): boolean {
    const walk = this.#walks.get(alias);
    if (!walk) return false;
    const { way, from } = walk;
    const elapsed = performance.now() - walk.startedAt;
    const { leg, part, up } = onWay(way, elapsed);
    // From wherever it was; then every stop at the height it ends at, as the grid is flat.
    const stop = (i: number) => {
      if (i < 0) return from;
      const cell = way.through[i];
      return cell ? new THREE.Vector3(cell[0], end.y, cell[1]) : new THREE.Vector3(end.x, end.y, end.z);
    };
    root.position.lerpVectors(stop(leg - 1), stop(leg), part);
    root.position.y += up;
    if (elapsed >= way.duration) this.#walks.delete(alias);
    return true;
  }
}
