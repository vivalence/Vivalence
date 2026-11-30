<style>
  :global(.vega) {
    position: relative;
    flex: 1 1 0;
    min-width: 0;
    min-height: 0;
    height: 100%;
    box-sizing: border-box;
    display: flex;
    flex-direction: column;
    overflow: hidden;
    background: var(--plane);
    color: var(--text-ink);
    font-family: var(--font-family-sans-text), system-ui, sans-serif;
    font-size: 0.8125rem;
    line-height: 1.2;
    -webkit-tap-highlight-color: transparent;
  }

  :global(.vega button) {
    font: inherit;
    color: inherit;
    background: none;
    border: 0;
    padding: 0;
    margin: 0;
    cursor: pointer;
    text-align: center;
    border-radius: 0;
  }

  :global(.vega button:focus-visible),
  :global(.vega input:focus-visible),
  :global(.vega textarea:focus-visible) {
    outline: 2px solid var(--control-focus);
    outline-offset: -2px;
  }

  :global(.vega [data-zone]) {
    color: var(--text-ink);
  }

  :global(.vega .code) {
    font-family: var(--font-family-code), ui-monospace, monospace;
    font-variant-numeric: tabular-nums;
  }

  :global(.vega .label) {
    font-size: 0.625rem;
    letter-spacing: var(--shape-label-track);
    text-transform: var(--shape-label-case);
    color: var(--text-light);
  }

  :global(.vega .heading) {
    font-family: var(--font-family-sans-heading), system-ui, sans-serif;
    font-weight: 600;
    color: var(--text-header);
  }
</style>
