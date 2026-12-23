// The room around the table, which nobody sees except as reflections: a dim one
// with a lamp overhead and a pale window in each wall. Polished things need
// something to reflect, or they look like matte plastic. It's drawn once, very
// blurred, into a small texture that every material then looks up.

import * as THREE from "three";

/** How bright a side of the room is: 1 is white paper in good light, a lamp is more. */
const glow = (color: string, brightness: number) =>
  new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(brightness), side: THREE.DoubleSide });

/** Draws the room, as a texture to look reflections up in. */
function reflections(renderer: THREE.WebGLRenderer): THREE.WebGLRenderTarget {
  const room = new THREE.Scene();
  const [wall, ceiling, floor] = [glow("#ffe9d0", 0.04), glow("#fff1e0", 0.06), glow("#2a4a38", 0.1)];
  // BoxGeometry's faces: +x, -x, +y, -y, +z, -z. The table is in the middle of it.
  room.add(new THREE.Mesh(new THREE.BoxGeometry(20, 16, 20), [wall, wall, ceiling, floor, wall, wall]));
  const pane = (material: THREE.Material, w: number, h: number, x: number, y: number, z: number) => {
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), material);
    mesh.position.set(x, y, z);
    mesh.lookAt(0, 0, 0);
    room.add(mesh);
  };
  pane(glow("#ffe6c4", 3), 2.4, 2.4, 2, 7.5, 1);
  // One in each wall, so that there's a highlight from every seat; not all
  // alike. Well above the table: any lower, and from beside it black pieces
  // mirror them and look white.
  const window = glow("#fff0dc", 6);
  pane(window, 2.4, 3.6, 3, 5.4, -9);
  pane(window, 2.4, 3.6, -3, 5.4, 9);
  pane(window, 1.6, 3, 9, 5.4, 3);
  pane(window, 1.6, 3, -9, 5.4, -3);

  const blur = new THREE.PMREMGenerator(renderer);
  const target = blur.fromScene(room, 0.04);
  blur.dispose();
  room.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    o.geometry.dispose();
    for (const m of [o.material].flat()) m.dispose();
  });
  return target;
}

/**
 * Puts the room round a scene, for its materials to reflect. It also lights
 * things from all around, as a sky would: the scene needs only its sun besides.
 * Returns what frees it.
 */
export function surround(renderer: THREE.WebGLRenderer, scene: THREE.Scene): () => void {
  let target: THREE.WebGLRenderTarget;
  const draw = () => {
    target = reflections(renderer);
    scene.environment = target.texture;
  };
  draw();
  // Phones take the GPU away from pages in the background. three.js brings
  // back what came from the page, but not what was drawn on the GPU, as this was.
  const canvas = renderer.domElement;
  canvas.addEventListener("webglcontextrestored", draw);
  return () => {
    canvas.removeEventListener("webglcontextrestored", draw);
    scene.environment = null;
    target.dispose();
  };
}
