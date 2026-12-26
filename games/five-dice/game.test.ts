import { test } from "node:test";
import assert from "node:assert/strict";
import { buttonsIn } from "../../sdk/src/index.ts";
import { harness } from "../../sdk/testing/harness.ts";
import game from "./game.ts";

type Game = ReturnType<typeof harness<typeof game.manifest, any>>;

const values = (h: Game) =>
  h.table.objects({ proto: "die" }).map((d) => d.value).sort();

const buttons = (h: Game, seat: "p1" | "p2") =>
  Object.fromEntries(
    h.ui(seat).flatMap((p) => p.body).flatMap((n) => (n.kind === "table" ? n.rows.flat() : [n]))
      .flatMap((n) => (typeof n === "object" && n.kind === "button" ? [[n.id, n.label]] : [])),
  );

/** The dice in the tray, or in the slots, by column. */
const standing = (h: Game, zone: "row" | "kept") =>
  h.table.objects({ zone }).flatMap((d) => ("cell" in d.location ? [{ id: d.id, col: d.location.cell.col, value: d.value }] : [])).sort((a, b) => a.col - b.col);

/** Clicks a box, and again to score. */
function score(h: Game, seat: "p1" | "p2", box: string) {
  assert.ok(h.press(seat, `pick:${box}`).ok, `${box} can be chosen`);
  return h.press(seat, `score:${box}`);
}

test("a turn: roll, keep, roll again, score", () => {
  const h = harness(game, { seats: ["p1", "p2"] });
  const first = standing(h, "row")[0]!;
  assert.equal(h.status("p1"), "Roll the dice");
  assert.deepEqual(h.hints("p1", first.id), [], "nowhere to go yet, so a click throws them");
  assert.equal(h.move("p1", first.id, { zone: "kept", cell: { col: 0, row: 0 } }).ok, false, "no keeping before the first roll");
  assert.equal(h.press("p2", "roll").ok, false, "not p2's turn");

  h.rig(2, 1, 3, 1, 1);
  assert.ok(h.press("p1", "roll").ok);
  assert.deepEqual(standing(h, "row").map((d) => d.value), [1, 1, 1, 2, 3], "lined up, lowest first");
  assert.equal(h.state.rolls, 1);
  assert.equal(h.status("p1"), "Keep dice, or pick a box");

  // Each has one place to go: the slot above it, and back.
  for (const { id, col } of standing(h, "row").slice(0, 3)) {
    const slot = { zone: "kept", cell: { col, row: 0 } } as const;
    assert.deepEqual(h.hints("p1", id), [slot]);
    assert.equal(h.move("p1", id, { zone: "kept", cell: { col: (col + 1) % 5, row: 0 } }).ok, false, "not into another's");
    assert.ok(h.move("p1", id, slot).ok);
    assert.deepEqual(h.hints("p1", id), [{ zone: "row", cell: { col, row: 0 } }]);
  }
  h.rig(1, 1);
  assert.ok(h.press("p1", "roll").ok);
  assert.deepEqual(values(h), [1, 1, 1, 1, 1], "only the tray dice were re-rolled");
  assert.deepEqual(standing(h, "row").map((d) => d.col), [3, 4], "in the columns that were free");

  assert.equal(buttons(h, "p1")["pick:fiveKind"], "50");
  assert.equal(buttons(h, "p2")["pick:fiveKind"], undefined, "p2 sees no score buttons");
  assert.ok(h.press("p1", "pick:fiveKind").ok);
  assert.equal(h.status("p1"), "All five alike", "what the box takes");
  assert.equal(h.state.sheets["p1"]!.fiveKind, undefined, "not scored yet");
  assert.ok(h.press("p1", "score:fiveKind").ok);
  assert.equal(h.state.sheets["p1"]!.fiveKind, 50);
  assert.equal(h.state.turn, "p2");
  assert.equal(standing(h, "row").length, 5, "kept dice go back to the tray");
  assert.deepEqual(h.log.at(-1), "Player 1 scored 50 in Five of a kind");
});

test("another box can be chosen instead, and rolling again forgets it", () => {
  const h = harness(game, { seats: ["p1"] });
  h.press("p1", "roll");
  h.press("p1", "pick:chance");
  assert.ok(h.press("p1", "pick:ones").ok);
  assert.equal(h.press("p1", "score:chance").ok, false, "only the one that's chosen");
  h.press("p1", "roll");
  assert.equal(h.state.picked, null);
  assert.equal(h.press("p1", "score:ones").ok, false);
});

test("the sheet: whose column, their total, and what each box is worth now", () => {
  const h = harness(game, { seats: ["p1", "p2"] });
  h.edit((s) => (s.sheets["p2"] = { ones: 3, fiveKind: 50 }) && (s.bonuses["p2"] = 1));
  h.rig(4, 4, 4, 2, 2);
  h.press("p1", "roll");
  const sheet = h.ui("p1").find((p) => p.pinned)!;
  const tables = sheet.body.flatMap((n) => (n.kind === "table" ? [n] : []));
  for (const t of tables) assert.deepEqual(t.head!.slice(1), [{ kind: "player", seat: "p1", note: 0 }, { kind: "player", seat: "p2", note: 153 }]);
  const cells = tables.flatMap((t) => t.rows);
  assert.equal(cells.length, 14, "thirteen boxes and the bonus");
  assert.equal(cells[12]![2], 150, "with the hundred on top");
  // Three fours and a full house stand out; two twos and what's only the sum of the dice don't.
  const stand = cells.flatMap((r) => r).flatMap((c) => (typeof c === "object" && c.kind === "button" && c.primary ? [c.id] : []));
  assert.deepEqual(stand, ["pick:fours", "pick:threeKind", "pick:fullHouse"]);
});

