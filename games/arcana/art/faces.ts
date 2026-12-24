// Draws Arcana's cards as SVG around the scans. What the game adds (numbers,
// suits, what an action does) is made to look printed with the picture: on the
// deck's own paper, in black brushed lines like the titles', and in Pamela
// Colman Smith's own letters.
//
// A card is 400 by 660: tenths of a millimetre, but for 58 by 96 mm.

import type { Face, Rank, Suit } from "./scans.ts";

export const CARD = { width: 400, height: 660 } as const;
export const COLUMNS = 9;

/** A scan's size, and the black line printed around its picture. */
export interface Frame {
  readonly w: number;
  readonly h: number;
  readonly x0: number;
  readonly y0: number;
  readonly x1: number;
  readonly y1: number;
}
type Part = Pick<Frame, "x0" | "y0" | "x1" | "y1">;
export interface Letter {
  readonly url: string;
  readonly width: number;
  readonly height: number;
}
type Box = readonly [x: number, y: number, width: number, height: number];

/** What the browser reads from the scans, for the drawing. */
export interface Materials {
  /** By scan: its image, as a URL, and its frame. */
  readonly scans: Readonly<Record<string, { readonly url: string; readonly frame: Frame }>>;
  readonly letters: Readonly<Record<string, Letter>>;
  readonly paper: string;
  /** What each of STROKES covers. */
  readonly outlines: Readonly<Record<string, Box>>;
}

const INK = "#241d1c";
const CREAM = "#f3e6c8";
/** The colour of a wild's border, which is of no suit. */
const DARK = "#3a302f";
const COLORS: Record<Suit, string> = { W: "#d2452c", C: "#1f74c4", S: "#4f8f4a", P: "#eeb01f" };

/** Where the picture goes, inside the coloured border. */
const PICTURE = { x: 30, y: 29, width: 340, height: 602 } as const;
/** The box in the corner: the number over the suit. */
const CORNER = { width: 78, height: 146, split: 82 } as const;
/** How deep the strip with an action's name is, and the scans' own titles. */
const STRIP = 45;

/** What an action card says across its top. */
const WORDS: Partial<Record<Rank, string>> = {
  SKIP: "SKIP.",
  REV: "REVERSE.",
  D2: "DRAW TWO.",
  WILD: "WILD.",
  W4: "DRAW FOUR.",
};

/** Brush strokes, in a box about 60 wide and 100 high. The titles have no K or V to borrow. */
export const STROKES: Readonly<Record<string, string>> = {
  "0": "M30,6 C12,6 7,28 7,50 C7,74 13,95 30,95 C48,95 54,73 54,50 C54,27 47,6 30,6 Z",
  "1": "M12,24 C22,20 28,14 32,5 L32,94 M14,95 L50,94",
  "2": "M9,30 C8,14 18,6 31,6 C45,6 52,16 50,29 C47,50 22,68 8,93 C22,88 36,96 54,91 L55,80",
  "3": "M10,20 C16,9 26,5 35,7 C50,10 51,36 26,45 C48,45 56,60 51,76 C46,95 18,99 7,82",
  "4": "M40,95 L41,6 L6,66 L56,65 M29,95 L52,95",
  "5": "M51,7 L16,8 L13,44 C28,34 52,40 52,65 C52,92 22,101 7,85",
  "6": "M48,12 C36,2 7,20 8,64 C9,102 54,101 53,67 C52,42 18,40 9,64",
  "7": "M7,20 L8,8 C24,11 38,8 54,7 C44,34 30,62 25,95",
  "8": "M30,46 C10,40 8,8 30,6 C52,8 50,40 30,46 C4,52 2,95 30,95 C58,95 56,52 30,46 Z",
  "9": "M51,36 C42,60 8,60 8,34 C9,-1 53,-1 52,36 C52,80 38,96 14,92",
  "+": "M30,28 L31,76 M7,52 L54,51",
  K: "M12,6 L13,95 M3,6 L22,6 M4,95 L23,95 M50,7 L15,55 M25,44 L53,94 M42,6 L58,7 M44,95 L62,94",
  V: "M6,7 L30,94 L54,7 M-3,7 L16,7 M45,7 L63,7",
};

