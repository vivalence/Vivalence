<script>
  import { untrack } from "svelte";
  import * as glyphs from "../../../../domain/vega/glyphs.js";
  import Theme from "./kit/Theme.svelte";
  import Icon from "./kit/Icon.svelte";
  import { short } from "./kit/timecode.js";
  import * as scale from "./parts/timeline/scale.js";
  import { session as begun } from "./kit/session.svelte.js";
  import Header from "./parts/Header.svelte";
  import Footer from "./parts/Footer.svelte";
  import Viewer from "./parts/Viewer.svelte";
  import Transport from "./parts/Transport.svelte";
  import Timeline from "./parts/Timeline.svelte";
  import Home from "./parts/Home.svelte";
  import Tree from "./parts/Tree.svelte";
  import Film from "./parts/Film.svelte";
  import Takes from "./parts/Takes.svelte";
  import Inspector from "./parts/Inspector.svelte";
  import Tools from "./parts/Tools.svelte";
  import Add from "./parts/Add.svelte";
  import Render from "./parts/Render.svelte";
  import Graph from "./parts/Graph.svelte";
  import Nodes from "./parts/Nodes.svelte";
  import Text from "./parts/Text.svelte";
  import Look from "./parts/Look.svelte";
  import Frame from "./parts/Frame.svelte";
  import Pane from "./parts/graph/Pane.svelte";
  import { Crop, Pose } from "./parts/tools/index.js";

  const props = $props();
  const session = untrack(() => begun(props.terminal, props.buffer));
  let width = $state(0);
  let footer;

  $effect(() => session.fit(width));

  const PANELS = { text: Text, look: Look, frame: Frame };

  const SCALES = [0.5, 1, 2];

  const desk = $derived(session.layout === "desk");
  const Panel = $derived(
    session.frame && Object.hasOwn(PANELS, session.tool) ? PANELS[session.tool] : null,
  );

  const lane = (step) => {
    const lined = session.clips.filter((clip) =>
      clip.lane === session.selected.lane && clip.track === session.selected.track
    );
    const next = lined[lined.findIndex((clip) => clip.slug === session.selection) + step];
    if (next) session.select(next.slug);
  };

  const zoomed = (finer) => {
    const next = finer
      ? scale.STEPS.find((step) => step > session.zoom + 0.001)
      : scale.STEPS.findLast((step) => step < session.zoom - 0.001);
    if (next !== undefined) return session.run("zoom", next);
    const edge = finer ? "finest" : "widest";
    session.refuse("zoom", `the scale is at its ${edge}: a tick is ${scale.ruled(session)}s`);
  };

  const stepped = (event) => (event.shiftKey ? session.clock.rate : 1);

  const scaled = () =>
    session.pan({
      ...session.canvas,
      scale: SCALES.find((step) => step > session.canvas.scale + 0.001) ?? SCALES[0],
    });

  const KEYS = [
    [(event) => event.key === " ", () => session.toggle()],
    [
      (event) => event.key === "ArrowLeft" && session.frame,
      (event) => session.seek(session.playhead - stepped(event)),
    ],
    [
      (event) => event.key === "ArrowRight" && session.frame,
      (event) => session.seek(session.playhead + stepped(event)),
    ],
    [(event) => event.key === "ArrowUp" && session.selected, () => lane(-1)],
    [(event) => event.key === "ArrowDown" && session.selected, () => lane(1)],
    [(event) => event.key === "Home", () => session.seek(0)],
    [(event) => event.key === "End", () => session.seek(Math.max(0, session.length - 1))],
    [(event) => event.key === "z" && event.metaKey && event.shiftKey, () => session.redo()],
    [(event) => event.key === "z" && event.metaKey, () => session.undo()],
    [(event) => event.key === "d" && event.metaKey, () => session.run("copy")],
    [(event) => event.key === "Enter" && event.metaKey, () => session.run("render")],
    [(event) => event.metaKey || event.ctrlKey || event.altKey, null],
    [(event) => event.key === "s", () => session.run("split")],
    [(event) => event.key === "h", () => session.run("hold")],
    [(event) => event.key === "r", () => session.run("reverse")],
    [(event) => event.key === "Backspace", () => session.run("delete")],
    [(event) => event.key === "v", () => session.run("volume")],
    [(event) => event.key === "l", () => session.pick("look")],
    [(event) => event.key === "t", () => session.pick("text")],
    [(event) => event.key === "f", () => session.pick("frame")],
    [(event) => event.key === "c", () => session.pick("crop")],
    [(event) => event.key === "a", () => session.show("add")],
    [(event) => event.key === "n" && session.stage === "graph", () => session.show("nodes")],
    [
      (event) => event.key === "Enter" && session.selected,
      () => session.open(session.selected.ref),
    ],
    [(event) => event.key === "+" || event.key === "=", () => zoomed(true)],
    [(event) => event.key === "-", () => zoomed(false)],
    [(event) => event.key === "0", () => session.run("zoom", 1)],
    [(event) => event.key === "/", () => footer.focus()],
    [(event) => event.key === "Escape" && session.sheet, () => session.show(null)],
    [(event) => event.key === "Escape" && session.tool, () => session.pick(null)],
    [(event) => event.key === "Escape" && session.selection, () => session.select(null)],
    [(event) => event.key === "Escape" && session.subject, () => session.ascend()],
  ];

  const faced = (root) => {
    if (session.fonts === null) return;
    const sheet = document.createElement("style");
    sheet.textContent = glyphs.sheet(session.fonts.base, session.fonts.query);
    root.prepend(sheet);
    return () => sheet.remove();
  };

  const listened = (root) => {
    root.addEventListener("keydown", pressed);
    return () => root.removeEventListener("keydown", pressed);
  };

  const pressed = (event) => {
    if (props.terminal.legend.chord !== null) return;
    if (event.target.closest("input, textarea, select, [contenteditable]")) return;
    const found = KEYS.find(([test]) => test(event));
    if (!found || !found[1]) return;
    event.preventDefault();
    event.stopPropagation();
    found[1](event);
  };
