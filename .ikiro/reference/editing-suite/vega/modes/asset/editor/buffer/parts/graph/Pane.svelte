<script>
  import * as graph from "../../../../../../domain/vega/graph.js";
  import * as board from "./board.js";
  import Dial from "../../kit/Dial.svelte";
  import Icon from "../../kit/Icon.svelte";
  import Monitor from "./Monitor.svelte";

  let { session } = $props();

  let drafting = null;

  const graphed = $derived(session.graphed);
  const ported = $derived(session.ported);
  const chosen = $derived(
    graphed !== null &&
      session.node !== null &&
      Object.hasOwn(graphed.nodes, session.node) &&
      Object.hasOwn(ported, graphed.nodes[session.node].type)
      ? session.node
      : null,
  );
  const node = $derived(chosen === null ? null : graphed.nodes[chosen]);
  const written = $derived(
    chosen === null ? null : session.base[session.subject].trait.GRAPHED.nodes,
  );
  const kept = $derived(
    chosen === null ? null : Object.hasOwn(written, chosen) ? written[chosen] : node,
  );
  const symbol = $derived(chosen === null ? null : graph.symbolOf(graphed, ported, chosen));
  const stale = $derived(
    !Object.hasOwn(session.marks, session.subject) || session.marks[session.subject] !== "kept",
  );
  const dials = $derived(chosen === null ? [] : board.dials(symbol, node, kept));
  const seed = $derived(
    chosen === null ? undefined : board.numbers(symbol, node).find((one) => one.name === "seed"),
  );
  const wires = $derived(chosen === null ? [] : graph.wires(graphed));
  const taken = $derived(
    chosen === null
      ? []
      : Object.keys(symbol.inputs).map((port) => ({
          port,
          way: "←",
          other: Object.hasOwn(node.inputs, port)
            ? `${node.inputs[port].node}.${node.inputs[port].port}`
            : "open",
        })),
  );
  const given = $derived(
    chosen === null
      ? []
      : Object.keys(symbol.outputs).flatMap((port) => {
          const read = wires.filter((wire) => wire.from.node === chosen && wire.from.port === port);
          return read.length === 0
            ? [{ port, way: "→", other: "nothing" }]
            : read.map((wire) => ({ port, way: "→", other: `${wire.to.node}.${wire.to.port}` }));
        }),
  );
  const links = $derived([...taken, ...given]);
  const output = $derived(
    graphed !== null && Object.hasOwn(ported, graphed.nodes[graphed.output.node].type)
      ? {
          port: ported[graphed.nodes[graphed.output.node].type].outputs[graphed.output.port],
          way: "←",
          other: `${graphed.output.node}.${graphed.output.port}`,
        }
      : null,
  );

  const moved = (value, next) => {
    drafting = { name: value.name, value: next };
    session.draft("value", drafting);
  };

  const settled = () => {
    if (drafting === null) return;
    const argument = drafting;
    drafting = null;
    session.run("value", argument);
  };
</script>

<aside
  class="pane-graph"
  data-zone="2"
  aria-label={chosen === null ? `the graph of ${session.subject}` : chosen}
>
  <Monitor {session} />
  {#if chosen !== null}
    <div class="pane-title">
      <b class="heading">{chosen}</b>
      <span class="code pane-type" class:stale>
        {node.type}{node.bypass === true ? " · bypassed" : ""}
        {graphed.output.node === chosen ? " · output" : ""}{stale ? " · ◐" : ""}
      </span>
    </div>
    {#if dials.length > 0 || seed !== undefined}
      <div class="label pane-band">values</div>
    {/if}
    {#each dials as value (value.name)}
      <div class="pane-dial" onchange={settled}>
        <span class="pane-name">{value.name}</span>
        <Dial
          label={value.name}
          min={value.min}
          max={value.max}
          step={value.step}
          value={value.value}
          digits={board.digits(value.schema)}
          desk
          oninput={(next) => moved(value, next)}
        />
      </div>
    {/each}
    {#if seed !== undefined}
      <div class="pane-seed">
        <span class="pane-name">seed</span>
        <span class="code pane-number">{seed.value}</span>
        <button type="button" aria-label="re-roll" onclick={() => session.run("seed")}>
          <Icon name="reroll" size={16} />
        </button>
      </div>
    {/if}
    <div class="label pane-band pane-ports">ports</div>
    {#each links as link (`${link.way}${link.port}${link.other}`)}
      <div class="code pane-link">
        <span class="pane-name">{link.port}</span>
        <span class="pane-way">{link.way}</span>
        <span class="pane-other">{link.other}</span>
      </div>
    {/each}
  {:else if output !== null}
    <div class="pane-title">
      <b class="heading">{session.subject}</b>
      <span class="code pane-type" class:stale>graph{stale ? " · ◐" : ""}</span>
    </div>
    <div class="label pane-band">gives</div>
    <div class="code pane-link">
      <span class="pane-name">{output.port}</span>
      <span class="pane-way">{output.way}</span>
      <span class="pane-other">{output.other}</span>
    </div>
  {/if}
</aside>

<style>
  .pane-graph {
    box-sizing: border-box;
    flex: none;
    width: 20rem;
    height: 100%;
    padding: .75rem 1rem 0;
    overflow: hidden auto;
    background: var(--plane);
  }

  .pane-title {
    height: 2.5rem;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: .625rem;
  }

  .pane-title b {
    font-size: .875rem;
    color: var(--text-header);
  }

  .pane-type {
    font-size: .6875rem;
    color: var(--text-light);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .pane-type.stale {
    color: var(--signal-caution-ink);
  }

  .pane-band {
    height: 1.625rem;
    display: flex;
    align-items: center;
  }

  .pane-ports {
    margin-top: .375rem;
  }

  .pane-dial,
  .pane-seed {
    height: 2rem;
    display: flex;
    align-items: center;
    gap: .625rem;
  }

  .pane-dial :global(.dialbox) {
    flex: 1 1 0;
    min-width: 0;
  }

  .pane-name {
    width: 3.625rem;
    flex: none;
    font-size: .75rem;
    color: var(--text-light);
  }

  .pane-number {
    margin-left: auto;
    font-size: .75rem;
    color: var(--text-strong);
  }

  .pane-seed button {
    width: 1.75rem;
    height: 1.75rem;
    display: grid;
    place-items: center;
    color: var(--text-light);
  }

  .pane-link {
    height: 1.625rem;
    display: flex;
    align-items: center;
    gap: .625rem;
    font-size: .75rem;
  }

  .pane-way {
    color: var(--text-muted);
  }

  .pane-other {
    color: var(--text-strong);
  }
</style>
