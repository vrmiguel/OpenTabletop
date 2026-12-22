// The packs' own art, drawn here so that it's ours to give away: card faces
// and backs, and boards. `npm run art` writes it into each pack's assets
// folder; games/assets.test.ts fails while it is out of date. Chess's pieces
// are models built with zizi3d from games/chess/art/ (`npm run pieces`).
//
// Images are SVG, in tenths of a millimetre for cards and millimetres for
// boards; a board's image is its top face, with the top of the image toward
// -Z (the far side from the seat at side 0).

// ---------------------------------------------------------------- cards

const RED = "#bf2530";
const BLACK = "#1d1d1f";
const SUITS = ["S", "H", "D", "C"] as const;
const RANKS = ["A", "2", "3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K"] as const;
type Suit = (typeof SUITS)[number];

/** Each suit in a box from -0.5 to 0.5. */
const SUIT_PATH: Record<Suit, string> = {
  S:
    "M0,-0.5 C0.1,-0.35 0.5,-0.12 0.5,0.1 C0.5,0.28 0.36,0.36 0.24,0.36 C0.14,0.36 0.06,0.3 0.03,0.22 " +
    "C0.05,0.34 0.1,0.44 0.18,0.5 L-0.18,0.5 C-0.1,0.44 -0.05,0.34 -0.03,0.22 C-0.06,0.3 -0.14,0.36 -0.24,0.36 " +
    "C-0.36,0.36 -0.5,0.28 -0.5,0.1 C-0.5,-0.12 -0.1,-0.35 0,-0.5 Z",
  H:
    "M0,0.45 C-0.1,0.3 -0.5,0.05 -0.5,-0.18 C-0.5,-0.38 -0.33,-0.48 -0.2,-0.48 C-0.1,-0.48 -0.02,-0.4 0,-0.3 " +
    "C0.02,-0.4 0.1,-0.48 0.2,-0.48 C0.33,-0.48 0.5,-0.38 0.5,-0.18 C0.5,0.05 0.1,0.3 0,0.45 Z",
  D: "M0,-0.5 L0.38,0 L0,0.5 L-0.38,0 Z",
  C:
    "M0.03,0.05 C0.05,0.3 0.1,0.42 0.18,0.5 L-0.18,0.5 C-0.1,0.42 -0.05,0.3 -0.03,0.05 Z " +
    "M0,-0.45 a0.21,0.21 0 1,0 0.001,0 Z M-0.24,-0.12 a0.21,0.21 0 1,0 0.001,0 Z M0.24,-0.12 a0.21,0.21 0 1,0 0.001,0 Z " +
    "M0,-0.12 a0.12,0.12 0 1,0 0.001,0 Z",
};

const colorOf = (suit: Suit) => (suit === "H" || suit === "D" ? RED : BLACK);

/** A suit sign, `size` across, centred at (x, y); upside down in a card's lower half. */
function pip(suit: Suit, x: number, y: number, size: number, flip = false): string {
  const turn = flip ? " rotate(180)" : "";
  return `<path d="${SUIT_PATH[suit]}" transform="translate(${x} ${y})${turn} scale(${size})"/>`;
}

const CARD = [630, 880] as const;
const [L, C, R] = [205, 315, 425];

/** Where the pips go on a number card, by rank. */
const PIPS: Record<string, [number, number][]> = {
  A: [[C, 440]],
  "2": [[C, 210], [C, 670]],
  "3": [[C, 210], [C, 440], [C, 670]],
  "4": [[L, 210], [R, 210], [L, 670], [R, 670]],
  "5": [[L, 210], [R, 210], [C, 440], [L, 670], [R, 670]],
  "6": [[L, 210], [R, 210], [L, 440], [R, 440], [L, 670], [R, 670]],
  "7": [[L, 210], [R, 210], [C, 325], [L, 440], [R, 440], [L, 670], [R, 670]],
  "8": [[L, 210], [R, 210], [C, 325], [L, 440], [R, 440], [C, 555], [L, 670], [R, 670]],
  "9": [[L, 210], [R, 210], [L, 363], [R, 363], [C, 440], [L, 517], [R, 517], [L, 670], [R, 670]],
  "10": [[L, 210], [R, 210], [C, 287], [L, 363], [R, 363], [L, 517], [R, 517], [C, 593], [L, 670], [R, 670]],
};

function cardFace(rank: string, suit: Suit): string {
  const [w, h] = CARD;
  const index = (flip: boolean) =>
    `<g${flip ? ` transform="rotate(180 ${w / 2} ${h / 2})"` : ""}>` +
    `<text x="70" y="135" font-size="${rank === "10" ? 92 : 110}" text-anchor="middle" font-family="Georgia, 'Times New Roman', serif" font-weight="bold"${rank === "10" ? ' letter-spacing="-8"' : ""}>${rank}</text>` +
    pip(suit, 70, 195, 66) +
    `</g>`;
  let middle: string;
  const pips = PIPS[rank];
  if (pips) {
    const size = rank === "A" ? 250 : 112;
    middle = pips.map(([x, y]) => pip(suit, x, y, size, y > 450)).join("");
  } else {
    // Court cards: a framed panel with the letter and the suit, top and bottom.
    const half = (flip: boolean) =>
      `<g${flip ? ` transform="rotate(180 ${w / 2} ${h / 2})"` : ""}>` +
      `<text x="${w / 2}" y="395" font-size="230" text-anchor="middle" font-family="Georgia, 'Times New Roman', serif" font-weight="bold">${rank}</text>` +
      pip(suit, w / 2 + 120, 250, 70) +
      `</g>`;
    middle =
      `<rect x="140" y="140" width="${w - 280}" height="${h - 280}" rx="18" fill="${suit === "H" || suit === "D" ? "#fbe9e6" : "#e9ecf3"}" stroke="currentColor" stroke-width="8"/>` +
      `<line x1="150" y1="${h / 2}" x2="${w - 150}" y2="${h / 2}" stroke="currentColor" stroke-width="4"/>` +
      half(false) +
      half(true);
  }
  return (
    `<g color="${colorOf(suit)}" fill="${colorOf(suit)}">` +
    `<rect x="4" y="4" width="${w - 8}" height="${h - 8}" rx="42" fill="#fbfaf6" stroke="#c9c4b8" stroke-width="4"/>` +
    index(false) +
    index(true) +
    middle +
    `</g>`
  );
}

/** Every card, a row per suit (S, H, D, C) and a column per rank (A to K). */
export function cardSheet(): string {
  const [w, h] = CARD;
  const cells = SUITS.flatMap((suit, row) =>
    RANKS.map((rank, col) => `<g transform="translate(${col * w} ${row * h})">${cardFace(rank, suit)}</g>`),
  );
  return svg(w * 13, h * 4, cells.join("\n"));
}

