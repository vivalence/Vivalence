<script>
  import { untrack } from "svelte";
  import { recipe as recipeOf } from "../../../../../domain/vega/fold.js";
  import Dial from "../kit/Dial.svelte";
  import Icon from "../kit/Icon.svelte";
  import Mark from "../kit/Mark.svelte";
  import { generator } from "../kit/rails.js";
  import * as timecode from "../kit/timecode.js";

  const { session } = $props();

  const NOUNS = {
    SOURCED: "sourced",
    HALLUCINATED: "made",
    PARAMETRIC: "generated",
    GRAPHED: "graphed",
    FRAMED: "framed",
  };
  const DIALS = {
    speed: { min: 0.25, max: 4, step: 0.05, unit: "×", digits: 2 },
    volume: { min: 0, max: 200, step: 1, unit: "%", digits: 0 },
    amount: { min: 0, max: 100, step: 1, unit: "%", digits: 0 },
  };

  let heard = $state([]);
  let addresses = $state({});
  let live = $state({});
  let prompt = $state("");
  let notice = $state(null);

  const rate = $derived(session.frame === null ? 1 : session.frame.rate);
  const clip = $derived(session.selected);
  const literal = $derived(clip === null ? null : session.world[clip.ref]);
  const recipe = $derived(literal === null ? null : recipeOf(literal));
  const held = $derived(recipe === null ? null : literal.trait[recipe]);
  const mark = $derived(clip === null ? null : clip.mark);
  const takes = $derived(heard);

  const graded = (one) =>
    one.joins !== null && generator(session.world[one.ref]) === "op.grade";

  const grade = $derived.by(() => {
    if (clip === null) return null;
    if (graded(clip)) return clip;
    return session.clips.find((other) => graded(other) && other.joins.includes(clip.name)) ?? null;
  });
  const gradeParams = $derived(
    grade === null
      ? null
      : { ...session.world[grade.ref].trait.PARAMETRIC.params, ...grade.placed.params },
  );

  const nodes = $derived(recipe === "GRAPHED" ? Object.values(held.nodes) : []);
  const output = $derived(recipe === "GRAPHED" ? held.nodes[held.output.node] : null);
  const texted = $derived(nodes.find((node) => node.type === "node.text") ?? null);
  const seeded = $derived(
    recipe === "HALLUCINATED"
      ? held
      : (nodes.find((node) => Object.hasOwn(node.values, "seed")) ?? null),
  );
  const seed = $derived(recipe === "HALLUCINATED" ? held.seed : seeded?.values.seed);
  const faculty = $derived(
    recipe === "HALLUCINATED"
      ? held.faculty
      : recipe === "GRAPHED"
        ? output.type.replace(/^node\./, "")
        : recipe === "PARAMETRIC"
          ? held.generator
          : null,
  );
  const reference = $derived(
    recipe === "HALLUCINATED"
      ? held.references[0]?.asset
      : recipe === "GRAPHED"
        ? nodes.find((node) => node.type === "node.asset")?.values.asset
        : undefined,
  );

  $effect(() => {
    prompt = recipe === "HALLUCINATED" ? held.prompt : (texted?.values.text ?? "");
  });

  $effect(() => {
    const asset = clip?.ref;
    if (asset === undefined) {
      heard = [];
      return;
    }
    const fallback = clip.take;
    untrack(() => session.call("/takes", { asset, ...session.lens })).then((answered) => {
      const listed = answered.refused === null && Array.isArray(answered.answer);
      heard = (listed ? answered.answer : [fallback].filter(Boolean)).toReversed();
    });
  });

  $effect(() => {
    for (const take of heard) {
      if (take.id === undefined || addresses[take.id] !== undefined) continue;
      untrack(() => Promise.resolve(session.address(take.id)))
        .then((address) => (addresses[take.id] = address));
    }
  });

  const value = (name) => {
    if (live[name] !== undefined) return live[name];
    if (name === "speed") return clip.placed.speed;
    if (name === "volume") return Math.round(clip.placed.volume * 100);
    return Math.round((gradeParams.amount ?? 1) * 100);
  };

  const move = (name, next) => {
    live[name] = next;
    session.draft(name, next);
  };

  const commit = async (name) => {
    const next = live[name];
    if (next === undefined) return;
    await session.run(name, next);
    delete live[name];
  };

  const typed = async (read) => {
    notice = null;
    try {
      await session.say(read());
    } catch (error) {
      notice = error.message;
    }
  };

  const at = (text) =>
    typed(() => {
      const frames = timecode.read(text, rate);
      return clip.from === null
        ? `/move ${frames}`
        : `/move ${clip.from.use} ${clip.from.edge} ${frames}`;
    });

  const span = (text) =>
    typed(() => `/trim ${clip.placed.span.start} ${timecode.read(text, rate)}`);

  const from = (text) =>
    typed(() => {
      const [use, edge] = text.split(/[\s·]+/).filter(Boolean);
      if (edge !== "start" && edge !== "end") {
        throw new Error("from reads a use and an edge: dawn.0 end");
      }
      return `/move ${use} ${edge} ${clip.placed.at}`;
    });

  const filter = $derived(grade === null ? "none" : (gradeParams.filter ?? "none"));
