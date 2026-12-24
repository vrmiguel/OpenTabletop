import { test } from "node:test";
import assert from "node:assert/strict";
import { buttonsIn, defineGame } from "../../sdk/src/index.ts";
import { harness, seededRandom } from "../../sdk/testing/harness.ts";
import arcana from "./game.ts";

type Seat = "p1" | "p2" | "p3" | "p4";
const handOf = (h: ReturnType<typeof harness<typeof arcana.manifest, any>>, seat: Seat) =>
  h.table.pile(`hand-${seat}`).objects;

function rigged(
  setupFn: NonNullable<typeof arcana.rules>["setup"],
  opts: { seats?: Seat[]; stacking?: "off" | "on"; seed?: number } = {},
) {
  const game = defineGame(arcana.manifest, { ...arcana.rules!, setup: setupFn });
  return harness(game, {
    seats: opts.seats ?? ["p1", "p2"],
    options: { stacking: opts.stacking ?? "off" },
    seed: opts.seed ?? 1,
  });
}

const baseState = (turn: Seat = "p1") => ({
  turn,
  direction: 1 as const,
  suit: null,
  choosing: false,
  choosingDraw: 0,
  pendingDraw: 0,
  drawnCard: null,
  called: null,
  vulnerable: null,
  announced: [],
});

test("setup builds a 108-card deck, deals 7 each, starts on a number card, keeps hands private", () => {
  for (const seats of [["p1", "p2"], ["p1", "p2", "p3"], ["p1", "p2", "p3", "p4"]] as Seat[][]) {
    const h = harness(arcana, { seats, seed: 3 });
    assert.equal(h.table.objects().length, 108);
    assert.equal(h.table.pile("discard").objects.length, 1);
    const starter = h.table.pile("discard").top()!.proto;
    assert.match(starter, /^[WCSP]_[0-9]$/, "starter is a number card");
    for (const s of seats) {
      assert.equal(handOf(h, s).length, 7);
      const other = seats.find((x) => x !== s)!;
      const hidden = h.view(other).filter((o) => "zone" in o.location && o.location.zone === `hand-${s}`);
      assert.ok(hidden.every((o) => o.proto === null), `${other} cannot see ${s}'s hand`);
    }
    assert.equal(h.table.pile("stock").objects.length, 108 - seats.length * 7 - 1);
  }
});

test("suit/rank matching, Skip (The Hermit), Reverse (Wheel of Fortune), and Draw Two (The Tower)", () => {
  // 2 players: Reverse skips opponent just like Skip.
  const h2 = rigged(({ table, setActive }) => {
    table.spawn("W_5", { zone: "discard" });
    table.spawn("W_SKIP", { zone: "hand-p1" });
    table.spawn("W_REV", { zone: "hand-p1" });
    table.spawn("W_D2", { zone: "hand-p1" });
    table.spawn("C_1", { zone: "hand-p1" });
    table.spawn("S_2", { zone: "hand-p2" });
    table.spawn("P_3", { zone: "stock" });
    table.spawn("P_4", { zone: "stock" });
    setActive(["p1"]);
    return baseState("p1");
  });
  // Incompatible card rejected.
  const c1 = handOf(h2, "p1").find((c) => c.proto === "C_1")!;
  assert.equal(h2.move("p1", c1.id, { zone: "discard" }).ok, false);
  // Skip keeps turn on p1.
  const skip = handOf(h2, "p1").find((c) => c.proto === "W_SKIP")!;
  assert.ok(h2.move("p1", skip.id, { zone: "discard" }).ok);
  assert.equal(h2.state.turn, "p1");
  // Reverse in 2p flips direction and keeps turn on p1.
  const rev = handOf(h2, "p1").find((c) => c.proto === "W_REV")!;
  assert.ok(h2.move("p1", rev.id, { zone: "discard" }).ok);
  assert.equal(h2.state.direction, -1);
  assert.equal(h2.state.turn, "p1");
  // Draw Two gives p2 2 cards and skips p2.
  const d2 = handOf(h2, "p1").find((c) => c.proto === "W_D2")!;
  assert.ok(h2.move("p1", d2.id, { zone: "discard" }).ok);
  assert.equal(handOf(h2, "p2").length, 3);
  assert.equal(h2.state.turn, "p1");
  assert.equal(h2.state.vulnerable, "p1", "p1 forgot to call Arcana at 1 card");

  // 3 players: clockwise order is p1(0) -> p3(90) -> p2(180); Reverse flips to p1 -> p2 -> p3.
  const h3 = rigged(
    ({ table, setActive }) => {
      table.spawn("C_4", { zone: "discard" });
      table.spawn("C_REV", { zone: "hand-p1" });
      table.spawn("S_1", { zone: "hand-p1" });
      table.spawn("S_2", { zone: "hand-p2" });
      table.spawn("S_3", { zone: "hand-p3" });
      setActive(["p1"]);
      return baseState("p1");
    },
    { seats: ["p1", "p2", "p3"] },
  );
  assert.ok(h3.move("p1", handOf(h3, "p1")[0]!.id, { zone: "discard" }).ok);
  assert.equal(h3.state.direction, -1);
  assert.equal(h3.state.turn, "p2");
});