/** One of STROKES at a height, as a flat brush held at a slant would paint it. */
function brush(name: string, x: number, y: number, height: number, thick: number): string {
  const passes = [-0.36, -0.12, 0.12, 0.36].map(
    (at) => `<path d="${STROKES[name]}" transform="translate(${at * thick} ${at * thick * 0.15})"/>`,
  );
  return (
    `<g transform="translate(${x} ${y}) scale(${height / 100})" fill="none" stroke="${INK}" ` +
    `stroke-width="${thick * 0.68}" stroke-linecap="square" stroke-linejoin="round">${passes.join("")}</g>`
  );
}

const outline = (width: number) =>
  `fill="none" stroke="${INK}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"`;
const inked = (fill: string, width: number) =>
  `fill="${fill}" stroke="${INK}" stroke-width="${width}" stroke-linejoin="round"`;
const placed = (x: number, y: number, scale: number, body: string) =>
  `<g transform="translate(${x} ${y}) scale(${scale})">${body}</g>`;

/** Numerals side by side, centred on a point by what the brush covers, at most 62 wide. */
function numerals(text: string, cx: number, cy: number, height: number, outlines: Materials["outlines"]): string {
  const [thick, gap] = [15, 9];
  const [px, py] = [thick * 0.7, thick * 0.39];
  const parts = [...text].map((name) => {
    const [x, y, w, h] = outlines[name]!;
    return { name, x: x - px, y: y - py, w: w + 2 * px, h: h + 2 * py };
  });
  const wide = parts.reduce((sum, p) => sum + p.w, gap * (parts.length - 1));
  const scale = Math.min(height / Math.max(...parts.map((p) => p.h)), 62 / wide);
  let at = cx - (wide * scale) / 2;
  return parts
    .map((p) => {
      const drawn = brush(p.name, at - p.x * scale, cy - (p.y + p.h / 2) * scale, 100 * scale, thick);
      at += (p.w + gap) * scale;
      return drawn;
    })
    .join("");
}

/** A suit's mark as the pictures draw it, about 40 across, around (0, 0). */
function mark(suit: Suit, fill: string): string {
  switch (suit) {
    case "W":
      return (
        `<path d="M-9,21 L3,-21 L11,-19 L0,23 Z" ${inked(fill, 3.2)}/>` +
        `<path d="M7,-9 C11,-17 19,-17 20,-13 C18,-7 12,-6 7,-7 M-4,1 C-9,-7 -17,-6 -17,-2 C-14,4 -8,5 -4,3 ` +
        `M4,8 C10,1 17,3 17,7 C14,12 8,13 3,11" ${inked("#7f9a4a", 2.6)}/>`
      );
    case "C":
      return (
        `<path d="M-15,-19 L15,-18 C12,-4 6,3 2,5 L3,12 C10,14 12,17 11,20 L-11,20 C-12,16 -9,14 -3,12 L-2,5 ` +
        `C-8,2 -13,-6 -15,-19 Z" ${inked(fill, 3.4)}/>` +
        `<path d="M-4,8 L5,8" ${outline(3.4)}/>` +
        `<path d="M-10,-12 L-1,-12 M-8,-7 L0,-7 M-6,-2 L0,-2" ${outline(1.9)}/>`
      );
    case "S":
      return (
        `<path d="M-6,-9 L6,-9 L5,15 L0,24 L-5,15 Z" ${inked(fill, 3)}/>` +
        `<path d="M-16,-14 L16,-15 L16,-8 L-16,-7 Z" ${inked(fill, 3)}/>` +
        `<path d="M0,-3 L0,12" ${outline(2)}/>` +
        `<circle cy="-20" r="4.6" ${inked(fill, 2.8)}/>`
      );
    case "P":
      return (
        `<circle r="19" ${inked(fill, 3.4)}/>` +
        `<path d="M0,-13 L8,11 L-13,-4 L13,-5 L-8,11 Z" ${outline(2.5)}/>`
      );
  }
}

