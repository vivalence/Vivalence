<script>
  import { untrack } from "svelte";
  import * as fold from "../../../../../domain/vega/fold.js";
  import Key from "../kit/Key.svelte";
  import Mark from "../kit/Mark.svelte";
  import * as pointer from "../kit/pointer.js";
  import * as timecode from "../kit/timecode.js";

  const { session } = $props();

  const STEPS = [1, 2, 5, 10, 15, 30, 60, 120, 300, 600, 900, 1800, 3600];
  const RANK = { failed: 0, never: 1, stale: 2, running: 3, kept: 4 };
  const FILLS = {
    kept: "var(--signal-positive)",
    stale: "var(--signal-caution)",
    never: "transparent",
    running: "var(--signal-primary-ink)",
    failed: "var(--signal-negative-ink)",
  };

  const LANES = [
    { name: "dialogue", top: 6.625 },
    { name: "score", top: 8 },
  ];

  let width = $state(0);
  let across = $state(0);
  let held = $state(0);
  let peaks = $state.raw({});
  const asked = new Set();

  const rate = $derived(session.ready ? session.frame.rate : 1);
  const total = $derived(Math.max(session.length, 1));
  const durations = $derived(
    sequences.map((sequence) => sequence.duration / rate).toSorted((one, other) => one - other),
  );
  const perSecond = $derived(
    durations.length === 0 ? 0.2 : 110 / durations[Math.floor(durations.length / 2)],
  );
  const step = $derived(STEPS.find((seconds) => seconds * perSecond >= 56) ?? STEPS.at(-1));
  const perFrame = $derived(perSecond / rate);
  const centre = $derived(width / 2);
  const here = $derived(session.playhead ?? 0);
  const sequences = $derived(
    session.clips
      .filter((clip) => clip.lane === "V" && clip.live)
      .map((clip) => ({ ...clip, name: session.world[clip.ref].trait.LABELED?.name ?? clip.ref })),
  );
  const overlays = $derived(
    session.clips.filter((clip) => (clip.lane === "T" || clip.lane === "fx") && clip.live),
  );

  const sounds = $derived([
    ...session.clips
      .filter((clip) => clip.lane === "A" && clip.live)
      .map((clip) => ({
        slug: clip.slug,
        track: clip.track,
        at: clip.at,
        duration: clip.duration,
        placed: clip.placed,
        take: clip.take,
        layerRate: rate,
      })),
    ...sequences
      .filter((sequence) => session.world[sequence.ref].traits.includes("FRAMED"))
      .flatMap((sequence) => {
        const inner = session.world[sequence.ref].trait.FRAMED.rate;
        return fold.timed(session.world, sequence.ref)
          .filter((one) => one.live)
          .filter((one) => fold.lane(session.world[one.use].trait.PLACED.track) === "sound")
          .map((one) => {
            const placed = fold.placed(session.world[one.use]);
            return {
              slug: `${sequence.slug}/${one.use}`,
              track: placed.track,
              at: sequence.at + Math.round((one.at * rate) / inner),
              duration: Math.max(Math.round((one.duration * rate) / inner), 1),
              placed,
              take: session.takes[placed.ref] ?? null,
              layerRate: inner,
            };
          });
      }),
  ]);

  const buckets = (take) => Math.min(4096, Math.max(1, Math.ceil(take.seconds * 25)));

  const waves = $derived(
    sounds.map((sound) => {
      const heard = sound.take === null
        ? undefined
        : peaks[`${sound.take.id}/${buckets(sound.take)}`];
      if (heard === undefined) return null;
      const unit = perSecond / sound.placed.speed;
      const whole = sound.take.seconds * unit;
      const start = (sound.placed.span.start / sound.layerRate) * unit;
      const end = ((sound.placed.span.start + sound.placed.span.duration) / sound.layerRate) * unit;
      return {
        count: heard.length,
        left: sound.placed.reversed ? end - whole : -start,
        width: whole,
        path: heard
          .map((peak, index) => ({ index, height: Math.min(1, peak * sound.placed.volume) }))
          .map((bar) => `M${bar.index} ${(1 - bar.height) / 2}h0.6v${bar.height}h-0.6z`)
          .join(""),
      };
    })
  );

  $effect(() => {
    for (const sound of sounds) {
      if (sound.take === null || sound.take.sounds !== true) continue;
      const key = `${sound.take.id}/${buckets(sound.take)}`;
      if (asked.has(key)) continue;
      asked.add(key);
      untrack(() => session.peaks(sound.take.id, buckets(sound.take))).then((answered) => {
        if (answered.refused !== null) throw new Error(answered.refused);
        peaks = { ...peaks, [key]: answered.answer };
      });
    }
  });

  const laid = $derived.by(() =>
    sequences.map((sequence) => {
      const literal = session.world[sequence.ref];
      const inside = literal.traits.includes("FRAMED")
        ? fold.timed(session.world, sequence.ref)
          .filter((one) => one.live && !session.world[one.use].traits.includes("JOINED"))
          .filter((one) => fold.lane(session.world[one.use].trait.PLACED.track) === "picture")
          .map((one) => ({
            at: sequence.at + Math.round((one.at * rate) / literal.trait.FRAMED.rate),
            duration: Math.max(Math.round((one.duration * rate) / literal.trait.FRAMED.rate), 1),
            mark: session.marks[session.world[one.use].trait.PLACED.ref] ?? "never",
          }))
        : [];
      const windows = inside.length > 0
        ? inside
        : [{ at: sequence.at, duration: sequence.duration, mark: sequence.mark ?? "never" }];
      const mark = windows
        .map((one) => one.mark)
        .toSorted((one, other) => RANK[one] - RANK[other])[0];
      return { sequence, windows, mark };
    })
  );

  const windows = $derived(laid.flatMap((one) => one.windows));
  const count = (mark) => windows.filter((one) => one.mark === mark).length;

  const x = (frame) => Math.round(centre - here * perFrame + frame * perFrame);
  const first = $derived(here - centre / perFrame);
  const last = $derived(here + (width - centre) / perFrame);

  const ticks = $derived.by(() => {
    const seconds = [];
    for (let at = Math.ceil(first / rate / step) * step; at * rate <= last; at += step) {
      seconds.push(at);
    }
    return seconds.filter((at) => at >= 0).map((at) => ({
      at,
      left: x(at * rate),
      label: (step >= 60
        ? [Math.floor(at / 3600), Math.floor(at / 60) % 60]
        : [Math.floor(at / 60), at % 60])
        .map((part) => String(part).padStart(2, "0"))
        .join(":"),
    }));
  });

  const clock = (frames) => {
    const parts = timecode.split(Math.round(frames), rate);
    return [parts.hours * 60 + parts.minutes, parts.seconds]
      .map((part) => String(part).padStart(2, "0"))
      .join(":");
  };

  const watched = $derived({
    left: (Math.max(first, 0) / total) * across,
    width: ((last - Math.max(first, 0)) / total) * across,
  });

  const cell = (one) => ({
    left: (one.at / total) * across,
    width: Math.max((one.duration / total) * across - 1, 1),
  });

  const seek = (at, box) =>
    session.seek(Math.min(Math.max(Math.round((at / box) * total), 0), total));
