import { test } from "node:test";
import assert from "node:assert/strict";
import { packNames, packs } from "../scripts/packs.ts";
import type { Manifest } from "../sdk/src/index.ts";
import type { Cover } from "../sdk/testing/cover.ts";

test("every game has a cover, and still gets to the moment it shows (npm run covers)", async () => {
  for (const name of packNames) {
    const { default: cover } = (await import(new URL(`${name}/cover.ts`, import.meta.url).href)) as { default: Cover };
    const { assets, seats }: Manifest = packs[name].manifest;
    assert.equal(assets.cover?.path, "cover.webp", `${name}: its manifest shows it`);
    if (cover.viewer) assert.ok(seats.some((s) => s.id === cover.viewer), `${name}: ${cover.viewer} is a seat`);
    const shown = () => cover.play().view(cover.viewer ?? null);
    assert.deepEqual(shown(), shown(), `${name}: the same every time`);
  }
});
