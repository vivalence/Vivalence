<script>
  import * as graph from "../../../../../domain/vega/graph.js";
  import * as board from "./graph/board.js";
  import * as pointer from "../kit/pointer.js";
  import { ports as kinded } from "../kit/commands.js";
  import Mark from "../kit/Mark.svelte";
  import Monitor from "./graph/Monitor.svelte";
  import Import from "./graph/Import.svelte";

  let { session } = $props();

  let width = $state(0);
  let height = $state(0);
  let held = $state(null);
  let gesture = $state(null);
  let touched = $state(null);
  let reported = $state({});
  let sentence = $state(null);
  let swallow = false;
  let importer;

  const graphed = $derived(session.graphed);
  const desk = $derived(session.layout === "desk");
  const ported = $derived(session.ported);
  const kinds = $derived(kinded(session));
  const drawn = $derived(
    graphed !== null &&
      graph.ids(graphed).every((id) => Object.hasOwn(ported, graphed.nodes[id].type)),
  );
  const stored = $derived(drawn ? board.cards(graphed, ported, session.layout) : []);
  const tangled = $derived(
    drawn && board.tangled(stored, board.wires(graphed, board.ports(stored, kinds))),
  );
  const arranging = $derived(tangled && touched !== session.subject);
  const laid = $derived(
    arranging
      ? board.cards(
          board.placed(graphed, graph.arranged(graphed).at),
          ported,
          session.layout,
        )
      : stored,
  );
  const cards = $derived(
    laid.map((card) =>
      held !== null && held.id === card.id
        ? { ...card, x: card.x + held.dx, y: card.y + held.dy }
        : card,
    ),
  );
  const ports = $derived(board.ports(cards, kinds));
  const wires = $derived(drawn ? board.wires(graphed, ports) : []);
  const box = $derived(board.bounds(laid));
  const take = $derived(
    Object.hasOwn(session.takes, session.subject) ? session.takes[session.subject] : null,
  );
  const landed = $derived(`${session.subject}:${take === null ? "" : take.stamp}`);
  const working = $derived(
    Object.values(session.jobs).find(
      (job) => job.asset === session.subject && job.state === "running",
    ),
  );
  const armed = $derived(
    session.port !== null && session.port.side === "out" ? session.port : null,
  );
  const inspected = $derived(
    session.port !== null && session.port.side === "in" ? session.port : null,
  );
  const seen = $derived({
    working: working === undefined ? null : working.node,
    marks: session.marks,
    reported,
  });
  const written = $derived(
    graphed === null ? null : session.base[session.subject].trait.GRAPHED,
  );
  const asked = $derived(
    written === null
      ? null
      : JSON.stringify([
          session.subject,
          written,
          landed,
          seen.working,
          Object.values(session.jobs)
            .filter((job) => job.asset === session.subject)
            .map((job) => job.state),
        ]),
  );
  const refusal = $derived(
    !drawn && graphed !== null && Object.keys(ported).length > 0
      ? graph
          .ids(graphed)
          .filter((id) => !Object.hasOwn(ported, graphed.nodes[id].type))
          .map((id) => `node ${id} is a ${graphed.nodes[id].type}, which no symbol names`)
          .join("; ")
      : sentence,
  );
  const fitted = $derived(
    box.width === 0 ? 1 : Math.min(1, (width - 24) / box.width, (height - 46) / box.height),
  );
  const view = $derived(gesture === null ? session.canvas : gesture.canvas);
  const scale = $derived(fitted * view.scale);
  const origin = $derived({
    x: (width - box.width * fitted) / 2 + view.x,
    y: (desk ? 36 : 34) + view.y,
  });

  $effect(() => {
    if (asked === null) return;
    const asset = session.subject;
    let live = true;
    const reading = async () => {
      const answered = await session.nodes(asset);
      if (!live) return;
      if (answered.refused !== null) {
        sentence = answered.refused;
        return;
      }
      sentence = null;
      reported = board.reported(answered.answer);
    };
    reading().catch((error) => (sentence = error.message));
    return () => {
      live = false;
    };
  });

  const lit = (port) => {
    if (armed !== null) {
      if (port.side === "out") return port.node === armed.node && port.port === armed.port;
      const link = {
        from: { node: armed.node, port: armed.port },
        to: { node: port.node, port: port.port },
      };
      return graph.legal(graphed, ported, kinds, link) === null;
    }
    return (
      inspected !== null &&
      port.side === "in" &&
      port.node === inspected.node &&
      port.port === inspected.port
    );
  };

  const glowing = (wire) =>
    session.node === wire.from.node ||
    session.node === wire.to.node ||
    seen.working === wire.to.node ||
    (inspected !== null && inspected.node === wire.to.node && inspected.port === wire.to.port) ||
    (armed !== null && armed.node === wire.from.node && armed.port === wire.from.port);

  const tap = (port) => {
    if (port.side === "out") {
      session.inspect(null);
      const again = armed !== null && armed.node === port.node && armed.port === port.port;
      session.arm(again ? null : { node: port.node, port: port.port, side: "out" });
      return;
    }
    if (armed !== null) {
      const from = { node: armed.node, port: armed.port };
      session.arm(null);
      session.run("link", { from, to: { node: port.node, port: port.port } });
      return;
    }
    session.inspect(null);
    const again =
      inspected !== null && inspected.node === port.node && inspected.port === port.port;
    session.arm(again ? null : { node: port.node, port: port.port, side: "in" });
  };

  const pick = (id) => {
    if (swallow) {
      swallow = false;
      return;
    }
    session.inspect(session.node === id ? null : id);
  };

  const grab = (card) => ({
    start: () => (held = { id: card.id, dx: 0, dy: 0 }),
    move: (at) => (held = { id: card.id, dx: at.dx / scale, dy: at.dy / scale }),
    end: async (at) => {
      const moved = Math.hypot(at.dx, at.dy) > pointer.SLOP && !at.cancelled;
      if (!moved) {
        held = null;
        return;
      }
      swallow = true;
      const arranged = arranging;
      const across = board.BOX[session.layout].across;
      const target = [
        Math.round(card.at[0] + at.dx / scale / across),
        Math.round(card.at[1] + at.dy / scale),
      ];
      try {
        if (arranged) await session.run("arrange");
        await session.run("shift", { node: card.id, at: target });
      } finally {
        touched = session.subject;
        held = null;
      }
    },
  });

  const pan = {
    start: () => (gesture = { kind: "pan", from: session.canvas, canvas: session.canvas }),
    move: (at) => {
      if (gesture === null || gesture.kind !== "pan") return;
      gesture = {
        ...gesture,
        canvas: { ...gesture.from, x: gesture.from.x + at.dx, y: gesture.from.y + at.dy },
      };
    },
    end: (at) => {
      if (gesture === null || gesture.kind !== "pan") return;
      const canvas = gesture.canvas;
      gesture = null;
      if (Math.hypot(at.dx, at.dy) > pointer.SLOP) {
        session.pan(canvas);
        return;
      }
      session.inspect(null);
    },
  };

  const zoomed = (from, factor, x, y) => {
    const next = Math.min(4, Math.max(0.25, from.scale * factor));
    const ratio = next / from.scale;
    const left = (width - box.width * fitted) / 2;
    const top = desk ? 36 : 34;
    return {
      scale: next,
      x: x - left - (x - left - from.x) * ratio,
      y: y - top - (y - top - from.y) * ratio,
    };
  };

  const pinch = {
    start: () => (gesture = { kind: "pinch", from: session.canvas, canvas: session.canvas }),
    change: (at) => (gesture = { ...gesture, canvas: zoomed(gesture.from, at.scale, at.x, at.y) }),
    end: () => {
      const canvas = gesture.canvas;
      gesture = null;
      session.pan(canvas);
    },
  };

  const wheel = (event) => {
    if (event.ctrlKey) return;
    const ground = event.currentTarget.getBoundingClientRect();
    const next = zoomed(
      session.canvas,
      Math.exp(-event.deltaY / 400),
      event.clientX - ground.left,
      event.clientY - ground.top,
    );
    session.pan(next);
  };

  const dropped = (event) => {
    event.preventDefault();
    return importer.read(event.dataTransfer.files[0]);
  };

  const rem = (px) => `${px / 16}rem`;