</script>

<aside class="inspect-desk" data-zone="2" aria-label={clip === null ? "inspector" : clip.name}>
  {#if !session.ready}
    <div class="inspect-title"><span class="inspect-bar"></span></div>
    {#each [0, 1, 2, 3] as skeleton (skeleton)}
      <div class="inspect-row"><span class="inspect-bar"></span></div>
    {/each}
  {:else if clip === null}
    {#if session.frame !== null}
      <div class="inspect-title">
        <b class="inspect-heading">
          {session.world[session.subject].trait.LABELED?.name ?? session.subject}
        </b>
        <span class="inspect-noun code">
          {session.frame.width} × {session.frame.height} · {session.frame.rate}
        </span>
      </div>
      <p class="inspect-hint code">select a clip</p>
    {/if}
  {:else}
    <div class="inspect-title">
      <b class="inspect-heading">{clip.name}</b>
      <span class="inspect-noun code" class:stale={mark === "stale"}>
        {NOUNS[recipe]}{#if mark !== null}{" · "}<Mark state={mark} />{" "}{mark}{/if}
      </span>
    </div>

    {#if recipe === "GRAPHED"}
      <div class="inspect-row short">
        <span class="label">graph</span>
        <button
          type="button"
          class="inspect-open"
          onclick={() => session.open(clip.ref)}
        >open ›</button>
      </div>
    {/if}

    {#if recipe === "HALLUCINATED" || (recipe === "GRAPHED" && texted !== null)}
      <textarea
        class="inspect-prompt"
        aria-label="prompt"
        rows="2"
        bind:value={prompt}
        onchange={() => session.run("prompt", prompt)}
      ></textarea>
    {/if}

    {#if faculty !== null}
      <div class="inspect-recipe code">
        <span>{faculty}</span>
        {#if reference !== undefined}<span class="inspect-ref">ref {reference}</span>{/if}
        <span class="inspect-grow"></span>
        {#if seed !== undefined}<span class="inspect-seed">seed {seed}</span>{/if}
        {#if seeded !== null}
          <button
            type="button"
            class="inspect-reroll"
            aria-label="re-roll"
            onclick={() => session.run("seed")}
          >
            <Icon name="reroll" size={16} />
          </button>
        {/if}
      </div>
    {/if}

    {#if takes.length > 0}
      <button
        type="button"
        class="inspect-takes"
        aria-label="takes"
        onclick={() => session.say("/takes")}
      >
        {#each takes.slice(0, 4) as take (take.stamp)}
          <i class="inspect-take" class:kept={take.kept}>
            {#if take.width && addresses[take.id] !== undefined}
              <video
                class="inspect-preview"
                src="{addresses[take.id]}#t=0.1"
                muted
                preload="metadata"
              ></video>
            {/if}
          </i>
        {/each}
        <span class="inspect-count code">
          {takes.length} {takes.length === 1 ? "take" : "takes"}
        </span>
      </button>
    {/if}

    <div class="inspect-group label">place</div>
    <label class="inspect-row">
      <span class="inspect-id">from</span>
      <span class="inspect-grow"></span>
      <input
        class="inspect-text code"
        type="text"
        aria-label="from"
        value={clip.from === null ? "—" : `${clip.from.use} · ${clip.from.edge}`}
        onchange={(event) => from(event.currentTarget.value)}
      />
    </label>
    <label class="inspect-row">
      <span class="inspect-id">at</span>
      <span class="inspect-grow"></span>
      <input
        class="inspect-text code"
        type="text"
        aria-label="at"
        value={timecode.offset(clip.placed.at, rate)}
        onchange={(event) => at(event.currentTarget.value)}
      />
    </label>
    <label class="inspect-row">
      <span class="inspect-id">span</span>
      <span class="inspect-grow"></span>
      <input
        class="inspect-text code"
        type="text"
        aria-label="span"
        value={timecode.short(clip.placed.span.duration, rate)}
        onchange={(event) => span(event.currentTarget.value)}
      />
    </label>
    {#each ["speed", "volume"] as name (name)}
      <div class="inspect-row" onchange={() => commit(name)}>
        <span class="inspect-id">{name}</span>
        <Dial
          label={name}
          {...DIALS[name]}
          value={value(name)}
          desk
          oninput={(next) => move(name, next)}
        />
      </div>
    {/each}

    <div class="inspect-group label">look</div>
    <div class="inspect-row">
      <span class="inspect-id">filter</span>
      <span class="inspect-grow"></span>
      <button
        type="button"
        class="inspect-filter code"
        onclick={() => session.pick("look")}
      >{filter}</button>
    </div>
    {#if grade !== null}
      <div class="inspect-row" onchange={() => commit("amount")}>
        <span class="inspect-id">amount</span>
        <Dial
          label="amount"
          {...DIALS.amount}
          value={value("amount")}
          desk
          oninput={(next) => move("amount", next)}
        />
      </div>
    {/if}

    {#if notice !== null}<p class="inspect-refusal code">{notice}</p>{/if}
  {/if}
</aside>

<style>
  .inspect-desk {
    width: 20rem;
    flex: none;
    box-sizing: border-box;
    padding: 0 1rem;
    overflow-x: hidden;
    overflow-y: auto;
    background: var(--plane);
  }

  .inspect-title {
    height: 2.75rem;
    display: flex;
    align-items: center;
    justify-content: space-between;
  }

  .inspect-heading {
    font-size: var(--size-type-sm);
    font-weight: 600;
    color: var(--text-header);
  }

  .inspect-noun {
    font-size: var(--size-type-2xs);
    color: var(--text-light);
  }

  .inspect-noun.stale {
    color: var(--signal-caution-ink);
  }

  .inspect-hint {
    margin: 0;
    font-size: var(--size-type-2xs);
    color: var(--text-light);
  }

  .inspect-row {
    height: 2rem;
    display: flex;
    align-items: center;
    gap: 0.625rem;
  }

  .inspect-row.short {
    height: 1.625rem;
    justify-content: space-between;
  }

  .inspect-grow {
    flex-grow: 1;
  }

  .inspect-bar {
    width: 60%;
    height: 0.5rem;
    background: var(--plane-lift);
  }

  .inspect-open {
    font-size: var(--size-type-xs);
    color: var(--signal-primary-ink);
  }

  .inspect-prompt {
    display: block;
    width: 100%;
    box-sizing: border-box;
    padding: 0.5rem 0.625rem;
    resize: none;
    border: 0;
    outline: 0;
    background: var(--control-field);
    box-shadow: inset 0 0 0 1px var(--boundary-strong);
    color: var(--text-strong);
    font: inherit;
    line-height: 1.4;
    caret-color: var(--control-field-caret);
  }

  .inspect-recipe {
    height: 2rem;
    display: flex;
    align-items: center;
    gap: 0.875rem;
    font-size: var(--size-type-xs);
    color: var(--text-light);
  }

  .inspect-ref {
    color: var(--signal-primary-ink);
  }

  .inspect-seed {
    color: var(--text-strong);
  }

  .inspect-reroll {
    width: 1.75rem;
    height: 1.75rem;
    display: grid;
    place-items: center;
    color: var(--text-light);
  }

  .inspect-takes {
    width: 100%;
    display: flex;
    align-items: flex-end;
    gap: 0.375rem;
    padding: 0 0 0.625rem;
    text-align: left;
  }

  .inspect-take {
    width: 1.6875rem;
    height: 3rem;
    flex: none;
    position: relative;
    overflow: hidden;
    background: var(--plane-lift);
    box-shadow: inset 0 0 0 1px var(--boundary-strong);
  }

  .inspect-take.kept {
    box-shadow: inset 0 0 0 2px var(--signal-primary-ink);
  }

  .inspect-preview {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    object-fit: cover;
  }

  .inspect-count {
    align-self: flex-end;
    margin-left: 0.375rem;
    font-size: var(--size-type-2xs);
    color: var(--text-light);
  }

  .inspect-group {
    height: 1.625rem;
    display: flex;
    align-items: center;
    margin-top: 0.375rem;
  }

  .inspect-id {
    width: 3.625rem;
    flex: none;
    font-size: var(--size-type-xs);
    color: var(--text-light);
  }

  .inspect-text {
    min-width: 4.75rem;
    width: 9rem;
    height: 1.75rem;
    box-sizing: border-box;
    padding: 0;
    border: 0;
    outline: 0;
    background: none;
    text-align: right;
    font-size: var(--size-type-xs);
    color: var(--text-strong);
    caret-color: var(--control-field-caret);
  }

  .inspect-text:focus {
    background: var(--control-field);
    box-shadow: inset 0 0 0 1px var(--signal-primary-ink);
  }

  .inspect-filter {
    font-size: var(--size-type-xs);
    color: var(--text-strong);
  }

  .inspect-refusal {
    margin: 0.5rem 0 0;
    font-size: var(--size-type-2xs);
    color: var(--signal-caution-ink);
  }
</style>
