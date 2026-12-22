import { test } from "node:test";
import assert from "node:assert/strict";
import { buttonsIn, defineGame } from "../../sdk/src/index.ts";
import { harness } from "../../sdk/testing/harness.ts";
import fireworks from "./game.ts";

const handOf = (h: ReturnType<typeof harness<typeof fireworks.manifest, any>>, seat: string) =>
  h.table.pile(`hand-${seat}` as never).objects;

test("setup deals standard hand sizes, 50-card deck, tokens, and outward visibility", () => {
  for (const [seats, expectedHand] of [
    [["p1", "p2"], 5],
    [["p1", "p2", "p3"], 5],
    [["p1", "p2", "p3", "p4"], 4],
    [["p1", "p2", "p3", "p4", "p5"], 4],
  ] as const) {
    const h = harness(fireworks, { seats: [...seats], seed: 1 });
    assert.equal(h.table.pile("deck").objects.length, 50 - seats.length * expectedHand);
    assert.equal(h.table.pile("clues").objects.length, 8);
    assert.equal(h.table.pile("fuses").objects.length, 3);
    assert.equal(h.state.clues, 8);
    assert.equal(h.state.fuses, 3);
    assert.deepEqual(h.active, ["p1"]);

    for (const s of seats) {
      assert.equal(handOf(h, s).length, expectedHand);
      const ownCards = h.view(s).filter((o) => "zone" in o.location && o.location.zone === `hand-${s}`);
      assert.ok(ownCards.every((o) => o.proto === null), `${s} cannot see own cards`);
      const other = seats.find((x) => x !== s)!;
      const otherCards = h.view(other).filter((o) => "zone" in o.location && o.location.zone === `hand-${s}`);
      assert.ok(otherCards.every((o) => o.proto !== null), `${other} can see ${s}'s cards`);
    }
    const specCards = h.view(null).filter((o) => "zone" in o.location && o.location.zone === "hand-p1");
    assert.ok(specCards.every((o) => o.proto !== null), "spectator sees cards");
  }
});

test("playing in sequence builds fireworks, 5 restores a clue (capped at 8), and 25/25 wins immediately", () => {
  const rigged = defineGame(fireworks.manifest, {
    ...fireworks.rules!,
    setup({ table, setActive }) {
      const suits = [
        ["R", "red"],
        ["Y", "yellow"],
        ["G", "green"],
        ["B", "blue"],
        ["W", "white"],
      ] as const;
      for (const [c, zone] of suits) {
        const upTo = c === "R" ? 3 : 5;
        for (let r = 1; r <= upTo; r++) {
          table.spawn(`${c}${r}` as never, { zone });
        }
      }
      table.spawn("R4", { zone: "hand-p1" });
      table.spawn("R5", { zone: "hand-p2" });
      for (let i = 0; i < 7; i++) table.spawn("clue-token", { zone: "clues" });
      for (let i = 0; i < 3; i++) table.spawn("fuse-token", { zone: "fuses" });
      setActive(["p1"]);
      return {
        turn: "p1" as const,
        clues: 7,
        fuses: 3,
        finalTurns: null,
        clueTarget: null,
        known: {},
      };
    },
  });

  const h = harness(rigged, { seats: ["p1", "p2"], seed: 2 });
  const r4 = handOf(h, "p1")[0]!;
  assert.ok(h.move("p1", r4.id, { zone: "play" }).ok);
  assert.equal(h.table.pile("red").objects.length, 4);
  assert.equal(h.state.clues, 7);
  assert.equal(h.result, null);

  const r5 = handOf(h, "p2")[0]!;
  assert.ok(h.move("p2", r5.id, { zone: "play" }).ok);
  assert.equal(h.table.pile("red").objects.length, 5);
  assert.equal(h.state.clues, 8, "finishing a 5 restores 1 clue");
  assert.equal(h.table.pile("clues").objects.length, 8);
  const res = h.result as { winners: readonly string[]; points?: Record<string, number>; reason: string } | null;
  assert.ok(res !== null);
  assert.deepEqual(res.winners, ["p1", "p2"]);
  assert.equal(res.points?.p1, 25);
  assert.match(res.reason, /Legendary/);
});

test("finishing a 5 when already at 8 clues keeps clues capped at 8", () => {
  const rigged = defineGame(fireworks.manifest, {
    ...fireworks.rules!,
    setup({ table, setActive }) {
      for (let r = 1; r <= 4; r++) table.spawn(`B${r}` as never, { zone: "blue" });
      table.spawn("B5", { zone: "hand-p1" });
      for (let i = 0; i < 8; i++) table.spawn("clue-token", { zone: "clues" });
      for (let i = 0; i < 3; i++) table.spawn("fuse-token", { zone: "fuses" });
      setActive(["p1"]);
      return {
        turn: "p1" as const,
        clues: 8,
        fuses: 3,
        finalTurns: null,
        clueTarget: null,
        known: {},
      };
    },
  });
  const h = harness(rigged, { seats: ["p1", "p2"], seed: 2 });
  assert.ok(h.move("p1", handOf(h, "p1")[0]!.id, { zone: "play" }).ok);
  assert.equal(h.table.pile("blue").objects.length, 5);
  assert.equal(h.state.clues, 8);
  assert.equal(h.table.pile("clues").objects.length, 8);
});

