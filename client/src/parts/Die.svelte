<script lang="ts">
  // A die's face, as large as the words beside it.
  let { value }: { value: number } = $props();

  /** Where the pips are, in thirds of the way across and down. */
  const PIPS: Record<number, [number, number][]> = {
    1: [[1, 1]],
    2: [[0, 2], [2, 0]],
    3: [[0, 2], [1, 1], [2, 0]],
    4: [[0, 0], [0, 2], [2, 0], [2, 2]],
    5: [[0, 0], [0, 2], [1, 1], [2, 0], [2, 2]],
    6: [[0, 0], [0, 1], [0, 2], [2, 0], [2, 1], [2, 2]],
  };
</script>

<svg viewBox="0 0 20 20" role="img" aria-label={`${value}`}>
  <rect x="1" y="1" width="18" height="18" rx="4.5" />
  {#each PIPS[value] ?? [] as [x, y] (`${x} ${y}`)}<circle cx={5.4 + x * 4.6} cy={5.4 + y * 4.6} r="1.8" />{/each}
</svg>

<style>
  svg {
    flex: none;
    width: 1.35em;
    height: 1.35em;
  }
  rect {
    fill: #fff;
    stroke: var(--line-strong);
    stroke-width: 1.2;
  }
  circle {
    fill: var(--ink);
  }
</style>
