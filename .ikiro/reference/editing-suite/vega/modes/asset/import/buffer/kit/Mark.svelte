<script module>
  export const MARKS = { kept: "●", stale: "◐", never: "○", running: "◌", failed: "✕" };
</script>

<script>
  const { state, text } = $props();

  const glyph = $derived.by(() => {
    if (!Object.hasOwn(MARKS, state)) throw new Error(`vega has no mark for the state ${state}`);
    return MARKS[state];
  });
</script>

<span class="marking {state}" title={state}>{glyph}{#if text !== undefined}&nbsp;{text}{/if}</span>

<style>
  .marking {
    font-family: var(--font-family-code), ui-monospace, monospace;
    font-variant-numeric: tabular-nums;
    white-space: nowrap;
  }

  .kept {
    color: var(--signal-positive-ink);
  }

  .stale {
    color: var(--signal-caution-ink);
  }

  .never {
    color: var(--text-light);
  }

  .running {
    color: var(--signal-primary-ink);
  }

  .failed {
    color: var(--signal-negative-ink);
  }
</style>
