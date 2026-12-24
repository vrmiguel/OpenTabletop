// How the computer chooses a card. At its best it can't see the others' cards, so
// it imagines them: it deals out every card it hasn't seen, plays the next few
// turns from there, and does so many times over for each card it could play. The
// one that leaves it best off on average is the one it plays.
//
// Only numbers in and out, so it can be tried without a table.

import type { Random } from "../../sdk/src/index.ts";

/** A card is its place on the sheet of faces: 13 ranks for each suit, then The Fool and Death. */
export type CardNumber = number;

const SKIP = 10;
const REVERSE = 11;
const DRAW_TWO = 12;
const WILD = 52;
const DEATH = 53;

/** Suits from 0 to 3; a wild has none. A wild's rank is its own number. */
const SUIT = Array.from({ length: 54 }, (_, card) => (card >= WILD ? -1 : Math.floor(card / 13)));
const RANK = Array.from({ length: 54 }, (_, card) => (card >= WILD ? card : card % 13));

/** The whole deck: one 0 and two of every other rank in each suit, and four of each wild. */
export const DECK: readonly CardNumber[] = Array.from({ length: 54 }, (_, card) => card).flatMap((card) =>
  Array.from({ length: card >= WILD ? 4 : RANK[card] === 0 ? 1 : 2 }, () => card),
);

/** What a player knows on their turn. */
export interface Seen {
  hand: readonly CardNumber[];
  /** How many cards the others hold, in the order they're to play. */
  others: readonly number[];
  /** The cards on the discard pile, the top one last. */
  discard: readonly CardNumber[];
  /** The suit to follow. */
  suit: number;
  /** Cards to draw unless a draw card is stacked on the last. */
  pending: number;
  stacking: boolean;
  /** The card just drawn, if this is about playing or keeping it. */
  drawn: CardNumber | null;
}

export type Level = "easy" | "medium" | "hard";

/**
 * How each level chooses, and how often, in 100 times, it remembers to call Arcana
 * and to catch someone who didn't.
 */
export const LEVELS: Record<Level, { choose: "any" | "by rule" | "by imagining"; calls: number; catches: number }> = {
  easy: { choose: "any", calls: 50, catches: 25 },
  medium: { choose: "by rule", calls: 90, catches: 75 },
  hard: { choose: "by imagining", calls: 100, catches: 100 },
};

/** How many turns it may imagine in all for one choice: a count and not a time, so that it plays the same anywhere. */
const TURNS = 12_000;
/** How many turns ahead it plays each deal, at most. */
const AHEAD = 20;

function fits(card: CardNumber, top: CardNumber, suit: number, pending: number): boolean {
  if (pending > 0) return card === DEATH || (RANK[card] === DRAW_TWO && RANK[top] === DRAW_TWO);
  return card >= WILD || SUIT[card] === suit || RANK[card] === RANK[top];
}

const topOf = (seen: Seen) => seen.discard[seen.discard.length - 1]!;

/** The different cards that may be played now. */
function choices(seen: Seen): CardNumber[] {
  if (seen.drawn !== null) return [seen.drawn];
  return [...new Set(seen.hand)].filter((card) => fits(card, topOf(seen), seen.suit, seen.pending));
}

/** How many cards of each suit there are. */
function suitsIn(hand: readonly CardNumber[]): number[] {
  const count = [0, 0, 0, 0];
  for (const card of hand) if (card < WILD) count[SUIT[card]!]!++;
  return count;
}

/** The suit most of these cards have. */
function mostOf(hand: readonly CardNumber[]): number {
  const count = suitsIn(hand);
  return count.indexOf(Math.max(...count));
}

/**
 * The card a sensible player goes for: from the suit they have most of, one that
 * does something rather than a number, and a wild only when there's nothing else;
 * but when the next player is nearly out, whatever stops them first.
 */
function byRule(seen: Seen, cards: readonly CardNumber[]): CardNumber {
  const count = suitsIn(seen.hand);
  const nearlyOut = seen.others[0]! <= 2;
  const worth = (card: CardNumber) => {
    if (card >= WILD) return card === DEATH && nearlyOut ? 5 : -10;
    const stops = RANK[card]! >= SKIP;
    return count[SUIT[card]!]! + (stops ? (nearlyOut ? 10 : 2) : 0);
  };
  return cards.reduce((best, card) => (worth(card) > worth(best) ? card : best));
}

/**
 * Many deals of the cards it hasn't seen, each played on for a few turns. Nearly
 * all the thinking time goes here, and packs run in an interpreter: hence the
 * plain loops, and numbers of its own rather than the table's.
 */
class Imagined {
  readonly #seen: Seen;
  readonly #unseen: CardNumber[];
  #seed: number;
  /** Where in the unseen cards the next one is drawn from. */
  #at = 0;
  /** Turns imagined so far. */
  turns = 0;

  constructor(seen: Seen, random: Random) {
    this.#seen = seen;
    this.#unseen = [...DECK];
    for (const card of [...seen.hand, ...seen.discard]) this.#unseen.splice(this.#unseen.indexOf(card), 1);
    this.#seed = random.int(1, 0x7fffffff);
  }

