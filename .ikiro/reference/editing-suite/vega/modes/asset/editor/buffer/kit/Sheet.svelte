<script>
  const { open, label, height = "38.25rem", desk = false, onclose, children } = $props();
</script>

{#if open}
  <button type="button" class="shade" tabindex="-1" aria-label="close {label}" onclick={onclose}></button>
  <section class="sheet" class:desk data-zone="2" aria-label={label} style:height={desk ? undefined : height}>
    {#if !desk}
      <div class="grabber" aria-hidden="true"><i class="bar"></i></div>
    {/if}
    {@render children()}
  </section>
{/if}

<style>
  .shade {
    position: absolute;
    inset: 0;
    z-index: 20;
    background: var(--scrim);
    animation: shading 160ms ease-out;
  }

  .sheet {
    position: absolute;
    left: 0;
    right: 0;
    bottom: 0;
    z-index: 21;
    max-height: 100%;
    box-sizing: border-box;
    display: flex;
    flex-direction: column;
    padding: 0 0.75rem 0.875rem;
    overflow: hidden;
    background: var(--plane-lift);
    color: var(--text-ink);
    box-shadow: 0 -0.75rem 1.875rem var(--shadow), 0 -1px 0 var(--boundary-strong);
    animation: rising 200ms ease-out;
  }

  .grabber {
    height: 1.25rem;
    flex: none;
    display: grid;
    place-items: center;
  }

  .bar {
    width: 2.25rem;
    height: 2px;
    background: var(--boundary-strong);
  }

  .desk {
    left: 50%;
    right: auto;
    top: 50%;
    bottom: auto;
    width: min(32rem, calc(100% - 4rem));
    max-height: calc(100% - 4rem);
    padding: 0.75rem 1rem 1rem;
    transform: translate(-50%, -50%);
    box-shadow: var(--shape-lift), 0 0 0 1px var(--boundary-strong);
    animation: shading 160ms ease-out;
  }

  @keyframes shading {
    from {
      opacity: 0;
    }
  }

  @keyframes rising {
    from {
      transform: translateY(100%);
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .shade,
    .sheet {
      animation: none;
    }
  }
</style>
