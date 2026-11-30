<script>
  import Icon from "../kit/Icon.svelte";
  import { short } from "../kit/timecode.js";
  import * as scale from "./timeline/scale.js";

  let { session } = $props();
  const now = $derived(short(Math.min(session.playhead, session.length), session.frame.rate));
</script>

<div class="vega-transport" class:vega-transport-desk={session.layout === "desk"}>
  <button
    type="button"
    class="vega-transport-play"
    aria-label={session.playing ? "pause" : "play"}
    onclick={() => session.toggle()}
  >
    <Icon name={session.playing ? "pause" : "play"} />
  </button>
  <span class="code vega-transport-now">{now}</span>
  <span class="code vega-transport-total">&nbsp;/ {short(session.length, session.frame.rate)}</span>
  <span class="vega-transport-grow"></span>
  <button
    type="button"
    class="vega-transport-scale"
    aria-label="scale"
    onclick={() => session.scale(scale.finer(session))}
  >
    <span class="label">scale</span>
    <span class="code vega-transport-step">{scale.ruled(session)}s</span>
  </button>
</div>

<style>
  .vega-transport {
    height: 2.75rem;
    flex: none;
    display: flex;
    align-items: center;
    padding: 0 .75rem 0 .125rem;
  }

  .vega-transport-desk {
    height: 2.5rem;
    padding: 0 1rem 0 .25rem;
  }

  .vega-transport-play {
    width: 2.75rem;
    height: 2.75rem;
    display: grid;
    place-items: center;
    color: var(--text-strong);
  }

  .vega-transport-desk .vega-transport-play {
    height: 2.25rem;
  }

  .vega-transport-now {
    font-size: .8125rem;
    color: var(--text-strong);
  }

  .vega-transport-total {
    font-size: .8125rem;
    color: var(--text-muted);
  }

  .vega-transport-grow {
    flex-grow: 1;
  }

  .vega-transport-scale {
    height: 2.75rem;
    display: flex;
    align-items: center;
    gap: .5rem;
  }

  .vega-transport-desk .vega-transport-scale {
    height: 2.25rem;
  }

  .vega-transport-step {
    min-width: 1.375rem;
    text-align: right;
    font-size: .8125rem;
    color: var(--signal-primary-ink);
  }
</style>