/** A raised hand in a cuff of the suit's colour. */
function hand(cuff: string): string {
  const fingers = "M-10,4 L-15.5,-17 M-2.5,2 L-4,-25 M6,2 L8,-23 M13.5,6 L19.5,-12";
  const thumb = "M-8,16 C-15,12 -20,6 -25,0";
  const palm = "M-12,3 C-4,0 8,0 16,5 C18,12 15,18 12,22 L-7,22 C-12,17 -13,10 -12,3 Z";
  // Fingers and palm are one shape: in ink, then again a little thinner in flesh.
  const shape = (color: string, finger: number, edge: number) =>
    `<g fill="none" stroke="${color}" stroke-linecap="round" stroke-linejoin="round">` +
    `<path d="${fingers}" stroke-width="${finger}"/><path d="${thumb}" stroke-width="${finger + 0.6}"/>` +
    `<path d="${palm}" fill="${color}" stroke-width="${edge}"/></g>`;
  return (
    `<g transform="translate(2.5 -1)">${shape(INK, 12.4, 7)}${shape("#eda078", 5.8, 0.5)}` +
    `<path d="M-6,11 C0,14 6,14 11,10 M-3,18 C-6,14 -5,9 -1,6" ${outline(1.8)}/>` +
    `<path d="M-11,23 L15,23 L16.5,32 L-12.5,32 Z" ${inked(cuff, 3.4)}/></g>`
  );
}

/** Two feathered arrows, flying opposite ways. */
function arrows(): string {
  const arrow =
    `<path d="M-15,29 L-14,-20" ${outline(6.6)}/>` +
    `<path d="M-14,-33 L-1,-10 C-7,-14 -11,-15 -14,-14.5 C-18,-15 -22,-14 -27.5,-9.5 Z" ${inked(INK, 1.5)}/>` +
    `<path d="M-15,12 L-24,20 M-15,12 L-6,20 M-15,19 L-24,27 M-15,19 L-6,27 M-15,26 L-23,33 M-15,26 L-7,33" ${outline(4.4)}/>`;
  return `${arrow}<g transform="rotate(180)">${arrow}</g>`;
}

/** What goes in the corner box: what the card is, over its suit; a wild has all four. */
function corner({ suit, rank }: Face, m: Materials): string {
  const cx = PICTURE.x + CORNER.width / 2;
  const top = PICTURE.y;
  const every = Object.keys(COLORS) as Suit[];
  if (!suit) {
    if (rank === "WILD") return every.map((s, i) => placed(cx, top + 21.5 + i * 34.5, 0.78, mark(s, COLORS[s]))).join("");
    return (
      numerals("+4", cx, top + 37, 54, m.outlines) +
      every.map((s, i) => placed(cx + (i % 2 ? 16 : -16), top + (i > 1 ? 126 : 91), 0.64, mark(s, COLORS[s]))).join("")
    );
  }
  const middle = top + 41;
  const sign =
    rank === "SKIP" ? placed(cx, middle, 0.98, hand(COLORS[suit]))
    : rank === "REV" ? placed(cx, middle, 0.94, arrows())
    : numerals(rank === "D2" ? "+2" : rank, cx, middle, 63, m.outlines);
  // By eye: the marks' middles aren't quite at (0, 0).
  const down = { W: 113, C: 113.5, S: 113, P: 114 }[suit];
  return sign + placed(cx, top + down, 1.12, mark(suit, CREAM));
}

/** Words in Smith's letters, centred on a point, `height` high unless they'd be too wide. */
function words(text: string, cx: number, cy: number, height: number, letters: Materials["letters"]): string {
  const capital = 52;
  const out: string[] = [];
  let x = 0;
  for (const char of text) {
    const letter = letters[char];
    if (char === " ") {
      x += 22;
    } else if (letter) {
      const y = capital - letter.height + (char === "." ? 0 : 2);
      out.push(`<image href="${letter.url}" x="${x}" y="${y}" width="${letter.width}" height="${letter.height}"/>`);
      x += letter.width + 5;
    } else {
      if (!STROKES[char]) throw new Error(`no letter for ${char}`);
      out.push(brush(char, x + 4, 0, capital, 14));
      x += capital * 0.6 + 12;
    }
  }
  const scale = Math.min(height / capital, 238 / x);
  return placed(cx - (x * scale) / 2, cy - (capital * scale) / 2, scale, out.join(""));
}

