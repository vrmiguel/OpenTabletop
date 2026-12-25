<script lang="ts">
  // A button that does something in the game or to the room. One with `confirm`
  // asks first: it takes a second press, within a few seconds.
  import type { ButtonIcon } from "../lib/protocol";

  let {
    label,
    act,
    confirm,
    icon,
    disabled = false,
    primary = false,
    glass = false,
    small = false,
  }: {
    label: string;
    act: () => void;
    /** What it says once pressed, until it's pressed again. */
    confirm?: string | undefined;
    icon?: ButtonIcon | undefined;
    disabled?: boolean | undefined;
    primary?: boolean | undefined;
    /** On felt rather than paper. */
    glass?: boolean;
    /** Where there's hardly room, as along the top of a phone: the icon alone, if it has one. */
    small?: boolean;
  } = $props();

  const ASKS_FOR = 3000;
  /** A second press sooner than this is a double click, not an answer. */
  const TOO_SOON = 400;

  let asked = $state<number | null>(null);
  const asking = $derived(asked !== null);
  $effect(() => {
    if (asked === null) return;
    const timer = setTimeout(() => (asked = null), ASKS_FOR);
    return () => clearTimeout(timer);
  });

  function pressed() {
    const now = performance.now();
    if (confirm && asked === null) {
      asked = now;
      return;
    }
    if (asked !== null && now - asked < TOO_SOON) return;
    asked = null;
    act();
  }

  const name = $derived(asking ? confirm : label);
  const shown = $derived(!small ? name : asking ? "Sure?" : icon ? "" : label);
</script>

<button class="btn" class:primary class:glass class:asking {disabled} title={icon && !asking ? label : null} aria-label={shown === name ? null : name} onclick={pressed}>{#if icon === "flag" && !asking}<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 21V4" /><path d="M5 5c5-3 9 3 14 0v9c-5 3-9-3-14 0" /></svg>{/if}{shown}</button>

<style>
  .btn.asking,
  .btn.glass.asking {
    --c: var(--red);
    --t: #fff;
    --edge: var(--red-deep);
  }
  .btn.asking:hover:not(:disabled),
  .btn.glass.asking:hover:not(:disabled) {
    --c: var(--red);
  }
</style>
