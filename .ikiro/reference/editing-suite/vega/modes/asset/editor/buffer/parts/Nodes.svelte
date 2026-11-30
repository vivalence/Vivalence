<script>
  import * as graph from "../../../../../domain/vega/graph.js";
  import * as board from "./graph/board.js";
  import { ports as kinded } from "../kit/commands.js";
  import Sheet from "../kit/Sheet.svelte";
  import Echo from "../kit/Echo.svelte";
  import Field from "../kit/Field.svelte";
  import Tabs from "../kit/Tabs.svelte";
  import Icon from "../kit/Icon.svelte";
  import Import from "./graph/Import.svelte";

  let { session } = $props();

  let typed = $state("");
  let family = $state("all");
  let importer;

  const graphed = $derived(session.graphed);
  const ported = $derived(session.ported);
  const armed = $derived(
    session.port !== null && session.port.side === "out" ? session.port : null,
  );
  const known = $derived.by(() => {
    if (armed === null) return { kind: null, refused: null };
    try {
      return { kind: graph.kindOf(graphed, ported, kinded(session), "out", armed), refused: null };
    } catch (error) {
      return { kind: null, refused: error.message };
    }
  });
  const given = $derived(known.kind);
  const standing = $derived(Object.values(graphed.nodes).map((node) => node.type));
  const words = $derived(typed.trim().toLowerCase());
  const entries = $derived(
    board
      .palette(ported)
      .filter((entry) => known.refused === null && (given === null || entry.ins.includes(given)))
      .filter(
        (entry) =>
          family === "all" ||
          (family === "recent" ? standing.includes(entry.slug) : entry.family === family),
      )
      .filter(
        (entry) =>
          words === "" ||
          entry.name.toLowerCase().includes(words) ||
          entry.slug.includes(words),
      )
      .toSorted((one, two) => board.others(one, given) - board.others(two, given)),
  );
  const empty = $derived(
    Object.keys(ported).length === 0
      ? "no node symbol has arrived yet"
      : known.refused !== null
        ? known.refused
        : given === null
          ? "no node is named so"
          : `no node takes a ${given}`,
  );

  const add = async (entry) => {
    session.show(null);
    const answer = await session.run("node", entry.slug);
    if (answer.refused !== null) return;
    typed = "";
    session.arm(null);
  };
</script>

<Sheet
  open={session.sheet === "nodes"}
  label={given === null ? "add a node" : `a node that takes a ${given}`}
  height="41rem"
  desk={session.layout === "desk"}
  onclose={() => session.show(null)}
>
  <div class="nodes-sheet" class:desk={session.layout === "desk"}>
    <Echo command="node" argument={armed === null ? "" : `${armed.node}.${armed.port} →`} />
    <Field
      label="find a node"
      placeholder="say it, or pick"
      bind:value={typed}
      onsubmit={() => entries.length > 0 && add(entries[0])}
    />
    <div class="nodes-families">
      <Tabs
        label="family"
        form="underlined"
        tabs={["all", "asset", "ours", "comfy", "recent"]}
        chosen={family}
        onchoose={(next) => (family = next)}
      />
      {#if given !== null}
        <span class="code nodes-filter">takes {given}</span>
      {/if}
    </div>
    <div class="nodes-list">
      {#each entries as entry, index (entry.slug)}
        {@const reads = board.phrase(entry.ins)}
        {@const makes = board.phrase(entry.outs)}
        <button
          type="button"
          class="nodes-entry"
          class:first={index === 0}
          aria-label="{entry.name}, {reads || 'nothing'} to {makes}, {entry.family}"
          onclick={() => add(entry)}
        >
          <span class="nodes-name">{entry.name.toLowerCase()}</span>
          <span class="code nodes-ports">{reads || "—"} → {makes}</span>
          <span class="code nodes-family">{entry.family}</span>
        </button>
      {:else}
        <p class="code nodes-empty">{empty}</p>
      {/each}
    </div>
    <button type="button" class="nodes-import" onclick={() => importer.pick()}>
      <Icon name="import" />import a comfy workflow
    </button>
    <Import {session} bind:this={importer} />
  </div>
</Sheet>

<style>
  .nodes-sheet {
    flex: 1 1 0;
    min-height: 0;
    height: 100%;
    display: flex;
    flex-direction: column;
  }

  .nodes-sheet.desk {
    flex: none;
    height: 34rem;
  }

  .nodes-families {
    height: 2.75rem;
    flex: none;
    display: flex;
    align-items: center;
    margin: .5rem -.75rem 0;
    padding: 0 .5rem;
  }

  .nodes-families :global(nav) {
    flex: 1 1 0;
    min-width: 0;
  }

  .nodes-filter {
    flex: none;
    padding-right: .5rem;
    font-size: .6875rem;
    color: var(--text-light);
  }

  .nodes-list {
    flex: 1 1 0;
    min-height: 0;
    overflow: hidden auto;
    margin: .375rem -.75rem 0;
  }

  .nodes-entry {
    width: 100%;
    height: 3rem;
    display: flex;
    align-items: center;
    gap: .625rem;
    padding: 0 .75rem;
  }

  .nodes-entry.first {
    background: var(--control-selected);
    box-shadow: inset 2px 0 0 var(--signal-primary-ink);
  }

  .nodes-name {
    flex: 1 1 0;
    min-width: 0;
    text-align: left;
    font-size: .875rem;
    color: var(--text-strong);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .nodes-ports {
    font-size: .6875rem;
    white-space: nowrap;
    color: var(--text-light);
  }

  .nodes-family {
    width: 2.75rem;
    flex: none;
    text-align: right;
    font-size: .6875rem;
    color: var(--text-light);
  }

  .nodes-empty {
    margin: 0;
    padding: 1rem .75rem;
    font-size: .6875rem;
    color: var(--text-muted);
  }

  .nodes-import {
    height: 3rem;
    flex: none;
    display: flex;
    align-items: center;
    justify-content: center;
    gap: .5rem;
    font-size: .8125rem;
    font-weight: 600;
    color: var(--text-strong);
    box-shadow: inset 0 0 0 1px var(--boundary-strong);
  }
</style>