test("The Fool (Wild) and Death (+4) open the suit modal and apply effects", () => {
  const h = rigged(({ table, setActive }) => {
    table.spawn("W_3", { zone: "discard" });
    table.spawn("WILD", { zone: "hand-p1" });
    table.spawn("P_1", { zone: "hand-p1" });
    table.spawn("W4", { zone: "hand-p2" });
    table.spawn("C_2", { zone: "hand-p2" });
    for (let i = 0; i < 4; i++) table.spawn("S_5", { zone: "stock" });
    setActive(["p1"]);
    return baseState("p1");
  });
  const wild = handOf(h, "p1").find((c) => c.proto === "WILD")!;
  assert.ok(h.move("p1", wild.id, { zone: "discard" }).ok);
  assert.equal(h.state.choosing, true);
  assert.ok(buttonsIn(h.ui("p1")).some((b) => b.id === "suit:C"));
  assert.ok(h.press("p1", "suit:C").ok);
  assert.equal(h.state.suit, "C");
  assert.equal(h.state.turn, "p2");

  const w4 = handOf(h, "p2").find((c) => c.proto === "W4")!;
  assert.ok(h.move("p2", w4.id, { zone: "discard" }).ok);
  assert.equal(h.state.choosingDraw, 4);
  assert.ok(h.press("p2", "suit:P").ok);
  assert.equal(handOf(h, "p1").length, 5, "p1 drew 4 cards");
  assert.equal(h.state.turn, "p2", "p1 was skipped");
  assert.equal(h.state.suit, "P");
});

test("draw one: unplayable draw passes turn; playable draw allows playing it or keeping", () => {
  const h = rigged(({ table, setActive }) => {
    table.spawn("W_5", { zone: "discard" });
    table.spawn("C_1", { zone: "hand-p1" });
    table.spawn("S_2", { zone: "hand-p2" });
    // Stack bottom-to-top: top is C_9 (unplayable for p1), below is S_2? Put W_2 for p2.
    table.spawn("W_2", { zone: "stock" });
    table.spawn("C_9", { zone: "stock" });
    setActive(["p1"]);
    return baseState("p1");
  });
  const top1 = h.table.pile("stock").top()!;
  assert.equal(top1.proto, "C_9");
  assert.ok(h.move("p1", top1.id, { zone: "hand-p1" }).ok);
  assert.equal(h.state.drawnCard, null);
  assert.equal(h.state.turn, "p2", "unplayable draw ends turn");

  // p2 draws W_2 (matches W_5): keeps turn, can only play W_2 or click Keep & pass.
  const top2 = h.table.pile("stock").top()!;
  assert.equal(top2.proto, "W_2");
  assert.ok(h.move("p2", top2.id, { zone: "hand-p2" }).ok);
  assert.equal(h.state.drawnCard, top2.id);
  assert.equal(h.state.turn, "p2");
  const otherCard = handOf(h, "p2").find((c) => c.id !== top2.id)!;
  assert.equal(h.move("p2", otherCard.id, { zone: "discard" }).ok, false);
  assert.deepEqual(h.hints("p2", otherCard.id), []);
  assert.deepEqual(h.hints("p2", top2.id), [{ zone: "discard" }]);
  assert.ok(h.press("p2", "keep").ok);
  assert.equal(h.state.drawnCard, null);
  assert.equal(h.state.turn, "p1");
});

