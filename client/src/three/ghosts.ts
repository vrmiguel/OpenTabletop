// See-through cells over the table: on what's chosen on a grid of one's own, and
// where what's carried there would land (red where there's no room).

import * as THREE from "three";
import { yawOf } from "../lib/layout";

export interface Ghost {
  at: readonly [number, number, number];
  /** The grid's rotation, in degrees. */
  turn: number;
  /** The side of its cell. */
  side: number;
  look: "chosen" | "lands" | "blocked";
}

const LOOKS = { chosen: ["#ffd873", 0.42], lands: ["#ffd873", 0.55], blocked: ["#ff5a4a", 0.6] } as const;

const material = (look: Ghost["look"]) => {
  const [color, opacity] = LOOKS[look];
  return new THREE.MeshBasicMaterial({ color, opacity, transparent: true, depthWrite: false });
};

export class Ghosts {
  readonly group = new THREE.Group();
  readonly #shape = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  readonly #looks = { chosen: material("chosen"), lands: material("lands"), blocked: material("blocked") };

  show(ghosts: readonly Ghost[]) {
    while (this.group.children.length > ghosts.length) this.group.remove(this.group.children.at(-1)!);
    while (this.group.children.length < ghosts.length) this.group.add(new THREE.Mesh(this.#shape));
    for (const [i, { at, turn, side, look }] of ghosts.entries()) {
      const mesh = this.group.children[i] as THREE.Mesh;
      mesh.material = this.#looks[look];
      mesh.position.set(...at);
      mesh.rotation.y = yawOf(turn);
      mesh.scale.set(side, 1, side);
    }
  }

  dispose() {
    this.#shape.dispose();
    for (const look of Object.values(this.#looks)) look.dispose();
  }
}
