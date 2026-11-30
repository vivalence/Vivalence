<script>
  const { command, argument, refused, desk = false } = $props();
</script>

<div class="echo" class:desk aria-live="polite">
  {#if command}<span class="command">/{command}</span>{/if}
  {#if argument}<span class="argument">{argument}</span>{/if}
  {#if refused}<span class="refusal">{refused}</span>{/if}
</div>

<style>
  .echo {
    flex: none;
    height: 1.625rem;
    display: flex;
    align-items: center;
    gap: 0.5rem;
    padding: 0 0.75rem;
    overflow: hidden;
    white-space: nowrap;
    font-family: var(--font-family-code), ui-monospace, monospace;
    font-variant-numeric: tabular-nums;
    font-size: var(--size-type-2xs);
  }

  .desk {
    height: 1.75rem;
    padding: 0 1rem;
  }

  .command {
    color: var(--signal-primary-ink);
  }

  .argument {
    color: var(--text-light);
  }

  .refusal {
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    color: var(--signal-caution-ink);
  }
</style>
