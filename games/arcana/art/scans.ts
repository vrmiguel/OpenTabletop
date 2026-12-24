// The scans Arcana's cards are made from: the 1909 deck drawn by Pamela Colman
// Smith, on Wikimedia Commons. See ../CREDITS.md.

export const CATEGORY = "https://commons.wikimedia.org/wiki/Category:Rider-Waite_tarot_deck_(Roses_%26_Lilies)";

/** The four suits, in the sheet's order, by what their scans are called. */
export const SUIT_NAMES = { W: "Wands", C: "Cups", S: "Swords", P: "Pentacles" } as const;
export type Suit = keyof typeof SUIT_NAMES;
export const SUITS = Object.keys(SUIT_NAMES) as Suit[];

/** The sheet's ranks, in order: each suit's thirteen. */
export const RANKS = ["0", "1", "2", "3", "4", "5", "6", "7", "8", "9", "SKIP", "REV", "D2"] as const;
export type Rank = (typeof RANKS)[number] | "WILD" | "W4";

export interface Face {
  readonly suit: Suit | null;
  readonly rank: Rank;
  /** The scan it shows. */
  readonly scan: string;
}

const MAJORS = {
  SKIP: "RWS1909 - 09 Hermit.jpeg",
  REV: "RWS1909 - 10 Wheel of Fortune.jpeg",
  D2: "RWS1909 - 16 Tower.jpeg",
  WILD: "RWS1909 - 00 Fool.jpeg",
  W4: "RWS1909 - 13 Death.jpeg",
} as const;

/** A number shows its suit's own card, ace to nine; 0, which tarot lacks, shows the suit's page. */
function scanOf(suit: Suit, rank: (typeof RANKS)[number]): string {
  if (rank === "SKIP" || rank === "REV" || rank === "D2") return MAJORS[rank];
  return `RWS1909 - ${SUIT_NAMES[suit]} ${rank === "0" ? "11" : `0${rank}`}.jpeg`;
}

/** The sheet's 54 faces, in game.ts's order. */
export const FACES: readonly Face[] = [
  ...SUITS.flatMap((suit) => RANKS.map((rank) => ({ suit, rank, scan: scanOf(suit, rank) }))),
  { suit: null, rank: "WILD", scan: MAJORS.WILD },
  { suit: null, rank: "W4", scan: MAJORS.W4 },
];

export const BACK = "Waite–Smith Tarot Roses and Lilies cropped.jpg";

/** Titles in Smith's hand along the foot of some cards, enough for the letters the action cards borrow. */
export const TITLES: Readonly<Record<string, string>> = {
  [MAJORS.WILD]: "THEFOOL.",
  [MAJORS.SKIP]: "THEHERMIT.",
  [MAJORS.W4]: "DEATH.",
  // Its small f runs off the strip that's read.
  "RWS1909 - Cups 11.jpeg": "PAGEoCUPS.",
  // Last: its letters are the clearest, so they win.
  [MAJORS.D2]: "THETOWER.",
};

export const SCANS: readonly string[] = [...new Set(FACES.map((f) => f.scan)), BACK];
