<script>
  const FORMS = ["latched", "underlined"];

  const { tabs, chosen, label, form = "latched", onchoose } = $props();

  const underlined = $derived.by(() => {
    if (!FORMS.includes(form)) throw new Error(`vega tabs have no form ${form}`);
    return form === "underlined";
  });
</script>

<div class="latches" class:underlined role="tablist" aria-label={label}>
  {#each tabs as tab (tab)}
    <button
      type="button"
      class="latch"
      class:chosen={tab === chosen}
      role="tab"
      aria-selected={tab === chosen}
      onclick={() => onchoose(tab)}
    >{tab}</button>
  {/each}
</div>

<style>
  .latches {
    flex: 0 1 auto;
    width: 100%;
    min-width: 0;
    display: flex;
    align-items: center;
  }

  .latch {
    flex: 1 1 0;
    min-width: 0;
    height: var(--size-field);
    padding: 0 0.375rem;
    overflow: hidden;
    white-space: nowrap;
    text-overflow: ellipsis;
    font-size: var(--size-type-xs);
    color: var(--text-light);
  }

  .latch.chosen {
    background: var(--control-contrast-pressed);
    color: var(--control-on-pressed);
  }

  .underlined {
    overflow-x: auto;
    scrollbar-width: none;
    padding: 0 0.5rem;
  }

  .underlined::-webkit-scrollbar {
    display: none;
  }

  .underlined .latch {
    flex: none;
    height: 2.75rem;
    padding: 0 0.625rem;
  }

  .underlined .latch.chosen {
    background: none;
    color: var(--text-header);
    box-shadow: inset 0 -2px 0 var(--signal-primary-ink);
  }
</style>
