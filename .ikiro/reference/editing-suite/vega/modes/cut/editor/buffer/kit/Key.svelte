<script>
  import Icon from "./Icon.svelte";

  const { icon, text, label, lit = false, muted = false, primary = false, disabled = false, onpress } = $props();
</script>

<button
  type="button"
  class="keycap"
  class:worded={text !== undefined}
  class:pressed={lit}
  class:quiet={muted}
  class:primary
  aria-label={label}
  aria-pressed={lit}
  {disabled}
  onclick={onpress}
>
  {#if icon}<Icon name={icon} />{/if}
  {#if text !== undefined}<span class="wording">{text}</span>{/if}
</button>

<style>
  .keycap {
    flex: none;
    min-width: 2.75rem;
    height: 2.75rem;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 0.125rem;
    color: var(--text-light);
  }

  .worded {
    padding: 0 0.5rem;
  }

  .wording {
    font-family: var(--font-family-code), ui-monospace, monospace;
    font-variant-numeric: tabular-nums;
    font-size: var(--size-type-xs);
    white-space: nowrap;
  }

  .pressed {
    color: var(--signal-primary-ink);
  }

  .quiet {
    color: var(--text-muted);
  }

  .primary .wording {
    height: 1.875rem;
    display: flex;
    align-items: center;
    padding: 0 0.75rem;
    background: var(--signal-primary);
    color: var(--signal-primary-on);
    border-radius: var(--shape-radius-key);
    font-family: var(--font-family-sans-text), system-ui, sans-serif;
    font-weight: 600;
  }

  .keycap:disabled {
    opacity: var(--text-disabled);
    cursor: default;
  }
</style>
