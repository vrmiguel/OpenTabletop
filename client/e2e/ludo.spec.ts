// Ludo with the mouse and with a finger: throwing the die with a click, moving
// with one click, and a piece seen to walk round the track. What the dice show
// is up to the physics, so these play on until what they look for comes up.

import { type Player, type Table, type Thing, begin, expect, test, whoseTurn } from "./table";

/** A table where the first piece out doesn't take long, and nobody runs out of time. */
async function sitDown(table: Table, options: { phone?: boolean } = {}) {
  const players = await table.sitDown("Ludo", 2, { ...options, start: false });
  const page = players[0]!.page;
  await page.getByLabel("A piece comes out on").selectOption({ label: "1 or 6" });
  await page.getByLabel("Seconds to act").selectOption({ label: "none" });
  await begin(players[0]!);
  return players;
}

const seatOf = async (p: Player) => (await p.probe()).viewer!;
const die = async (p: Player) => (await p.things()).find((t) => t.proto === "die")!;
const pieces = async (p: Player): Promise<Thing[]> => {
  const seat = await seatOf(p);
  return (await p.things()).filter((t) => t.proto === `${seat}-piece`);
};
const onBoard = (t: Thing) => "zone" in t.location && t.location.zone === "board";

/** Has whoever's turn it is roll, with `throwIt`, until they have a choice of piece to move. */
async function untilAChoice(players: readonly Player[], throwIt: (p: Player) => Promise<void>): Promise<Player> {
  // Long enough that only a very unlucky pair would still be waiting for a 1 or a 6.
  const until = Date.now() + 120_000;
  while (Date.now() < until) {
    const p = await whoseTurn(players);
    const status = p.status;
    if (/move a piece/.test((await status.textContent()) ?? "")) {
      // All in the yard is no choice: that's played for them.
      if ((await pieces(p)).some(onBoard)) {
        await p.page.waitForTimeout(900);
        if ((await p.myTurn()) && /move a piece/.test((await status.textContent()) ?? "")) return p;
      }
    } else if (/roll the die|Roll again/.test((await status.textContent()) ?? "")) await throwIt(p);
    await p.page.waitForTimeout(250);
  }
  throw new Error("nobody ever had a choice");
}

test("Ludo: a click throws the die, and one more moves a lit piece", async ({ table }) => {
  test.slow();
  const players = await sitDown(table);
  const mover = await untilAChoice(players, async (p) => {
    // The die is in the tray of whoever's turn it is.
    const d = await die(p);
    expect("zone" in d.location && d.location.zone).toBe(`${await seatOf(p)}-tray`);
    await p.settle();
    await p.page.mouse.click(...(await p.pointAt(d.id)));
    await expect(p.status).not.toHaveText(/roll the die|Roll again/i);
  });
  await mover.settle();
  for (const piece of await pieces(mover)) {
    // Under the mouse, one that can move shows where it would go.
    await mover.page.mouse.move(...(await mover.pointAt(piece.id)));
    await mover.page.waitForTimeout(400);
    const markers = await mover.markers();
    if (!markers.length) continue;
    expect(markers).toHaveLength(1);
    const to = markers[0]!.location;
    await mover.page.mouse.click(...(await mover.pointAt(piece.id)));
    for (const p of players) {
      await expect.poll(async () => (await p.things()).filter((t) => t.proto === piece.proto && JSON.stringify(t.location) === JSON.stringify(to)).length).toBeGreaterThan(0);
    }
    await expect.poll(() => mover.markers()).toEqual([]);
    return;
  }
  throw new Error("none of the pieces could move");
});

test("Ludo on a phone: the whole board fits, and a tap moves a piece", async ({ table }) => {
  test.slow();
  const players = await sitDown(table, { phone: true });
  const phone = players[0]!;
  // The corners of the board are on the screen.
  for (const [col, row] of [[0, 6], [14, 6], [0, 8], [14, 8]] as const) {
    const [x] = await phone.spotAt({ zone: "board", cell: { col, row } });
    expect(x).toBeGreaterThan(0);
    expect(x).toBeLessThan(390);
  }
  const mover = await untilAChoice(players, (p) => p.button("Roll").tap());
  await mover.settle();
  const where = async () => JSON.stringify((await pieces(mover)).map((t) => t.location));
  const before = await where();
  for (const piece of await pieces(mover)) {
    await mover.page.touchscreen.tap(...(await mover.pointAt(piece.id)));
    await mover.page.waitForTimeout(500);
    if ((await where()) !== before) return;
  }
  throw new Error("none of the pieces could move");
});
