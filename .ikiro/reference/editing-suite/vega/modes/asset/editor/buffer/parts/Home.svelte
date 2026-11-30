<script>
  import { untrack } from "svelte";
  import * as fold from "../../../../../domain/vega/fold.js";
  import { entities } from "./Tree.svelte";
  import Field from "../kit/Field.svelte";
  import Icon from "../kit/Icon.svelte";
  import Mark from "../kit/Mark.svelte";
  import Tabs from "../kit/Tabs.svelte";
  import * as pointer from "../kit/pointer.js";

  const { session } = $props();

  const TABS = ["roots", "all", "film", "reel", "meme", "shot", "sound"];
  const KINDS = {
    film: ["kind.film"],
    reel: ["kind.reel"],
    meme: ["kind.meme"],
    shot: ["kind.shot"],
    sound: ["kind.voice", "kind.music"],
  };
  const WORDS = {
    SOURCED: "sourced",
    HALLUCINATED: "made",
    PARAMETRIC: "generated",
    GRAPHED: "graph",
    FRAMED: "framed",
  };
  const SHAPES = [["9:16", 1080, 1920], ["1:1", 1080, 1080], ["16:9", 1920, 1080]];

  let tab = $state("roots");
  let typed = $state("");
  let field = $state();
  let toggled = $state({});

  const clock = (seconds) => {
    const whole = Math.round(seconds);
    const hours = Math.floor(whole / 3600);
    const parts = hours > 0
      ? [hours, Math.floor(whole / 60) % 60, whole % 60]
      : [Math.floor(whole / 60), whole % 60];
    return parts.map((part) => String(part).padStart(2, "0")).join(":");
  };

  const seconds = (asset) => {
    const literal = session.world[asset];
    if (literal.traits.includes("FRAMED")) {
      const ends = fold.timed(session.world, asset)
        .filter((one) => one.live)
        .map((one) => one.at + one.duration);
      return ends.length === 0 ? null : Math.max(...ends) / literal.trait.FRAMED.rate;
    }
    return session.takes[asset]?.seconds ?? null;
  };

  const versions = (asset) =>
    Object.values(session.literals).filter(
      (literal) => literal.ontology === "cut" && literal.trait.SEQUENCED.subject === asset,
    );

  const kindword = (asset) => (session.kinds[asset] ?? [])[0]?.replace("kind.", "") ?? "";

  const poster = (asset) => {
    const take = session.takes[asset];
    return take !== undefined && take.width > 0 ? session.poster(take.id, 80) : null;
  };

  const shape = (asset) => {
    const literal = session.world[asset];
    const take = session.takes[asset];
    const aspect = literal.trait.HALLUCINATED?.settings.aspect?.split(":").map(Number);
    const frame = literal.traits.includes("FRAMED")
      ? literal.trait.FRAMED
      : take?.width
        ? take
        : aspect
          ? { width: aspect[0], height: aspect[1] }
          : { width: 1, height: 1 };
    const ratio = frame.width / frame.height;
    if (ratio === 1) return { width: 30, height: 30 };
    return ratio > 1
      ? { width: 36, height: Math.round(36 / ratio) }
      : { width: Math.round(36 * ratio), height: 36 };
  };

  const meta = (asset) => {
    const literal = session.world[asset];
    const length = seconds(asset);
    const count = versions(asset).length;
    return [
      kindword(asset),
      length === null
        ? (kindword(asset) === "meme" || kindword(asset) === "still" ? "still" : null)
        : clock(length),
      count > 0 ? `${count} ${count === 1 ? "version" : "versions"}` : null,
      literal.traits.includes("GRAPHED") ? "graph" : null,
    ].filter((word) => word !== null && word !== "").join(" · ");
  };

  const side = (entity) => {
    const literal = session.world[entity.asset];
    if (literal.traits.includes("FRAMED")) {
      const length = seconds(entity.asset);
      return length === null ? "" : clock(length);
    }
    return WORDS[literal.traits.find((trait) => WORDS[trait] !== undefined)] ?? "";
  };

  const listed = $derived.by(() => {
    if (!session.ready) return [];
    const needle = typed.startsWith("/") ? "" : typed;
    if (tab === "roots") {
      return entities(session, toggled, needle).map((entity) => ({
        ...entity,
        root: entity.depth === 0 && entity.use === undefined,
      }));
    }
    const wanted = KINDS[tab];
    const seen = new Set();
    return session.tree
      .filter((entry) => !seen.has(entry.asset) && seen.add(entry.asset))
      .filter((entry) => {
        const held = session.kinds[entry.asset] ?? [];
        return wanted === undefined || held.some((kind) => wanted.includes(kind));
      })
      .map((entry) => ({
        key: entry.asset,
        depth: 0,
        root: true,
        asset: entry.asset,
        name: session.world[entry.asset].trait.LABELED?.name ?? entry.asset,
        mark: session.marks[entry.asset] ?? entry.mark ?? "",
        fold: "",
      }))
      .filter((entity) => {
        const word = needle.trim().toLowerCase();
        return word === ""
          || entity.name.toLowerCase().includes(word)
          || entity.asset.includes(word);
      });
  });

  const first = $derived(listed.find((entity) => entity.root)?.asset ?? null);
  const current = $derived(session.selection);

  $effect(() => {
    if (session.ready && session.selection === null && first !== null) {
      untrack(() => session.select(first));
    }
  });

  const open = (entity) => {
    if (entity.fold === "…" && entity.more !== undefined) {
      toggled[entity.key] = true;
      return;
    }
    session.open(entity.asset);
  };

  const unfold = (entity) => {
    if (!entity.children) {
      session.open(entity.asset);
      return;
    }
    toggled[entity.key] = entity.fold !== "▾";
  };

  const submit = (signal) => {
    typed = "";
    return session.say(signal);
  };

  const create = (width, height) => session.say(`/new ${width} ${height}`);

  const anyframe = () => {
    typed = "/new ";
    field.focus();
  };
