<script module>
  export const MORE = 5;

  export const entities = (session, toggled, find) => {
    const needle = find.trim().toLowerCase();
    const tree = session.tree.filter((entry) =>
      Object.hasOwn(session.world, entry.use === undefined ? entry.asset : entry.use)
    );
    const named = (entry) =>
      entry.use === undefined
        ? (session.world[entry.asset].trait.LABELED?.name ?? entry.asset)
        : session.world[entry.use].trait.PLACED.name;
    const matched = tree.map((entry) =>
      needle === "" || named(entry).toLowerCase().includes(needle) || entry.asset.includes(needle)
    );
    const kept = tree.map((entry, index) => {
      const below = tree.findIndex((other, at) => at > index && other.depth <= entry.depth);
      return matched.slice(index, below === -1 ? tree.length : below).some(Boolean);
    });
    const inherited = tree.map((entry, index) => {
      let depth = entry.depth;
      for (let back = index - 1; back >= 0 && depth > 0; back -= 1) {
        if (tree[back].depth >= depth) continue;
        if (matched[back]) return true;
        depth = tree[back].depth;
      }
      return false;
    });
    const path = [];
    const counted = new Map();
    const hidden = new Map();
    const out = [];
    let hiddenFrom = Infinity;
    for (const [index, entry] of tree.entries()) {
      if (entry.depth >= hiddenFrom) continue;
      hiddenFrom = Infinity;
      if (needle !== "" && !kept[index] && !inherited[index]) {
        hiddenFrom = entry.depth + 1;
        continue;
      }
      path.length = entry.depth;
      path[entry.depth] = entry.use ?? entry.asset;
      const key = path.join(">");
      const parent = path.slice(0, entry.depth).join(">");
      const crowded = needle === "" && entry.depth > 0 && counted.get(parent) >= MORE;
      if (crowded && !toggled[`more:${parent}`]) {
        if (!hidden.has(parent)) {
          hidden.set(parent, {
            key: `more:${parent}`,
            depth: entry.depth,
            more: 0,
            fold: "…",
            name: "",
            mark: "",
          });
          out.push(hidden.get(parent));
        }
        hidden.get(parent).more += 1;
        hiddenFrom = entry.depth + 1;
        continue;
      }
      counted.set(parent, (counted.get(parent) ?? 0) + 1);
      const children = tree[index + 1]?.depth > entry.depth;
      const graphed = entry.use !== undefined &&
        session.world[entry.asset].traits.includes("GRAPHED");
      const reached = session.trail.includes(entry.asset) || entry.asset === session.subject;
      const opened = toggled[key] ??
        (entry.depth === 0 ? reached || tree[0].asset === entry.asset : reached);
      out.push({
        key,
        depth: entry.depth,
        asset: entry.asset,
        use: entry.use,
        name: named(entry),
        mark: session.marks[entry.asset] ?? entry.mark ?? "",
        fold: !children ? (graphed ? "▸" : "") : needle !== "" || opened ? "▾" : "▸",
        children,
      });
      if (children && needle === "" && !opened) hiddenFrom = entry.depth + 1;
    }
    return out.map((entity) =>
      entity.more === undefined ? entity : { ...entity, name: `${entity.more} more` }
    );
  };
</script>

<script>
  import Mark from "../kit/Mark.svelte";

  const { session } = $props();
  let toggled = $state({});

  const shown = $derived(session.ready ? entities(session, toggled, "") : []);

  const current = (entity) =>
    entity.use === undefined
      ? entity.depth === 0 && entity.asset === session.subject && session.selection === null
      : entity.use === session.selection;

  const press = (entity) => {
    if (entity.fold === "…") {
      toggled[entity.key] = true;
      return;
    }
    const layer = entity.use === undefined ? null : session.world[entity.use].trait.PLACED.layer;
    if (layer === session.subject) {
      session.select(entity.use);
      return;
    }
    if (entity.asset === session.subject) {
      session.select(null);
      return;
    }
    session.open(entity.asset);
  };

  const fold = (entity) => {
    if (!entity.children) {
      session.open(entity.asset);
      return;
    }
    toggled[entity.key] = entity.fold !== "▾";
  };
</script>

<aside class="tree-desk" data-zone="2" aria-label="assets">
  <div class="tree-heading label">assets</div>
  {#if session.ready}
    {#each shown as entity (entity.key)}
      <div
        class="tree-row"
        class:current={current(entity)}
        style:padding-left="{0.75 + entity.depth * 0.875}rem"
      >
        <button
          type="button"
          class="tree-fold code"
          aria-label={entity.fold === "▾" ? "fold" : "unfold"}
          tabindex="-1"
          disabled={entity.fold === "" || entity.fold === "…"}
          onclick={() => fold(entity)}
        >{entity.fold}</button>
        <button
          type="button"
          class="tree-name"
          class:faint={entity.fold === "…"}
          onclick={() => press(entity)}
        >{entity.name}</button>
        {#if entity.mark !== ""}<span class="tree-mark"><Mark state={entity.mark} /></span>{/if}
      </div>
    {/each}
  {:else}
    {#each [0, 1, 2, 3, 4, 5] as skeleton (skeleton)}
      <div class="tree-row"><span class="tree-bare"></span></div>
    {/each}
  {/if}
</aside>

<style>
  .tree-desk {
    width: 13.75rem;
    flex: none;
    box-sizing: border-box;
    padding: 0.25rem 0;
    overflow-x: hidden;
    overflow-y: auto;
    background: var(--plane);
  }

  .tree-heading {
    height: 1.75rem;
    display: flex;
    align-items: center;
    padding: 0 0.75rem;
  }

  .tree-row {
    height: 1.625rem;
    display: flex;
    align-items: center;
    gap: 0.375rem;
    padding-right: 0.75rem;
  }

  .tree-entity.current {
    background: var(--control-selected);
  }

  .tree-fold {
    width: 0.625rem;
    height: 1.625rem;
    flex: none;
    padding: 0;
    font-size: 0.625rem;
    color: var(--text-light);
  }

  .tree-name {
    flex: 1 1 0;
    min-width: 0;
    height: 1.625rem;
    overflow: hidden;
    white-space: nowrap;
    text-overflow: ellipsis;
    text-align: left;
    font-size: 0.75rem;
    color: var(--text-ink);
  }

  .tree-entity.current .tree-name {
    color: var(--text-header);
  }

  .tree-name.faint {
    color: var(--text-light);
  }

  .tree-mark {
    font-size: var(--size-type-2xs);
  }

  .tree-bare {
    width: 60%;
    height: 0.5rem;
    background: var(--plane-lift);
  }
</style>