/** The part of a scan inside its frame's line. */
const inside = ({ x0, y0, x1, y1 }: Frame): Part => ({ x0: x0 + 6, y0: y0 + 6, x1: x1 - 6, y1: y1 - 6 });

const idOf = (scan: string) => `scan-${scan.replace(/[^A-Za-z0-9]+/g, "-")}`;
/** Part of a scan, fitted over a place. */
const cut = (scan: string, p: Part, x: number, y: number, width: number, height: number) =>
  `<svg x="${x}" y="${y}" width="${width}" height="${height}" viewBox="${p.x0} ${p.y0} ${p.x1 - p.x0} ${p.y1 - p.y0}" ` +
  `preserveAspectRatio="none"><use href="#${idOf(scan)}"/></svg>`;

function picture({ rank, scan }: Face, frame: Frame): string {
  const { x, y, width, height } = PICTURE;
  const all = inside(frame);
  const whole = cut(scan, all, x, y, width, height);
  if (rank !== "SKIP") return whole;
  // The Hermit's lantern would be under the corner box, so he faces the other
  // way; his title and the artist's monogram stay the right way round.
  const [w, h] = [frame.x1 - frame.x0, frame.y1 - frame.y0];
  const across = (at: number) => x + ((at - all.x0) / (all.x1 - all.x0)) * width;
  const down = (at: number) => y + ((at - all.y0) / (all.y1 - all.y0)) * height;
  const title = { ...all, y0: frame.y1 - h * 0.0745 };
  const monogram = {
    x0: frame.x0 + w * 0.84,
    x1: frame.x0 + w * 0.965,
    y0: frame.y0 + h * 0.695,
    y1: frame.y0 + h * 0.815,
  };
  const top = down(title.y0);
  return (
    `<g transform="matrix(-1 0 0 1 ${CARD.width} 0)">${whole}</g>` +
    cut(scan, title, x, top, width, y + height - top) +
    cut(
      scan,
      monogram,
      CARD.width - across(monogram.x1),
      down(monogram.y0),
      across(monogram.x1) - across(monogram.x0),
      down(monogram.y1) - down(monogram.y0),
    )
  );
}

function face(card: Face, m: Materials): string {
  const { suit, rank, scan } = card;
  const { x, y, width, height } = PICTURE;
  const { width: w, height: h } = CARD;
  const color = suit ? COLORS[suit] : DARK;
  const word = WORDS[rank];
  const box = `M${x},${y} h${CORNER.width} v${CORNER.height} h${-CORNER.width} Z`;
  const boxAndStrip = `M${x},${y} H${x + width} V${y + STRIP} H${x + CORNER.width} V${y + CORNER.height} H${x} Z`;
  const plate = (shape: string) =>
    `<path d="${shape}" fill="url(#paper)"/><path d="${shape}" ${outline(4.6)} filter="url(#hand)"/>`;
  const inCorner =
    (suit
      ? `<rect x="${x + 1}" y="${y + CORNER.split}" width="${CORNER.width - 2}" height="${CORNER.height - CORNER.split - 1}" ` +
        `fill="${color}" style="mix-blend-mode:multiply"/>` +
        `<path d="M${x},${y + CORNER.split} h${CORNER.width}" ${outline(3.6)} filter="url(#line)"/>`
      : "") + `<g filter="url(#hand)">${corner(card, m)}</g>`;
  // The other corner stays clear of the title along the foot, which pages, aces and the major arcana have.
  const raised = word || rank === "0" || rank === "1" ? STRIP : 0;
  return (
    `<g clip-path="url(#card)">` +
    `<rect width="${w}" height="${h}" fill="#ecdcb9"/><rect width="${w}" height="${h}" fill="url(#paper)" opacity="0.35"/>` +
    `<rect x="6" y="6" width="${w - 12}" height="${h - 12}" fill="${color}" filter="url(#worn)" style="mix-blend-mode:multiply"/>` +
    `<rect x="6" y="6" width="${w - 12}" height="${h - 12}" fill="url(#paper)" opacity="0.18" style="mix-blend-mode:multiply"/>` +
    picture(card, m.scans[scan]!.frame) +
    `<rect x="${x}" y="${y}" width="${width}" height="${height}" ${outline(5)} filter="url(#hand)"/>` +
    plate(word ? boxAndStrip : box) +
    (word
      ? `<path d="M${x + CORNER.width},${y} v${STRIP}" ${outline(4.6)} filter="url(#line)"/>` +
        words(word, x + (CORNER.width + width) / 2, y + STRIP / 2, 26, m.letters)
      : "") +
    inCorner +
    `<g transform="rotate(180 ${w / 2} ${h / 2}) translate(0 ${raised})">${plate(box)}${inCorner}</g>` +
    `</g>`
  );
}