test("you may draw instead of playing, which ends your turn unless the card drawn can be played", () => {
  const h = rigged(({ table, setActive }) => {
    table.spawn("W_5", { zone: "discard" });
    // Each could play: p1 a wild, p2 the same suit.
    for (const card of ["W4", "C_1", "S_2"] as const) table.spawn(card, { zone: "hand-p1" });
    for (const card of ["W_1", "C_3"] as const) table.spawn(card, { zone: "hand-p2" });
    for (const card of ["S_9", "W_2", "C_9"] as const) table.spawn(card, { zone: "stock" });
    setActive(["p1"]);
    return baseState("p1");
  });
  const draw = (seat: Seat) => {
    const top = h.table.pile("stock").top()!;
    assert.deepEqual(h.hints(seat, top.id), [{ zone: `hand-${seat}` }]);
    assert.ok(h.move(seat, top.id, { zone: `hand-${seat}` }).ok);
    return top.id;
  };
  assert.equal(h.status("p1"), "Your turn: play a card or draw");
  draw("p1");
  assert.equal(handOf(h, "p1").length, 4, "they keep the wild and what they drew");
  assert.equal(h.state.turn, "p2");

  // A card that can be played: that one or none, and never a second draw.
  const drawn = draw("p2");
  assert.equal(h.state.turn, "p2");
  const other = handOf(h, "p2").find((c) => c.proto === "W_1")!;
  assert.equal(h.move("p2", other.id, { zone: "discard" }).ok, false);
  const next = h.table.pile("stock").top()!;
  assert.deepEqual(h.hints("p2", next.id), []);
  assert.equal(h.move("p2", next.id, { zone: "hand-p2" }).ok, false);
  assert.ok(h.move("p2", drawn, { zone: "discard" }).ok);
  assert.equal(h.state.turn, "p1");
});

test("an empty stock is filled again as soon as a card is played", () => {
  const h = rigged(({ table, setActive }) => {
    table.spawn("W_5", { zone: "discard" });
    for (const card of ["W_1", "C_2", "C_3"] as const) table.spawn(card, { zone: "hand-p1" });
    for (const card of ["P_7", "S_8"] as const) table.spawn(card, { zone: "hand-p2" });
    setActive(["p1"]);
    return baseState("p1");
  });
  assert.equal(h.status("p1"), "Your turn: play a card", "there's nothing to draw");
  assert.ok(h.move("p1", handOf(h, "p1").find((c) => c.proto === "W_1")!.id, { zone: "discard" }).ok);
  // p2 can't play, so must be able to draw.
  const top = h.table.pile("stock").top()!;
  assert.deepEqual(h.hints("p2", top.id), [{ zone: "hand-p2" }]);
  assert.ok(h.move("p2", top.id, { zone: "hand-p2" }).ok);
});

test("stacking mode accumulates +2 and +4 penalties", () => {
  const h = rigged(
    ({ table, setActive }) => {
      table.spawn("W_3", { zone: "discard" });
      table.spawn("W_D2", { zone: "hand-p1" });
      table.spawn("W_9", { zone: "hand-p1" });
      table.spawn("C_D2", { zone: "hand-p2" });
      table.spawn("C_1", { zone: "hand-p2" });
      table.spawn("W4", { zone: "hand-p3" });
      table.spawn("S_1", { zone: "hand-p3" });
      for (let i = 0; i < 8; i++) table.spawn("P_2", { zone: "stock" });
      setActive(["p1"]);
      return baseState("p1");
    },
    { seats: ["p1", "p2", "p3"], stacking: "on" },
  );
  // p1 plays D2 -> pendingDraw = 2, turn advances to p3 (clockwise: p1->p3->p2).
  assert.ok(h.move("p1", handOf(h, "p1").find((c) => c.proto === "W_D2")!.id, { zone: "discard" }).ok);
  assert.equal(h.state.pendingDraw, 2);
  assert.equal(h.state.turn, "p3");
  // p3 cannot play S_1 while penalty is active, must stack W4.
  assert.equal(h.move("p3", handOf(h, "p3").find((c) => c.proto === "S_1")!.id, { zone: "discard" }).ok, false);
  assert.ok(h.move("p3", handOf(h, "p3").find((c) => c.proto === "W4")!.id, { zone: "discard" }).ok);
  assert.ok(h.press("p3", "suit:C").ok);
  assert.equal(h.state.pendingDraw, 6);
  assert.equal(h.state.turn, "p2");
  // p2 cannot stack D2 on W4, takes 6 penalty cards.
  assert.equal(h.move("p2", handOf(h, "p2").find((c) => c.proto === "C_D2")!.id, { zone: "discard" }).ok, false);
  assert.ok(h.press("p2", "take-draw").ok);
  assert.equal(h.state.pendingDraw, 0);
  assert.equal(handOf(h, "p2").length, 8);
  assert.equal(h.state.turn, "p1");
});

