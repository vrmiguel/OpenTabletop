// Declarative UI. Rules never push UI: the `ui` hook returns each seat's panels as a
// pure function of the table and the state, and the engine re-runs it after every
// change and sends each player only their own panels. A prompt ("choose a suit") is
// just a modal panel the hook returns while the state says a choice is pending.
//
// Button presses arrive as ButtonIntents. The engine rejects a press of any button
// that isn't currently shown, enabled, to that seat, so rules don't have to check.
//
// Packs never ship their own DOM or Svelte: the client renders these nodes.

export type Tone = "normal" | "muted" | "strong" | "good" | "bad";

export type ButtonIcon = "flag";

export interface ButtonOptions {
  readonly disabled?: boolean;
  readonly primary?: boolean;
  /** For what can't be taken back: what the button says once pressed, "Yes, resign", when it takes a second press to do it. */
  readonly confirm?: string;
  /** Shown before the label, or in its place where there's hardly room. */
  readonly icon?: ButtonIcon;
  /**
   * Drawn as plain writing rather than as a raised button, for one of many things to
   * choose from in a table; `primary` then makes it stand out from the others.
   */
  readonly quiet?: boolean;
  /** This is the one of them that's chosen. */
  readonly chosen?: boolean;
}

export type UiNode =
  | {
      readonly kind: "text";
      readonly text: string;
      readonly tone?: Tone;
      /** What it says instead where there's hardly room, as in a pinned panel on a phone; "" for nothing. */
      readonly short?: string;
    }
  /** A die's face, 1 to 6, as large as the words beside it. */
  | { readonly kind: "die"; readonly value: number }
  /** Whoever plays this seat, in its colour, for the top of a table's column; `note` goes under it, such as their score. */
  | { readonly kind: "player"; readonly seat: string; readonly note?: string | number }
  | ({ readonly kind: "button"; readonly id: string; readonly label: string } & ButtonOptions)
  | { readonly kind: "row"; readonly children: readonly UiNode[] }
  | {
      readonly kind: "table";
      readonly head?: readonly (string | number | UiNode)[];
      readonly rows: readonly (readonly (string | number | UiNode)[])[];
    };

export interface Panel {
  /** Stable across updates, so the client can keep scroll position and animate changes. */
  readonly id: string;
  readonly title?: string;
  /** "modal" covers the table until the state that shows it changes. */
  /**
   * `bottom`, in the middle, is for what the player does next. `top` is a corner of
   * the bar along the top, for buttons that are always there and seldom wanted, like
   * resigning: only its buttons show, not its title or anything else in it.
   */
  readonly place: "left" | "right" | "bottom" | "top" | "modal";
  /**
   * For one at a side: always in view. On a phone, where the sides are put away in a
   * drawer, it's under the table instead, its tables side by side, each with its own
   * `head`. (Down a side they're one on top of the other, with the first one's.) The
   * camera keeps clear of it. For what's needed all the time, like a score sheet.
   */
  readonly pinned?: boolean;
  readonly body: readonly UiNode[];
}

export const text = (text: string, tone?: Tone, short?: string): UiNode => ({
  kind: "text",
  text,
  ...(tone === undefined ? {} : { tone }),
  ...(short === undefined ? {} : { short }),
});

export const button = (id: string, label: string, opts: ButtonOptions = {}): UiNode => ({
  kind: "button",
  id,
  label,
  ...opts,
});

export const die = (value: number): UiNode => ({ kind: "die", value });

export const player = (seat: string, note?: string | number): UiNode =>
  note === undefined ? { kind: "player", seat } : { kind: "player", seat, note };

export const row = (...children: UiNode[]): UiNode => ({ kind: "row", children });

/** Every button in a list of panels; what the engine checks a press against. */
export function buttonsIn(panels: readonly Panel[]): { id: string; disabled: boolean }[] {
  const out: { id: string; disabled: boolean }[] = [];
  const walk = (node: UiNode | string | number) => {
    if (typeof node !== "object") return;
    if (node.kind === "button") out.push({ id: node.id, disabled: node.disabled ?? false });
    if (node.kind === "row") node.children.forEach(walk);
    if (node.kind === "table") node.rows.forEach((r) => r.forEach(walk));
  };
  panels.forEach((p) => p.body.forEach(walk));
  return out;
}
