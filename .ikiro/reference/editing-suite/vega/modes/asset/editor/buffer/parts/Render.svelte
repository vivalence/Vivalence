<script>
  import { FRAMED } from "../../../../../domain/vega/schematics.js";
  import { MARKS } from "../kit/Mark.svelte";
  import { WAITING } from "../kit/session.svelte.js";
  import Sheet from "../kit/Sheet.svelte";
  import * as timecode from "../kit/timecode.js";

  const { session } = $props();

  const FILES = FRAMED.properties.codec.anyOf.map((one) => one.const);
  const SIZES = ["proxy", "1080", "4k", "source"];
  const PROMISE =
    "Runs in asset/render and goes on with this buffer closed. " +
    "A take that is kept is never rendered twice.";

  let said = $state(null);

  const open = $derived(session.sheet === "render");

  $effect(() => {
    if (!open) said = null;
  });

  const versions = $derived([{ slug: null, name: "base" }, ...session.versions]);
  const codec = $derived(session.frame ? (session.frame.codec ?? FILES[0]) : null);

  const entries = $derived(Object.entries(session.marks));
  const kept = $derived(entries.filter(([, state]) => state === "kept").length);

  const jobs = $derived(
    entries.flatMap(([asset, state]) => {
      const job = Object.values(session.jobs).findLast((one) => one.asset === asset);
      if (job) return [{ asset, state: job.state, fraction: job.fraction, sentence: job.sentence }];
      return state === "kept" ? [] : [{ asset, state, fraction: 0 }];
    }),
  );

  const paused = $derived(session.paused);
  const working = $derived(Object.values(session.jobs).some((job) => WAITING.includes(job.state)));

  const sized = (name) => {
    const own = session.frame
      ? `${session.frame.width} × ${session.frame.height} · ${session.frame.rate}`
      : "its own";
    said =
      name === "source"
        ? null
        : `${name} is no size here: a size is a version of the asset with a frame of its own. ` +
          `Make one with the version key and the frame tool, then render it. ` +
          `source is this frame as it stands, ${own}.`;
  };

  const status = (job) => {
    if (job.state === "running") return `${Math.round(job.fraction * 100)}%`;
    if (job.state === "never" || job.state === "stale") return "to render";
    return job.state;
  };

  const mark = (job) => {
    if (job.state === "kept") return MARKS.kept;
    if (job.state === "failed") return MARKS.failed;
    return MARKS.running;
  };
</script>

<Sheet
  {open}
  label="render"
  height="42rem"
  desk={session.layout === "desk"}
  onclose={() => session.show(null)}