test("calling and catching Arcana at 1 card", () => {
  const h = rigged(({ table, setActive }) => {
    table.spawn("W_1", { zone: "discard" });
    table.spawn("W_2", { zone: "hand-p1" });
    table.spawn("C_9", { zone: "hand-p1" });
    table.spawn("W_3", { zone: "hand-p2" });
    table.spawn("S_8", { zone: "hand-p2" });
    table.spawn("P_1", { zone: "stock" });
    table.spawn("P_2", { zone: "stock" });
    setActive(["p1"]);
    return baseState("p1");
  });
  // p1 plays without calling Arcana -> vulnerable.
  assert.ok(h.move("p1", handOf(h, "p1").find((c) => c.proto === "W_2")!.id, { zone: "discard" }).ok);
  assert.equal(h.state.vulnerable, "p1");
  assert.ok(buttonsIn(h.ui("p2")).some((b) => b.id === "catch-arcana"));
  assert.ok(h.press("p2", "catch-arcana").ok);
  assert.equal(h.state.vulnerable, null);
  assert.equal(handOf(h, "p1").length, 3, "p1 drew 2 penalty cards");

  // p2 pre-calls Arcana at 2 cards, then plays down to 1 -> NOT vulnerable.
  assert.ok(h.press("p2", "call-arcana").ok);
  assert.ok(h.move("p2", handOf(h, "p2").find((c) => c.proto === "W_3")!.id, { zone: "discard" }).ok);
  assert.equal(h.state.vulnerable, null);
});

test("Arcana can be called at two cards only with one to play", () => {
  const h = rigged(({ table, setActive }) => {
    table.spawn("S_2", { zone: "discard" });
    for (const card of ["P_5", "C_7"] as const) table.spawn(card, { zone: "hand-p1" });
    for (const card of ["S_5", "C_8"] as const) table.spawn(card, { zone: "hand-p2" });
    for (const card of ["W_9", "P_9"] as const) table.spawn(card, { zone: "stock" });
    setActive(["p1"]);
    return baseState("p1");
  });
  const offered = (seat: Seat) => buttonsIn(h.ui(seat)).some((b) => b.id === "call-arcana");
  const draw = (seat: Seat) => assert.ok(h.move(seat, h.table.pile("stock").top()!.id, { zone: `hand-${seat}` }).ok);
  assert.equal(offered("p1"), false);
  assert.equal(h.press("p1", "call-arcana").ok, false);
  draw("p1");
  assert.equal(offered("p2"), true);
  assert.ok(h.press("p2", "call-arcana").ok);
  // Drawing after all takes the call back.
  draw("p2");
  assert.equal(h.state.turn, "p1");
  assert.equal(h.state.called, null);
});

