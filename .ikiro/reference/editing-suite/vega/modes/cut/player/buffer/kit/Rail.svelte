<script>
  const { label, desk = false, children } = $props();
</script>

<nav class="rail" class:desk data-zone={desk ? "2" : undefined} aria-label={label}>{@render children()}</nav>

<style>
  .rail {
    flex: none;
    height: 3.75rem;
    display: flex;
    overflow-x: auto;
    overflow-y: hidden;
    scrollbar-width: none;
    padding: 0 0.25rem;
    overscroll-behavior-x: contain;
  }

  .rail::-webkit-scrollbar {
    display: none;
  }

  .desk {
    width: 4rem;
    height: auto;
    flex-direction: column;
    overflow-x: hidden;
    overflow-y: auto;
    padding: 0.375rem 0 0;
    background: var(--plane);
    box-shadow: inset 1px 0 0 var(--boundary);
  }
</style>