</script>

{#snippet overlays()}
  <Pose {session} />
  <Crop {session} />
{/snippet}

<div
  class="vega asset"
  class:roomy={desk}
  data-stage={session.stage}
  tabindex="-1"
  aria-label="asset editor"
  bind:clientWidth={width}
  {@attach listened}
  {@attach faced}
>
  <Theme />
  <Header {session} />

  <div class="asset-body">
    {#if desk}
      <Tree {session} />
      {#if session.stage !== "home"}<Tools {session} />{/if}
    {/if}

    <main class="asset-stage">
      {#if session.fault}
        <p class="asset-fault code">{session.fault}</p>
      {:else if session.stage === "home"}
        <Home {session} />
      {:else if session.stage === "film"}
        <div class="asset-picture">
          <Viewer {session}>{@render overlays()}</Viewer>
        </div>
        <Transport {session} />
        <Film {session} />
      {:else if session.stage === "graph"}
        <Graph {session} />
      {:else if session.stage === "takes"}
        <Takes {session} />
      {:else}
        <Viewer {session}>{@render overlays()}</Viewer>
      {/if}
    </main>

    {#if desk && session.stage === "graph"}
      <div class="asset-column asset-pane"><Pane {session} /></div>
    {:else if desk && session.stage !== "home"}
      <div class="asset-column">
        {#if Panel}
          <div class="asset-panel"><Panel {session} /></div>
        {/if}
        <Inspector {session} />
      </div>
    {/if}
  </div>

  {#if !session.fault && session.stage === "frame"}
    <Transport {session} />
    <div class="asset-timeline" class:tight={!desk && Panel}>
      <Timeline {session} />
    </div>
  {/if}

  {#if !session.fault && session.stage === "graph" && !desk}
    <div class="asset-transport">
      <button
        type="button"
        class="asset-play"
        aria-label={session.playing ? "pause" : "play"}
        onclick={() => session.toggle()}
      >
        <Icon name={session.playing ? "pause" : "play"} />
      </button>
      <span class="code asset-now">
        {short(Math.round(session.playhead), Math.round(session.clock.rate))}
      </span>
      <span class="code asset-total">
        &nbsp;/ {short(session.length, Math.round(session.clock.rate))}
      </span>
      <span class="asset-grow"></span>
      <button type="button" class="asset-scale" aria-label="scale" onclick={scaled}>
        <span class="label">scale</span>
        <span class="code asset-step">{Math.round(session.canvas.scale * 100)}%</span>
      </button>
    </div>
  {/if}

  <Footer {session} bind:this={footer} />

  <Add {session} />
  <Render {session} />
  <Nodes {session} />
</div>

<style>
  .asset:focus {
    outline: 0;
  }

  .asset-body {
    flex: 1 1 0;
    min-height: 0;
    display: flex;
  }

  .asset-stage {
    flex: 1 1 0;
    min-width: 0;
    min-height: 0;
    display: flex;
    flex-direction: column;
    position: relative;
  }

  .asset-picture {
    flex: 0 0 34%;
    min-height: 0;
    display: flex;
    flex-direction: column;
  }

  .roomy .asset-picture {
    flex-basis: 44%;
  }

  .asset-column {
    flex: none;
    min-height: 0;
    display: flex;
    flex-direction: column;
  }

  .asset-column > :global(:last-child) {
    flex: 1 1 0;
    min-height: 0;
  }

  .asset-pane {
    width: 20rem;
  }

  .asset-panel {
    flex: none;
    width: 20rem;
    max-height: 60%;
    overflow-y: auto;
    border-bottom: 1px solid var(--boundary);
  }

  .asset-timeline {
    flex: none;
    height: 10.875rem;
    display: flex;
    flex-direction: column;
    overflow: hidden;
  }

  .asset-timeline.tight {
    height: 3.25rem;
  }

  .roomy .asset-timeline {
    height: 11.375rem;
  }

  .asset-transport {
    flex: none;
    height: 2.75rem;
    display: flex;
    align-items: center;
    padding: 0 0.75rem 0 0.125rem;
  }

  .asset-play {
    width: 2.75rem;
    height: 2.75rem;
    display: grid;
    place-items: center;
    color: var(--text-strong);
  }

  .asset-now {
    font-size: 0.8125rem;
    color: var(--text-strong);
  }

  .asset-total {
    font-size: 0.8125rem;
    color: var(--text-muted);
  }

  .asset-grow {
    flex-grow: 1;
  }

  .asset-scale {
    height: 2.75rem;
    display: flex;
    align-items: center;
    gap: 0.5rem;
  }

  .asset-step {
    min-width: 1.375rem;
    text-align: right;
    font-size: 0.8125rem;
    color: var(--signal-primary-ink);
  }

  .asset-fault {
    margin: auto;
    padding: 1rem;
    max-width: 24rem;
    color: var(--signal-caution-ink);
    font-size: var(--size-type-xs);
  }
</style>