test("the panel says Arcana! only of those who called, and buttons are at the bottom", () => {
  const h = rigged(({ table, setActive }) => {
    table.spawn("W_1", { zone: "discard" });
    table.spawn("W_2", { zone: "hand-p1" });
    table.spawn("C_9", { zone: "hand-p1" });
    table.spawn("W_3", { zone: "hand-p2" });
    table.spawn("S_8", { zone: "hand-p2" });
    setActive(["p1"]);
    return baseState("p1");
  });
  const panel = (place: string) => JSON.stringify(h.ui("p2").filter((p) => p.place === place));
  assert.ok(h.move("p1", handOf(h, "p1").find((c) => c.proto === "W_2")!.id, { zone: "discard" }).ok);
  assert.doesNotMatch(panel("left"), /Arcana!/, "p1 holds one card, but hasn't called");
  assert.match(panel("bottom"), /catch-arcana/);
  assert.doesNotMatch(panel("left"), /button/);

  assert.ok(h.press("p1", "call-arcana").ok, "a late call, before anyone catches it");
  assert.match(panel("left"), /Player 1 \(Arcana!\)/);

  assert.ok(h.press("p2", "call-arcana").ok);
  assert.ok(h.move("p2", handOf(h, "p2").find((c) => c.proto === "W_3")!.id, { zone: "discard" }).ok);
  assert.match(panel("left"), /Player 2 \(Arcana!\)/);
});

test("winning on a Wild ends immediately without opening the suit modal and scores opponents' cards", () => {
  const h = rigged(({ table, setActive }) => {
    table.spawn("W_1", { zone: "discard" });
    table.spawn("W4", { zone: "hand-p1" });
    table.spawn("C_5", { zone: "hand-p2" });
    table.spawn("C_SKIP", { zone: "hand-p2" });
    table.spawn("WILD", { zone: "hand-p2" });
    setActive(["p1"]);
    return baseState("p1");
  });
  assert.ok(h.move("p1", handOf(h, "p1")[0]!.id, { zone: "discard" }).ok);
  assert.equal(h.state.choosing, false);
  assert.deepEqual(h.result?.winners, ["p1"]);
  // 5 + 20 + 50 = 75
  assert.equal(h.result?.points?.p1, 75);
});

/** A game at this point, for two or more, with the computer at `level`. */
function against(
  level: "easy" | "medium" | "hard",
  cards: Partial<Record<"discard" | `hand-${Seat}`, readonly string[]>>,
  state: { vulnerable?: Seat; choosing?: boolean; pendingDraw?: number } = {},
  seats: Seat[] = ["p1", "p2"],
) {
  const rules = {
    ...arcana.rules!,
    setup: (({ table, setActive }) => {
      for (const [zone, protos] of Object.entries(cards)) for (const p of protos) table.spawn(p as "W_5", { zone: zone as "discard" });
      for (let i = 0; i < 20; i++) table.spawn(`${(["W", "C", "S", "P"] as const)[i % 4]!}_${(i % 9) as 0 | 1}`, { zone: "stock" });
      const now = { ...baseState("p1"), ...state };
      setActive([now.turn]);
      return now;
    }) as NonNullable<typeof arcana.rules>["setup"],
  };
  return harness(defineGame(arcana.manifest, rules), { seats, options: { level }, seed: 1 });
}

/** What the computer in `seat` does, in short: the card it plays, "draw", or a button. */
function does(h: ReturnType<typeof against>, seat: Seat): string | null {
  const move = h.bot(seat);
  if (move?.kind === "button") return move.button;
  if (move?.kind !== "move") return null;
  return "zone" in move.to && move.to.zone === "discard" ? h.table.object(move.object)!.proto : "draw";
}

test("the computer plays its last card, and calls Arcana before its second to last", () => {
  for (const level of ["easy", "medium", "hard"] as const) {
    assert.equal(does(against(level, { discard: ["W_5"], "hand-p1": ["W_7"], "hand-p2": ["C_1", "C_2"] }), "p1"), "W_7");
  }
  const h = against("hard", { discard: ["W_5"], "hand-p1": ["W_7", "C_7"], "hand-p2": ["C_1", "C_2", "P_4"] });
  assert.equal(does(h, "p1"), "call-arcana");
  assert.ok(h.press("p1", "call-arcana").ok);
  assert.equal(does(h, "p1"), "W_7", "and then plays, once");
});

test("the computer catches someone who forgot to call Arcana, but only on its turn", () => {
  const cards = { discard: ["W_5"], "hand-p1": ["W_7", "C_7", "S_1"], "hand-p2": ["C_1"] };
  const h = against("hard", cards, { vulnerable: "p2" });
  assert.equal(does(h, "p2"), null);
  assert.equal(does(h, "p1"), "catch-arcana");
  assert.notEqual(does(against("hard", cards, { vulnerable: "p1" }), "p1"), "catch-arcana", "it can't catch itself");
});

