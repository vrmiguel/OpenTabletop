import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import arcana from "./arcana/game.ts";
import fiveDice from "./five-dice/game.ts";
import { FACES, SCANS } from "./arcana/art/scans.ts";
import { art } from "../scripts/art.ts";
import { assetPaths, assetsOf, bundles, packNames } from "../scripts/packs.ts";

test("every asset a pack names is in its assets folder, and in the server's copy (npm run fixtures)", () => {
  for (const name of packNames) {
    for (const path of assetPaths(name)) {
      const file = new URL(path, assetsOf(name));
      assert.ok(existsSync(file), `${name}: ${path}`);
      assert.deepEqual(readFileSync(new URL(`${name}/${path}`, bundles)), readFileSync(file), `${name}: copy of ${path}`);
    }
  }
});

test("chess's pieces are zizi3d models in metres, standing on their base, each fitting a square (npm run pieces)", () => {
  for (const color of ["white", "black"]) {
    for (const kind of ["pawn", "rook", "knight", "bishop", "queen", "king"]) {
      const file = readFileSync(new URL(`chess/assets/${color}-${kind}.glb`, import.meta.url));
      assert.equal(file.readUInt32LE(0), 0x46546c67, `${color} ${kind}: a GLB`);
      const json = JSON.parse(file.subarray(20, 20 + file.readUInt32LE(12)).toString());
      // zizi3d writes its sidecar into the scene's extras: units, axes and bounds.
      const { header, bounds } = json.scenes[json.scene].extras;
      assert.equal(header.units, "metre", `${color} ${kind}: units`);
      assert.equal(header.up_axis, "+Y", `${color} ${kind}: up`);
      assert.equal(bounds.min[1], 0, `${color} ${kind}: on its base`);
      for (const axis of [0, 2]) assert.ok(bounds.max[axis] - bounds.min[axis] < 0.04, `${color} ${kind}: fits a 5 cm square`);
      assert.ok(bounds.max[1] > 0.03 && bounds.max[1] < 0.08, `${color} ${kind}: 3 to 8 cm tall`);
    }
  }
});

test("the packs' art is up to date (npm run art)", () => {
  for (const [pack, files] of Object.entries(art())) {
    for (const [path, content] of Object.entries(files)) {
      const on = readFileSync(new URL(`../games/${pack}/assets/${path}`, import.meta.url));
      assert.ok(on.equals(Buffer.from(content)), `${pack}: ${path}`);
    }
  }
});

test("Ludo's pawns are zizi3d models in metres, standing on their base, two of them fitting a square (npm run pieces)", () => {
  // As the game shows them: a square is 4 cm.
  const shown = 0.68 * 100;
  for (const color of ["red", "green", "yellow", "blue"]) {
    for (const kind of ["pawn", "pawn-lit"]) {
      const file = readFileSync(new URL(`ludo/assets/${color}-${kind}.glb`, import.meta.url));
      assert.equal(file.readUInt32LE(0), 0x46546c67, `${color} ${kind}: a GLB`);
      const json = JSON.parse(file.subarray(20, 20 + file.readUInt32LE(12)).toString());
      const { header, bounds } = json.scenes[json.scene].extras;
      assert.equal(header.units, "metre", `${color} ${kind}: units`);
      assert.equal(bounds.min[1], 0, `${color} ${kind}: on its base`);
      const wide = (bounds.max[0] - bounds.min[0]) * shown;
      assert.ok(wide < (kind === "pawn" ? 2.6 : 3.6), `${color} ${kind}: ${wide} cm wide`);
      assert.ok(bounds.max[1] * shown > 3 && bounds.max[1] * shown < 5, `${color} ${kind}: 3 to 5 cm tall`);
    }
  }
});

test("Five Dice's tray is a zizi3d model in metres, standing on its base, round the dice's two zones (npm run pieces)", () => {
  const file = readFileSync(new URL("five-dice/assets/tray.glb", import.meta.url));
  assert.equal(file.readUInt32LE(0), 0x46546c67, "a GLB");
  const json = JSON.parse(file.subarray(20, 20 + file.readUInt32LE(12)).toString());
  const { header, bounds } = json.scenes[json.scene].extras;
  assert.equal(header.units, "metre");
  assert.equal(bounds.min[1], 0, "on its base");
  const cm = (axis: number) => [bounds.min[axis] * 100, bounds.max[axis] * 100] as const;
  const near = (a: number, b: number) => assert.ok(Math.abs(a - b) < 0.1, `${a} is ${b}`);
  const { tray, kept } = fiveDice.manifest.zones;
  // Its rim is 1.4 cm wide.
  for (const edge of cm(0)) near(Math.abs(edge), tray.size[0] / 2 + 1.4);
  near(cm(2)[1], tray.at[1] + tray.size[1] / 2 + 1.4);
  assert.ok(cm(2)[0] < kept.at[1] - kept.cell / 2, "the slots are inside it");
});

test("Arcana's sheet has each card where the game looks for it, in whole cells (npm run tarot)", () => {
  const { assets, prototypes } = arcana.manifest;
  assert.equal(FACES.length, assets.faces.count);
  FACES.forEach(({ suit, rank }, i) => {
    const name = (suit ? `${suit}_${rank}` : rank) as keyof typeof prototypes;
    const { appearance } = prototypes[name];
    assert.equal("index" in appearance && appearance.index, i, name);
  });
  const known = JSON.parse(readFileSync(new URL("arcana/art/scans.json", import.meta.url), "utf8"));
  assert.deepEqual(Object.keys(known).sort(), [...SCANS].sort());

  // An extended WebP's header has its size, less one, in three bytes each.
  const file = readFileSync(new URL(`arcana/assets/${assets.faces.path}`, import.meta.url));
  assert.equal(file.toString("latin1", 8, 16), "WEBPVP8X");
  const [width, height] = [file.readUIntLE(24, 3) + 1, file.readUIntLE(27, 3) + 1];
  assert.equal(width % assets.faces.cols, 0);
  assert.equal(height % assets.faces.rows, 0);
  assert.ok(width <= 4096 && height <= 4096, "as large as every phone's textures go");
});