>
  <div class="rendering">
    <div class="titling">
      <h2>render</h2>
      <span class="length">
        {session.frame ? timecode.long(session.length, session.frame.rate) : ""}
      </span>
    </div>

    <div class="choices">
      <span class="label">version</span>
      <div class="latches" role="group" aria-label="version">
        {#each versions as one (one.slug)}
          <button
            type="button"
            class="latch"
            class:latched={one.slug === session.version}
            onclick={() => session.view(one.slug)}
          >
            {one.name}
          </button>
        {/each}
      </div>
    </div>

    <div class="choices">
      <span class="label">size</span>
      <div class="latches" role="group" aria-label="size">
        {#each SIZES as name (name)}
          <button
            type="button"
            class="latch"
            class:latched={name === "source"}
            onclick={() => sized(name)}
          >
            {name}
          </button>
        {/each}
      </div>
    </div>

    <div class="choices">
      <span class="label">file</span>
      <div class="latches" role="group" aria-label="file">
        {#each FILES as name (name)}
          <button
            type="button"
            class="latch"
            class:latched={name === codec}
            onclick={() => session.run("codec", name)}
          >
            {name}
          </button>
        {/each}
      </div>
    </div>

    <div class="plan">
      <span class="label">plan</span>
      <span class="summary">
        {entries.length - kept} of {entries.length} takes render · {kept} kept
      </span>
    </div>

    <div class="takes" aria-label="the plan">
      {#each entries as [asset, state] (asset)}
        <i class="cell" class:kept={state === "kept"} title="{asset} {state}"></i>
      {/each}
    </div>

    <ol class="jobs">
      {#each jobs as job, index (job.asset)}
        <li class="job" data-state={job.state}>
          <span
            class="figure"
            class:finished={job.state === "kept"}
            class:failed={job.state === "failed"}
          >{mark(job)}</span>
          <span class="number">{String(index + 1).padStart(2, "0")}</span>
          <span class="asset">
            {job.asset}
            {#if job.state === "failed" && job.sentence}
              <small class="sentence">{job.sentence}</small>
            {/if}
          </span>
          <span class="status" class:going={job.state === "running"}>{status(job)}</span>
          {#if job.state === "running"}<i class="bar" style:width="{job.fraction * 100}%"></i>{/if}
        </li>
      {/each}
    </ol>

    <p class="promise" class:saying={said !== null}>{said ?? PROMISE}</p>

    <div class="controls">
      {#if working}
        <button
          type="button"
          class="control"
          onclick={() => (paused ? session.resume() : session.hold())}
        >
          {paused ? "resume" : "pause"}
        </button>
      {:else}
        <button type="button" class="control starting" onclick={() => session.render()}>
          render ▸
        </button>
      {/if}
      <button type="button" class="control stopping" onclick={() => session.stop()}>
        stop ■
      </button>
    </div>
  </div>
</Sheet>

<style>
  .rendering {
    flex: 1;
    min-height: 0;
    display: flex;
    flex-direction: column;
  }

  .titling {
    height: 2.75rem;
    flex: none;
    display: flex;
    align-items: baseline;
    gap: 0.75rem;
  }

  h2 {
    margin: 0;
    font-family: var(--font-family-sans-heading), system-ui, sans-serif;
    font-size: 1.25rem;
    font-weight: 600;
    color: var(--text-header);
  }

  .length {
    font-family: var(--font-family-code), ui-monospace, monospace;
    font-size: var(--size-type-xs);
    color: var(--text-light);
  }

  .choices {
    height: 2.875rem;
    flex: none;
    display: flex;
    align-items: center;
    gap: 0.5rem;
  }

  .choices .label {
    width: 4.25rem;
    flex: none;
  }

  .latches {
    flex: 1;
    min-width: 0;
    display: flex;
    gap: 0.125rem;
  }

  .latch {
    flex: 1 1 0;
    min-width: 0;
    height: 2.25rem;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    background: var(--plane);
    font-family: var(--font-family-code), ui-monospace, monospace;
    font-size: var(--size-type-xs);
    color: var(--text-light);
  }

  .latch.latched {
    background: var(--control-contrast-pressed);
    color: var(--control-on-pressed);
  }

  .plan {
    height: 2.125rem;
    flex: none;
    margin-top: 0.75rem;
    display: flex;
    align-items: center;
    justify-content: space-between;
  }

  .summary {
    font-family: var(--font-family-code), ui-monospace, monospace;
    font-size: var(--size-type-xs);
    color: var(--text-light);
  }

  .takes {
    height: 0.625rem;
    flex: none;
    display: flex;
    gap: 1px;
  }

  .cell {
    flex: 1 1 0;
    min-width: 1px;
    box-shadow: inset 0 0 0 1px var(--signal-primary-ink);
  }

  .cell.kept {
    background: var(--signal-positive);
    box-shadow: none;
  }

  .jobs {
    flex: 1;
    min-height: 0;
    margin: 0.625rem 0 0;
    padding: 0;
    list-style: none;
    overflow-y: auto;
    scrollbar-width: none;
  }

  .job {
    position: relative;
    height: 2.75rem;
    margin-bottom: 0.625rem;
    display: flex;
    align-items: center;
    gap: 0.625rem;
    font-size: var(--size-type-sm);
    color: var(--text-ink);
  }

  .figure {
    width: 0.875rem;
    flex: none;
    font-family: var(--font-family-code), ui-monospace, monospace;
    color: var(--signal-primary-ink);
  }

  .figure.finished {
    color: var(--signal-positive-ink);
  }

  .figure.failed {
    color: var(--signal-negative-ink);
  }

  .number {
    width: 1.125rem;
    flex: none;
    font-family: var(--font-family-code), ui-monospace, monospace;
    font-size: var(--size-type-xs);
    color: var(--text-light);
  }

  .asset {
    flex: 1;
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .sentence {
    display: block;
    overflow: hidden;
    text-overflow: ellipsis;
    font-size: var(--size-type-2xs);
    color: var(--signal-negative-ink);
  }

  .status {
    flex: none;
    text-align: right;
    font-family: var(--font-family-code), ui-monospace, monospace;
    font-size: var(--size-type-xs);
    color: var(--text-light);
  }

  .status.going {
    color: var(--signal-primary-ink);
  }

  .bar {
    position: absolute;
    left: 0;
    bottom: 0;
    height: 2px;
    background: var(--signal-primary-ink);
    box-shadow: 0 0 0.375rem var(--signal-primary);
  }

  .promise {
    flex: none;
    margin: 0.75rem 0;
    font-size: var(--size-type-xs);
    line-height: 1.45;
    color: var(--text-light);
  }

  .saying {
    color: var(--signal-caution-ink);
  }

  .controls {
    flex: none;
    display: flex;
    gap: 0.375rem;
  }

  .control {
    flex: 1;
    height: 3rem;
    background: var(--control-contrast);
    font-size: 0.8125rem;
    font-weight: 600;
    color: var(--text-strong);
  }

  .starting {
    background: var(--signal-primary);
    color: var(--signal-primary-on);
  }

  .stopping {
    background: none;
    box-shadow: inset 0 0 0 1px var(--boundary-strong);
  }
</style>
