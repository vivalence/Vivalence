<script>
  import Mark from "../../kit/Mark.svelte";
  import { parametric } from "../../kit/monitor.svelte.js";
  import * as scale from "./scale.js";

  let { session, clip, lane, folded, worked } = $props();

  const TINTS = {
    made: "--signal-primary-tint",
    graph: "--signal-caution-tint",
    clip: "--control-selected",
    sticker: "--signal-positive-tint",
    text: "--plane-lift",
    audio: "--plane-sunk",
    op: "--signal-primary-tint",
    xf: "--plane-sunk",
  };

  const TITLES = [
    [(one) => one.kind === "text", (one) => parametric(session, one.ref).params.text],
    [
      (one) => one.kind === "op",
      (one) =>
        [
          parametric(session, one.ref).generator.replace(/^op\./, ""),
          { ...parametric(session, one.ref).params, ...one.placed.params }.filter,
        ]
          .filter((word) => word !== undefined)
          .join(" · "),
    ],
    [() => true, (one) => one.name],
  ];

  const held = $derived(!clip.placed.active);
  const left = $derived(scale.pixels(session, clip.at));
  const width = $derived(held ? 6 : Math.max(scale.pixels(session, clip.duration) - 2, 8));
  const chosen = $derived(session.selection === clip.slug || worked);
  const handled = $derived(worked && clip.kind === "text");
  const title = $derived(TITLES.find(([test]) => test(clip))[1](clip));
  const tint = $derived(`var(${TINTS[clip.kind]})`);
  const form = $derived(
    clip.kind === "xf"
      ? "xf"
      : { V: "main", T: "over", fx: "over", A: "sound", bar: "bar" }[lane.kind],
  );
  const keys = $derived(clip.placed.keys["params.amount"] ?? []);

  const laid = $derived.by(() => {
    if (clip.take === null || clip.take.seconds === 0) return { left: 0, width };
    const frames = (clip.take.seconds * session.frame.rate) / clip.placed.speed;
    const whole = scale.pixels(session, frames);
    const start = scale.pixels(session, clip.placed.span.start / clip.placed.speed);
    const end = scale.pixels(
      session,
      (clip.placed.span.start + clip.placed.span.duration) / clip.placed.speed,
    );
    return { left: clip.placed.reversed ? end - whole : -start, width: whole };
  });

  let refused = $state.raw(null);

  const strip = $derived.by(() => {
    if (held || form !== "main" || clip.take === null || !(clip.take.width > 0)) return null;
    const tile = (lane.height * clip.take.width) / clip.take.height;
    const count = Math.min(64, Math.max(1, Math.ceil(laid.width / tile)));
    const address = session.strip(clip.take.id, count, Math.round(lane.height * 2));
    return address === refused ? null : address;
  });

  const sound = $derived(
    form === "sound" && clip.take !== null && clip.take.sounds === true ? clip.take.id : null,
  );
  const buckets = $derived(
    sound === null ? 0 : Math.min(4096, Math.max(1, Math.ceil(clip.take.seconds * 25))),
  );
  let peaks = $state.raw(null);

  $effect(() => {
    peaks = null;
    if (sound === null) return;
    const asked = `${sound}/${buckets}`;
    session
      .peaks(sound, buckets)
      .then((answered) => {
        if (answered.refused === null && asked === `${sound}/${buckets}`) peaks = answered.answer;
      })
      .catch(() => (peaks = null));
  });

  const wave = $derived(
    peaks === null || held
      ? null
      : peaks
        .map((peak, index) => ({ index, height: Math.min(1, peak * clip.placed.volume) }))
        .map((bar) => `M${bar.index} ${(1 - bar.height) / 2}h0.6v${bar.height}h-0.6z`)
        .join(""),
  );
</script>

