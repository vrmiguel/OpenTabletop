"use strict";
var pack = (() => {
  var __defProp = Object.defineProperty;
  var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
  var __getOwnPropNames = Object.getOwnPropertyNames;
  var __hasOwnProp = Object.prototype.hasOwnProperty;
  var __export = (target, all) => {
    for (var name2 in all)
      __defProp(target, name2, { get: all[name2], enumerable: true });
  };
  var __copyProps = (to, from, except, desc) => {
    if (from && typeof from === "object" || typeof from === "function") {
      for (let key of __getOwnPropNames(from))
        if (!__hasOwnProp.call(to, key) && key !== except)
          __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
    }
    return to;
  };
  var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

  // games/arcana/game.ts
  var game_exports = {};
  __export(game_exports, {
    default: () => game_default
  });

  // sdk/src/ui.ts
  var text = (text2, tone) => tone === void 0 ? { kind: "text", text: text2 } : { kind: "text", text: text2, tone };
  var button = (id, label, opts = {}) => ({
    kind: "button",
    id,
    label,
    ...opts
  });
  var row = (...children) => ({ kind: "row", children });

  // sdk/src/index.ts
  function defineManifest(manifest2) {
    return manifest2;
  }
  function defineGame(manifest2, rules) {
    return rules ? { manifest: manifest2, rules } : { manifest: manifest2 };
  }
  function zoneOf(loc) {
    return "zone" in loc ? loc.zone : null;
  }

  // games/arcana/game.ts
  var SEATS = ["p1", "p2", "p3", "p4"];
  var SUITS = ["W", "C", "S", "P"];
  var RANKS = ["0", "1", "2", "3", "4", "5", "6", "7", "8", "9", "SKIP", "REV", "D2"];
  var SUIT_LABEL = {
    W: "Wands (Red)",
    C: "Cups (Blue)",
    S: "Swords (Green)",
    P: "Pentacles (Gold)"
  };
  var SUIT_SHORT = {
    W: "Wands",
    C: "Cups",
    S: "Swords",
    P: "Pentacles"
  };
  var RANK_NAME = {
    "0": "0",
    "1": "1",
    "2": "2",
    "3": "3",
    "4": "4",
    "5": "5",
    "6": "6",
    "7": "7",
    "8": "8",
    "9": "9",
    SKIP: "The Hermit (Skip)",
    REV: "Wheel of Fortune (Reverse)",
    D2: "The Tower (+2)"
  };
  var CARD_SIZE = [5.8, 9.6];
  var manifest = defineManifest({
    id: "org.tabletop.arcana",
    name: "Arcana",
    about: "Tarot-themed shedding game, plays like Uno.",
    version: "0.1.0",
    sdk: 0,
    seats: [
      { id: "p1", name: "Player 1", color: "#c9382e", side: 0 },
      { id: "p2", name: "Player 2", color: "#2b6cb8", side: 180 },
      { id: "p3", name: "Player 3", color: "#28895a", side: 90 },
      { id: "p4", name: "Player 4", color: "#d49b24", side: 270 }
    ],
    minPlayers: 2,
    options: {
      stacking: { label: "Draw stacking", choices: ["off", "on"], default: "off" }
    },
    assets: {
      faces: { kind: "cardSheet", path: "cards.svg", cols: 9, rows: 6, count: 54, back: "back" },
      back: { kind: "image", path: "back.svg" },
      cover: { kind: "image", path: "cover.webp" }
    },
    prototypes: {
      ...Object.fromEntries(
        SUITS.flatMap(
          (suit, suitIdx) => RANKS.map((rank, rankIdx) => [
            `${suit}_${rank}`,
            { appearance: { shape: "card", size: CARD_SIZE, sheet: "faces", index: suitIdx * 13 + rankIdx } }
          ])
        )
      ),
      WILD: { appearance: { shape: "card", size: CARD_SIZE, sheet: "faces", index: 52 } },
      W4: { appearance: { shape: "card", size: CARD_SIZE, sheet: "faces", index: 53 } }
    },
    zones: {
      stock: { kind: "pile", at: [-5, 0], faces: "down" },
      discard: { kind: "pile", at: [5, 0], faces: "up" },
      ...Object.fromEntries(SEATS.map((s) => [`hand-${s}`, { kind: "hand", owner: s }]))
    }
  });
  var isWild = (card) => card === "WILD" || card === "W4";
  var suitOf = (card) => isWild(card) ? null : card.slice(0, 1);
  var rankOf = (card) => isWild(card) ? card : card.slice(2);
  var isNumber = (card) => {
    const r = rankOf(card);
    return r.length === 1 && r >= "0" && r <= "9";
  };
  function cardLabel(card) {
    if (card === "WILD") return "The Fool (Wild)";
    if (card === "W4") return "Death (+4)";
    const suit = suitOf(card);
    const rank = rankOf(card);
    if (rank === "SKIP" || rank === "REV" || rank === "D2") {
      return `${RANK_NAME[rank]} · ${SUIT_SHORT[suit]}`;
    }
    return `${rank} of ${SUIT_SHORT[suit]}`;
  }
  function cardPoints(card) {
    if (isWild(card)) return 50;
    const r = rankOf(card);
    if (r === "SKIP" || r === "REV" || r === "D2") return 20;
    return Number(r);
  }
  var hand = (seat) => `hand-${seat}`;
  var seatDef = (seat) => manifest.seats.find((s) => s.id === seat);
  var name = (seat) => seatDef(seat).name;
  var ring = (seats) => [...seats].sort((a, b) => seatDef(a).side - seatDef(b).side);
  function stepSeat(seats, from, direction, steps = 1) {
    const order = ring(seats);
    const n = order.length;
    const idx = order.indexOf(from);
    return order[((idx + direction * steps) % n + n) % n];
  }
  function playable(table, state, card) {
    const top = table.pile("discard").top()?.proto;
    if (!card || !top) return false;
    if (state.pendingDraw > 0) {
      if (card === "W4") return true;
      return rankOf(card) === "D2" && rankOf(top) === "D2";
    }
    if (isWild(card)) return true;
    const activeSuit = state.suit ?? suitOf(top);
    return suitOf(card) === activeSuit || rankOf(card) === rankOf(top);
  }
  var canPlay = (table, state, seat) => table.pile(hand(seat)).objects.some((c) => playable(table, state, c.proto));
  var canDraw = (table) => table.pile("stock").objects.length > 0 || table.pile("discard").objects.length > 1;
  var canPass = (table, state, seat) => !state.choosing && state.drawnCard === null && state.pendingDraw === 0 && seat === state.turn && !canPlay(table, state, seat) && !canDraw(table);
  function reshuffleIfEmpty(ctx) {
    const { table } = ctx;
    if (table.pile("stock").objects.length > 0) return;
    const old = table.pile("discard").objects.slice(0, -1);
    if (!old.length) return;
    for (const c of old) table.move(c.id, { zone: "stock" });
    table.shuffle("stock");
    ctx.log("The discard pile is shuffled into a new stock");
  }
  function drawCards(ctx, seat, count) {
    const drawn = [];
    for (let i = 0; i < count; i++) {
      reshuffleIfEmpty(ctx);
      const top = ctx.table.pile("stock").top();
      if (!top) break;
      const moved = ctx.table.move(top.id, { zone: hand(seat) });
      drawn.push(moved.proto);
      ctx.log(`You drew ${cardLabel(moved.proto)}`, { to: [seat] });
    }
    reshuffleIfEmpty(ctx);
    return drawn;
  }
  function advance(ctx, steps = 1) {
    ctx.state.turn = stepSeat(ctx.seats, ctx.state.turn, ctx.state.direction, steps);
    ctx.setActive([ctx.state.turn]);
  }
  function finishWin(ctx, winner) {
    let points = 0;
    for (const s of ctx.seats) {
      if (s === winner) continue;
      for (const c of ctx.table.pile(hand(s)).objects) {
        points += cardPoints(c.proto);
      }
    }
    ctx.setActive([]);
    ctx.end({
      winners: [winner],
      reason: `${name(winner)} played their last card (${points} pts).`,
      points: { [winner]: points }
    });
  }
  var game_default = defineGame(manifest, {
    setup({ table, seats, random, setActive }) {
      for (const suit of SUITS) {
        table.spawn(`${suit}_0`, { zone: "stock" });
        for (const rank of RANKS.slice(1)) {
          table.spawn(`${suit}_${rank}`, { zone: "stock" });
          table.spawn(`${suit}_${rank}`, { zone: "stock" });
        }
      }
      for (let i = 0; i < 4; i++) {
        table.spawn("WILD", { zone: "stock" });
        table.spawn("W4", { zone: "stock" });
      }
      table.shuffle("stock");
      for (let i = 0; i < 7; i++) {
        for (const seat of seats) {
          table.move(table.pile("stock").top().id, { zone: hand(seat) });
        }
      }
      let starter = table.move(table.pile("stock").top().id, { zone: "discard" });
      while (!isNumber(starter.proto)) {
        table.move(starter.id, { zone: "stock", index: random.int(0, table.pile("stock").objects.length) });
        starter = table.move(table.pile("stock").top().id, { zone: "discard" });
      }
      const first = ring(seats)[0];
      setActive([first]);
      return {
        turn: first,
        direction: 1,
        suit: null,
        choosing: false,
        choosingDraw: 0,
        pendingDraw: 0,
        drawnCard: null,
        called: null,
        vulnerable: null,
        announced: []
      };
    },
    handle(intent, ctx) {
      const { table, state, seats } = ctx;
      if (intent.kind === "settled" || intent.kind === "timeout") return;
      const actor = intent.seat;
      if (intent.kind === "button" && intent.button === "call-arcana") {
        if (state.vulnerable === actor) {
          state.vulnerable = null;
          state.announced.push(actor);
          ctx.log(`${name(actor)} calls Arcana!`);
          return;
        }
        if (actor === state.turn && !state.choosing && table.pile(hand(actor)).objects.length === 2 && state.called !== actor) {
          state.called = actor;
          ctx.log(`${name(actor)} calls Arcana!`);
          return;
        }
        return ctx.reject("You can call Arcana when playing down to your last card.");
      }
      if (intent.kind === "button" && intent.button === "catch-arcana") {
        if (!state.vulnerable || state.vulnerable === actor) {
          return ctx.reject("Nobody forgot to call Arcana.");
        }
        const victim = state.vulnerable;
        state.vulnerable = null;
        const drawn = drawCards(ctx, victim, 2);
        ctx.log(`${name(actor)} catches ${name(victim)} — draws ${drawn.length} cards`);
        return;
      }
      const seat = state.turn;
      if (actor !== seat) return ctx.reject("It isn't your turn.");
      if (intent.kind === "button") {
        if (intent.button.startsWith("suit:")) {
          if (!state.choosing) return ctx.reject("There is no suit to choose right now.");
          const chosen = intent.button.slice(5);
          if (!SUITS.includes(chosen)) return ctx.reject("Unknown suit.");
          state.suit = chosen;
          state.choosing = false;
          ctx.log(`${name(seat)} names ${SUIT_LABEL[chosen]}`);
          if (state.choosingDraw > 0) {
            const n = state.choosingDraw;
            state.choosingDraw = 0;
            if (ctx.options.stacking === "on") {
              state.pendingDraw += n;
              advance(ctx, 1);
            } else {
              const victim = stepSeat(seats, seat, state.direction, 1);
              const drawn = drawCards(ctx, victim, n);
              ctx.log(`${name(victim)} draws ${drawn.length} cards and loses their turn`);
              advance(ctx, 2);
            }
          } else {
            advance(ctx, 1);
          }
          return;
        }
        if (intent.button === "take-draw") {
          if (state.pendingDraw <= 0) return ctx.reject("There is no draw penalty to take.");
          state.vulnerable = null;
          state.called = null;
          const n = state.pendingDraw;
          state.pendingDraw = 0;
          const drawn = drawCards(ctx, seat, n);
          ctx.log(`${name(seat)} draws ${drawn.length} cards`);
          advance(ctx, 1);
          return;
        }
        if (intent.button === "keep") {
          if (state.drawnCard === null) return ctx.reject("You haven't drawn a playable card.");
          state.drawnCard = null;
          state.called = null;
          ctx.log(`${name(seat)} keeps the card`);
          advance(ctx, 1);
          return;
        }
        if (intent.button === "pass") {
          if (!canPass(table, state, seat)) return ctx.reject("You cannot pass right now.");
          state.called = null;
          ctx.log(`${name(seat)} passes`);
          advance(ctx, 1);
          return;
        }
        return ctx.reject("Unknown action.");
      }
      if (intent.kind !== "move") return ctx.reject("Play a card or draw from the stock.");
      if (state.choosing) return ctx.reject("Choose a suit first.");
      const cardObj = table.object(intent.object);
      if (!cardObj) return ctx.reject("No such card.");
      const card = cardObj.proto;
      const from = zoneOf(intent.from);
      const to = zoneOf(intent.to);
      if (from === hand(seat) && to === "discard") {
        if (state.drawnCard !== null && intent.object !== state.drawnCard) {
          return ctx.reject("Play the card you just drew, or keep it and pass.");
        }
        if (!playable(table, state, card)) {
          return ctx.reject(
            state.pendingDraw > 0 ? "Stack a matching draw card or take the penalty." : "Match the suit or rank, or play a wild Major Arcana."
          );
        }
        state.vulnerable = null;
        state.drawnCard = null;
        ctx.perform();
        ctx.log(`${name(seat)} plays ${cardLabel(card)}`);
        state.suit = null;
        const remaining = table.pile(hand(seat)).objects.length;
        if (remaining === 0) {
          state.called = null;
          return finishWin(ctx, seat);
        }
        if (remaining === 1) {
          state.announced = state.announced.filter((s) => s !== seat);
          if (state.called === seat) state.announced.push(seat);
          else state.vulnerable = seat;
        }
        state.called = null;
        if (card === "WILD") {
          state.choosing = true;
          state.choosingDraw = 0;
          return;
        }
        if (card === "W4") {
          state.choosing = true;
          state.choosingDraw = 4;
          return;
        }
        const rank = rankOf(card);
        if (rank === "SKIP") {
          const skipped = stepSeat(seats, seat, state.direction, 1);
          ctx.log(`${name(skipped)} is skipped`);
          return advance(ctx, 2);
        }
        if (rank === "REV") {
          state.direction = state.direction === 1 ? -1 : 1;
          if (seats.length === 2) {
            const skipped = stepSeat(seats, seat, state.direction, 1);
            ctx.log(`The Wheel reverses — ${name(skipped)} is skipped`);
            return advance(ctx, 2);
          }
          ctx.log("Direction reverses");
          return advance(ctx, 1);
        }
        if (rank === "D2") {
          if (ctx.options.stacking === "on") {
            state.pendingDraw += 2;
            return advance(ctx, 1);
          }
          const victim = stepSeat(seats, seat, state.direction, 1);
          const drawn = drawCards(ctx, victim, 2);
          ctx.log(`${name(victim)} draws ${drawn.length} cards and loses their turn`);
          return advance(ctx, 2);
        }
        return advance(ctx, 1);
      }
      if (from === "stock" && to === hand(seat)) {
        if (state.drawnCard !== null) {
          return ctx.reject("Play the card you just drew, or keep it and pass.");
        }
        state.vulnerable = null;
        state.called = null;
        if (state.pendingDraw > 0) {
          const n = state.pendingDraw;
          state.pendingDraw = 0;
          ctx.perform();
          ctx.log(`You drew ${cardLabel(card)}`, { to: [seat] });
          reshuffleIfEmpty(ctx);
          if (n > 1) drawCards(ctx, seat, n - 1);
          ctx.log(`${name(seat)} draws ${n} cards`);
          return advance(ctx, 1);
        }
        if (canPlay(table, state, seat)) {
          return ctx.reject("You have a card you can play.");
        }
        ctx.perform();
        ctx.log(`${name(seat)} draws a card`);
        ctx.log(`You drew ${cardLabel(card)}`, { to: [seat] });
        reshuffleIfEmpty(ctx);
        if (playable(table, state, card)) {
          state.drawnCard = intent.object;
          return;
        }
        return advance(ctx, 1);
      }
      return ctx.reject("Play a card onto the discard pile, or draw from the stock.");
    },
    hints(seat, object, { table, state }) {
      if (seat !== state.turn || state.choosing) return [];
      const card = table.object(object);
      if (!card) return [];
      const where = zoneOf(card.location);
      if (state.drawnCard !== null) {
        return card.id === state.drawnCard ? [{ zone: "discard" }] : [];
      }
      if (where === "stock") {
        const isTop = table.pile("stock").top()?.id === card.id;
        return isTop && (state.pendingDraw > 0 || !canPlay(table, state, seat)) ? [{ zone: hand(seat) }] : [];
      }
      if (where === hand(seat) && playable(table, state, card.proto)) return [{ zone: "discard" }];
      return [];
    },
    status(seat, { table, state, result }) {
      if (result) return result.reason;
      const activeSuit = state.suit ? ` · ${SUIT_SHORT[state.suit]}` : "";
      if (seat !== state.turn) return `${name(state.turn)} to play${activeSuit}`;
      if (state.choosing) return state.choosingDraw > 0 ? "Choose a suit for Death (+4)" : "Choose a suit";
      if (state.drawnCard !== null) return "Play the drawn card, or keep it and pass";
      if (state.pendingDraw > 0) {
        return canPlay(table, state, seat) ? `Stack a draw card or draw ${state.pendingDraw}` : `Draw ${state.pendingDraw} cards`;
      }
      if (canPlay(table, state, seat)) return `Your turn: play a card${activeSuit}`;
      if (canDraw(table)) return `Draw a card from the stock${activeSuit}`;
      return "Pass";
    },
    ui(seat, { table, state, seats, result }) {
      const top = table.pile("discard").top()?.proto ?? null;
      const activeSuit = state.suit ?? (top ? suitOf(top) : null);
      const infoRows = [
        ["Suit", activeSuit ? SUIT_LABEL[activeSuit] : "—"],
        ["Direction", state.direction === 1 ? "Clockwise" : "Counter-clockwise"],
        ["Stock", table.pile("stock").objects.length]
      ];
      if (state.pendingDraw > 0) infoRows.push(["Penalty", `+${state.pendingDraw}`]);
      const playerRows = ring(seats).map((s) => {
        const count = table.pile(hand(s)).objects.length;
        const mark = count === 1 && state.announced.includes(s) && !result ? " (Arcana!)" : s === state.turn && !result ? " *" : "";
        return [`${name(s)}${mark}`, count];
      });
      const actions = [];
      if (!result && seat !== null && seats.includes(seat)) {
        const myCount = table.pile(hand(seat)).objects.length;
        const canCall = state.vulnerable === seat || seat === state.turn && !state.choosing && myCount === 2 && state.called !== seat;
        if (canCall) actions.push(button("call-arcana", "Call Arcana!", { primary: true }));
        if (state.vulnerable !== null && state.vulnerable !== seat) {
          actions.push(button("catch-arcana", `Catch ${name(state.vulnerable)} (+2)`, { primary: true }));
        }
        if (seat === state.turn) {
          if (state.pendingDraw > 0) actions.push(button("take-draw", `Draw ${state.pendingDraw}`));
          if (state.drawnCard !== null) actions.push(button("keep", "Keep & pass"));
          if (canPass(table, state, seat)) actions.push(button("pass", "Pass", { primary: true }));
        }
      }
      const panels = [
        {
          id: "arcana",
          title: "Arcana",
          place: "left",
          body: [
            { kind: "table", rows: infoRows },
            text("Hands", "muted"),
            { kind: "table", rows: playerRows }
          ]
        }
      ];
      if (actions.length) panels.push({ id: "actions", place: "bottom", body: [row(...actions)] });
      if (!result && seat === state.turn && state.choosing) {
        panels.push({
          id: "choose-suit",
          title: "Choose the next suit",
          place: "modal",
          body: SUITS.map((s) => button(`suit:${s}`, SUIT_LABEL[s], { primary: true }))
        });
      }
      return panels;
    }
  });
  return __toCommonJS(game_exports);
})();
