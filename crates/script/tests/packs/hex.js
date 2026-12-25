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

  // games/hex/game.ts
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
  function hexNeighbours(cell) {
    const { col, row: row2 } = cell;
    const o = row2 & 1;
    return [
      { col: col + 1, row: row2 },
      { col: col + o, row: row2 - 1 },
      { col: col - 1 + o, row: row2 - 1 },
      { col: col - 1, row: row2 },
      { col: col - 1 + o, row: row2 + 1 },
      { col: col + o, row: row2 + 1 }
    ];
  }

  // games/hex/think.ts
  var SIZE = 11;
  var LEVELS = {
    easy: { boards: 1, replies: 0, joins: false, slips: 25 },
    medium: { boards: 2, replies: 0, joins: true, slips: 0 },
    hard: { boards: 4, replies: 4, joins: true, slips: 0 }
  };
  var WIDE = SIZE + 2;
  var CELLS = WIDE * WIDE;
  var at = (x, y) => (y + 1) * WIDE + x + 1;
  var INSIDE = Array.from({ length: SIZE * SIZE }, (_, i) => at(i % SIZE, Math.floor(i / SIZE)));
  var BRIDGES = [
    [WIDE + 1, 1, WIDE],
    [2 * WIDE - 1, WIDE, WIDE - 1],
    [WIDE - 2, WIDE - 1, -1]
  ];
  var REACH = {
    near: [[0, 1], [1, 1]],
    far: [[1, 2], [0, 2], [2, 2]],
    room: [[1, 0], [2, 1], [3, 2]]
  };
  var EDGES = [
    { side: 1, line: (i) => at(i, 2), ways: [[1, -WIDE], [-1, 1 - WIDE]] },
    { side: 1, line: (i) => at(i, SIZE - 3), ways: [[-1, WIDE], [1, WIDE - 1]] },
    { side: -1, line: (i) => at(2, i), ways: [[WIDE, -1], [-WIDE, WIDE - 1]] },
    { side: -1, line: (i) => at(SIZE - 3, i), ways: [[-WIDE, 1], [WIDE, 1 - WIDE]] }
  ];
  var ALL = -1;
  function bits(n) {
    n -= n >>> 1 & 1431655765;
    n = (n & 858993459) + (n >>> 2 & 858993459);
    return Math.imul(n + (n >>> 4) & 252645135, 16843009) >>> 24;
  }
  function* lots(stones, { boards, joins }, seed) {
    const owner = stones.map((stone2) => stone2 === 1 ? ALL : 0);
    const empty = INSIDE.filter((c) => stones[c] === 0);
    const pairs = joins ? sure(stones) : [];
    for (let lot = 0; lot < boards; lot++) {
      if (lot % 2) for (const c of empty) owner[c] = ~owner[c];
      else {
        for (const c of empty) {
          seed ^= seed << 13;
          seed ^= seed >>> 17;
          seed ^= seed << 5;
          owner[c] = seed;
        }
        for (const [a, b] of pairs) owner[b] = ~owner[a];
      }
      yield owner;
    }
  }
  function sure(stones) {
    const out = [];
    const taken = /* @__PURE__ */ new Set();
    stones.forEach((stone2, c) => {
      if (stone2 === 0) return;
      for (const [to, a, b] of BRIDGES) {
        if (stones[c + to] !== stone2 || stones[c + a] !== 0 || stones[c + b] !== 0) continue;
        if (taken.has(c + a) || taken.has(c + b)) continue;
        taken.add(c + a).add(c + b);
        out.push([c + a, c + b]);
      }
    });
    for (const { side, line, ways } of EDGES) {
      for (let i = 0; i < SIZE; i++) {
        const c = line(i);
        if (stones[c] !== side) continue;
        for (const [along, toward] of ways) {
          const cells = (steps) => steps.map(([a, t]) => c + a * along + t * toward);
          const [near, far] = [cells(REACH.near), cells(REACH.far)];
          const all = [...near, ...far, ...cells(REACH.room)];
          if (!all.every((k) => stones[k] === 0 && !taken.has(k))) continue;
          for (const k of all) taken.add(k);
          out.push([near[0], near[1]], [far[0], far[1]], [far[0], far[2]]);
          break;
        }
      }
    }
    return out;
  }
  function joined(owner, flip, from) {
    const reach = new Array(CELLS).fill(0);
    for (let i2 = 0; i2 < SIZE + 1; i2++) {
      if (from === "top") reach[at(i2, -1)] = ALL;
      else if (from === "bottom") reach[at(i2 - 1, SIZE)] = ALL;
      else if (from === "left") reach[at(-1, i2)] = ALL;
      else reach[at(SIZE, i2 - 1)] = ALL;
    }
    let i = from === "top" || from === "left" ? 0 : INSIDE.length - 1;
    let step = i === 0 ? 1 : -1;
    for (let changed = true; changed; step = -step, i += step) {
      changed = false;
      for (; i >= 0 && i < INSIDE.length; i += step) {
        const c = INSIDE[i];
        const is = reach[c];
        const may = (owner[c] ^ flip) & ~is;
        if (may === 0) continue;
        const more = may & (reach[c - 1] | reach[c + 1] | reach[c - WIDE] | reach[c + WIDE] | reach[c - WIDE + 1] | reach[c + WIDE - 1]);
        if (more === 0) continue;
        reach[c] = is | more;
        changed = true;
      }
    }
    return reach;
  }
  var around = (reach, c) => reach[c - 1] | reach[c + 1] | reach[c - WIDE] | reach[c + WIDE] | reach[c - WIDE + 1] | reach[c + WIDE - 1];
  function through(reach, far) {
    let won = 0;
    for (let i = 0; i < SIZE; i++) won |= reach[far === "bottom" ? at(i, SIZE - 1) : at(SIZE - 1, i)];
    return won;
  }
  function stonesNeeded(stones, side) {
    const from = (near) => {
      const need = new Array(CELLS).fill(Infinity);
      let now = [];
      for (let i = 0; i <= SIZE; i++) {
        const k = near ? i : i - 1;
        const c = side === 1 ? at(k, near ? -1 : SIZE) : at(near ? -1 : SIZE, k);
        need[c] = 0;
        now.push(c);
      }
      for (let n = 0; now.length; n++) {
        const next = [];
        for (const c of now) {
          if (need[c] !== n) continue;
          for (const d of [-1, 1, -WIDE, WIDE, 1 - WIDE, WIDE - 1]) {
            const to = c + d;
            const stone2 = stones[to];
            if (stone2 === void 0 || stone2 === -side || need[to] <= n || !BOARD.has(to)) continue;
            const cost = n + (stone2 === 0 ? 1 : 0);
            if (cost >= need[to]) continue;
            need[to] = cost;
            (stone2 === 0 ? next : now).push(to);
          }
        }
        now = next;
      }
      return need;
    };
    const [a, b] = [from(true), from(false)];
    return a.map((n, c) => n + b[c] - (stones[c] === 0 ? 1 : 0));
  }
  var BOARD = new Set(INSIDE);
  function bordered(stones) {
    const out = new Array(CELLS).fill(0);
    for (let i = -1; i <= SIZE; i++) {
      out[at(-1, i)] = out[at(SIZE, i)] = -1;
    }
    for (let i = -1; i <= SIZE; i++) out[at(i, -1)] = out[at(i, SIZE)] = 1;
    stones.forEach((s, i) => out[INSIDE[i]] = s);
    return out;
  }
  function imagine(stones, thinking, seed) {
    const gains = new Array(CELLS).fill(0);
    let won = 0;
    for (const owner of lots(stones, thinking, seed)) {
      const top = joined(owner, 0, "top");
      const wins = through(top, "bottom");
      won += bits(wins);
      if (wins === ALL) continue;
      const bottom = joined(owner, 0, "bottom");
      for (const c of INSIDE) if (stones[c] === 0) gains[c] += bits(around(top, c) & around(bottom, c) & ~wins);
    }
    return { won, with: gains.map((g) => won + g) };
  }
  function answered(stones, thinking, seed) {
    const losses = new Array(CELLS).fill(0);
    let won = 0;
    for (const owner of lots(stones, thinking, seed)) {
      const left = joined(owner, ALL, "left");
      const wins = ~through(left, "right");
      won += bits(wins);
      if (wins === 0) continue;
      const right = joined(owner, ALL, "right");
      for (const c of INSIDE) if (stones[c] === 0) losses[c] += bits(around(left, c) & around(right, c) & wins);
    }
    return won - Math.max(...losses);
  }
  var inset = (cell) => {
    const [x, y] = [cell % SIZE, Math.floor(cell / SIZE)];
    return Math.min(x, y, SIZE - 1 - x, SIZE - 1 - y);
  };
  var swaps = (first) => inset(first) >= 2;
  var opening = (random) => random.pick([[2, 1], [1, 3], [8, 9], [9, 7]].map(([x, y]) => x + y * SIZE));
  function choose(stones, level, random) {
    const thinking = typeof level === "string" ? LEVELS[level] : level;
    const board = bordered(stones);
    const seed = random.int(1, 2147483647);
    const empty = INSIDE.filter((c) => board[c] === 0);
    const place = (c) => INSIDE.indexOf(c);
    const { won, with: wins } = imagine(board, thinking, seed);
    const most = thinking.boards * 32;
    const settled = won === most ? 1 : Math.max(...empty.map((c) => wins[c])) === 0 ? -1 : 0;
    const need = settled === 0 ? null : stonesNeeded(board, settled);
    const worth = (c) => need ? -need[c] : wins[c];
    const best = random.shuffle(empty).sort((a, b) => worth(b) - worth(a));
    if (random.int(1, 100) <= thinking.slips) return place(best[random.int(0, Math.min(best.length, 12) - 1)]);
    if (thinking.replies === 0) return place(best[0]);
    let found = best[0];
    let top = -1;
    for (const c of best.slice(0, thinking.replies)) {
      board[c] = 1;
      const left = answered(board, thinking, seed);
      board[c] = 0;
      if (left > top) [found, top] = [c, left];
    }
    return place(found);
  }

  // games/hex/game.ts
  var CELL = 3;
  var STONES = Math.ceil(SIZE * SIZE / 2);
  var RED = "#d23a32";
  var BLUE = "#2f6fd0";
  var image = (path) => ({ kind: "image", path });
  var stone = (seat, color) => ({
    appearance: {
      shape: "token",
      // Corner to corner.
      diameter: Math.round(CELL * 0.92 * 2 / Math.sqrt(3) * 100) / 100,
      height: 0.8,
      sides: 6,
      color,
      image: `${seat}`
    },
    // The last one put down has a dot, and the winning chain is lit up.
    states: { stone: {}, last: { image: `${seat}-last` }, won: { image: `${seat}-won` } },
    ready: true,
    physics: false
  });
  var toCell = (x, y) => ({ col: x + Math.floor(y / 2), row: SIZE - 1 - y });
  var fromCell = ({ col, row: row2 }) => {
    const y = SIZE - 1 - row2;
    return { x: col - Math.floor(y / 2), y };
  };
  var nameOf = (cell) => {
    const { x, y } = fromCell(cell);
    return `${String.fromCharCode(97 + x)}${y + 1}`;
  };
  var mirrored = (cell) => {
    const { x, y } = fromCell(cell);
    return toCell(y, x);
  };
  var COLS = SIZE + Math.floor((SIZE - 1) / 2);
  var MASK = Array.from(
    { length: SIZE },
    (_, row2) => Array.from({ length: COLS }, (_2, col) => {
      const { x } = fromCell({ col, row: row2 });
      return x >= 0 && x < SIZE ? "x" : ".";
    }).join("")
  );
  var manifest = defineManifest({
    id: "org.tabletop.hex",
    name: "Hex",
    about: "Invented by Piet Hein in 1942, and again by John Nash a few years later.",
    version: "0.1.0",
    sdk: 0,
    seats: [
      { id: "red", name: "Red", color: RED, side: 0 },
      { id: "blue", name: "Blue", color: BLUE, side: 180 }
    ],
    // Wider than the board, so that its corners are in sight on a phone, and beside the panels.
    table: { size: [66, 50] },
    assets: {
      cover: image("cover.webp"),
      board: image("board.svg"),
      red: image("red.svg"),
      "red-last": image("red-last.svg"),
      "red-won": image("red-won.svg"),
      blue: image("blue.svg"),
      "blue-last": image("blue-last.svg"),
      "blue-won": image("blue-won.svg")
    },
    prototypes: {
      board: { appearance: { shape: "board", size: [56, 36], thickness: 1, image: "board" }, fixed: true },
      "red-stone": stone("red", RED),
      "blue-stone": stone("blue", BLUE)
    },
    zones: {
      // A quarter of a cell to the right, which puts the rhombus in the middle.
      board: { kind: "grid", shape: "hex", at: [CELL / 4, 0], cols: COLS, rows: SIZE, cell: CELL, mask: MASK },
      "red-stones": { kind: "area", at: [0, 22], size: [42, 5] },
      "blue-stones": { kind: "area", at: [0, -22], size: [42, 5], rotation: 180 }
    },
    objects: [{ proto: "board", at: { free: [0, 0, 0] } }],
    options: {
      swap: { label: "Swap rule", choices: ["on", "off"], default: "on" },
      level: { label: "How well the computer plays", choices: ["easy", "medium", "hard"], default: "medium" }
    }
  });
  var SEATS = ["red", "blue"];
  var NAME = { red: "Red", blue: "Blue" };
  var EDGES2 = { red: "the near and far edges", blue: "the left and right edges" };
  var other = (seat) => seat === "red" ? "blue" : "red";
  var supply = (seat) => seat === "red" ? "red-stones" : "blue-stones";
  var maySwap = (options, state) => options.swap === "on" && state.turns === 1;
  function edgesOf(seat, cell) {
    const { x, y } = fromCell(cell);
    const along = seat === "red" ? y : x;
    return { first: along === 0, second: along === SIZE - 1 };
  }
  function chain(table, seat) {
    const board = table.grid("board");
    const key = (c) => c.col + c.row * COLS;
    const mine = new Map(table.objects({ zone: "board", owner: seat }).map((o) => [key(board.cellOf(o.location)), board.cellOf(o.location)]));
    const from = /* @__PURE__ */ new Map();
    const todo = [...mine.values()].filter((c) => edgesOf(seat, c).first);
    for (const c of todo) from.set(key(c), null);
    for (const cell of todo) {
      if (edgesOf(seat, cell).second) {
        const out = [];
        for (let c = cell; c; c = from.get(key(c))) out.push(c);
        return out;
      }
      for (const next of hexNeighbours(cell)) {
        if (next.col < 0 || next.col >= COLS || !mine.has(key(next)) || from.has(key(next))) continue;
        from.set(key(next), cell);
        todo.push(next);
      }
    }
    return null;
  }
  function markLast(table, cell) {
    for (const o of table.objects({ zone: "board", state: "last" })) table.setState(o.id, "stone");
    table.setState(table.grid("board").top(cell).id, "last");
  }
  function passTurn({ state, setActive }) {
    state.turns += 1;
    state.turn = other(state.turn);
    setActive([state.turn]);
  }
  function swap(ctx) {
    const { table } = ctx;
    const first = table.objects({ zone: "board" })[0];
    const was = table.grid("board").cellOf(first.location);
    const is = mirrored(was);
    table.setState(first.id, "stone");
    table.move(first.id, { zone: supply("red") });
    table.move(table.pile(supply("blue")).top().id, { zone: "board", cell: is });
    markLast(table, is);
    ctx.log(`Blue swaps: Red's ${nameOf(was)} is now Blue's ${nameOf(is)}`);
    passTurn(ctx);
  }
  var game_default = defineGame(manifest, {
    setup({ table, setActive }) {
      for (const seat of SEATS) {
        for (let i = 0; i < STONES; i++) table.spawn(`${seat}-stone`, { zone: supply(seat) }, { owner: seat, state: "stone" });
      }
      setActive(["red"]);
      return { turn: "red", turns: 0, resigning: [] };
    },
    handle(intent, ctx) {
      const { table, state } = ctx;
      if (intent.kind === "button") {
        const { seat: seat2 } = intent;
        if (intent.button === "swap") return swap(ctx);
        state.resigning = state.resigning.filter((s) => s !== seat2);
        if (intent.button === "resign") state.resigning.push(seat2);
        if (intent.button === "resign:yes") {
          ctx.end({ winners: [other(seat2)], reason: `${NAME[seat2]} resigned.`, points: { [other(seat2)]: 1 } });
        }
        return;
      }
      if (intent.kind !== "move") return ctx.reject("Put your stones on the board.");
      const seat = state.turn;
      if (intent.seat !== seat) return ctx.reject("It isn't your turn.");
      const object = table.object(intent.object);
      if (!object || object.owner !== seat) return ctx.reject("That isn't one of your stones.");
      const board = table.grid("board");
      if (board.cellOf(intent.from)) return ctx.reject("A stone stays where it was put.");
      const to = board.cellOf(intent.to);
      if (!to) return ctx.reject("Put it on one of the board's cells.");
      if (board.top(to)) return ctx.reject("There's a stone there already.");
      ctx.perform();
      markLast(table, to);
      ctx.log(`${NAME[seat]} plays ${nameOf(to)}`);
      const won = chain(table, seat);
      if (won) {
        for (const cell of won) table.setState(board.top(cell).id, "won");
        ctx.end({ winners: [seat], reason: `${NAME[seat]} joins ${EDGES2[seat]}.`, points: { [seat]: 1 } });
        return;
      }
      passTurn(ctx);
      ctx.provisional();
    },
    hints(seat, object, { table, state, result }) {
      const o = table.object(object);
      const board = table.grid("board");
      if (result || seat !== state.turn || o?.owner !== seat || board.cellOf(o.location)) return [];
      const taken = new Set(table.objects({ zone: "board" }).map((s) => nameOf(board.cellOf(s.location))));
      return board.cells().filter((cell) => !taken.has(nameOf(cell))).map((cell) => ({ zone: "board", cell }));
    },
    bot(seat, { table, state, options, random }) {
      const index = (cell2) => {
        const { x, y } = fromCell(seat === "red" ? cell2 : mirrored(cell2));
        return x + y * SIZE;
      };
      const board = table.grid("board");
      const stones = new Array(SIZE * SIZE).fill(0);
      for (const o of table.objects({ zone: "board" })) stones[index(board.cellOf(o.location))] = o.owner === seat ? 1 : -1;
      if (maySwap(options, state) && swaps(stones.indexOf(-1))) return { kind: "button", button: "swap" };
      const at2 = state.turns === 0 && options.swap === "on" ? opening(random) : choose(stones, options.level, random);
      const cell = toCell(at2 % SIZE, Math.floor(at2 / SIZE));
      return { kind: "move", object: table.pile(supply(seat)).top().id, to: { zone: "board", cell: seat === "red" ? cell : mirrored(cell) } };
    },
    status(seat, { state, options, result }) {
      if (result) return `${NAME[result.winners[0]]} wins`;
      if (seat !== state.turn) return `${NAME[state.turn]} to move`;
      return maySwap(options, state) ? "Your move, or swap" : "Your move";
    },
    ui(seat, { state, options, result }) {
      const panels = [
        {
          id: "rules",
          title: "How to play",
          place: "right",
          body: [
            text("Take turns putting a stone on any empty cell. Stones never move.", "muted"),
            text("Join your two edges with an unbroken chain to win. They're the ones in your colour.", "strong"),
            text("There are no draws: the only way to stop the other chain is to finish yours.", "muted"),
            ...options.swap === "on" ? [text("Going first is a big advantage, so after Red's first stone, Blue may swap: it becomes Blue's, mirrored to suit Blue's edges, and Red plays again.", "muted")] : [],
            text(manifest.about, "muted")
          ]
        }
      ];
      if (result || seat === null) return panels;
      const actions = state.resigning.includes(seat) ? [text("Resign the game?", "strong"), row(button("resign:yes", "Yes, resign"), button("resign:no", "Play on"))] : [
        ...seat === state.turn && maySwap(options, state) ? [button("swap", "Swap: take Red's stone", { primary: true })] : [],
        button("resign", "Resign")
      ];
      panels.push({ id: "actions", place: "bottom", body: actions });
      return panels;
    }
  });
  return __toCommonJS(game_exports);
})();
