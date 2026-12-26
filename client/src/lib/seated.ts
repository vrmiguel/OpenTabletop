// Who plays which seat, for a panel's `player` nodes, however deep in it they are.

import { getContext, setContext } from "svelte";

export interface Seated {
  /** The seat this page's player has, if any. */
  readonly me: string | null;
  who(seat: string): { name: string; color: string; away: boolean; computer: boolean; turn: boolean };
}

const KEY = Symbol("seated");

export const tellSeated = (seated: Seated) => setContext(KEY, seated);
export const askSeated = () => getContext<Seated>(KEY);