</script>

<section
  class="graph-board"
  class:desk
  aria-label="the graph"
  bind:clientWidth={width}
  bind:clientHeight={height}
  ondragover={(event) => event.preventDefault()}
  ondrop={dropped}
>
  <div
    class="graph-ground"
    style:background-position="{rem(origin.x)} {rem(origin.y)}"
    style:background-size="{1.625 * scale}rem {1.625 * scale}rem"
    use:pointer.drag={pan}
    use:pointer.pinch={pinch}
    onwheel={wheel}
  ></div>
  {#if refusal !== null}
    <p class="graph-refused code">{refusal}</p>
  {/if}
  <div
    class="graph-layer"
    style:transform="translate({rem(origin.x)}, {rem(origin.y)}) scale({scale})"
  >
    <svg
      class="graph-wires"
      aria-hidden="true"
      viewBox="0 0 {Math.max(box.width, 1)} {Math.max(box.height, 1)}"
      style:width={rem(Math.max(box.width, 1))}
      style:height={rem(Math.max(box.height, 1))}
    >
      {#each wires as wire (`${wire.to.node}.${wire.to.port}`)}
        <path d={wire.d} class:glowing={glowing(wire)} />
      {/each}
    </svg>
    {#each cards as card (card.id)}
      {@const mark = board.marked(card, seen)}
      {@const output = graphed.output.node === card.id}
      <button
        type="button"
        class="graph-card"
        class:chosen={session.node === card.id}
        class:bypassed={card.node.bypass === true}
        style:left={rem(card.x)}
        style:top={rem(card.y)}
        style:width={rem(card.width)}
        style:height={rem(card.height)}
        aria-label="{card.id}, {card.node.type}"
        aria-pressed={session.node === card.id}
        use:pointer.drag={grab(card)}
        onclick={() => pick(card.id)}
      >
        <span class="graph-head">
          <span class="graph-name">
            {#if mark !== null}<Mark state={mark} />&nbsp;{/if}{card.id}
          </span>
          <span class="graph-kind code">
            {#if desk}
              {output ? "output" : card.node.type.split(".")[1]}
            {:else}
              {card.node.type.split(".")[1]}{output ? " · output" : ""}
            {/if}
          </span>
        </span>
        {#if desk}
          {#each card.values as value (value.name)}
            <span class="graph-value code">
              <span>{value.name}</span>
              <span class="graph-number">
                {value.value === undefined
                  ? "—"
                  : value.value.toFixed(board.digits(value.schema))}
              </span>
            </span>
          {/each}
        {/if}
        {#if seen.working === card.id}
          <i class="graph-bar" style:width="{working.fraction * 100}%"></i>
        {/if}
      </button>
    {/each}
    {#each ports as port (`${port.side}:${port.node}.${port.port}`)}
      {@const on = lit(port)}
      {@const gap = port.side === "in" ? port.y - (desk ? 18 : 20) : port.y + (desk ? 8 : 9)}
      <button
        type="button"
        class="graph-port"
        class:lighted={on}
        class:own={session.node === port.node}
        class:faded={armed !== null && !on}
        style:left={rem(port.x - 18)}
        style:top={rem(port.y - 13)}
        aria-label="{port.node}.{port.port}, {port.side === 'in' ? 'takes' : 'gives'} {port.kind}"
        onclick={() => tap(port)}
      ><i></i></button>
      {#if on || session.node === port.node}
        <span class="graph-label code" style:left={rem(port.x)} style:top={rem(gap)}>
          {port.port}
        </span>
      {/if}
    {/each}
  </div>
  {#if desk}
    <nav class="graph-keys" aria-label="the graph's keys">
      <button type="button" onclick={() => session.show("nodes")}>+ node</button>
      <button type="button" onclick={() => session.run("takes")}>takes</button>
      <button type="button" onclick={() => session.run("arrange")}>arrange</button>
      <button type="button" onclick={() => session.run("fit")}>fit</button>
      <button type="button" onclick={() => importer.pick()}>import</button>
    </nav>
    <span class="graph-zoom code">{Math.round(view.scale * 100)}%</span>
  {:else}
    <Monitor {session} />
  {/if}
  <Import {session} bind:this={importer} />
</section>

<style>
  .graph-board {
    position: relative;
    flex: 1 1 0;
    width: 100%;
    height: 100%;
    min-width: 0;
    min-height: 0;
    overflow: hidden;
  }

  .graph-ground {
    position: absolute;
    inset: 0;
    background-image: radial-gradient(circle, var(--boundary-strong) 0.75px, transparent 1.25px);
  }

  .graph-refused {
    position: absolute;
    left: .75rem;
    right: .75rem;
    top: .75rem;
    margin: 0;
    font-size: .6875rem;
    color: var(--signal-caution-ink);
  }

  .graph-layer {
    position: absolute;
    left: 0;
    top: 0;
    transform-origin: 0 0;
    pointer-events: none;
  }

  .graph-wires {
    position: absolute;
    left: 0;
    top: 0;
    overflow: visible;
  }

  .graph-wires path {
    fill: none;
    stroke: var(--text-muted);
    stroke-width: 1.5;
  }

  .graph-wires path.glowing {
    stroke: var(--signal-primary-ink);
  }

  .graph-card {
    position: absolute;
    box-sizing: border-box;
    padding: 0 .625rem;
    display: flex;
    flex-direction: column;
    justify-content: center;
    gap: .25rem;
    overflow: hidden;
    text-align: left;
    pointer-events: auto;
    background: var(--plane-lift);
    box-shadow: inset 0 0 0 1px var(--boundary-strong);
  }

  .graph-card.chosen {
    box-shadow: inset 0 0 0 2px var(--signal-primary-ink);
  }

  .graph-card.bypassed {
    opacity: .4;
  }

  .graph-head {
    display: flex;
    flex-direction: column;
    gap: .25rem;
  }

  .graph-name {
    font-size: .75rem;
    white-space: nowrap;
    color: var(--text-strong);
  }

  .graph-kind {
    font-size: .625rem;
    white-space: nowrap;
    color: var(--text-light);
  }

  .desk .graph-card {
    justify-content: flex-start;
    gap: 0;
    padding: 0 0 .375rem;
  }

  .desk .graph-head {
    height: 2.5rem;
    flex: none;
    flex-direction: row;
    align-items: center;
    justify-content: space-between;
    padding: 0 .625rem;
  }

  .graph-value {
    height: 1.25rem;
    flex: none;
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 0 .625rem;
    font-size: .6875rem;
    color: var(--text-light);
  }

  .graph-number {
    color: var(--text-strong);
  }

  .graph-bar {
    position: absolute;
    left: 0;
    bottom: 0;
    height: 2px;
    background: var(--signal-primary-ink);
    box-shadow: 0 0 .375rem var(--signal-primary);
  }

  .graph-port {
    position: absolute;
    width: 2.25rem;
    height: 1.625rem;
    display: grid;
    place-items: center;
    pointer-events: auto;
  }

  .graph-port i {
    width: .4375rem;
    height: .4375rem;
    background: var(--text-light);
  }

  .graph-port.own i {
    background: var(--signal-primary-ink);
  }

  .graph-port.lighted i {
    background: var(--signal-primary-ink);
    box-shadow: 0 0 .375rem var(--signal-primary);
  }

  .graph-port.faded {
    opacity: .3;
  }

  .graph-label {
    position: absolute;
    transform: translateX(-50%);
    font-size: .5625rem;
    white-space: nowrap;
    color: var(--text-light);
  }

  .graph-keys {
    position: absolute;
    left: .75rem;
    bottom: .625rem;
    display: flex;
    gap: .125rem;
  }

  .graph-keys button {
    height: 1.75rem;
    padding: 0 .625rem;
    font-size: .75rem;
    background: var(--plane-lift);
    color: var(--text-strong);
    box-shadow: inset 0 0 0 1px var(--boundary);
  }

  .graph-zoom {
    position: absolute;
    right: .75rem;
    bottom: 1rem;
    font-size: .75rem;
    color: var(--signal-primary-ink);
  }
</style>
