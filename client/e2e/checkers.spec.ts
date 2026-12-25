// Checkers against the computer: it answers every move, jumps included, to the end.

import { type Player, type Thing, begin, expect, sameAt, test } from "./table";

/** A side's pieces on the board, by row from the far edge. */
async function pieces(p: Player, side: "black" | "red") {
  const row = (t: Thing) => ("cell" in t.location ? t.location.cell.row : -1);
  return (await p.things()).filter((t) => t.proto === `${side}-piece` && row(t) >= 0).sort((a, b) => row(b) - row(a));
}

for (const phone of [false, true]) {
  test(`alone against the computer${phone ? ", on a phone" : ""}: it answers every move`, async ({ table }) => {
    const [ana] = (await table.sitDown("Checkers", 1, { start: false, phone })) as [Player];
    const { page } = ana;
    await ana.button("Add computer as Red").click();
    await expect(ana.button("Remove Computer from Red")).toBeVisible();
    await page.getByLabel("How well the computer plays").selectOption("hard");
    await begin(ana);

    const myMove = page.locator(".status.mine");
    for (let turn = 1; turn <= 4; turn++) {
      await expect(myMove).toBeVisible();
      // From the front: the ones behind are mostly blocked.
      const { markers } = await ana.firstMovable((await pieces(ana, "black")).map((t) => t.id));
      const before = await pieces(ana, "red");
      if (phone) await page.touchscreen.tap(...markers[0]!.at);
      else await ana.clickMarker(markers[0]!);
      // Red moves one of its own, unless Ana has another jump to make first.
      const answered = async () => {
        const was = new Map(before.map((t) => [t.id, t.location]));
        return (await pieces(ana, "red")).some((t) => !sameAt(t.location, was.get(t.id)!));
      };
      await expect.poll(async () => (await answered()) || (await page.getByText("Keep jumping").isVisible())).toBe(true);
    }
  });
}