test("three rolls at most, and the engine refuses buttons that aren't shown", () => {
  const h = harness(game, { seats: ["p1"] });
  for (let i = 0; i < 3; i++) assert.ok(h.press("p1", "roll").ok);
  assert.equal(buttonsIn(h.ui("p1")).find((b) => b.id === "roll"), undefined);
  assert.equal(h.status("p1"), "Pick a box to score");
  assert.match((h.press("p1", "roll") as { reason: string }).reason, /no "roll" button/);
  assert.equal(h.press("p1", "score:nonsense").ok, false);
});

test("while the dice are in the air, nothing can touch them", () => {
  const h = harness(game, { seats: ["p1"], dice: "manual" });
  const die = standing(h, "row")[0]!.id;
  assert.ok(h.press("p1", "roll").ok);
  assert.equal(h.status("p1"), "Rolling…");
  assert.match((h.move("p1", die, { zone: "kept", cell: { col: 0, row: 0 } }) as { reason: string }).reason, /still rolling/);
  assert.equal(buttons(h, "p1")["pick:chance"], undefined, "nothing to score yet");
  h.rig(1, 2, 3, 4, 5);
  h.settle();
  assert.equal(buttons(h, "p1")["pick:largeStraight"], "40");
  assert.deepEqual(h.log, ["Player 1 rolled 1 2 3 4 5"]);
});

test("the active seat follows the turn", () => {
  const h = harness(game, { seats: ["p1", "p2"] });
  assert.deepEqual(h.active, ["p1"]);
  h.press("p1", "roll");
  score(h, "p1", "chance");
  assert.deepEqual(h.active, ["p2"]);
});

test("scoring options show their points", () => {
  const h = harness(game, { seats: ["p1"] });
  h.rig(2, 2, 3, 3, 3);
  h.press("p1", "roll");
  const b = buttons(h, "p1");
  assert.equal(b["pick:fullHouse"], "25");
  assert.equal(b["pick:threeKind"], "13");
  assert.equal(b["pick:threes"], "9");
  assert.equal(b["pick:smallStraight"], "0");
});

test("throwing the dice by hand counts as a roll, but only with the tray's dice", () => {
  const h = harness(game, { seats: ["p1"] });
  const tray = standing(h, "row").map((d) => d.id);
  assert.equal(h.act({ kind: "roll", seat: "p1", dice: tray.slice(0, 2) }).ok, false);
  h.rig(6, 6, 6, 6, 5);
  assert.ok(h.act({ kind: "roll", seat: "p1", dice: tray }).ok);
  assert.equal(h.state.rolls, 1);
  assert.equal(h.status("p1"), "Keep dice, or pick a box", "settled after the throw");
  assert.deepEqual(values(h), [5, 6, 6, 6, 6]);
});

test("extra five-of-a-kinds: bonus and joker rules", () => {
  const h = harness(game, { seats: ["p1"] });
  h.edit((s) => (s.sheets["p1"] = { fiveKind: 50, fours: 12 }));
  h.rig(4, 4, 4, 4, 4);
  h.press("p1", "roll");
  const b = buttons(h, "p1");
  assert.equal(b["pick:fullHouse"], "25", "joker full house");
  assert.equal(b["pick:largeStraight"], "40", "joker straight");
  assert.equal(b["pick:sixes"], undefined, "upper boxes closed while lower ones are open");
  assert.ok(score(h, "p1", "largeStraight").ok);
  assert.equal(h.state.bonuses["p1"], 1);
});

test("five of a kind must go in its own upper box when that's open", () => {
  const h = harness(game, { seats: ["p1"] });
  h.edit((s) => (s.sheets["p1"] = { fiveKind: 0 }));
  h.rig(3, 3, 3, 3, 3);
  h.press("p1", "roll");
  assert.deepEqual(Object.keys(buttons(h, "p1")).filter((k) => k.startsWith("pick:")), ["pick:threes"]);
  assert.ok(score(h, "p1", "threes").ok);
  assert.equal(h.state.bonuses["p1"], 0, "no bonus without a 50 in the box");
});

test("the game ends after the last round", () => {
  const h = harness(game, { seats: ["p1", "p2"] });
  const full = { ones: 3, twos: 6, threes: 9, fours: 12, fives: 15, sixes: 18, threeKind: 20, fourKind: 0, fullHouse: 25, smallStraight: 30, largeStraight: 0, fiveKind: 0 };
  h.edit((s) => {
    s.round = 13;
    s.sheets = { p1: { ...full }, p2: { ...full } };
  });
  h.rig(6, 6, 6, 6, 5);
  h.press("p1", "roll");
  score(h, "p1", "chance");
  assert.equal(h.result, null);
  h.rig(1, 1, 1, 1, 2);
  h.press("p2", "roll");
  score(h, "p2", "chance");
  // 63 upper earns the bonus: 63 + 35 + 75 + 29 = 202 for p1
  assert.deepEqual(h.result, { winners: ["p1"], reason: "202 points", points: { p1: 202, p2: 179 } });
  assert.equal(h.status("p2"), "Player 1 wins with 202 points");
  assert.equal(h.press("p1", "roll").ok, false);
});