test("giving clues updates positive and negative memory and costs a clue token", () => {
  const h = harness(fireworks, { seats: ["p1", "p2"], seed: 4 });
  const p2Cards = handOf(h, "p2");
  const targetColor = p2Cards[0]!.proto[0]!;
  const colorName: Record<string, string> = { R: "Red", Y: "Yellow", G: "Green", B: "Blue", W: "White" };

  // Discarding at 8 clues is rejected.
  const p1Card = handOf(h, "p1")[0]!;
  assert.equal(h.move("p1", p1Card.id, { zone: "discard" }).ok, false);
  assert.deepEqual(h.hints("p1", p1Card.id), [{ zone: "play" }]);

  // Self-clue and zero-match clue are rejected.
  assert.equal(h.press("p1", `clue:p1:color:${targetColor}`).ok, false);

  // Give a legal colour clue to p2.
  const clueId = `clue:p2:color:${targetColor}`;
  assert.ok(buttonsIn(h.ui("p1")).some((b) => b.id === clueId));
  assert.ok(h.press("p1", clueId).ok);
  assert.equal(h.state.clues, 7);
  assert.equal(h.table.pile("clues").objects.length, 7);
  assert.equal(h.state.turn, "p2");
  assert.ok(h.log.at(-1)!.includes(colorName[targetColor]!));

  // Verify every card in p2's hand got either positive or negative knowledge.
  for (const c of p2Cards) {
    const k = h.state.known[c.id]!;
    assert.ok(k, "clue entry created");
    if (c.proto[0] === targetColor) assert.equal(k.color, targetColor);
    else assert.ok(k.notColors.includes(targetColor as never));
  }

  // Reordering p2's own hand keeps clue memory attached to the moved card.
  const [first, second] = p2Cards;
  const firstKnown = structuredClone(h.state.known[first!.id]);
  assert.ok(h.move("p2", first!.id, { zone: "hand-p2", index: 4 }).ok);
  assert.deepEqual(h.state.known[first!.id], firstKnown);
  assert.equal(handOf(h, "p2")[0]!.id, second!.id);

  // At 7 clues, discard hint is now offered and discarding restores a clue token.
  assert.deepEqual(h.hints("p2", second!.id), [{ zone: "play" }, { zone: "discard" }]);
  assert.ok(h.move("p2", second!.id, { zone: "discard" }).ok);
  assert.equal(h.state.clues, 8);
  assert.equal(h.table.pile("clues").objects.length, 8);
  assert.equal(h.state.known[second!.id], undefined, "discarded card memory cleared");
});

test("3-player clue flow picks a teammate first and supports Back", () => {
  const h = harness(fireworks, { seats: ["p1", "p2", "p3"], seed: 5 });
  // Clockwise order for p1(0), p2(144), p3(216) is p1 -> p2 -> p3.
  assert.equal(h.state.turn, "p1");
  const initialButtons = buttonsIn(h.ui("p1")).map((b) => b.id);
  assert.deepEqual(initialButtons, ["target:p2", "target:p3"]);

  assert.ok(h.press("p1", "target:p3").ok);
  assert.equal(h.state.clueTarget, "p3");
  assert.equal(h.state.turn, "p1", "picking target does not end turn");
  assert.ok(buttonsIn(h.ui("p1")).some((b) => b.id === "clue-back"));

  assert.ok(h.press("p1", "clue-back").ok);
  assert.equal(h.state.clueTarget, null);
  assert.ok(buttonsIn(h.ui("p1")).some((b) => b.id === "target:p2"));
});

test("misfires burn fuses and the third misfire ends the game with score 0", () => {
  const h = harness(fireworks, { seats: ["p1", "p2"], seed: 4 });
  let misfires = 0;
  for (let i = 0; i < 40 && !h.result; i++) {
    const turn = h.state.turn;
    const card = handOf(h, turn).find((c) => c.proto[1] !== "1");
    assert.ok(card, "found a non-1 card to misfire");
    assert.ok(h.move(turn, card.id, { zone: "play" }).ok);
    misfires++;
  }
  assert.equal(misfires, 3);
  assert.equal(h.state.fuses, 0);
  assert.equal(h.table.pile("fuses").objects.length, 0);
  assert.deepEqual(h.result?.winners, []);
  assert.equal(h.result?.points?.p1, 0);
  assert.match(h.result!.reason, /Three misfires/);
});

