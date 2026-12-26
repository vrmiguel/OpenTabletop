"use strict";
var pack = (() => {
  var __defProp = Object.defineProperty;
  var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
  var __getOwnPropNames = Object.getOwnPropertyNames;
  var __hasOwnProp = Object.prototype.hasOwnProperty;
  var __export = (target, all) => {
    for (var name in all)
      __defProp(target, name, { get: all[name], enumerable: true });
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

  // games/four-in-a-row/game.ts
  var game_exports = {};
  __export(game_exports, {
    default: () => game_default
  });

  // sdk/src/ui.ts
  var text = (text2, tone, short) => ({
    kind: "text",
    text: text2,
    ...tone === void 0 ? {} : { tone },
    ...short === void 0 ? {} : { short }
  });

  // sdk/src/index.ts
  function defineManifest(manifest2) {
    return manifest2;
  }
  function defineGame(manifest2, rules) {
    return rules ? { manifest: manifest2, rules } : { manifest: manifest2 };
  }

  // games/four-in-a-row/think.ts
  var COLS = 7;
  var ROWS = 6;
  var LEVELS = {
    easy: { ahead: 2, positions: 1e3, slips: 30 },
    medium: { ahead: 4, positions: 3e3, slips: 0 },
    hard: { ahead: COLS * ROWS, positions: 6e3, slips: 0 }
  };
  var LINES_AT = Array.from({ length: COLS * ROWS }, () => []);
  var LINES = (() => {
    let line2 = 0;
    for (const [dc, dr] of [[1, 0], [0, 1], [1, 1], [1, -1]]) {
      for (let col = 0; col < COLS; col++) {
        for (let row2 = 0; row2 < ROWS; row2++) {
          const [endCol, endRow] = [col + 3 * dc, row2 + 3 * dr];
          if (endCol >= COLS || endRow >= ROWS || endRow < 0) continue;
          for (let k = 0; k < 4; k++) LINES_AT[(col + k * dc) * ROWS + row2 + k * dr].push(line2);
          line2++;
        }
      }
    }
    return line2;
  })();
  var THEIRS = 5;
  var WORTH = (() => {
    const worth = new Array(4 * THEIRS + 5).fill(0);
    [0, 1, 5, 25, 0].forEach((w, discs) => {
      worth[discs] = w;
      worth[discs * THEIRS] = -w;
    });
    return worth;
  })();
  var WIN = 1e5;
  var ORDER = [3, 2, 4, 1, 5, 0, 6];
  var Frame = class {
    heights = new Array(COLS).fill(0);
    discs = 0;
    /** What all the lines are worth to the computer. */
    worth = 0;
    lines = new Array(LINES).fill(0);
    /** What `worth` would be with a disc of `side`'s in this column, or null if that makes four in a line. */
    after(col, side) {
      const at = LINES_AT[col * ROWS + this.heights[col]];
      const lines = this.lines;
      const disc2 = side === 1 ? 1 : THEIRS;
      let worth = this.worth;
      for (let i = 0; i < at.length; i++) {
        const line2 = lines[at[i]];
        if (line2 === 3 * disc2) return null;
        worth += WORTH[line2 + disc2] - WORTH[line2];
      }
      return worth;
    }
    /** Drops a disc for `side`, which makes the lines worth `worth`: see `after`. */
    drop(col, side, worth) {
      const at = LINES_AT[col * ROWS + this.heights[col]++];
      const lines = this.lines;
      const disc2 = side === 1 ? 1 : THEIRS;
      for (let i = 0; i < at.length; i++) lines[at[i]] += disc2;
      this.discs++;
      this.worth = worth;
    }
    /** Takes the top disc of a column, which is `side`'s, out again; the lines were worth `worth` before it. */
    lift(col, side, worth) {
      const at = LINES_AT[col * ROWS + --this.heights[col]];
      const lines = this.lines;
      const disc2 = side === 1 ? 1 : THEIRS;
      for (let i = 0; i < at.length; i++) lines[at[i]] -= disc2;
      this.discs--;
      this.worth = worth;
    }
  };
  var ENOUGH = /* @__PURE__ */ Symbol("enough");
  function best(holes2, ahead, positions) {
    const frame = new Frame();
    holes2.forEach((column, col) => {
      for (const side of column) if (side !== 0) frame.drop(col, side, frame.after(col, side) ?? 0);
    });
    const drop = (col, side, ahead2, low, high) => {
      const after = frame.after(col, side);
      if (after === null) return WIN - frame.discs;
      if (frame.discs === COLS * ROWS - 1) return 0;
      if (ahead2 === 0) return side * after;
      const before = frame.worth;
      frame.drop(col, side, after);
      const worth = -search(side === 1 ? -1 : 1, ahead2, -high, -low);
      frame.lift(col, side, before);
      return worth;
    };
    const search = (side, ahead2, low, high) => {
      if (positions-- <= 0) throw ENOUGH;
      for (let i = 0; i < COLS; i++) {
        const col = ORDER[i];
        if (frame.heights[col] === ROWS) continue;
        const worth = drop(col, side, ahead2 - 1, low, high);
        if (worth >= high) return worth;
        if (worth > low) low = worth;
      }
      return low;
    };
    let columns = ORDER.filter((col) => frame.heights[col] < ROWS);
    let found = columns;
    for (let depth = 1; depth <= Math.min(ahead, COLS * ROWS - frame.discs); depth++) {
      let top = -WIN;
      let equal = [];
      try {
        for (const col of columns) {
          const worth = drop(col, 1, depth - 1, top - 1, WIN);
          if (worth > top) [top, equal] = [worth, [col]];
          else if (worth === top) equal.push(col);
        }
      } catch (e) {
        if (e !== ENOUGH) throw e;
        break;
      }
      found = equal;
      columns = [...equal, ...columns.filter((col) => !equal.includes(col))];
      if (Math.abs(top) > WIN / 2) break;
    }
    return found;
  }
  function choose(holes2, level, random) {
    const { ahead, positions, slips } = LEVELS[level];
    if (random.int(1, 100) <= slips) return random.pick(ORDER.filter((col) => holes2[col].includes(0)));
    return random.pick(best(holes2, ahead, positions));
  }

  // games/four-in-a-row/game.ts
  var CELL = 5;
  var DISCS = COLS * ROWS / 2;
  var disc = (color, image2, win) => ({
    appearance: { shape: "token", diameter: 4.4, height: 0.9, color, image: image2 },
    // Lit up when the disc is part of the winning line.
    states: { disc: {}, won: { image: win } },
    physics: false
  });
  var image = (path) => ({ kind: "image", path });
  var manifest = defineManifest({
    id: "org.tabletop.four-in-a-row",
    name: "Four in a Row",
    about: "Plays like Connect Four, a game by Howard Wexler and Ned Strongin.",
    version: "0.1.0",
    sdk: 0,
    // Both players sit in front of the frame.
    seats: [
      { id: "red", name: "Red", color: "#d23a32", side: 0 },
      { id: "yellow", name: "Yellow", color: "#e8b923", side: 0 }
    ],
    assets: {
      cover: image("cover.webp"),
      frame: image("frame.svg"),
      red: image("red.svg"),
      "red-won": image("red-won.svg"),
      yellow: image("yellow.svg"),
      "yellow-won": image("yellow-won.svg")
    },
    prototypes: {
      frame: {
        // Standing, with a 2 cm border round the holes; thick enough to hold a disc.
        appearance: {
          shape: "board",
          size: [COLS * CELL + 4, ROWS * CELL + 4],
          thickness: 1.4,
          image: "frame",
          color: "#2456b0",
          upright: true
        },
        fixed: true
      },
      "red-disc": disc("#d23a32", "red", "red-won"),
      "yellow-disc": disc("#f0c23a", "yellow", "yellow-won")
    },
    zones: {
      // The holes of the frame, row 0 at the bottom, above its 2 cm border.
      frame: {
        kind: "grid",
        upright: true,
        elevation: 2,
        at: [0, -4],
        cols: COLS,
        rows: ROWS,
        cell: CELL,
        // On your turn, point at a column and click: your next disc falls in.
        drop: { red: "red-discs", yellow: "yellow-discs" }
      },
      // In front of the frame, where both players can reach them.
      "red-discs": { kind: "area", at: [-10.5, 12], size: [18, 12] },
      "yellow-discs": { kind: "area", at: [10.5, 12], size: [18, 12] }
    },
    objects: [{ proto: "frame", at: { free: [0, 0, -4] } }],
    options: {
      level: { label: "How well the computer plays", choices: ["easy", "medium", "hard"], default: "medium" }
    }
  });
  var NAME = { red: "Red", yellow: "Yellow" };
  var other = (seat) => seat === "red" ? "yellow" : "red";
  var supply = (seat) => seat === "red" ? "red-discs" : "yellow-discs";
  function holes(table) {
    const frame = table.grid("frame");
    return Array.from(
      { length: COLS },
      (_, col) => Array.from({ length: ROWS }, (_2, row2) => frame.top({ col, row: row2 })?.owner ?? null)
    );
  }
  function landing(table, col) {
    const row2 = holes(table)[col].indexOf(null);
    return row2 < 0 ? null : { col, row: row2 };
  }
  function landings(table) {
    const out = [];
    for (let col = 0; col < COLS; col++) {
      const at = landing(table, col);
      if (at) out.push(at);
    }
    return out;
  }
  var LINES2 = [
    [1, 0],
    [0, 1],
    [1, 1],
    [1, -1]
  ];
  function line(grid, at, seat) {
    const mine = (col, row2) => grid[col]?.[row2] === seat;
    for (const [dc, dr] of LINES2) {
      const cells = [at];
      for (const sign of [1, -1]) {
        for (let k = 1; mine(at.col + sign * k * dc, at.row + sign * k * dr); k++) {
          cells.push({ col: at.col + sign * k * dc, row: at.row + sign * k * dr });
        }
      }
      if (cells.length >= 4) return cells;
    }
    return null;
  }
  var game_default = defineGame(manifest, {
    setup({ table, setActive }) {
      for (const seat of ["red", "yellow"]) {
        for (let i = 0; i < DISCS; i++) table.spawn(`${seat}-disc`, { zone: supply(seat) }, { owner: seat, state: "disc" });
      }
      setActive(["red"]);
      return { turn: "red" };
    },
    handle(intent, ctx) {
      const { table, state } = ctx;
      if (intent.kind !== "move") return ctx.reject("Drop your discs into the frame.");
      const seat = state.turn;
      if (intent.seat !== seat) return ctx.reject("It isn't your turn.");
      const piece = table.object(intent.object);
      if (!piece || piece.owner !== seat) return ctx.reject("That isn't one of your discs.");
      const frame = table.grid("frame");
      if (frame.cellOf(intent.from)) return ctx.reject("A disc stays where it fell.");
      const to = frame.cellOf(intent.to);
      if (!to) return ctx.reject("Drop it into one of the frame's columns.");
      const at = landing(table, to.col);
      if (!at) return ctx.reject("That column is full.");
      ctx.perform();
      if (at.row !== to.row) table.move(piece.id, { zone: "frame", cell: at });
      ctx.log(`${NAME[seat]} drops a disc in column ${at.col + 1}`);
      const won = line(holes(table), at, seat);
      if (won) {
        for (const cell of won) table.setState(frame.top(cell).id, "won");
        ctx.end({ winners: [seat], reason: `${NAME[seat]} connects four.`, points: { [seat]: 1 } });
        return;
      }
      if (landings(table).length === 0) {
        ctx.end({ winners: [], reason: "The frame is full." });
        return;
      }
      state.turn = other(seat);
      ctx.setActive([state.turn]);
    },
    hints(seat, object, { table, state, result }) {
      const o = table.object(object);
      if (result || seat !== state.turn || o?.owner !== seat || table.grid("frame").cellOf(o.location)) return [];
      return landings(table).map((cell) => ({ zone: "frame", cell }));
    },
    bot(seat, { table, options, random }) {
      const grid = holes(table).map((column) => column.map((who) => who === null ? 0 : who === seat ? 1 : -1));
      const col = choose(grid, options.level, random);
      const disc2 = random.pick(table.objects({ zone: supply(seat) }));
      return { kind: "move", object: disc2.id, to: { zone: "frame", cell: landing(table, col) } };
    },
    status(seat, { state, result }) {
      if (result) return result.winners.length ? `${NAME[result.winners[0]]} wins` : "Draw";
      return seat === state.turn ? "Your move" : `${NAME[state.turn]} to move`;
    },
    ui() {
      return [
        {
          id: "rules",
          title: "How to play",
          place: "right",
          body: [
            text("Take turns dropping a disc into a column. It falls to the lowest empty hole.", "muted"),
            text("Get four of your discs in a line, across, up or diagonally, to win.", "strong"),
            text("If the frame fills up first, it's a draw.", "muted"),
            text(manifest.about, "muted")
          ]
        }
      ];
    }
  });
  return __toCommonJS(game_exports);
})();