export function cardBack(): string {
  const [w, h] = CARD;
  return svg(
    w,
    h,
    `<defs><pattern id="lattice" width="60" height="60" patternUnits="userSpaceOnUse">` +
      `<rect width="60" height="60" fill="#1f3d7a"/>` +
      `<path d="M30,4 L56,30 L30,56 L4,30 Z" fill="none" stroke="#c9d6f2" stroke-width="5"/>` +
      `<circle cx="30" cy="30" r="6" fill="#c9d6f2"/></pattern></defs>` +
      `<rect x="4" y="4" width="${w - 8}" height="${h - 8}" rx="42" fill="#fbfaf6" stroke="#c9c4b8" stroke-width="4"/>` +
      `<rect x="40" y="40" width="${w - 80}" height="${h - 80}" rx="20" fill="url(#lattice)"/>` +
      `<rect x="40" y="40" width="${w - 80}" height="${h - 80}" rx="20" fill="none" stroke="#1f3d7a" stroke-width="10"/>`,
  );
}

// ---------------------------------------------------------------- boards

const WOOD = "#5b3a21";
const SERIF = `font-family="Georgia, 'Times New Roman', serif"`;

/** An 8×8 board, 5 cm squares in a 2 cm frame, row 0 nearest +Z, a1 dark. */
function squares(light: string, dark: string, labels: boolean): string {
  const parts = [`<rect width="440" height="440" fill="${WOOD}"/>`];
  for (let row = 0; row < 8; row++) {
    for (let col = 0; col < 8; col++) {
      const x = 20 + col * 50;
      const y = 20 + (7 - row) * 50;
      parts.push(`<rect x="${x}" y="${y}" width="50" height="50" fill="${(row + col) % 2 === 0 ? dark : light}"/>`);
    }
  }
  parts.push(`<rect x="19" y="19" width="402" height="402" fill="none" stroke="#2e1d10" stroke-width="2"/>`);
  if (labels) {
    const text = (x: number, y: number, s: string) =>
      `<text x="${x}" y="${y}" font-size="11" fill="#e8d3ad" text-anchor="middle" ${SERIF}>${s}</text>`;
    for (let i = 0; i < 8; i++) {
      const file = "abcdefgh"[i]!;
      parts.push(text(45 + i * 50, 434, file), text(45 + i * 50, 14, file));
      parts.push(text(10, 49 + (7 - i) * 50, String(i + 1)), text(430, 49 + (7 - i) * 50, String(i + 1)));
    }
  }
  return svg(440, 440, parts.join("\n"));
}

export const chessBoard = () => squares("#ecd8b0", "#a8744a", true);
export const checkersBoard = () => squares("#e8dcc0", "#2f5a3f", false);

/**
 * 56 × 30 cm: 13 columns of 4 cm (the bar in the middle), points running from
 * the middle out toward each long edge, as the client stacks checkers on them.
 * Row 0 (+Z, the bottom of the image) is White's side.
 */
export function backgammonBoard(): string {
  const parts = [`<rect width="560" height="300" fill="${WOOD}"/>`, `<rect x="20" y="10" width="520" height="280" fill="#1f4a33"/>`];
  for (let col = 0; col < 13; col++) {
    if (col === 6) continue;
    const x = 20 + col * 40;
    for (const row of [0, 1]) {
      const fill = (col + row) % 2 === 0 ? "#e6d2a6" : "#9b3129";
      const [base, tip] = row === 0 ? [152, 288] : [148, 12];
      parts.push(`<path d="M${x + 2},${base} L${x + 38},${base} L${x + 20},${tip} Z" fill="${fill}"/>`);
    }
  }
  parts.push(`<rect x="260" y="0" width="40" height="300" fill="${WOOD}"/>`);
  parts.push(`<rect x="262" y="10" width="36" height="280" fill="none" stroke="#2e1d10" stroke-width="1.5"/>`);
  parts.push(`<rect x="19" y="9" width="522" height="282" fill="none" stroke="#2e1d10" stroke-width="2"/>`);
  return svg(560, 300, parts.join("\n"));
}

// ---------------------------------------------------------------- hexbugs

const BUG_COLOR = { queen: "#e0a82e", beetle: "#2f8f83", spider: "#c0532f", grasshopper: "#79a83a", ant: "#8a4fa0" } as const;
type BugKind = keyof typeof BUG_COLOR;
const IVORY = "#ece3cf";
const EBONY = "#2a2825";

/** Pointy-topped hexagon's corners, centred at (x, y). */
const hexPoints = (x: number, y: number, r: number) =>
  Array.from({ length: 6 }, (_, k) => {
    const a = (k * Math.PI) / 3;
    return `${(x + r * Math.sin(a)).toFixed(1)},${(y - r * Math.cos(a)).toFixed(1)}`;
  }).join(" ");

/** Legs, mirrored: each a polyline on the right, given as [x, y] pairs. */
function legs(ink: string, width: number, ...paths: number[][]): string {
  return paths
    .flatMap((p) => {
      const right = p.join(",");
      const left = p.map((v, i) => (i % 2 === 0 ? 200 - v : v)).join(",");
      return [right, left].map(
        (pts) => `<polyline points="${pts}" fill="none" stroke="${ink}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"/>`,
      );
    })
    .join("");
}

/**
 * A bug, head up, in a 200 × 200 frame: drawn in its own colour, with legs and
 * lines in `ink`, which stands out from the tile.
 */
