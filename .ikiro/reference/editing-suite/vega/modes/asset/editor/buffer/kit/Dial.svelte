<script>
  import Icon from "./Icon.svelte";

  const { label, min, max, step, value, unit = "", digits = 0, desk = false, onback, oninput } = $props();
</script>

<div class="dialbox" class:desk>
  {#if onback}
    <button type="button" class="return" aria-label="back to the rail" onclick={onback}><Icon name="back" /></button>
  {/if}
  <input
    class="dial"
    type="range"
    aria-label={label}
    {min}
    {max}
    {step}
    {value}
    oninput={(event) => oninput(Number(event.currentTarget.value))}
  />
  <output class="reading">{value.toFixed(digits)}{unit}</output>
</div>

<style>
  .dialbox {
    flex: none;
    height: 3.75rem;
    display: flex;
    align-items: center;
    gap: 0.25rem;
    padding: 0 0.875rem 0 0.125rem;
  }

  .return {
    width: 2.75rem;
    height: 2.75rem;
    flex: none;
    display: grid;
    place-items: center;
    color: var(--text-light);
  }

  .dial {
    -webkit-appearance: none;
    appearance: none;
    flex: 1 1 0;
    min-width: 0;
    height: 2.75rem;
    margin: 0;
    cursor: ew-resize;
    touch-action: pan-y;
    background: repeating-linear-gradient(90deg, var(--boundary-strong) 0 1px, transparent 1px 0.75rem) center / 100% 0.625rem no-repeat;
  }

  .dial::-webkit-slider-thumb {
    -webkit-appearance: none;
    width: 2px;
    height: 1.875rem;
    background: var(--signal-primary-ink);
    box-shadow: 0 0 0.375rem var(--signal-primary);
  }

  .dial::-moz-range-thumb {
    width: 2px;
    height: 1.875rem;
    border: 0;
    border-radius: 0;
    background: var(--signal-primary-ink);
    box-shadow: 0 0 0.375rem var(--signal-primary);
  }

  .reading {
    width: 3.625rem;
    flex: none;
    text-align: right;
    font-family: var(--font-family-code), ui-monospace, monospace;
    font-variant-numeric: tabular-nums;
    font-size: var(--size-type-sm);
    color: var(--text-header);
  }

  .desk {
    height: 1.75rem;
    padding: 0;
    gap: 0.5rem;
  }

  .desk .dial {
    height: 1.75rem;
    background: repeating-linear-gradient(90deg, var(--boundary-strong) 0 1px, transparent 1px 0.625rem) center / 100% 0.5rem no-repeat;
  }

  .desk .dial::-webkit-slider-thumb {
    height: 1.375rem;
  }

  .desk .dial::-moz-range-thumb {
    height: 1.375rem;
  }
</style>