</script>

<div class="film-board">
  <div class="film-bench" data-zone="3">
    <div
      class="film-overview"
      aria-label="the whole film"
      bind:clientWidth={across}
      use:pointer.drag={{
        start: (at) => seek(at.x, across),
        move: (at) => seek(at.x, across),
        end: (at) => seek(at.x, across),
      }}
    >
      {#if session.ready}
        {#each windows as one, index (index)}
          <i
            class="film-cell"
            class:hollow={one.mark === "never"}
            style:left="{cell(one).left / 16}rem"
            style:width="{cell(one).width / 16}rem"
            style:background={FILLS[one.mark]}
          ></i>
        {/each}
        <i
          class="film-watched"
          style:left="{watched.left / 16}rem"
          style:width="{watched.width / 16}rem"
        ></i>
      {/if}
    </div>

    <section class="film-line" aria-label="the line" bind:clientWidth={width}>
      <div
        class="film-ground"
        use:pointer.drag={{
          start: () => (held = here),
          move: (at) =>
            session.seek(Math.min(Math.max(Math.round(held - at.dx / perFrame), 0), total)),
          end: () => undefined,
        }}
      ></div>

      {#if session.ready}
        {#each ticks as tick (tick.at)}
          <span class="film-tick code" style:left="{tick.left / 16}rem">{tick.label}</span>
        {/each}

        {#each laid as one, index (one.sequence.slug)}
          <span class="film-flag code" style:left="{x(one.sequence.at) / 16}rem">
            {String(index + 1).padStart(2, "0")}
          </span>
        {/each}

        {#each overlays as overlay (overlay.slug)}
          <div
            class="film-overlay"
            class:op={overlay.joins !== null}
            style:left="{x(overlay.at) / 16}rem"
            style:width="{Math.max(overlay.duration * perFrame - 2, 2) / 16}rem"
          >{overlay.name}</div>
        {/each}

        {#each laid as one (one.sequence.slug)}
          <button
            type="button"
            class="film-block"
            class:selected={session.selection === one.sequence.slug}
            style:left="{x(one.sequence.at) / 16}rem"
            style:width="{Math.max(one.sequence.duration * perFrame - 2, 2) / 16}rem"
            onclick={() => session.select(one.sequence.slug)}
            ondblclick={() => session.open(one.sequence.ref)}
          >
            {#if one.sequence.take !== null && one.sequence.take.width > 0}
              <img
                class="film-swatch"
                src={session.poster(one.sequence.take.id, 90)}
                alt=""
                draggable="false"
              />
            {:else}
              <i class="film-swatch"></i>
            {/if}
            <span class="film-wording">
              <span class="film-blockname">{one.sequence.name}</span>
              <span class="film-blocklength code">
                <Mark state={one.mark} text={clock(one.sequence.duration)} />
              </span>
            </span>
          </button>
        {/each}

        {#each windows as one, index (index)}
          <i
            class="film-window"
            style:left="{x(one.at) / 16}rem"
            style:width="{Math.max(one.duration * perFrame - 1, 1) / 16}rem"
            style:background={one.mark === "never" ? "var(--boundary-strong)" : FILLS[one.mark]}
          ></i>
        {/each}

        {#each LANES as lane (lane.name)}
          <div class="film-lane" style:top="{lane.top}rem">
            <span class="film-lanename">{lane.name}</span>
          </div>
        {/each}

        {#each sounds as sound, index (sound.slug)}
          <div
            class="film-sound"
            style:top="{LANES[sound.track === "A1" ? 0 : 1].top}rem"
            style:left="{x(sound.at) / 16}rem"
            style:width="{Math.max(sound.duration * perFrame, 2) / 16}rem"
          >
            {#if waves[index] !== null}
              <svg
                class="film-wave"
                viewBox="0 0 {waves[index].count} 1"
                preserveAspectRatio="none"
                aria-hidden="true"
                style:left="{waves[index].left / 16}rem"
                style:width="{waves[index].width / 16}rem"
              ><path d={waves[index].path} /></svg>
            {/if}
          </div>
        {/each}

        {#if sequences.length === 0}
          <div class="film-empty">
            <Key icon="plus" label="add" onpress={() => session.show("add")} />
          </div>
        {/if}
      {/if}
      <div class="film-playhead" aria-hidden="true" style:left="{centre / 16 - 0.0625}rem"></div>
    </section>
  </div>

  <main class="film-list">
    <div class="film-heading">
      <span class="label">sequences</span>
      <span class="film-counts code">
        {windows.length} windows · {count("stale")} ◐ · {count("never")} ○
      </span>
    </div>
    {#each laid as one, index (one.sequence.slug)}
      <button
        type="button"
        class="film-entry"
        class:selected={session.selection === one.sequence.slug}
        onclick={() => session.select(one.sequence.slug)}
        ondblclick={() => session.open(one.sequence.ref)}
      >
        <span class="film-number code">{String(index + 1).padStart(2, "0")}</span>
        <span class="film-name">{one.sequence.name}</span>
        <span class="film-length code">{clock(one.sequence.duration)}</span>
        <span class="film-entrymark"><Mark state={one.mark} /></span>
      </button>
    {/each}
  </main>
</div>

<style>
  .film-board {
    flex: 1 1 0;
    min-height: 0;
    min-width: 0;
    display: flex;
    flex-direction: column;
  }

  .film-bench {
    flex: none;
    background: var(--plane);
  }

  .film-overview {
    height: 1.875rem;
    position: relative;
    margin: 0 0.75rem;
  }

  .film-cell {
    position: absolute;
    top: 0.625rem;
    height: 0.625rem;
  }

  .film-cell.hollow {
    box-shadow: inset 0 0 0 1px var(--boundary-strong);
  }

  .film-watched {
    position: absolute;
    top: 0.25rem;
    height: 1.375rem;
    box-shadow: inset 0 0 0 1.5px var(--inverse);
    pointer-events: none;
  }

  .film-line {
    height: 9.625rem;
    position: relative;
    overflow: hidden;
    background: var(--plane);
  }

  .film-ground {
    position: absolute;
    inset: 0;
  }

  .film-tick {
    position: absolute;
    top: 0;
    height: 0.875rem;
    padding-left: 0.1875rem;
    border-left: 1px solid var(--boundary-strong);
    font-size: 0.5625rem;
    line-height: 0.6875rem;
    color: var(--text-light);
    pointer-events: none;
  }

  .film-flag {
    position: absolute;
    top: 1.0625rem;
    padding-left: 0.25rem;
    border-left: 2px solid var(--text-strong);
    font-size: 0.625rem;
    line-height: 0.75rem;
    color: var(--text-strong);
    pointer-events: none;
  }

  .film-overlay {
    position: absolute;
    top: 2.125rem;
    height: 1.25rem;
    box-sizing: border-box;
    padding: 0 0.375rem;
    display: flex;
    align-items: center;
    overflow: hidden;
    white-space: nowrap;
    font-size: var(--size-type-2xs);
    background: var(--plane-lift);
    color: var(--text-strong);
    box-shadow: inset 0 0 0 1px var(--boundary-strong);
    pointer-events: none;
  }

  .film-overlay.op {
    background: var(--signal-primary-tint);
    color: var(--signal-primary-ink);
    box-shadow: inset 0 0 0 1px var(--signal-primary);
  }

  .film-block {
    position: absolute;
    top: 3.5rem;
    height: 2.75rem;
    display: flex;
    overflow: hidden;
    text-align: left;
    background: var(--plane-lift);
    box-shadow: inset 0 0 0 1px var(--boundary-strong);
  }

  .film-block.selected {
    box-shadow: inset 0 0 0 2px var(--signal-primary-ink);
  }

  .film-swatch {
    width: 1.625rem;
    flex: none;
    object-fit: cover;
    background: var(--plane-sunk);
  }

  .film-wording {
    min-width: 0;
    padding: 0.375rem;
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    justify-content: space-between;
  }

  .film-blockname {
    white-space: nowrap;
    font-size: var(--size-type-2xs);
    color: var(--text-strong);
  }

  .film-blocklength {
    white-space: nowrap;
    font-size: 0.625rem;
  }

  .film-window {
    position: absolute;
    top: 6.3125rem;
    height: 0.1875rem;
    pointer-events: none;
  }

  .film-lane {
    position: absolute;
    left: 0;
    right: 0;
    height: 1.25rem;
    background: var(--plane-sunk);
    pointer-events: none;
  }

  .film-lanename {
    position: absolute;
    top: 0;
    left: 0;
    height: 100%;
    z-index: 1;
    padding: 0 0.375rem;
    display: flex;
    align-items: center;
    font-size: 0.625rem;
    background: var(--plane-sunk);
    color: var(--text-strong);
  }

  .film-sound {
    position: absolute;
    height: 1.25rem;
    box-sizing: border-box;
    overflow: hidden;
    box-shadow: inset 0 0 0 1px var(--boundary);
    pointer-events: none;
  }

  .film-wave {
    position: absolute;
    top: 0.1875rem;
    height: calc(100% - 0.375rem);
    pointer-events: none;
    fill: var(--text-light);
  }

  .film-empty {
    position: absolute;
    inset: 3rem 0 auto 0;
    display: flex;
    justify-content: center;
  }

  .film-playhead {
    position: absolute;
    top: 0;
    bottom: 0;
    width: 2px;
    background: var(--inverse);
    pointer-events: none;
  }

  .film-list {
    flex: 1 1 0;
    min-height: 0;
    overflow-x: hidden;
    overflow-y: auto;
  }

  .film-heading {
    height: 1.875rem;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.5rem;
    padding: 0 0.75rem;
  }

  .film-counts {
    font-size: var(--size-type-2xs);
    color: var(--text-light);
    white-space: nowrap;
  }

  .film-entry {
    width: 100%;
    height: 2.75rem;
    box-sizing: border-box;
    display: flex;
    align-items: center;
    gap: 0.625rem;
    padding: 0 0.75rem;
    text-align: left;
  }

  .film-entry.selected {
    background: var(--control-selected);
    box-shadow: inset 2px 0 0 var(--signal-primary-ink);
  }

  .film-number {
    width: 1.125rem;
    font-size: var(--size-type-xs);
    color: var(--text-light);
  }

  .film-name {
    flex: 1 1 0;
    min-width: 0;
    overflow: hidden;
    white-space: nowrap;
    text-overflow: ellipsis;
    font-size: var(--size-type-sm);
    color: var(--text-strong);
  }

  .film-length {
    font-size: var(--size-type-xs);
    color: var(--text-light);
  }

  .film-entrymark {
    width: 0.875rem;
    text-align: right;
    font-size: var(--size-type-xs);
  }
</style>