function bug(kind: BugKind, ink: string): string {
  const c = BUG_COLOR[kind];
  const line = `stroke="${ink}" stroke-width="3"`;
  switch (kind) {
    case "queen":
      return [
        legs(ink, 4, [112, 104, 134, 112, 140, 128], [112, 116, 130, 132, 132, 148], [110, 128, 122, 148, 118, 162]),
        // Wings, then the striped body over them.
        `<ellipse cx="70" cy="92" rx="30" ry="15" transform="rotate(-28 70 92)" fill="#fdf8ea" fill-opacity="0.85" ${line}/>`,
        `<ellipse cx="130" cy="92" rx="30" ry="15" transform="rotate(28 130 92)" fill="#fdf8ea" fill-opacity="0.85" ${line}/>`,
        `<clipPath id="bee"><ellipse cx="100" cy="118" rx="25" ry="38"/></clipPath>`,
        `<ellipse cx="100" cy="118" rx="25" ry="38" fill="${c}"/>`,
        `<g clip-path="url(#bee)" fill="#2a2825"><rect x="70" y="104" width="60" height="8"/><rect x="70" y="122" width="60" height="8"/><rect x="70" y="140" width="60" height="8"/></g>`,
        `<ellipse cx="100" cy="118" rx="25" ry="38" fill="none" ${line}/>`,
        `<circle cx="100" cy="74" r="13" fill="#2a2825" ${line}/>`,
        `<path d="M94,64 Q88,50 80,46 M106,64 Q112,50 120,46" fill="none" stroke="${ink}" stroke-width="3" stroke-linecap="round"/>`,
        // Her crown.
        `<polygon points="86,62 84,46 93,54 100,40 107,54 116,46 114,62" fill="${c}" ${line} stroke-linejoin="round"/>`,
      ].join("");
    case "beetle":
      return [
        legs(ink, 5, [126, 90, 146, 80, 152, 64], [130, 112, 152, 114, 160, 104], [126, 136, 146, 150, 150, 166]),
        `<path d="M86,62 Q80,46 72,42 M114,62 Q120,46 128,42" fill="none" stroke="${ink}" stroke-width="4" stroke-linecap="round"/>`,
        `<ellipse cx="100" cy="68" rx="18" ry="12" fill="${ink}"/>`,
        `<ellipse cx="100" cy="114" rx="36" ry="44" fill="${c}" ${line}/>`,
        `<path d="M100,72 L100,158" ${line}/>`,
        `<path d="M66,96 Q100,84 134,96" fill="none" ${line}/>`,
        `<ellipse cx="84" cy="114" rx="6" ry="12" fill="#ffffff" fill-opacity="0.35"/>`,
        `<ellipse cx="116" cy="114" rx="6" ry="12" fill="#ffffff" fill-opacity="0.35"/>`,
      ].join("");
    case "spider":
      return [
        legs(
          ink,
          4.5,
          [108, 88, 136, 58, 150, 66],
          [110, 94, 148, 84, 164, 96],
          [110, 100, 148, 116, 160, 134],
          [108, 106, 134, 138, 140, 160],
        ),
        `<circle cx="100" cy="128" r="28" fill="${c}" ${line}/>`,
        `<circle cx="100" cy="90" r="16" fill="${c}" ${line}/>`,
        `<path d="M100,112 L110,128 L100,144 L90,128 Z" fill="${ink}"/>`,
        `<circle cx="94" cy="84" r="3" fill="${ink}"/><circle cx="106" cy="84" r="3" fill="${ink}"/>`,
      ].join("");
    case "grasshopper":
      return [
        legs(ink, 4, [108, 74, 126, 62, 134, 70], [108, 90, 126, 92, 134, 102]),
        // The long hind legs: a thick thigh, folded back on a thin shin.
        `<path d="M110,108 L138,144" stroke="${c}" stroke-width="13" stroke-linecap="round"/>`,
        `<path d="M90,108 L62,144" stroke="${c}" stroke-width="13" stroke-linecap="round"/>`,
        `<polyline points="138,144 126,160 133,165" fill="none" stroke="${ink}" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>`,
        `<polyline points="62,144 74,160 67,165" fill="none" stroke="${ink}" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>`,
        `<path d="M95,50 Q86,30 70,30 M105,50 Q114,30 130,30" fill="none" stroke="${ink}" stroke-width="3" stroke-linecap="round"/>`,
        `<ellipse cx="100" cy="110" rx="15" ry="50" fill="${c}" ${line}/>`,
        `<path d="M100,78 L100,156" stroke="${ink}" stroke-width="2" stroke-opacity="0.6"/>`,
        `<ellipse cx="100" cy="62" rx="13" ry="14" fill="${c}" ${line}/>`,
        `<circle cx="94" cy="58" r="3" fill="${ink}"/><circle cx="106" cy="58" r="3" fill="${ink}"/>`,
      ].join("");
    case "ant":
      return [
        legs(ink, 4, [104, 88, 128, 72, 138, 56], [106, 96, 134, 98, 148, 92], [104, 104, 128, 124, 134, 146]),
        `<polyline points="94,58 84,40 70,34" fill="none" stroke="${ink}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>`,
        `<polyline points="106,58 116,40 130,34" fill="none" stroke="${ink}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>`,
        `<ellipse cx="100" cy="136" rx="21" ry="28" fill="${c}" ${line}/>`,
        `<ellipse cx="100" cy="96" rx="10" ry="16" fill="${c}" ${line}/>`,
        `<circle cx="100" cy="66" r="14" fill="${c}" ${line}/>`,
      ].join("");
  }
}

/** A tile's top: its colour to the edges (only the hexagon shows), a bevel, and its bug. */
function bugTile(kind: BugKind, color: "white" | "black"): string {
  const [face, ink] = color === "white" ? [IVORY, EBONY] : [EBONY, IVORY];
  return svg(
    200,
    200,
    `<rect width="200" height="200" fill="${face}"/>` +
      `<polygon points="${hexPoints(100, 100, 90)}" fill="none" stroke="${ink}" stroke-opacity="0.22" stroke-width="3"/>` +
      bug(kind, ink),
  );
}