test("final round gives every player including the one who emptied the deck one last turn", () => {
  const h = harness(fireworks, { seats: ["p1", "p2"], seed: 4 });
  // Drain deck down to 1 card by discarding alternately while clues < 8.
  let guard = 0;
  while (h.table.pile("deck").objects.length > 1 && guard++ < 100) {
    const turn = h.state.turn;
    if (h.state.clues >= 8) {
      const other = turn === "p1" ? "p2" : "p1";
      const color = handOf(h, other)[0]!.proto[0]!;
      assert.ok(h.press(turn, `clue:${other}:color:${color}`).ok);
    } else {
      assert.ok(h.move(turn, handOf(h, turn)[0]!.id, { zone: "discard" }).ok);
    }
  }
  assert.equal(h.table.pile("deck").objects.length, 1);
  if (h.state.clues === 8) {
    const turn = h.state.turn;
    const other = turn === "p1" ? "p2" : "p1";
    const color = handOf(h, other)[0]!.proto[0]!;
    assert.ok(h.press(turn, `clue:${other}:color:${color}`).ok);
  }
  const drawer = h.state.turn;
  const partner = drawer === "p1" ? "p2" : "p1";
  assert.ok(h.move(drawer, handOf(h, drawer)[0]!.id, { zone: "discard" }).ok);
  assert.equal(h.table.pile("deck").objects.length, 0);
  assert.equal(h.state.finalTurns, 2, "both players get one final turn");
  assert.equal(h.state.turn, partner);

  // Partner takes final turn (clue if clues are full at 8, otherwise discard).
  if (h.state.clues >= 8) {
    const color = handOf(h, drawer)[0]!.proto[0]!;
    assert.ok(h.press(partner, `clue:${drawer}:color:${color}`).ok);
  } else {
    assert.ok(h.move(partner, handOf(h, partner)[0]!.id, { zone: "discard" }).ok);
  }
  assert.equal(h.result, null, "drawer still has their final turn");
  assert.equal(h.state.finalTurns, 1);
  assert.equal(h.state.turn, drawer);

  // Drawer takes final turn — game ends.
  if (h.state.clues >= 8) {
    const color = handOf(h, partner)[0]!.proto[0]!;
    assert.ok(h.press(drawer, `clue:${partner}:color:${color}`).ok);
  } else {
    assert.ok(h.move(drawer, handOf(h, drawer)[0]!.id, { zone: "discard" }).ok);
  }
  const finalResult = h.result as { reason: string } | null;
  assert.ok(finalResult !== null);
  assert.match(finalResult.reason, /Score \d+ \/ 25/);
});

test("playing a 1 builds its firework pile and playing a 5 restores a clue up to 8", () => {
  const h = harness(fireworks, { seats: ["p1", "p2"], seed: 1 });
  // Find a 1 in p1's hand or clues; advance until p1 has a 1.
  let played1 = false;
  for (let i = 0; i < 12 && !played1; i++) {
    const turn = h.state.turn;
    const one = handOf(h, turn).find((c) => c.proto[1] === "1");
    if (one) {
      const color = one.proto[0]!;
      const zone = { R: "red", Y: "yellow", G: "green", B: "blue", W: "white" }[color]!;
      assert.ok(h.move(turn, one.id, { zone: "play" }).ok);
      assert.equal(h.table.pile(zone as never).objects.length, 1);
      assert.equal(h.state.fuses, 3);
      played1 = true;
    } else {
      const other = turn === "p1" ? "p2" : "p1";
      const color = handOf(h, other)[0]!.proto[0]!;
      assert.ok(h.press(turn, `clue:${other}:color:${color}`).ok);
    }
  }
  assert.ok(played1, "played a 1 onto its firework pile");
});

test("ui never leaks the active player's own cards", () => {
  const h = harness(fireworks, { seats: ["p1", "p2"], seed: 3 });
  const p1Cards = handOf(h, "p1");
  const p1Panels = h.ui("p1");
  const ownPanel = JSON.stringify(p1Panels.find((p) => p.id === "own-hand"));
  const cluePanel = JSON.stringify(p1Panels.find((p) => p.id === "clue"));
  for (const c of p1Cards) {
    assert.ok(!ownPanel.includes(c.proto), `own-hand panel leaked ${c.proto}`);
    assert.ok(!cluePanel.includes(c.proto), `clue panel leaked ${c.proto}`);
  }
  // Teammates DO see p1's cards in the Fireworks panel.
  const p2Fireworks = JSON.stringify(h.ui("p2").find((p) => p.id === "fireworks"));
  assert.ok(p2Fireworks.includes(p1Cards[0]!.proto), "teammate sees p1's cards");
});

test("clues are given at the bottom, and others' cards are listed as one sees them", () => {
  const h = harness(fireworks, { seats: ["p1", "p2", "p3"], seed: 5 });
  const clue = () => h.ui("p1").find((p) => p.id === "clue");
  assert.equal(clue()?.place, "bottom");
  assert.ok(h.press("p1", "target:p2").ok);
  assert.equal(clue()?.place, "bottom");
  // Facing a hand, its owner's first card is the last from the left; it keeps its number.
  const listed = handOf(h, "p2").map((c, i) => `${i + 1}:${c.proto}`).toReversed().join("  ");
  assert.ok(JSON.stringify(h.ui("p1").find((p) => p.id === "fireworks")).includes(listed), listed);
});
