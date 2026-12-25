import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { PerspectiveCamera, Vector3 } from "three";
import { FARTHEST, FIELD, closeUp, framing, nearest, screenOf } from "./camera.ts";
import { Layout, toward } from "./layout.ts";
import type { Manifest } from "./protocol";

const layout = (pack: string) =>
  new Layout(JSON.parse(readFileSync(new URL(`../../../crates/engine/tests/packs/${pack}.json`, import.meta.url), "utf8")) as Manifest);

test("screens: a phone upright is tall, on its side short", () => {
  assert.equal(screenOf(390, 844), "tall");
  assert.equal(screenOf(844, 390), "short");
  assert.equal(screenOf(1280, 800), "usual");
  // A window isn't a phone, even one taller than wide.
  assert.equal(screenOf(900, 1000), "usual");
  assert.equal(screenOf(1000, 1115), "usual");
  assert.equal(screenOf(768, 1024), "usual");
});

test("the camera sits behind the viewer's seat, looking across", () => {
  const chess = layout("chess");
  for (const side of [0, 90, 180, 270]) {
    const { position, target } = framing(chess, side, 1.5, "usual");
    const [dx, dz] = toward(side);
    assert.ok(position[0] * dx + position[2] * dz > 50, `behind side ${side}`);
    assert.ok(position[1] > 40, "above the table");
    // Looking a little toward its own side of the middle.
    assert.ok(target[0] * dx + target[2] * dz >= 0);
  }
});

test("a tall screen backs off farther than a usual one, and a short one a little", () => {
  const cards = layout("crazy-eights");
  const distance = (aspect: number, screen: "tall" | "short" | "usual") => {
    const { position } = framing(cards, 0, aspect, screen);
    return Math.hypot(...position);
  };
  assert.ok(distance(0.46, "tall") > distance(1.6, "usual"));
  assert.ok(distance(2.2, "short") > distance(1.6, "usual"));
});

test("a narrower window sees as much across: the camera backs off, never in jumps", () => {
  const dominoes = layout("dominoes");
  const distance = (aspect: number) => {
    const { position, target } = framing(dominoes, 0, aspect, "usual");
    return Math.hypot(position[0] - target[0], position[1] - target[1], position[2] - target[2]);
  };
  // Roomy windows all look from the same place.
  assert.equal(distance(1.3), distance(2));
  for (let aspect = 1.25; aspect > 0.6; aspect -= 0.01) {
    const [wider, narrower] = [distance(aspect), distance(aspect - 0.01)];
    assert.ok(narrower > wider && narrower < wider * 1.03, `at ${aspect}`);
    // What's across the middle of the view, half of it: the same, or near it.
    const across = (d: number, a: number) => d * a;
    assert.ok(Math.abs(across(narrower, aspect - 0.01) / across(distance(1.25), 1.25) - 1) < 0.03, `across at ${aspect}`);
  }
});

test("an upright grid is looked at from lower down, at its middle", () => {
  const wall = layout("four-in-a-row");
  const flat = layout("checkers");
  assert.ok(wall.wallHeight > 0);
  assert.ok(framing(wall, 0, 1.5, "usual").target[1] > 0);
  assert.equal(framing(flat, 0, 1.5, "usual").target[1], 0);
  assert.equal(flat.mouthHeight, 0);
});

test("what hangs over a grid it falls into is on the screen, and so is what's in front", () => {
  const wall = layout("four-in-a-row");
  for (const [width, height] of [[1280, 800], [1920, 1080], [1024, 768], [1000, 1115], [768, 1024], [844, 390], [390, 844]] as const) {
    const { position, target } = framing(wall, 0, width / height, screenOf(width, height));
    // How far up the screen a point on the middle line is: 1 the top edge, -1 the bottom.
    const up = (y: number, z: number) => {
      const pitch = Math.atan2(target[1] - position[1], position[2] - target[2]);
      const angle = Math.atan2(y - position[1], position[2] - z) - pitch;
      return Math.tan(angle) / Math.tan((19 * Math.PI) / 180);
    };
    // A disc's top edge, hanging over the frame at z = -4; the discs' areas reach z = 18.
    assert.ok(up(37 + 2.2, -4) < 0.9, `${width}x${height}: hangs at ${up(39.2, -4)}`);
    assert.ok(up(0, 18) > -1, `${width}x${height}: the front at ${up(0, 18)}`);
  }
});

test("however far the camera goes, cards on each other are told apart, and nothing on the table is too near to be drawn", () => {
  for (const pack of ["arcana", "dominoes", "chess", "hexbugs"]) {
    const table = layout(pack);
    for (let distance = 1; distance <= FARTHEST; distance++) {
      const near = nearest(distance, table);
      const corner = table.edge * Math.SQRT2;
      assert.ok(near === 1 || near < distance - corner, `${pack} at ${distance}: drawn from ${near}`);
      // The step between depths at the far corner, in cm: a depth buffer has 24 bits.
      const step = (distance + corner) ** 2 / near / 2 ** 24;
      // Cards in a hand are 0.006 apart: see things.ts.
      assert.ok(step < 0.003, `${pack} at ${distance}: ${step} cm`);
    }
  }
});

test("a close look at a seat's own zone shows all of it, near the bottom, from behind the seat", () => {
  const seats = [0, 90, 180, 270].map((side, i) => ({ id: `p${i}`, name: "", color: "#000", side }));
  const mats = new Layout({
    id: "mats",
    name: "Mats",
    version: "0.0.0",
    sdk: 0,
    seats,
    assets: {},
    prototypes: {},
    zones: Object.fromEntries(
      seats.map(({ id, side }) => {
        const [x, z] = toward(side);
        return [id, { kind: "grid", at: [x * 47, z * 47], rotation: side, cols: 15, rows: 20, cell: 2.6 }];
      }),
    ),
  });
  for (const { id, side } of seats) {
    for (const [aspect, screen] of [[390 / 844, "tall"], [844 / 390, "short"], [1.6, "usual"], [1, "usual"]] as const) {
      const { position, target } = closeUp(mats, id, side, aspect, screen);
      const camera = new PerspectiveCamera(FIELD, aspect, 1, 1000);
      camera.position.set(...position);
      camera.lookAt(...target);
      camera.updateMatrixWorld();
      const seen = [[0, 0], [14, 0], [0, 19], [14, 19]].map(([col, row]) => {
        const [x, z] = mats.cellCentre(id, col!, row!);
        return new Vector3(x, 0, z).project(camera);
      });
      for (const { x, y } of seen) assert.ok(Math.abs(x) < 1 && y > -0.8 && y < 0.85, `${id}, ${screen}: ${x}, ${y}`);
      // Its first row at the bottom, its first column to the left.
      assert.ok(seen[0]!.y < seen[2]!.y && seen[0]!.x < seen[1]!.x);
      // No farther than it has to be: it fills the screen one way or the other.
      const [wide, high] = [seen[1]!.x - seen[0]!.x, seen[2]!.y - seen[0]!.y];
      assert.ok(wide > 1 || high > 1, `${id}, ${screen}: ${wide} by ${high}`);
    }
  }
});