{#if form === "xf"}
  <button
    type="button"
    class="vega-clip-seam code"
    class:vega-clip-chosen={chosen}
    data-use={clip.slug}
    aria-label="crossfade"
    style:left="{(scale.pixels(session, clip.at + clip.duration / 2) - 12) / 16}rem"
    style:top="{(lane.top + (lane.height - 24) / 2) / 16}rem"
  >xf</button>
{:else}
  <div
    class="vega-clip vega-clip-{form}"
    class:vega-clip-op={clip.joins !== null}
    class:vega-clip-folded={folded}
    class:vega-clip-handled={handled}
    class:vega-clip-held={held}
    class:vega-clip-chosen={chosen}
    class:vega-clip-desk={session.layout === "desk"}
    data-use={clip.slug}
    role="button"
    tabindex="-1"
    aria-label={clip.name}
    aria-pressed={chosen}
    style:left="{left / 16}rem"
    style:width="{width / 16}rem"
    style:top="{lane.top / 16}rem"
    style:height="{lane.height / 16}rem"
  >
    {#if form === "main" && !held}
      {#if strip !== null}
        <img
          class="vega-clip-strip"
          class:vega-clip-reversed={clip.placed.reversed}
          src={strip}
          alt=""
          draggable="false"
          style:left="{laid.left / 16}rem"
          style:width="{laid.width / 16}rem"
          onerror={() => (refused = strip)}
        />
      {/if}
      <i class="vega-clip-tint" style:background={tint}></i>
      <span class="vega-clip-words">
        <span class="vega-clip-name">{title}</span>
        {#if clip.mark !== null && !folded}
          <span class="code vega-clip-mark"><Mark state={clip.mark} /></span>
        {/if}
      </span>
    {:else if form === "over" && !held}
      {#if handled}<i class="vega-clip-handle" aria-hidden="true"></i>{/if}
      <span class="vega-clip-name">{title}</span>
      {#if handled}<i class="vega-clip-handle" aria-hidden="true"></i>{/if}
    {:else if form === "bar" && !held}
      {#each keys as key (key.at)}
        <i
          class="vega-clip-key"
          aria-hidden="true"
          style:left="{scale.pixels(session, key.at) / 16}rem"
        ></i>
      {/each}
    {:else if form === "sound" && !held}
      {#if wave !== null}
        <svg
          class="vega-clip-wave"
          class:vega-clip-reversed={clip.placed.reversed}
          viewBox="0 0 {peaks.length} 1"
          preserveAspectRatio="none"
          aria-hidden="true"
          style:left="{laid.left / 16}rem"
          style:width="{laid.width / 16}rem"
        ><path d={wave} /></svg>
      {/if}
      <span class="vega-clip-tag">{title}</span>
    {/if}
  </div>
{/if}

<style>
  .vega-clip {
    position: absolute;
    box-sizing: border-box;
    display: flex;
    overflow: hidden;
    z-index: 1;
    background: var(--plane-lift);
    box-shadow: inset 0 0 0 1px var(--boundary-strong);
    cursor: pointer;
  }

  .vega-clip-chosen {
    box-shadow: inset 0 0 0 2px var(--signal-primary-ink);
  }

  .vega-clip-held {
    opacity: .5;
    z-index: 2;
  }

  .vega-clip-strip {
    position: absolute;
    top: 0;
    height: 100%;
    object-fit: fill;
    opacity: .45;
    pointer-events: none;
  }

  .vega-clip-reversed {
    transform: scaleX(-1);
  }

  .vega-clip-tint {
    position: relative;
    width: 1.625rem;
    flex: none;
  }

  .vega-clip-desk .vega-clip-tint {
    width: 1.875rem;
  }

  .vega-clip-words {
    position: relative;
    min-width: 0;
    padding: .375rem;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
  }

  .vega-clip-desk .vega-clip-words {
    padding: .4375rem;
  }

  .vega-clip-name {
    font-size: .6875rem;
    white-space: nowrap;
    color: var(--text-strong);
  }

  .vega-clip-mark {
    font-size: .6875rem;
  }

  .vega-clip-over {
    align-items: center;
    padding: 0 .375rem;
  }

  .vega-clip-over .vega-clip-name {
    overflow: hidden;
  }

  .vega-clip-op {
    background: var(--signal-primary-tint);
  }

  .vega-clip-handled {
    padding: 0;
    justify-content: space-between;
  }

  .vega-clip-handle {
    width: .75rem;
    align-self: stretch;
    flex: none;
    background: var(--signal-primary-ink);
  }

  .vega-clip-folded.vega-clip-main .vega-clip-words {
    justify-content: center;
  }

  .vega-clip.vega-clip-bar {
    overflow: visible;
    box-shadow: inset 0 0 0 1px var(--signal-primary);
  }

  .vega-clip-key {
    position: absolute;
    top: 0;
    width: .5rem;
    height: .5rem;
    margin-left: -.25rem;
    transform: rotate(45deg);
    background: var(--signal-primary-ink);
    pointer-events: none;
  }

  .vega-clip-op .vega-clip-name {
    color: var(--signal-primary-ink);
  }

  .vega-clip-desk.vega-clip-op:not(.vega-clip-chosen) {
    box-shadow: inset 0 0 0 1px var(--signal-primary);
  }

  .vega-clip-sound {
    background: var(--plane-sunk);
  }

  .vega-clip-wave {
    position: absolute;
    top: .1875rem;
    height: calc(100% - .375rem);
    pointer-events: none;
    fill: var(--text-light);
  }

  .vega-clip-tag {
    position: relative;
    height: 100%;
    display: flex;
    align-items: center;
    padding: 0 .375rem;
    font-size: .625rem;
    background: var(--plane-sunk);
    color: var(--text-strong);
  }

  .vega-clip-seam {
    position: absolute;
    z-index: 3;
    width: 1.5rem;
    height: 1.5rem;
    font-size: .625rem;
    background: var(--plane-sunk);
    color: var(--signal-primary-ink);
    box-shadow: inset 0 0 0 1px var(--boundary-strong);
  }

  .vega-clip-seam.vega-clip-chosen {
    box-shadow: inset 0 0 0 2px var(--signal-primary-ink);
  }
</style>