/** A line that wavers as if ruled by hand, on ink that didn't take everywhere. */
const uneven =
  `<feTurbulence type="fractalNoise" baseFrequency="0.022" numOctaves="2" seed="4" result="slow"/>` +
  `<feDisplacementMap in="SourceGraphic" in2="slow" scale="5" xChannelSelector="R" yChannelSelector="G" result="bent"/>` +
  `<feTurbulence type="fractalNoise" baseFrequency="0.22" numOctaves="1" seed="9" result="fast"/>` +
  `<feDisplacementMap in="bent" in2="fast" scale="1.8" xChannelSelector="R" yChannelSelector="G" result="rough"/>` +
  `<feTurbulence type="fractalNoise" baseFrequency="0.6" numOctaves="2" seed="2"/>` +
  `<feColorMatrix values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 -6 0 0 5" result="specks"/>` +
  `<feComposite in="rough" in2="specks" operator="in"/>`;

const defs = (paper: string) =>
  `<clipPath id="card"><rect width="${CARD.width}" height="${CARD.height}" rx="26"/></clipPath>` +
  `<pattern id="paper" width="230" height="230" patternUnits="userSpaceOnUse"><image href="${paper}" width="230" height="230"/></pattern>` +
  `<filter id="hand" x="-5%" y="-5%" width="110%" height="110%">${uneven}</filter>` +
  // A straight line has no height for a filter to be a share of.
  `<filter id="line" filterUnits="userSpaceOnUse" x="0" y="0" width="${CARD.width}" height="${CARD.height}">${uneven}</filter>` +
  `<filter id="worn" x="0" y="0" width="100%" height="100%">` +
  `<feTurbulence type="fractalNoise" baseFrequency="0.03" numOctaves="2" seed="7" result="slow"/>` +
  `<feDisplacementMap in="SourceGraphic" in2="slow" scale="4" result="bent"/>` +
  `<feTurbulence type="fractalNoise" baseFrequency="0.7" numOctaves="2" seed="3"/>` +
  `<feColorMatrix values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 -1.5 0 0 1.75" result="specks"/>` +
  `<feComposite in="bent" in2="specks" operator="in"/></filter>`;

const svg = (width: number, height: number, m: Materials, scans: Iterable<string>, body: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"><defs>${defs(m.paper)}` +
  [...new Set(scans)]
    .map((s) => {
      const { url, frame } = m.scans[s]!;
      return `<image id="${idOf(s)}" width="${frame.w}" height="${frame.h}" href="${url}"/>`;
    })
    .join("") +
  `</defs>${body}</svg>`;

/** Some faces, in rows of COLUMNS. */
export function sheet(faces: readonly Face[], m: Materials): string {
  const cells = faces.map(
    (f, i) =>
      `<g transform="translate(${(i % COLUMNS) * CARD.width} ${Math.floor(i / COLUMNS) * CARD.height})">${face(f, m)}</g>`,
  );
  const rows = Math.ceil(faces.length / COLUMNS);
  return svg(COLUMNS * CARD.width, rows * CARD.height, m, faces.map((f) => f.scan), cells.join(""));
}

/** The deck's own back, roses and lilies. */
export function back(scan: string, m: Materials): string {
  const { w, h } = m.scans[scan]!.frame;
  const whole = cut(scan, { x0: 6, y0: 6, x1: w - 6, y1: h - 6 }, 0, 0, CARD.width, CARD.height);
  return svg(CARD.width, CARD.height, m, [scan], `<g clip-path="url(#card)">${whole}</g>`);
}