</script>

<div class="home-board">
  <div class="home-find">
    <Field
      label="find an asset"
      placeholder="say it, or find"
      bind:value={typed}
      bind:this={field}
      onsubmit={submit}
    />
  </div>

  <Tabs label="kind" tabs={TABS} chosen={tab} form="underlined" onchoose={(next) => (tab = next)} />

  <div class="home-new">
    <span class="home-plus"><Icon name="plus" /></span>
    <span class="home-newword">new</span>
    {#each SHAPES as [word, width, height] (word)}
      <button
        type="button"
        class="home-shape code"
        onclick={() => create(width, height)}
      >{word}</button>
    {/each}
    <button
      type="button"
      class="home-any code"
      aria-label="a frame of any size"
      onclick={anyframe}
    >w × h</button>
  </div>

  <main class="home-list" aria-label="roots, opened into their uses">
    {#if session.ready}
      {#each listed as entity (entity.key)}
        <div
          class="home-row"
          class:root={entity.root}
          class:current={entity.root && entity.asset === current}
          style:padding-left="{entity.root ? 0.75 : 0.75 + entity.depth * 1.375}rem"
          style:height="{entity.root ? 3.5 : entity.depth > 1 ? 2.25 : 2.5}rem"
        >
          <button
            type="button"
            class="home-fold code"
            aria-label={entity.fold === "▾" ? "fold" : "unfold"}
            tabindex="-1"
            disabled={entity.fold === "" || entity.fold === "…"}
            onclick={() => unfold(entity)}
          >{entity.fold}</button>
          <button
            type="button"
            class="home-hit"
            onclick={() => open(entity)}
            use:pointer.press={{
              long: () => (entity.asset === undefined ? undefined : session.select(entity.asset)),
            }}
          >
            {#if entity.root}
              <span class="home-well" aria-hidden="true">
                {#if poster(entity.asset) === null}
                  <i
                    class="home-swatch"
                    style:width="{shape(entity.asset).width / 16}rem"
                    style:height="{shape(entity.asset).height / 16}rem"
                  ></i>
                {:else}
                  <img
                    class="home-swatch"
                    src={poster(entity.asset)}
                    alt=""
                    draggable="false"
                    style:width="{shape(entity.asset).width / 16}rem"
                    style:height="{shape(entity.asset).height / 16}rem"
                  />
                {/if}
              </span>
            {/if}
            <span class="home-words">
              <span class="home-name" class:faint={entity.fold === "…"} class:big={entity.root}>
                {entity.name}
              </span>
              {#if entity.root}<span class="home-meta code">{meta(entity.asset)}</span>{/if}
            </span>
            {#if !entity.root && entity.asset !== undefined}
              <span class="home-side code">{side(entity)}</span>
            {/if}
            {#if entity.mark !== ""}<span class="home-mark"><Mark state={entity.mark} /></span>{/if}
          </button>
        </div>
      {:else}
        <p class="home-nothing code">nothing matches</p>
      {/each}
    {:else}
      {#each [0, 1, 2, 3, 4] as skeleton (skeleton)}
        <div class="home-row root" style:height="3.5rem"><span class="home-well"></span></div>
      {/each}
    {/if}
  </main>

</div>

<style>
  .home-board {
    flex: 1 1 0;
    min-height: 0;
    min-width: 0;
    display: flex;
    flex-direction: column;
    background: var(--plane);
  }

  .home-find {
    flex: none;
    margin: 0 0.75rem;
  }

  .home-new {
    height: 3.5rem;
    flex: none;
    display: flex;
    align-items: center;
    gap: 0.375rem;
    padding: 0 0.75rem;
  }

  .home-plus {
    width: 2.5rem;
    height: 2.5rem;
    display: grid;
    place-items: center;
    color: var(--text-strong);
    box-shadow: inset 0 0 0 1px var(--boundary-strong);
  }

  .home-newword {
    flex: 1 1 0;
    padding-left: 0.25rem;
    font-size: var(--size-type-sm);
    color: var(--text-strong);
  }

  .home-shape,
  .home-any {
    height: 2.25rem;
    flex: none;
    font-size: var(--size-type-xs);
  }

  .home-shape {
    width: 3.25rem;
    background: var(--control-contrast);
    color: var(--text-header);
  }

  .home-any {
    width: 3.75rem;
    color: var(--text-strong);
    box-shadow: inset 0 0 0 1px var(--boundary-strong);
  }

  .home-list {
    flex: 1 1 0;
    min-height: 0;
    overflow-x: hidden;
    overflow-y: auto;
  }

  .home-row {
    display: flex;
    align-items: center;
    gap: 0.625rem;
    padding-right: 0.875rem;
  }

  .home-row.current {
    background: var(--control-selected);
    box-shadow: inset 2px 0 0 var(--signal-primary-ink);
  }

  .home-fold {
    width: 0.625rem;
    height: 100%;
    flex: none;
    padding: 0;
    font-size: var(--size-type-2xs);
    color: var(--text-light);
  }

  .home-hit {
    flex: 1 1 0;
    min-width: 0;
    height: 100%;
    display: flex;
    align-items: center;
    gap: 0.625rem;
    text-align: left;
  }

  .home-well {
    width: 2.5rem;
    height: 2.5rem;
    flex: none;
    display: grid;
    place-items: center;
    background: var(--plane-sunk);
  }

  .home-swatch {
    display: block;
    object-fit: cover;
    background: var(--control-contrast);
    outline: 0.0625rem solid var(--boundary);
    outline-offset: -0.0625rem;
  }

  .home-words {
    flex: 1 1 0;
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: 0.25rem;
  }

  .home-name {
    overflow: hidden;
    white-space: nowrap;
    text-overflow: ellipsis;
    font-size: 0.8125rem;
    color: var(--text-strong);
  }

  .home-name.big {
    font-size: var(--size-type-sm);
  }

  .home-name.faint {
    color: var(--text-light);
  }

  .home-meta {
    overflow: hidden;
    white-space: nowrap;
    text-overflow: ellipsis;
    font-size: var(--size-type-2xs);
    color: var(--text-light);
  }

  .home-side {
    flex: none;
    font-size: var(--size-type-2xs);
    color: var(--text-light);
  }

  .home-mark {
    width: 0.875rem;
    flex: none;
    text-align: right;
    font-size: var(--size-type-xs);
  }

  .home-nothing {
    margin: 0;
    padding: 1rem 0.75rem;
    font-size: var(--size-type-2xs);
    color: var(--text-light);
  }
</style>
