<script>
  import { untrack } from "svelte";
  import { recipe as recipeOf } from "../../../../../domain/vega/fold.js";
  import Icon from "../kit/Icon.svelte";
  import Key from "../kit/Key.svelte";
  import Mark from "../kit/Mark.svelte";

  const { session } = $props();

  const NOUNS = {
    SOURCED: "sourced",
    HALLUCINATED: "made",
    PARAMETRIC: "generated",
    GRAPHED: "graphed",
    FRAMED: "framed",
  };

  let heard = $state([]);
  let faculties = $state([]);
  let chosen = $state(null);
  let addresses = $state({});
  let prompt = $state("");
  let notice = $state(null);
  let sentence = $state(null);

  const subject = $derived(session.subject);
  const literal = $derived(session.world[subject]);
  const recipe = $derived(recipeOf(literal));
  const newest = $derived(session.takes[subject] ?? null);
  const mark = $derived(session.marks[subject] ?? "never");
  const held = $derived(literal.trait[recipe]);

  const takes = $derived(
    heard.map((take) => ({
      ...take,
      kept: take.kept ?? (newest !== null && take.stamp === newest.stamp && newest.kept),
    })),
  );
  const shown = $derived(takes.find((take) => take.stamp === chosen) ?? takes[0] ?? null);
  const movie = $derived(shown !== null && shown.seconds > 0 && Boolean(shown.width));
  const sound = $derived(shown !== null && shown.seconds > 0 && !shown.width);

  $effect(() => {
    const fallback = newest;
    untrack(() => session.call("/takes", { asset: subject, ...session.lens }))
      .then((answered) => {
        const listed = answered.refused === null && Array.isArray(answered.answer);
        heard = (listed ? answered.answer : [fallback].filter(Boolean)).toReversed();
        chosen = null;
      })
      .catch((error) => (notice = error.message));
  });

  $effect(() => {
    for (const take of heard) {
      if (take.id === undefined || addresses[take.id] !== undefined) continue;
      untrack(() => Promise.resolve(session.address(take.id)))
        .then((address) => (addresses[take.id] = address));
    }
  });

  $effect(() => {
    if (recipe !== "HALLUCINATED") return;
    untrack(() => session.call("/faculties", {}))
      .then((answered) => {
        if (answered.refused !== null) return (sentence = answered.refused);
        faculties = answered.answer.faculties.map((faculty) => faculty.id);
        sentence = answered.answer.sentence;
      })
      .catch((error) => (sentence = error.message));
  });

  $effect(() => {
    prompt = literal.trait.HALLUCINATED?.prompt ?? "";
  });

  const said = async (name, argument) => {
    const answered = await session.run(name, argument);
    notice = answered.refused;
  };

  const param = async (name, text) => {
    const whole = literal.trait.PARAMETRIC.params;
    const counted = typeof whole[name] === "number"
      && text.trim() !== ""
      && !Number.isNaN(Number(text));
    const answered = await session.call("/save", {
      target: subject,
      trait: { PARAMETRIC: { params: { ...whole, [name]: counted ? Number(text) : text } } },
      ...session.lens,
    });
    notice = answered.refused;
  };

  const options = $derived(
    [...new Set([...faculties, literal.trait.HALLUCINATED?.faculty].filter(Boolean))],
  );
</script>

