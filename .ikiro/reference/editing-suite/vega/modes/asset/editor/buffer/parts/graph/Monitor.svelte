<script>
  import Mark from "../../kit/Mark.svelte";
  import Icon from "../../kit/Icon.svelte";
  import * as graph from "../../../../../../domain/vega/graph.js";
  import * as board from "./board.js";
  import * as timecode from "../../kit/timecode.js";

  let { session } = $props();

  let grown = $state(false);
  let paused = $state(true);
  let seconds = $state(0);

  const desk = $derived(session.layout === "desk");
  const take = $derived(
    Object.hasOwn(session.takes, session.subject) ? session.takes[session.subject] : null,
  );
  const mark = $derived(
    Object.hasOwn(session.marks, session.subject) ? session.marks[session.subject] : "never",
  );
  const moving = $derived(take !== null && take.seconds > 0);
  const rate = $derived(take !== null && take.rate !== undefined ? take.rate : 1);
  const drawn = $derived(
    session.graphed !== null &&
      graph
        .ids(session.graphed)
        .every((id) => Object.hasOwn(session.ported, session.graphed.nodes[id].type)),
  );
  const length = $derived(
    take !== null
      ? Math.round(take.seconds * rate)
      : drawn
        ? Math.round(board.seconds(session.graphed, session.ported) * rate)
        : 0,
  );
  const now = $derived(moving ? Math.min(length, Math.round(seconds * rate)) : 0);
  const label = $derived(`the take of ${session.subject}${mark === "kept" ? "" : ", dimmed"}`);
  const text = $derived(
    desk ? session.subject : session.stale > 0 ? String(session.stale) : undefined,
  );
</script>

{#snippet picture()}
  {#if take === null}
    <span class="monitor-none code">no take yet</span>
  {:else if moving}
    <video
      class="monitor-picture"
      class:dimmed={mark !== "kept"}
      src={session.address(take.id)}
      muted
      playsinline
      preload="metadata"
      bind:paused
      bind:currentTime={seconds}
    ></video>
  {:else}
    <img
      class="monitor-picture"
      class:dimmed={mark !== "kept"}
      src={session.address(take.id)}
      alt=""
    />
  {/if}
  <span class="monitor-mark"><Mark state={mark} {text} /></span>
{/snippet}

{#if desk}
  <div class="monitor-head">
    <div class="monitor-frame" role="img" aria-label={label}>{@render picture()}</div>
  </div>
  <div class="monitor-time">
    <button
      type="button"
      aria-label={paused ? "play the take" : "pause the take"}
      disabled={!moving}
      onclick={() => (paused = !paused)}
    >
      <Icon name={paused ? "play" : "pause"} size={16} />
    </button>
    <span class="code monitor-now">{timecode.short(now, rate)}</span>
    <span class="code monitor-all">/ {timecode.short(length, rate)}</span>
  </div>
{:else}
  <button
    type="button"
    class="monitor-float monitor-frame"
    class:grown
    aria-label={label}
    aria-pressed={grown}
    onclick={() => (grown = !grown)}
  >
    {@render picture()}
  </button>
{/if}

<style>
  .monitor-frame {
    position: relative;
    aspect-ratio: 9 / 16;
    overflow: hidden;
    background: var(--plane-sunk);
    box-shadow: 0 0 0 1px var(--boundary-strong);
  }

  .monitor-float {
    position: absolute;
    right: .75rem;
    top: 11.875rem;
    z-index: 2;
    width: 5.75rem;
    padding: 0;
    box-shadow: 0 0 0 1px var(--boundary-strong), 0 .75rem 1.875rem var(--shadow);
  }

  .monitor-float.grown {
    width: 11.5rem;
  }

  .monitor-head {
    display: flex;
    justify-content: center;
  }

  .monitor-head .monitor-frame {
    height: 17.75rem;
  }

  .monitor-picture {
    display: block;
    width: 100%;
    height: 100%;
    object-fit: cover;
  }

  .monitor-picture.dimmed {
    opacity: .45;
  }

  .monitor-none {
    position: absolute;
    inset: 0;
    display: grid;
    place-items: center;
    font-size: .625rem;
    color: var(--text-muted);
  }

  .monitor-mark {
    position: absolute;
    left: .375rem;
    top: .3125rem;
    font-size: .625rem;
  }

  .monitor-time {
    height: 2.25rem;
    display: flex;
    align-items: center;
    justify-content: center;
    gap: .375rem;
    font-size: .75rem;
  }

  .monitor-time button {
    width: 2rem;
    height: 2rem;
    display: grid;
    place-items: center;
    color: var(--text-strong);
  }

  .monitor-now {
    color: var(--text-strong);
  }

  .monitor-all {
    color: var(--text-muted);
  }
</style>