test("the computer names a suit it holds, and stops a player who's nearly out", () => {
  for (const level of ["medium", "hard"] as const) {
    const choosing = against(
      level,
      { discard: ["W_5", "WILD"], "hand-p1": ["P_7", "P_2", "P_9", "C_1"], "hand-p2": ["C_1", "C_2", "C_3"] },
      { choosing: true },
    );
    assert.equal(does(choosing, "p1"), "suit:P");
    const stop = against(level, { discard: ["W_5"], "hand-p1": ["W_7", "W_3", "W_D2", "C_1"], "hand-p2": ["C_4"] });
    assert.equal(does(stop, "p1"), "W_D2");
  }
});

test("the computer draws, or takes a penalty, when it has nothing to play", () => {
  const hands = { "hand-p1": ["C_7", "S_1", "P_3"], "hand-p2": ["C_1", "C_2"] };
  for (const level of ["easy", "medium", "hard"] as const) {
    assert.equal(does(against(level, { discard: ["W_5"], ...hands }), "p1"), "draw");
    assert.equal(does(against(level, { discard: ["W_D2"], ...hands }, { pendingDraw: 2 }), "p1"), "take-draw");
  }
});

test("the computer can't tell what the others hold, or what's next in the stock", () => {
  const choice = (level: "medium" | "hard", theirs: string[], next: "W_1" | "C_9") => {
    const h = against(level, { discard: ["W_5"], "hand-p1": ["W_7", "C_5", "S_5", "WILD", "P_2"], "hand-p2": theirs });
    h.table.spawn(next, { zone: "stock" });
    return h.bot("p1");
  };
  for (const level of ["medium", "hard"] as const) {
    assert.deepEqual(choice(level, ["W_1", "W_2", "W4"], "W_1"), choice(level, ["C_1", "S_9", "P_REV"], "C_9"));
  }
});

/** Plays a whole game: the computer in these seats, anything that's allowed from the others. Who won. */
function match(seed: number, seats: Seat[], options: { level: "easy" | "medium" | "hard"; stacking?: "on" | "off" }, computers: readonly Seat[]) {
  const h = harness(arcana, { seed, seats, options });
  const rnd = seededRandom(seed);
  for (let n = 0; !h.result; n++) {
    assert.ok(n < 2000, "it goes on for ever");
    const seat = h.active[0] as Seat;
    if (computers.includes(seat)) {
      const move = h.bot(seat);
      assert.ok(move, `${seat} has nothing to do: ${JSON.stringify(h.state)}`);
      const done = move.kind === "move" ? h.move(seat, move.object, move.to) : h.press(seat, (move as { button: string }).button);
      assert.ok(done.ok, JSON.stringify([move, done]));
      continue;
    }
    const cards = [...handOf(h, seat), h.table.pile("stock").top()].flatMap((c) => (c && h.hints(seat, c.id).length ? [c.id] : []));
    const buttons = buttonsIn(h.ui(seat)).map((b) => b.id);
    if (cards.length && (!buttons.length || rnd.int(0, 1))) {
      const id = rnd.pick(cards);
      assert.ok(h.move(seat, id, h.hints(seat, id)[0]!).ok);
    } else assert.ok(h.press(seat, rnd.pick(buttons)).ok);
  }
  return h.result.winners[0] as Seat;
}

test("the computer plays to the end against itself, at every level and size of table", () => {
  for (const level of ["easy", "medium", "hard"] as const) {
    for (const stacking of ["off", "on"] as const) {
      for (const seats of [["p1", "p2"], ["p1", "p2", "p3"], ["p1", "p2", "p3", "p4"]] as Seat[][]) {
        for (const seed of [1, 2, 3]) match(seed, seats, { level, stacking }, seats);
      }
    }
  }
});

test("the computer nearly always beats someone who plays anything", () => {
  for (const level of ["medium", "hard"] as const) {
    let won = 0;
    for (let seed = 1; seed <= 20; seed++) {
      const computer = seed % 2 ? "p1" : "p2";
      if (match(seed, ["p1", "p2"], { level }, [computer]) === computer) won++;
    }
    assert.ok(won >= 17, `${level} won ${won} of 20`);
  }
});
