<script>
  import * as scale from "./scale.js";

  let { session, seconds, plain } = $props();

  const every = $derived(scale.labelled(session));
  const ticks = $derived(
    [...Array(Math.ceil(seconds) + 1).keys()].map((second) => ({
      second,
      left: second * scale.pace(session),
      label: !plain && second % every === 0
        ? [Math.floor(second / 60), second % 60]
          .map((part) => String(part).padStart(2, "0"))
          .join(":")
        : "",
    })),
  );
</script>

{#each ticks as tick (tick.second)}
  <span
    class="vega-ruler-tick code"
    class:vega-ruler-labelled={tick.label !== ""}
    style:left="{tick.left / 16}rem"
  >{tick.label}</span>
{/each}

<style>
  .vega-ruler-tick {
    position: absolute;
    top: 0;
    height: .3125rem;
    padding-left: .1875rem;
    border-left: 1px solid var(--boundary-strong);
    font-size: .5625rem;
    line-height: .6875rem;
    color: var(--text-light);
    white-space: nowrap;
    pointer-events: none;
  }

  .vega-ruler-labelled {
    height: 1rem;
  }
</style>
