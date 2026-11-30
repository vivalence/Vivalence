<script>
  import Icon from "../kit/Icon.svelte";
  import { MARKS } from "../kit/Mark.svelte";

  const { session } = $props();

  const named = (slug) => {
    const literal = session.world[slug];
    return literal && literal.trait.LABELED ? literal.trait.LABELED.name : slug;
  };

  const version = $derived(session.versions.find((one) => one.slug === session.version));
  const desk = $derived(session.layout === "desk");
  const graphed = $derived(session.stage === "graph");
  const running = $derived(session.progress !== null);
  const percent = $derived(running ? Math.round(session.progress * 100) : 0);

  const short = (slug) => slug.replace(`${session.subject}-`, "");

  const next = () => {
    const order = [null, ...session.versions.map((one) => one.slug)];
    session.view(order[(order.indexOf(session.version) + 1) % order.length]);
  };
</script>

<header class="masthead" class:roomy={desk} aria-label="the asset">
  {#if session.stage === "home"}
    <h1 class="heading titled home-title">assets</h1>
    <span class="spring"></span>
    <button type="button" class="step" aria-label="import" onclick={() => session.show("add")}>
      <Icon name="import" />
    </button>
  {:else}
    <button type="button" class="step ascend" aria-label="ascend" onclick={() => session.ascend()}>
      <Icon name="back" />
    </button>
    {#if graphed && session.trail.length}
      <button type="button" class="ancestor" onclick={() => session.ascend()}>
        {named(session.trail.at(-1))}
      </button>
      <span class="code ancestor-gap">›</span>
    {/if}
    <span class="naming">
      <b class="heading titled">{named(session.subject)}</b>
      {#if !graphed}
        <button type="button" class="version-key" aria-label="version" onclick={next}>
          <span class="code version-name">{version ? short(version.slug) : "base"}</span>
          <Icon name="down" size={14} />
        </button>
      {/if}
    </span>
    <span class="spring"></span>
    {#if !graphed}
      <button
        type="button"
        class="step"
        aria-label="undo"
        disabled={!session.undoable}
        onclick={() => session.undo()}
      >
        <Icon name="undo" />
      </button>
      <button
        type="button"
        class="step"
        class:spent={!session.redoable}
        aria-label="redo"
        disabled={!session.redoable}
        onclick={() => session.redo()}
      >
        <Icon name="redo" />
      </button>
    {/if}
    {#if running}
      <span class="code stale-tally running">{MARKS.running} {percent}%</span>
    {:else if session.stale}
      <span class="code stale-tally">{MARKS.stale} {session.stale}</span>
    {:else if session.ready}
      <span class="code stale-tally kept">{MARKS.kept}</span>
    {/if}
    <button
      type="button"
      class="pill-key"
      aria-label="render"
      onclick={() => session.run("render")}
    >
      <span class="render-pill">render ▸</span>
    </button>
  {/if}
</header>

<style>
  .masthead {
    flex: none;
    height: 3rem;
    display: flex;
    align-items: center;
    padding: 0 0.625rem 0 0.125rem;
    box-sizing: border-box;
  }

  .masthead.roomy {
    height: 2.75rem;
    padding: 0 0.75rem 0 0.25rem;
  }

  .naming {
    flex: 0 1 auto;
    min-width: 0;
    height: 2.75rem;
    display: flex;
    flex-wrap: wrap;
    align-content: flex-start;
    overflow: hidden;
  }

  .roomy .naming {
    height: 2.25rem;
  }

  .naming .titled {
    line-height: 2.75rem;
  }

  .roomy .naming .titled {
    line-height: 2.25rem;
  }

  .titled {
    flex: 0 1 auto;
    margin: 0;
    font-size: 0.9375rem;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    min-width: 0;
  }

  .home-title {
    padding-left: 0.75rem;
  }

  .spring {
    flex-grow: 1;
  }

  .step {
    flex: none;
    width: 2.5rem;
    height: 2.75rem;
    display: grid;
    place-items: center;
    color: var(--text-light);
  }

  .roomy .step {
    width: 2.25rem;
    height: 2.25rem;
  }

  .step:disabled {
    cursor: default;
  }

  .step.spent {
    color: var(--text-muted);
  }

  .ancestor {
    height: 2.75rem;
    display: flex;
    align-items: center;
    color: var(--text-light);
  }

  .ancestor-gap {
    padding: 0 0.375rem;
    color: var(--text-muted);
  }

  .version-key {
    flex: none;
    height: 2.75rem;
    display: flex;
    align-items: center;
    gap: 0.125rem;
    padding: 0 0.5rem;
    color: var(--text-light);
  }

  .roomy .version-key {
    height: 2.25rem;
  }

  .version-name {
    font-size: var(--size-type-xs);
    color: var(--signal-primary-ink);
  }

  .stale-tally {
    flex: none;
    font-size: var(--size-type-xs);
    padding: 0 0.625rem 0 0.375rem;
    color: var(--signal-caution-ink);
  }

  .roomy .stale-tally {
    padding: 0 0.75rem 0 0.5rem;
  }

  .stale-tally.running {
    color: var(--signal-primary-ink);
  }

  .stale-tally.kept {
    color: var(--signal-positive-ink);
  }

  .pill-key {
    flex: none;
    height: 2.75rem;
    display: flex;
    align-items: center;
  }

  .render-pill {
    height: 1.875rem;
    display: flex;
    align-items: center;
    padding: 0 0.75rem;
    background: var(--signal-primary);
    color: var(--signal-primary-on);
    border-radius: var(--shape-radius-key);
    font-size: var(--size-type-xs);
    font-weight: 600;
    white-space: nowrap;
  }

  .roomy .pill-key {
    height: 2.25rem;
  }

  .roomy .render-pill {
    height: 1.75rem;
  }
</style>
