<script>
  import Icon from "./Icon.svelte";

  const { word, icon, number, lit = false, onward = false, disabled = false, desk = false, onpress } = $props();
</script>

<button
  type="button"
  class="railkey"
  class:desk
  class:pressed={lit}
  class:onward
  aria-pressed={lit}
  {disabled}
  onclick={onpress}
>
  {#if number !== undefined}
    <span class="number">{number}</span>
  {:else}
    <Icon name={icon} size={desk ? 18 : 20} />
  {/if}
  <span class="wording">{word}</span>
</button>

<style>
  .railkey {
    flex: none;
    width: 3.625rem;
    height: 3.75rem;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 0.375rem;
    font-size: var(--size-type-2xs);
    color: var(--text-light);
  }

  .desk {
    width: 100%;
    height: 2.75rem;
    gap: 0.1875rem;
    font-size: 0.625rem;
  }

  .wording {
    white-space: nowrap;
  }

  .number {
    height: 1.25rem;
    display: grid;
    place-items: center;
    font-family: var(--font-family-code), ui-monospace, monospace;
    font-variant-numeric: tabular-nums;
    font-size: var(--size-type-sm);
    color: var(--text-strong);
  }

  .pressed,
  .pressed .number {
    color: var(--signal-primary-ink);
  }

  .onward {
    color: var(--text-header);
  }

  .railkey:disabled {
    opacity: var(--text-disabled);
    cursor: default;
  }
</style>
