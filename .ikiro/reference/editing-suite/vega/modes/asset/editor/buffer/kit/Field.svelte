<script>
  let { value = $bindable(""), label, placeholder = "", onsubmit } = $props();
  let input;

  export function focus() {
    input.focus();
  }
</script>

<input
  bind:this={input}
  bind:value
  class="writing"
  type="text"
  enterkeyhint="go"
  autocomplete="off"
  autocapitalize="off"
  spellcheck="false"
  aria-label={label}
  {placeholder}
  onkeydown={(event) => {
    if (event.key !== "Enter" || event.isComposing) return;
    event.preventDefault();
    onsubmit(value);
  }}
/>

<style>
  .writing {
    flex: 0 1 auto;
    min-width: 0;
    width: 100%;
    height: 2.75rem;
    box-sizing: border-box;
    margin: 0;
    padding: 0 0.75rem;
    border: 0;
    border-radius: 0;
    outline: 0;
    background: var(--control-field);
    box-shadow: inset 0 0 0 1px var(--boundary-strong);
    color: var(--text-strong);
    caret-color: var(--control-field-caret);
    font: inherit;
    font-size: var(--size-type-sm);
  }

  .writing::placeholder {
    color: var(--control-field-placeholder);
  }

  .writing:focus-visible {
    outline: 0;
    box-shadow: inset 0 0 0 1px var(--signal-primary-ink);
  }
</style>