/** The box art: a little hive, seen from above. */
export function hexbugsCover(): string {
  const r = 30;
  const w = r * Math.sqrt(3);
  const tiles: [q: number, row: number, kind: BugKind, color: "white" | "black"][] = [
    [0, 0, "queen", "white"],
    [1, 0, "spider", "black"],
    [-1, 0, "ant", "white"],
    [0.5, -1, "grasshopper", "black"],
    [-0.5, -1, "beetle", "white"],
    [0.5, 1, "ant", "black"],
    [1.5, 1, "queen", "black"],
  ];
  const parts = tiles.map(([q, row, kind, color]) => {
    const x = 150 + (q - 0.25) * w;
    const y = 78 + row * r * 1.5;
    const [face, ink] = color === "white" ? [IVORY, EBONY] : [EBONY, IVORY];
    const s = (r * 0.95) / 100;
    return (
      `<polygon points="${hexPoints(x + 2, y + 6, r * 0.95)}" fill="#000" fill-opacity="0.35"/>` +
      `<polygon points="${hexPoints(x, y + 3, r * 0.95)}" fill="${color === "white" ? "#b9ad93" : "#151412"}"/>` +
      `<polygon points="${hexPoints(x, y, r * 0.95)}" fill="${face}"/>` +
      `<g transform="translate(${x - 100 * s} ${y - 100 * s}) scale(${s})">${bug(kind, ink).replace('id="bee"', `id="bee-${color}"`).replace("url(#bee)", `url(#bee-${color})`)}</g>`
    );
  });
  return svg(300, 160, parts.join("\n"));
}

export const hexbugsArt = (): Record<string, string> => {
  const out: Record<string, string> = { "cover.svg": hexbugsCover() };
  for (const color of ["white", "black"] as const) {
    for (const kind of Object.keys(BUG_COLOR) as BugKind[]) out[`${color}-${kind}.svg`] = bugTile(kind, color);
  }
  return out;
};

// ---------------------------------------------------------------- four in a row

const FRAME_BLUE = "#2456b0";
const DISC: Record<"red" | "yellow", [face: string, rim: string]> = {
  red: ["#d23a32", "#a3261f"],
  yellow: ["#f0c23a", "#c99a18"],
};

/** A disc's top: a rim and two moulded rings; a winning disc has a white one too. */
function discTop(color: "red" | "yellow", won: boolean): string {
  const [face, rim] = DISC[color];
  return svg(
    200,
    200,
    `<rect width="200" height="200" fill="${face}"/>` +
      `<circle cx="100" cy="100" r="92" fill="none" stroke="${rim}" stroke-width="10"/>` +
      `<circle cx="100" cy="100" r="62" fill="none" stroke="${rim}" stroke-opacity="0.55" stroke-width="5"/>` +
      `<circle cx="100" cy="100" r="34" fill="${rim}" fill-opacity="0.25"/>` +
      (won ? `<circle cx="100" cy="100" r="76" fill="none" stroke="#fff" stroke-width="12"/>` : ""),
  );
}

/**
 * The frame's face, 39 × 34 cm, standing up: seven columns and six rows of 5 cm
 * cells inside a 2 cm border, row 0 at the bottom. The holes are transparent,
 * so the discs in them show, and the table behind the empty ones.
 */
export function fourInARowFrame(): string {
  const holes: string[] = [];
  const rims: string[] = [];
  for (let col = 0; col < 7; col++) {
    for (let row = 0; row < 6; row++) {
      const x = 20 + col * 50 + 25;
      const y = 340 - 20 - row * 50 - 25;
      holes.push(`<circle cx="${x}" cy="${y}" r="21" fill="#000"/>`);
      rims.push(`<circle cx="${x}" cy="${y}" r="22.5" fill="none" stroke="#3d72d0" stroke-width="3"/>`);
    }
  }
  return svg(
    390,
    340,
    `<defs><mask id="holes"><rect width="390" height="340" fill="#fff"/>\n${holes.join("\n")}\n</mask></defs>\n` +
      `<g mask="url(#holes)">\n<rect width="390" height="340" fill="${FRAME_BLUE}"/>\n` +
      `<rect x="10" y="10" width="370" height="320" rx="6" fill="none" stroke="#1b4390" stroke-width="3"/>\n` +
      `${rims.join("\n")}\n</g>`,
  );
}

/** The box art: the frame upright, with red's winning diagonal lit. */
export function fourInARowCover(): string {
  const cell = 19;
  const w = 7 * cell + 16;
  const h = 6 * cell + 16;
  const x0 = (300 - w) / 2;
  const y0 = 160 - h - 10;
  // By column, bottom up.
  const cols = ["ry", "yr", "yrr", "ryyr", "y", "", ""];
  const win = new Set(["0,0", "1,1", "2,2", "3,3"]);
  const parts = [
    `<rect x="${x0 - 14}" y="${y0 + h - 4}" width="${w + 28}" height="10" rx="3" fill="#163a80"/>`,
    `<rect x="${x0}" y="${y0}" width="${w}" height="${h}" rx="8" fill="${FRAME_BLUE}"/>`,
  ];
  for (let col = 0; col < 7; col++) {
    for (let row = 0; row < 6; row++) {
      const cx = x0 + 8 + col * cell + cell / 2;
      const cy = y0 + h - 8 - row * cell - cell / 2;
      const c = cols[col]![row];
      const fill = c === "r" ? DISC.red[0] : c === "y" ? DISC.yellow[0] : "#10264f";
      parts.push(`<circle cx="${cx}" cy="${cy}" r="7.5" fill="${fill}"/>`);
      if (c) parts.push(`<circle cx="${cx}" cy="${cy}" r="4.8" fill="none" stroke="#000" stroke-opacity="0.18" stroke-width="1.5"/>`);
      if (win.has(`${col},${row}`)) parts.push(`<circle cx="${cx}" cy="${cy}" r="5.6" fill="none" stroke="#fff" stroke-width="1.8"/>`);
    }
  }
  // A yellow disc about to drop.
  const dx = x0 + 8 + 4 * cell + cell / 2;
  parts.push(`<circle cx="${dx}" cy="${y0 - 11}" r="7.5" fill="${DISC.yellow[0]}"/>`);
  return svg(300, 160, parts.join("\n"));
}

export const fourInARowArt = (): Record<string, string> => ({
  "cover.svg": fourInARowCover(),
  "frame.svg": fourInARowFrame(),
  "red.svg": discTop("red", false),
  "red-won.svg": discTop("red", true),
  "yellow.svg": discTop("yellow", false),
  "yellow-won.svg": discTop("yellow", true),
});

// ---------------------------------------------------------------- dominoes

const BONE = "#f4efe2";
const PIP_INK = "#1f1d1b";
/** One tile's face: 300 × 600, a square half each. */
const TILE = [300, 600] as const;

/** Where the pips go in a 300 × 300 half, by count. */
const DOMINO_PIPS: Record<number, [number, number][]> = {
  0: [],
  1: [[150, 150]],
  2: [[75, 75], [225, 225]],
  3: [[75, 75], [150, 150], [225, 225]],
  4: [[75, 75], [225, 75], [75, 225], [225, 225]],
  5: [[75, 75], [225, 75], [150, 150], [75, 225], [225, 225]],
  6: [[75, 70], [75, 150], [75, 230], [225, 70], [225, 150], [225, 230]],
};

/** A tile's face: `top` pips in its upper half, `bottom` in its lower, a line and a pin between. */
function tileFace(top: number, bottom: number): string {
  const [w, h] = TILE;
  const half = (n: number, y: number) =>
    DOMINO_PIPS[n]!.map(([px, py]) => `<circle cx="${px}" cy="${y + py}" r="29" fill="${PIP_INK}"/>`).join("");
  return (
    `<rect x="4" y="4" width="${w - 8}" height="${h - 8}" rx="40" fill="${BONE}" stroke="#d9d0bb" stroke-width="6"/>` +
    `<line x1="40" y1="${h / 2}" x2="${w - 40}" y2="${h / 2}" stroke="${PIP_INK}" stroke-width="10" stroke-linecap="round"/>` +
    `<circle cx="${w / 2}" cy="${h / 2}" r="16" fill="#b08d3c" stroke="#7d6228" stroke-width="4"/>` +
    half(top, 0) +
    half(bottom, h / 2)
  );
}

/** Every tile, double six first, by the higher half and then the lower, seven to a row. */
export function dominoSheet(): string {
  const [w, h] = TILE;
  const tiles: string[] = [];
  for (let hi = 6; hi >= 0; hi--) for (let lo = hi; lo >= 0; lo--) tiles.push(tileFace(hi, lo));
  return svg(w * 7, h * 4, tiles.map((t, i) => `<g transform="translate(${(i % 7) * w} ${Math.floor(i / 7) * h})">${t}</g>`).join("\n"));
}

/** A tile's underside: black, with a bone inlay. */
export function dominoBack(): string {
  const [w, h] = TILE;
  return svg(
    w,
    h,
    `<rect x="4" y="4" width="${w - 8}" height="${h - 8}" rx="40" fill="#22201d" stroke="#3a3631" stroke-width="6"/>` +
      `<rect x="70" y="70" width="${w - 140}" height="${h - 140}" rx="24" fill="none" stroke="${BONE}" stroke-opacity="0.35" stroke-width="6"/>` +
      `<circle cx="${w / 2}" cy="${h / 2}" r="22" fill="none" stroke="${BONE}" stroke-opacity="0.5" stroke-width="6"/>`,
  );
}

/** A short line of play: a double crosswise, the rest end to end. */
export function dominoesCover(): string {
  const u = 22; // a tile's short side
  const parts: string[] = [];
  // [x, y] of the middle, whether it lies along the line, and its pips (left or top first).
  const line: [number, number, boolean, number, number][] = [
    [45, 86, true, 2, 5],
    [92, 86, true, 5, 6],
    [127, 86, false, 6, 6],
    [162, 86, true, 6, 3],
    [209, 86, true, 3, 4],
    // Round the corner, its four against the four.
    [245, 74, false, 1, 4],
  ];
  for (const [x, y, along, a, b] of line) {
    const [w, h] = along ? [2 * u, u] : [u, 2 * u];
    const s = u / 300;
    // The face is drawn upright; along the line, turned to read left to right.
    const turn = along ? ` rotate(-90 ${x} ${y})` : "";
    parts.push(
      `<rect x="${x - w / 2 + 2}" y="${y - h / 2 + 5}" width="${w}" height="${h}" rx="3" fill="#000" fill-opacity="0.3"/>`,
      `<rect x="${x - w / 2}" y="${y - h / 2 + 3}" width="${w}" height="${h}" rx="3" fill="#cfc6b1"/>`,
      `<g transform="${turn.trim()} translate(${x - u / 2} ${y - u})"><g transform="scale(${s})">${tileFace(a, b)}</g></g>`,
    );
  }
  // One more, about to be played.
  parts.push(
    `<g transform="rotate(-18 262 128)"><rect x="252" y="110" width="${u}" height="${2 * u}" rx="3" fill="#000" fill-opacity="0.3"/>` +
      `<g transform="translate(250 106) scale(${u / 300})">${tileFace(1, 2)}</g></g>`,
  );
  return svg(300, 160, parts.join("\n"));
}

export const dominoesArt = (): Record<string, string> => ({
  "cover.svg": dominoesCover(),
  "tiles.svg": dominoSheet(),
  "back.svg": dominoBack(),
});

// ---------------------------------------------------------------- arcana

const ARCANA_CARD = [400, 660] as const;
const ARCANA_PAPER = "#f4ecd8";
const ARCANA_NIGHT = "#151426";
const ARCANA_GOLD = "#b89242";
const ARCANA_GOLD_LIGHT = "#e8cb7b";

const ARCANA_SUITS = [
  { key: "W", name: "WANDS", color: "#b82924", tint: "#f0d2cd", accent: "#e86a42" },
  { key: "C", name: "CUPS", color: "#1f5c9e", tint: "#d4e2f0", accent: "#5a9bd4" },
  { key: "S", name: "SWORDS", color: "#1d7849", tint: "#d2e8dc", accent: "#4bb07a" },
  { key: "P", name: "PENTACLES", color: "#b07412", tint: "#efe2c0", accent: "#e2b24a" },
] as const;
type ArcanaSuit = (typeof ARCANA_SUITS)[number];

/** Distinct Minor Arcana suit silhouette centred at (cx, cy) within radius r. */
function arcanaEmblem(suit: ArcanaSuit["key"], cx: number, cy: number, r: number, color: string): string {
  switch (suit) {
    case "W": {
      // Flame staff / wand
      return (
        `<rect x="${(cx - r * 0.14).toFixed(1)}" y="${(cy - r * 0.15).toFixed(1)}" width="${(r * 0.28).toFixed(1)}" height="${(r * 1.1).toFixed(1)}" rx="${(r * 0.1).toFixed(1)}" fill="${color}"/>` +
        `<path d="M${cx},${(cy - r * 1.0).toFixed(1)} C${(cx + r * 0.55).toFixed(1)},${(cy - r * 0.45).toFixed(1)} ${(cx + r * 0.5).toFixed(1)},${(cy + r * 0.05).toFixed(1)} ${cx},${(cy + r * 0.02).toFixed(1)} C${(cx - r * 0.5).toFixed(1)},${(cy + r * 0.05).toFixed(1)} ${(cx - r * 0.55).toFixed(1)},${(cy - r * 0.45).toFixed(1)} ${cx},${(cy - r * 1.0).toFixed(1)} Z" fill="${color}"/>` +
        `<circle cx="${cx}" cy="${(cy - r * 0.3).toFixed(1)}" r="${(r * 0.16).toFixed(1)}" fill="${ARCANA_PAPER}"/>`
      );
    }
    case "C": {
      // Chalice / cup
      return (
        `<path d="M${(cx - r * 0.68).toFixed(1)},${(cy - r * 0.72).toFixed(1)} L${(cx + r * 0.68).toFixed(1)},${(cy - r * 0.72).toFixed(1)} C${(cx + r * 0.62).toFixed(1)},${(cy + r * 0.1).toFixed(1)} ${(cx + r * 0.24).toFixed(1)},${(cy + r * 0.22).toFixed(1)} ${(cx + r * 0.14).toFixed(1)},${(cy + r * 0.28).toFixed(1)} L${(cx + r * 0.14).toFixed(1)},${(cy + r * 0.66).toFixed(1)} L${(cx + r * 0.52).toFixed(1)},${(cy + r * 0.84).toFixed(1)} L${(cx - r * 0.52).toFixed(1)},${(cy + r * 0.84).toFixed(1)} L${(cx - r * 0.14).toFixed(1)},${(cy + r * 0.66).toFixed(1)} L${(cx - r * 0.14).toFixed(1)},${(cy + r * 0.28).toFixed(1)} C${(cx - r * 0.24).toFixed(1)},${(cy + r * 0.22).toFixed(1)} ${(cx - r * 0.62).toFixed(1)},${(cy + r * 0.1).toFixed(1)} ${(cx - r * 0.68).toFixed(1)},${(cy - r * 0.72).toFixed(1)} Z" fill="${color}"/>` +
        `<ellipse cx="${cx}" cy="${(cy - r * 0.56).toFixed(1)}" rx="${(r * 0.48).toFixed(1)}" ry="${(r * 0.12).toFixed(1)}" fill="${ARCANA_PAPER}" fill-opacity="0.55"/>`
      );
    }
    case "S": {
      // Upright sword
      return (
        `<path d="M${cx},${(cy - r * 0.96).toFixed(1)} L${(cx + r * 0.22).toFixed(1)},${(cy - r * 0.5).toFixed(1)} L${(cx + r * 0.16).toFixed(1)},${(cy + r * 0.34).toFixed(1)} L${(cx - r * 0.16).toFixed(1)},${(cy + r * 0.34).toFixed(1)} L${(cx - r * 0.22).toFixed(1)},${(cy - r * 0.5).toFixed(1)} Z" fill="${color}"/>` +
        `<rect x="${(cx - r * 0.56).toFixed(1)}" y="${(cy + r * 0.3).toFixed(1)}" width="${(r * 1.12).toFixed(1)}" height="${(r * 0.18).toFixed(1)}" rx="${(r * 0.06).toFixed(1)}" fill="${color}"/>` +
        `<rect x="${(cx - r * 0.1).toFixed(1)}" y="${(cy + r * 0.46).toFixed(1)}" width="${(r * 0.2).toFixed(1)}" height="${(r * 0.36).toFixed(1)}" fill="${color}"/>` +
        `<circle cx="${cx}" cy="${(cy + r * 0.88).toFixed(1)}" r="${(r * 0.14).toFixed(1)}" fill="${color}"/>`
      );
    }
    case "P": {
      // Five-pointed coin / pentacle
      const pts: string[] = [];
      for (let i = 0; i < 10; i++) {
        const a = (i * Math.PI) / 5 - Math.PI / 2;
        const rad = i % 2 === 0 ? r * 0.62 : r * 0.27;
        pts.push(`${(cx + Math.cos(a) * rad).toFixed(1)},${(cy + Math.sin(a) * rad).toFixed(1)}`);
      }
      return (
        `<circle cx="${cx}" cy="${cy}" r="${(r * 0.84).toFixed(1)}" fill="${color}"/>` +
        `<circle cx="${cx}" cy="${cy}" r="${(r * 0.68).toFixed(1)}" fill="none" stroke="${ARCANA_PAPER}" stroke-width="${(r * 0.07).toFixed(1)}"/>` +
        `<polygon points="${pts.join(" ")}" fill="${ARCANA_PAPER}"/>`
      );
    }
  }
}

function arcanaFrame(bg: string, border: string, inner: string): string {
  const [w, h] = ARCANA_CARD;
  return (
    `<rect x="6" y="6" width="${w - 12}" height="${h - 12}" rx="28" fill="${bg}" stroke="${border}" stroke-width="10"/>` +
    `<rect x="22" y="22" width="${w - 44}" height="${h - 44}" rx="18" fill="none" stroke="${ARCANA_GOLD}" stroke-width="3.5"/>` +
    `<rect x="30" y="30" width="${w - 60}" height="${h - 60}" rx="14" fill="none" stroke="${border}" stroke-opacity="0.35" stroke-width="1.5"/>` +
    inner
  );
}

function arcanaArch(cx: number, cy: number, rx: number, topY: number, botY: number, fill: string, stroke: string): string {
  const d =
    `M${cx - rx},${botY} L${cx - rx},${topY + rx} A${rx},${rx} 0 0,1 ${cx + rx},${topY + rx} L${cx + rx},${botY} Z`;
  return `<path d="${d}" fill="${fill}" stroke="${stroke}" stroke-width="4"/>`;
}

function arcanaMinorCorner(label: string, suit: ArcanaSuit, flip: boolean): string {
  const [w, h] = ARCANA_CARD;
  const t = flip ? ` transform="rotate(180 ${w / 2} ${h / 2})"` : "";
  const underline =
    label === "6" || label === "9"
      ? `<line x1="56" y1="114" x2="96" y2="114" stroke="${suit.color}" stroke-width="5" stroke-linecap="round"/>`
      : "";
  return (
    `<g${t}>` +
    `<text x="76" y="104" font-family="Georgia,serif" font-size="68" font-weight="bold" text-anchor="middle" fill="${suit.color}">${label}</text>` +
    underline +
    arcanaEmblem(suit.key, 76, 148, 26, suit.color) +
    `</g>`
  );
}

function arcanaSpecialArt(rank: "SKIP" | "REV" | "D2", suit: ArcanaSuit): string {
  const cx = 200;
  const cy = 320;
  if (rank === "SKIP") {
    // The Hermit: glowing lantern inside a hooded arch
    return (
      `<path d="M128,430 C134,260 162,210 200,200 C238,210 266,260 272,430 Z" fill="${suit.color}" fill-opacity="0.18"/>` +
      `<circle cx="${cx}" cy="296" r="56" fill="${suit.accent}" fill-opacity="0.32"/>` +
      `<polygon points="200,248 232,278 220,336 180,336 168,278" fill="${ARCANA_GOLD_LIGHT}" stroke="${suit.color}" stroke-width="5"/>` +
      `<circle cx="${cx}" cy="294" r="14" fill="#fff"/>` +
      `<line x1="${cx}" y1="226" x2="${cx}" y2="248" stroke="${suit.color}" stroke-width="5"/>` +
      `<circle cx="${cx}" cy="222" r="7" fill="none" stroke="${suit.color}" stroke-width="4"/>` +
      `<line x1="150" y1="380" x2="250" y2="380" stroke="${suit.color}" stroke-width="5"/>` +
      `<text x="${cx}" y="424" font-family="Georgia,serif" font-size="24" font-weight="bold" text-anchor="middle" fill="${suit.color}" letter-spacing="2">SKIP</text>`
    );
  }
  if (rank === "REV") {
    // Wheel of Fortune: 8-spoke wheel with curved arrows
    const spokes = Array.from({ length: 8 }, (_, i) => {
      const a = (i * Math.PI) / 4;
      return `<line x1="${(cx + Math.cos(a) * 20).toFixed(1)}" y1="${(cy + Math.sin(a) * 20).toFixed(1)}" x2="${(cx + Math.cos(a) * 76).toFixed(1)}" y2="${(cy + Math.sin(a) * 76).toFixed(1)}" stroke="${suit.color}" stroke-width="5"/>`;
    }).join("");
    return (
      `<circle cx="${cx}" cy="${cy}" r="88" fill="none" stroke="${ARCANA_GOLD}" stroke-width="6"/>` +
      `<circle cx="${cx}" cy="${cy}" r="76" fill="${ARCANA_PAPER}" stroke="${suit.color}" stroke-width="7"/>` +
      spokes +
      `<circle cx="${cx}" cy="${cy}" r="20" fill="${suit.color}"/>` +
      `<circle cx="${cx}" cy="${cy}" r="8" fill="${ARCANA_GOLD_LIGHT}"/>` +
      `<path d="M124,264 A96,96 0 0,1 268,256" fill="none" stroke="${suit.color}" stroke-width="6" stroke-linecap="round"/>` +
      `<polygon points="274,264 252,258 266,242" fill="${suit.color}"/>` +
      `<path d="M276,376 A96,96 0 0,1 132,384" fill="none" stroke="${suit.color}" stroke-width="6" stroke-linecap="round"/>` +
      `<polygon points="126,376 148,382 134,398" fill="${suit.color}"/>` +
      `<text x="${cx}" y="446" font-family="Georgia,serif" font-size="22" font-weight="bold" text-anchor="middle" fill="${suit.color}" letter-spacing="1.5">REVERSE</text>`
    );
  }
  // The Tower (+2): tall tower struck by golden lightning
  return (
    `<path d="M132,206 L166,260 L144,268 L184,322" fill="none" stroke="#e2a420" stroke-width="9" stroke-linejoin="round" stroke-linecap="round"/>` +
    `<rect x="164" y="254" width="72" height="148" fill="${suit.color}" rx="4"/>` +
    `<polygon points="154,254 166,222 184,222 184,240 194,240 194,222 206,222 206,240 216,240 216,222 234,222 246,254" fill="${suit.color}"/>` +
    `<rect x="186" y="278" width="28" height="36" rx="14" fill="${ARCANA_PAPER}"/>` +
    `<rect x="186" y="346" width="28" height="56" rx="14" fill="${ARCANA_GOLD_LIGHT}"/>` +
    `<text x="${cx}" y="444" font-family="Georgia,serif" font-size="34" font-weight="bold" text-anchor="middle" fill="${suit.color}">+2</text>`
  );
}

function arcanaMinorFace(suit: ArcanaSuit, rank: string): string {
  const isSpecial = rank === "SKIP" || rank === "REV" || rank === "D2";
  const badge = rank === "SKIP" ? "⊘" : rank === "REV" ? "⇄" : rank === "D2" ? "+2" : rank;
  const title =
    rank === "SKIP"
      ? "THE HERMIT"
      : rank === "REV"
        ? "WHEEL OF FORTUNE"
        : rank === "D2"
          ? "THE TOWER"
          : `${rank} · ${suit.name}`;
  const center = isSpecial
    ? arcanaSpecialArt(rank, suit)
    : arcanaEmblem(suit.key, 200, 290, 62, suit.color) +
      `<text x="200" y="424" font-family="Georgia,serif" font-size="112" font-weight="bold" text-anchor="middle" fill="${suit.color}">${rank}</text>`;
  const titleSize = rank === "REV" ? 17 : 22;
  const titleTracking = rank === "REV" ? 0.8 : 1.5;
  const body =
    arcanaArch(200, 320, 128, 120, 492, suit.tint, ARCANA_GOLD) +
    center +
    `<rect x="64" y="510" width="272" height="44" rx="8" fill="${suit.color}"/>` +
    `<text x="200" y="539" font-family="Georgia,serif" font-size="${titleSize}" font-weight="bold" text-anchor="middle" fill="${ARCANA_PAPER}" letter-spacing="${titleTracking}">${title}</text>` +
    arcanaMinorCorner(badge, suit, false) +
    arcanaMinorCorner(badge, suit, true);
  return arcanaFrame(ARCANA_PAPER, suit.color, body);
}

function arcanaMajorFace(kind: "WILD" | "W4"): string {
  const cx = 200;
  const rays = Array.from({ length: 16 }, (_, i) => {
    const a = (i * Math.PI) / 8;
    const len = i % 2 === 0 ? 118 : 84;
    return `<line x1="${(cx + Math.cos(a) * 44).toFixed(1)}" y1="${(300 + Math.sin(a) * 44).toFixed(1)}" x2="${(cx + Math.cos(a) * len).toFixed(1)}" y2="${(300 + Math.sin(a) * len).toFixed(1)}" stroke="${ARCANA_GOLD_LIGHT}" stroke-width="${i % 2 === 0 ? 4 : 2}"/>`;
  }).join("");

  if (kind === "WILD") {
    // The Fool: four-suit celestial rose on midnight indigo
    const petals = ARCANA_SUITS.map((s, i) => {
      const a = (i * Math.PI) / 2 - Math.PI / 4;
      const px = cx + Math.cos(a) * 64;
      const py = 300 + Math.sin(a) * 64;
      return `<circle cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" r="34" fill="${s.color}" stroke="${ARCANA_GOLD_LIGHT}" stroke-width="4"/>`;
    }).join("");
    const icons = ARCANA_SUITS.map((s, i) => {
      const a = (i * Math.PI) / 2 - Math.PI / 4;
      return arcanaEmblem(s.key, cx + Math.cos(a) * 64, 300 + Math.sin(a) * 64, 18, ARCANA_PAPER);
    }).join("");
    const body =
      arcanaArch(200, 320, 128, 114, 494, "#221f3d", ARCANA_GOLD_LIGHT) +
      rays +
      petals +
      icons +
      `<circle cx="${cx}" cy="300" r="24" fill="${ARCANA_GOLD_LIGHT}" stroke="${ARCANA_NIGHT}" stroke-width="4"/>` +
      `<text x="200" y="92" font-family="Georgia,serif" font-size="38" font-weight="bold" text-anchor="middle" fill="${ARCANA_GOLD_LIGHT}" letter-spacing="4">WILD</text>` +
      `<rect x="64" y="510" width="272" height="46" rx="8" fill="${ARCANA_GOLD}"/>` +
      `<text x="200" y="542" font-family="Georgia,serif" font-size="25" font-weight="bold" text-anchor="middle" fill="${ARCANA_NIGHT}" letter-spacing="3">THE FOOL</text>`;
    return arcanaFrame(ARCANA_NIGHT, ARCANA_GOLD_LIGHT, body);
  }

  // Death (+4): golden eclipse framed by all four suit gems
  const gems = ARCANA_SUITS.map((s, i) => {
    const x = 110 + i * 60;
    return `<circle cx="${x}" cy="446" r="18" fill="${s.color}" stroke="${ARCANA_GOLD_LIGHT}" stroke-width="3"/>`;
  }).join("");
  const body =
    arcanaArch(200, 320, 128, 114, 494, "#1e162c", ARCANA_GOLD_LIGHT) +
    rays +
    `<circle cx="${cx}" cy="296" r="72" fill="${ARCANA_GOLD_LIGHT}"/>` +
    `<circle cx="${cx + 16}" cy="288" r="64" fill="#1e162c"/>` +
    `<text x="${cx}" y="316" font-family="Georgia,serif" font-size="68" font-weight="bold" text-anchor="middle" fill="${ARCANA_GOLD_LIGHT}">+4</text>` +
    gems +
    `<text x="74" y="102" font-family="Georgia,serif" font-size="52" font-weight="bold" text-anchor="middle" fill="${ARCANA_GOLD_LIGHT}">+4</text>` +
    `<text x="326" y="608" font-family="Georgia,serif" font-size="52" font-weight="bold" text-anchor="middle" fill="${ARCANA_GOLD_LIGHT}" transform="rotate(180 326 590)">+4</text>` +
    `<rect x="64" y="510" width="272" height="46" rx="8" fill="${ARCANA_GOLD}"/>` +
    `<text x="200" y="542" font-family="Georgia,serif" font-size="25" font-weight="bold" text-anchor="middle" fill="${ARCANA_NIGHT}" letter-spacing="3">DEATH</text>`;
  return arcanaFrame(ARCANA_NIGHT, ARCANA_GOLD_LIGHT, body);
}

export function arcanaSheet(): string {
  const [w, h] = ARCANA_CARD;
  const ranks = ["0", "1", "2", "3", "4", "5", "6", "7", "8", "9", "SKIP", "REV", "D2"] as const;
  const faces: string[] = [];
  for (const suit of ARCANA_SUITS) {
    for (const rank of ranks) faces.push(arcanaMinorFace(suit, rank));
  }
  faces.push(arcanaMajorFace("WILD"), arcanaMajorFace("W4"));
  const cols = 9;
  const rows = 6;
  const cells = faces.map((f, i) => `<g transform="translate(${(i % cols) * w} ${Math.floor(i / cols) * h})">${f}</g>`);
  return svg(w * cols, h * rows, cells.join("\n"));
}

export function arcanaBack(): string {
  const [w, h] = ARCANA_CARD;
  const cx = w / 2;
  const cy = h / 2;
  const rays = Array.from({ length: 16 }, (_, i) => {
    const a = (i * Math.PI) / 8;
    const len = i % 2 === 0 ? 112 : 76;
    return `<line x1="${(cx + Math.cos(a) * 32).toFixed(1)}" y1="${(cy + Math.sin(a) * 32).toFixed(1)}" x2="${(cx + Math.cos(a) * len).toFixed(1)}" y2="${(cy + Math.sin(a) * len).toFixed(1)}" stroke="${ARCANA_GOLD_LIGHT}" stroke-width="${i % 2 === 0 ? 5 : 2.5}" stroke-linecap="round"/>`;
  }).join("");
  const crescent = (y: number, flip: boolean) => {
    const dy = flip ? 12 : -12;
    return (
      `<circle cx="${cx}" cy="${y}" r="30" fill="${ARCANA_GOLD_LIGHT}"/>` +
      `<circle cx="${cx}" cy="${y + dy}" r="24" fill="#161428"/>`
    );
  };
  return svg(
    w,
    h,
    arcanaFrame(
      "#161428",
      ARCANA_GOLD_LIGHT,
      `<rect x="44" y="44" width="${w - 88}" height="${h - 88}" rx="12" fill="none" stroke="${ARCANA_GOLD}" stroke-width="3"/>` +
        `<polygon points="200,72 328,330 200,588 72,330" fill="none" stroke="${ARCANA_GOLD}" stroke-opacity="0.55" stroke-width="3"/>` +
        crescent(132, false) +
        crescent(528, true) +
        rays +
        `<circle cx="${cx}" cy="${cy}" r="30" fill="${ARCANA_GOLD_LIGHT}"/>` +
        `<circle cx="${cx}" cy="${cy}" r="14" fill="#161428"/>`,
    ),
  );
}

export function arcanaCover(): string {
  const [cw, ch] = ARCANA_CARD;
  const scale = 0.175;
  const sample = [
    arcanaMinorFace(ARCANA_SUITS[0], "7"),
    arcanaMinorFace(ARCANA_SUITS[1], "REV"),
    arcanaMajorFace("WILD"),
    arcanaMinorFace(ARCANA_SUITS[2], "SKIP"),
    arcanaMajorFace("W4"),
  ];
  const fan = sample
    .map((face, i) => {
      const angle = (i - 2) * 14;
      const x = 150 + (i - 2) * 32;
      const y = 96 + Math.abs(i - 2) * 7;
      return (
        `<g transform="translate(${x} ${y}) rotate(${angle}) translate(${(-cw * scale) / 2} ${(-ch * scale) / 2}) scale(${scale})">` +
        face +
        `</g>`
      );
    })
    .join("\n");
  return svg(
    300,
    160,
    `<rect width="300" height="160" fill="#111022"/>` +
      `<circle cx="38" cy="24" r="2" fill="${ARCANA_GOLD_LIGHT}" fill-opacity="0.7"/>` +
      `<circle cx="264" cy="28" r="2.2" fill="${ARCANA_GOLD_LIGHT}" fill-opacity="0.7"/>` +
      `<circle cx="232" cy="14" r="1.4" fill="#fff" fill-opacity="0.6"/>` +
      `<circle cx="78" cy="18" r="1.5" fill="#fff" fill-opacity="0.5"/>` +
      fan,
  );
}

export const arcanaArt = (): Record<string, string> => ({
  "cards.svg": arcanaSheet(),
  "back.svg": arcanaBack(),
  "cover.svg": arcanaCover(),
});

function svg(width: number, height: number, body: string): string {
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">\n` +
    body +
    `\n</svg>\n`
  );
}

// ---------------------------------------------------------------- by pack

/** Every pack's art, by pack and then by path in its assets folder. */
export function art(): Record<string, Record<string, string>> {
  const cards = { "cards.svg": cardSheet(), "back.svg": cardBack() };
  return {
    goofspiel: cards,
    "crazy-eights": cards,
    chess: { "board.svg": chessBoard() },
    checkers: { "board.svg": checkersBoard() },
    backgammon: { "board.svg": backgammonBoard() },
    hexbugs: hexbugsArt(),
    "four-in-a-row": fourInARowArt(),
    dominoes: dominoesArt(),
    arcana: arcanaArt(),
  };
}