  /** Shuffles as many of the unseen cards as a deal is likely to need. */
  shuffle() {
    const cards = this.#unseen;
    const needed = Math.min(cards.length - 1, this.#seen.others.reduce((sum, n) => sum + n, AHEAD));
    for (let i = 0; i < needed; i++) {
      this.#seed = (Math.imul(this.#seed, 1664525) + 1013904223) >>> 0;
      const j = i + Math.floor((this.#seed / 0x100000000) * (cards.length - i));
      const card = cards[i]!;
      cards[i] = cards[j]!;
      cards[j] = card;
    }
  }

  #draw(hand: CardNumber[], count: number) {
    for (; count > 0; count--) {
      if (this.#at === this.#unseen.length) this.#at = 0;
      hand.push(this.#unseen[this.#at++]!);
    }
  }

  /**
   * How it goes after playing `card` (naming `suit`, for a wild), or drawing or
   * keeping if that's null: from 0, lost, to 1, won.
   */
  play(card: CardNumber | null, named: number | null): number {
    const { hand, others, stacking, drawn } = this.#seen;
    this.#at = 0;
    const hands = [[...hand]];
    for (const count of others) {
      const other: CardNumber[] = [];
      this.#draw(other, count);
      hands.push(other);
    }
    const players = hands.length;
    let { suit, pending } = this.#seen;
    let top = topOf(this.#seen);
    let turn = 0;
    let direction = 1;

    for (let ahead = 0; ahead <= AHEAD; ahead++) {
      this.turns++;
      const mine = hands[turn]!;
      let next = (turn + direction + players) % players;
      let at = -1;
      if (ahead === 0 && card !== null) at = mine.indexOf(card);
      else if (ahead > 0) {
        // Everyone plays quickly from here: something that does something, then
        // the suit, then the rank, then a wild.
        let best = -1;
        for (let i = 0; i < mine.length; i++) {
          const c = mine[i]!;
          if (!fits(c, top, suit, pending)) continue;
          const worth = c >= WILD ? 0 : SUIT[c] !== suit ? 1 : RANK[c]! < SKIP ? 2 : 3;
          if (worth > best) [best, at] = [worth, i];
        }
      }
      if (at < 0) {
        const keeps = ahead === 0 && drawn !== null;
        if (!keeps) this.#draw(mine, pending || 1);
        const last = mine.length - 1;
        if (keeps || pending > 0 || !fits(mine[last]!, top, suit, 0)) {
          pending = 0;
          turn = next;
          continue;
        }
        at = last;
      }

      top = mine[at]!;
      mine[at] = mine[mine.length - 1]!;
      mine.pop();
      if (mine.length === 0) return turn === 0 ? 1 : 0;
      suit = top < WILD ? SUIT[top]! : ahead === 0 && named !== null ? named : mostOf(mine);

      const rank = RANK[top]!;
      if (rank === REVERSE) {
        direction = -direction;
        next = players === 2 ? turn : (turn + direction + players) % players;
      } else if (rank === SKIP) {
        next = (next + direction + players) % players;
      } else if (rank === DRAW_TWO || rank === DEATH) {
        const penalty = rank === DEATH ? 4 : 2;
        if (stacking) pending += penalty;
        else {
          this.#draw(hands[next]!, penalty);
          next = (next + direction + players) % players;
        }
      }
      turn = next;
    }

    // Nobody's out yet: the fewer cards, the likelier to be first.
    let sum = 0;
    for (const h of hands) sum += 1 / (h.length + 1) ** 2;
    return 1 / (hands[0]!.length + 1) ** 2 / sum;
  }
}

/** The best of `options`, each tried on the same deals. `head` is what an option starts ahead by, to settle what's nearly equal. */
function byImagining<T>(
  seen: Seen,
  random: Random,
  options: readonly T[],
  head: (option: T) => number,
  play: (imagined: Imagined, option: T) => number,
): T {
  if (options.length === 1) return options[0]!;
  const imagined = new Imagined(seen, random);
  const total = options.map(head);
  while (imagined.turns < TURNS) {
    imagined.shuffle();
    for (let i = 0; i < options.length; i++) total[i]! += play(imagined, options[i]!);
  }
  return options[total.indexOf(Math.max(...total))]!;
}

/**
 * The card the computer plays, or null to draw instead (or to keep the one just
 * drawn, or take the penalty). `mayDraw` is whether it can.
 */
export function chooseCard(seen: Seen, level: Level, mayDraw: boolean, random: Random): CardNumber | null {
  const cards = choices(seen);
  if (cards.length === 0) return null;
  const { choose } = LEVELS[level];
  if (choose === "any") return random.pick(cards);
  const rule = byRule(seen, cards);
  if (choose === "by rule") return rule;
  return byImagining<CardNumber | null>(
    seen,
    random,
    mayDraw ? [...cards, null] : cards,
    (card) => (card === rule ? 1 : card === null ? -1 : 0),
    (imagined, card) => imagined.play(card, null),
  );
}

/** The suit the computer names for the wild on top of the discard pile. */
export function chooseSuit(seen: Seen, level: Level, random: Random): number {
  const held = suitsIn(seen.hand);
  const suits = [0, 1, 2, 3].filter((suit) => held[suit]! > 0);
  const { choose } = LEVELS[level];
  if (choose === "any" || suits.length === 0) return random.int(0, 3);
  if (choose === "by rule") return mostOf(seen.hand);
  // As if the wild were still to be played.
  const wild = topOf(seen);
  const before = { ...seen, hand: [...seen.hand, wild], discard: seen.discard.slice(0, -1), drawn: null };
  return byImagining(before, random, suits, () => 0, (imagined, suit) => imagined.play(wild, suit));
}