<div class="takes-board" class:wide={session.layout === "desk"}>
  <section class="takes-stage" aria-label="the take">
    <div class="takes-frame" data-zone="2">
      {#if !session.ready}
        <span class="takes-skeleton"></span>
      {:else if shown === null}
        <p class="takes-nothing code">no take yet <Mark state="never" /></p>
      {:else if movie}
        <video
          class="takes-player"
          src={addresses[shown.id]}
          controls
          playsinline
          preload="metadata"
        ><track kind="captions" /></video>
      {:else if sound}
        <audio class="takes-sound" src={addresses[shown.id]} controls preload="metadata"></audio>
      {:else}
        <img class="takes-player" src={addresses[shown.id]} alt={subject} />
      {/if}
      {#if shown !== null}
        <span class="takes-size code">
          {shown.width ? `${shown.width} × ${shown.height}` : ""}
        </span>
        <span class="takes-name code"><Mark state={mark} text={subject} /></span>
      {/if}
    </div>

    <div class="takes-strip" role="listbox" aria-label="takes">
      {#each takes as take (take.stamp)}
        <button
          type="button"
          class="takes-take"
          class:kept={take.kept}
          class:shown={shown !== null && take.stamp === shown.stamp}
          role="option"
          aria-selected={shown !== null && take.stamp === shown.stamp}
          aria-label={`take ${take.stamp}${take.kept ? ", kept" : ""}`}
          onclick={() => (chosen = take.stamp)}
        >
          {#if take.width && addresses[take.id] !== undefined}
            <video
              class="takes-preview"
              src="{addresses[take.id]}#t=0.1"
              muted
              preload="metadata"
            ></video>
          {/if}
          <span class="takes-play"><Icon name="play" size={16} /></span>
        </button>
      {/each}
      <span class="takes-count code">{takes.length} {takes.length === 1 ? "take" : "takes"}</span>
    </div>
  </section>

  <section class="takes-recipe" data-zone="2" aria-label="recipe">
    <div class="takes-title">
      <b class="takes-heading">{literal.trait.LABELED?.name ?? subject}</b>
      <span class="takes-noun code" class:stale={mark === "stale"}>
        {NOUNS[recipe]}{" · "}<Mark state={mark} />{" "}{mark}
      </span>
    </div>

    {#if recipe === "HALLUCINATED"}
      <textarea
        class="takes-prompt"
        aria-label="prompt"
        rows="3"
        bind:value={prompt}
        onchange={() => said("prompt", prompt)}
      ></textarea>
      <div class="takes-line code">
        <select
          class="takes-faculty code"
          aria-label="faculty"
          value={held.faculty}
          onchange={(event) => said("faculty", event.currentTarget.value)}
        >
          {#each options as faculty (faculty)}<option value={faculty}>{faculty}</option>{/each}
        </select>
        {#each held.references as reference (reference.asset)}
          <span class="takes-ref">ref {reference.asset}</span>
        {/each}
      </div>
      <div class="takes-line code">
        <span class="takes-label">seed</span>
        <input
          class="takes-seed code"
          type="number"
          aria-label="seed"
          value={held.seed ?? ""}
          onchange={(event) => said("seed", Number(event.currentTarget.value))}
        />
        <button
          type="button"
          class="takes-reroll"
          aria-label="re-roll"
          onclick={() => said("seed")}
        ><Icon name="reroll" size={16} /></button>
      </div>
    {:else if recipe === "PARAMETRIC"}
      <div class="takes-line code">
        <span class="takes-label">generator</span>
        <span class="takes-value">{held.generator}</span>
      </div>
      {#each Object.entries(held.params) as [name, value] (name)}
        <label class="takes-line code">
          <span class="takes-label">{name}</span>
          <input
            class="takes-input code"
            type="text"
            aria-label={name}
            value={String(value)}
            onchange={(event) => param(name, event.currentTarget.value)}
          />
        </label>
      {/each}
    {:else if recipe === "SOURCED"}
      <div class="takes-line code">
        <span class="takes-label">file</span>
        <span class="takes-value">{held.file}</span>
      </div>
      <div class="takes-line code">
        <span class="takes-label">hash</span>
        <span class="takes-value">{held.hash}</span>
      </div>
    {/if}

    {#if sentence !== null}<p class="takes-refusal code">{sentence}</p>{/if}
    {#if notice !== null}<p class="takes-refusal code">{notice}</p>{/if}

    <div class="takes-render">
      <Key text="render ▸" label="render" primary onpress={() => session.render()} />
    </div>
  </section>
</div>

<style>
  .takes-board {
    flex: 1 1 0;
    min-height: 0;
    min-width: 0;
    display: flex;
    flex-direction: column;
    overflow-y: auto;
  }

  .takes-board.wide {
    flex-direction: row;
    overflow: hidden;
  }

  .takes-stage {
    flex: 1 1 0;
    min-width: 0;
    min-height: 16rem;
    display: flex;
    flex-direction: column;
    gap: 0.5rem;
    padding: 0.5rem 0.75rem;
  }

  .takes-frame {
    flex: 1 1 0;
    min-height: 0;
    position: relative;
    display: grid;
    place-items: center;
    overflow: hidden;
    background: var(--plane-sunk);
  }

  .takes-player {
    max-width: 100%;
    max-height: 100%;
    object-fit: contain;
  }

  .takes-sound {
    width: 90%;
  }

  .takes-skeleton {
    width: 40%;
    height: 40%;
    background: var(--plane-lift);
  }

  .takes-nothing {
    margin: 0;
    font-size: var(--size-type-2xs);
    color: var(--text-light);
  }

  .takes-size,
  .takes-name {
    position: absolute;
    top: 0.5rem;
    font-size: 0.625rem;
    pointer-events: none;
  }

  .takes-size {
    left: 0.5rem;
    color: var(--text-light);
  }

  .takes-name {
    right: 0.5rem;
  }

  .takes-strip {
    flex: none;
    min-height: 3rem;
    display: flex;
    align-items: flex-end;
    gap: 0.375rem;
    overflow-x: auto;
    scrollbar-width: none;
  }

  .takes-take {
    width: 1.6875rem;
    height: 3rem;
    flex: none;
    position: relative;
    overflow: hidden;
    background: var(--plane-lift);
    box-shadow: inset 0 0 0 1px var(--boundary-strong);
  }

  .takes-take.kept {
    box-shadow: inset 0 0 0 2px var(--signal-primary-ink);
  }

  .takes-take.shown {
    outline: 1px solid var(--text-strong);
    outline-offset: 1px;
  }

  .takes-preview {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    object-fit: cover;
  }

  .takes-play {
    position: absolute;
    inset: 0;
    display: grid;
    place-items: center;
    color: var(--text-header);
  }

  .takes-count {
    margin-left: 0.375rem;
    font-size: var(--size-type-2xs);
    color: var(--text-light);
  }

  .takes-recipe {
    flex: none;
    width: 100%;
    box-sizing: border-box;
    padding: 0 1rem 1rem;
    background: var(--plane);
  }

  .takes-board.wide .takes-recipe {
    width: 20rem;
    overflow-y: auto;
  }

  .takes-title {
    height: 2.75rem;
    display: flex;
    align-items: center;
    justify-content: space-between;
  }

  .takes-heading {
    font-size: var(--size-type-sm);
    font-weight: 600;
    color: var(--text-header);
  }

  .takes-noun {
    font-size: var(--size-type-2xs);
    color: var(--text-light);
  }

  .takes-noun.stale {
    color: var(--signal-caution-ink);
  }

  .takes-prompt {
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
    font-size: var(--size-type-sm);
    line-height: 1.4;
    caret-color: var(--control-field-caret);
  }

  .takes-line {
    min-height: 2rem;
    display: flex;
    align-items: center;
    gap: 0.875rem;
    font-size: var(--size-type-xs);
    color: var(--text-light);
  }

  .takes-label {
    width: 4.5rem;
    flex: none;
  }

  .takes-value {
    color: var(--text-strong);
    overflow-wrap: anywhere;
  }

  .takes-ref {
    color: var(--signal-primary-ink);
  }

  .takes-faculty,
  .takes-input,
  .takes-seed {
    min-width: 0;
    height: 1.75rem;
    padding: 0 0.5rem;
    border: 0;
    outline: 0;
    background: var(--control-field);
    box-shadow: inset 0 0 0 1px var(--boundary-strong);
    color: var(--text-strong);
    font-size: var(--size-type-xs);
  }

  .takes-input {
    flex: 1 1 0;
  }

  .takes-seed {
    width: 5rem;
  }

  .takes-reroll {
    width: 1.75rem;
    height: 1.75rem;
    display: grid;
    place-items: center;
    color: var(--text-light);
  }

  .takes-refusal {
    margin: 0.5rem 0 0;
    font-size: var(--size-type-2xs);
    color: var(--signal-caution-ink);
  }

  .takes-render {
    display: flex;
    justify-content: flex-end;
    padding-top: 0.75rem;
  }
</style>
