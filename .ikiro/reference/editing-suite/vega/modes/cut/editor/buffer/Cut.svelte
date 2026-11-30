<script>
  import { untrack } from "svelte";
  import Theme from "./kit/Theme.svelte";
  import Icon from "./kit/Icon.svelte";
  import Key from "./kit/Key.svelte";
  import RailKey from "./kit/RailKey.svelte";
  import Rail from "./kit/Rail.svelte";
  import Echo from "./kit/Echo.svelte";
  import Mark from "./kit/Mark.svelte";
  import { desk } from "./kit/layout.js";
  import * as timecode from "./kit/timecode.js";
  import * as pointer from "./kit/pointer.js";
  import * as media from "./kit/media.js";
  import { order } from "../../../../domain/vega/fold.js";

  const { terminal, buffer } = $props();

  let width = $state(0);
  let data = $state.raw(untrack(() => buffer.data));
  let literals = $state.raw(null);
  let fault = $state(null);
  let echo = $state({ command: null, argument: null, refused: null });
  let dragged = $state(null);
  let seamTop = $state(null);
  let touched = $state.raw({});
  let pictures = $state.raw({ before: null, after: null });
  let list = $state(null);
  let grabbed = 0;
  const root = parseFloat(getComputedStyle(document.documentElement).fontSize);

  const importing = () =>
    buffer.mode.daemon.modes.find((mode) => mode.type === "asset" && mode.slug === "import");
  const named = (literal) =>
    literal.traits.includes("LABELED") ? literal.trait.LABELED.name : literal.slug;
  const fold = (value) => (typeof value === "string" ? value : JSON.stringify(value));
  const label = $derived(desk(width));
  const cuts = $derived(
    literals
      ? Object.values(literals).filter((literal) => literal.traits.includes("SEQUENCED"))
      : [],
  );
  const cut = $derived(literals && data.cut ? literals[data.cut] : null);
  const sequenced = $derived(cut ? cut.trait.SEQUENCED : null);
  const subject = $derived(sequenced ? literals[sequenced.subject] : null);
  const sequence = $derived(cut ? order(cut) : []);
  const upto = $derived(dragged ?? Math.min(data.upto ?? sequence.length, sequence.length));
  const comparing = $derived(data.compare !== undefined && upto > 0);
  const selection = $derived(data.selected?.[0] ?? sequence[Math.max(upto - 1, 0)] ?? null);
  const decisions = $derived(
    sequenced
      ? sequenced.sections.flatMap((section) =>
          section.decisions.map((slug) => {
            const literal = literals[slug];
            const decided = literal.trait.DECIDED;
            const base = literals[decided.target].trait;
            return {
              slug,
              section: section.name,
              name: named(literal),
              target: decided.target,
              upto: sequence.indexOf(slug) + 1,
              off: sequenced.off.includes(slug),
              notes: literal.traits.includes("ANNOTATED") ? literal.trait.ANNOTATED.notes : [],
              changes: Object.entries(decided.trait).flatMap(([trait, fields]) =>
                Object.entries(fields).map(([field, value]) => ({
                  trait,
                  field,
                  was: base[trait][field],
                  value,
                })),
              ),
            };
          }),
        )
      : [],
  );
  const chosen = $derived(decisions.find((decision) => decision.slug === selection) ?? null);
  const signature = $derived(
    JSON.stringify(
      decisions.map((decision) => [decision.slug, decision.target, decision.changes, decision.off]),
    ),
  );
  const rate = $derived(
    subject && subject.traits.includes("FRAMED") ? subject.trait.FRAMED.rate : 30,
  );

  const retain = (patch) => {
    data = { ...data, ...patch };
    buffer.data = data;
    terminal.client.runtime.entities.buffer
      .updateOne({ id: buffer.id }, { data })
      .catch(
        (error) =>
          (echo = {
            command: null,
            argument: null,
            refused: `the buffer would not keep: ${error.message}`,
          }),
      );
  };

  const choose = (slug) => {
    echo = { command: "open", argument: slug, refused: null };
    retain({ cut: slug, upto: undefined, compare: undefined, selected: [] });
  };

  const leave = () => {
    echo = { command: "up", argument: null, refused: null };
    retain({ cut: undefined, upto: undefined, compare: undefined, selected: [] });
  };

  const moveUpto = (count) => {
    echo = { command: "upto", argument: String(count), refused: null };
    retain({
      upto: count,
      ...(comparing && count > 0 ? { compare: count - 1 } : { compare: undefined }),
    });
  };

  const toggleCompare = () => {
    echo = {
      command: "compare",
      argument: comparing ? "off" : `${upto - 1} ◂ ${upto}`,
      refused: null,
    };
    retain({ compare: comparing ? undefined : upto - 1 });
  };

  const select = (slug) => retain({ selected: [slug] });

  async function hold(decision) {
    const off = decision.off
      ? sequenced.off.filter((slug) => slug !== decision.slug)
      : [...sequenced.off, decision.slug];
    echo = {
      command: "cut",
      argument: `${decision.off ? "on" : "off"} ${decision.slug}`,
      refused: null,
    };
    const reply = await buffer.mode.call
      .cut({ slug: cut.slug, subject: sequenced.subject, off })
      .catch((error) => ({ refused: error.message }));
    if (reply.refused) {
      echo = { command: "cut", argument: decision.slug, refused: reply.refused };
      return;
    }
    literals = { ...literals, [reply.answer.slug]: reply.answer };
  }

  const answered = (reply) => {
    if (reply.refused) throw new Error(reply.refused);
    return reply.answer;
  };

  const entries = () => [...list.querySelectorAll("[data-decision]")];

  const grab = () => {
    grabbed = seamTop;
    dragged = upto;
  };

  const sweep = (at) => {
    const target = grabbed + at.dy;
    dragged = entries().filter((held) => held.offsetTop + held.offsetHeight / 2 < target).length;
  };

  const release = (at) => {
    const count = dragged;
    dragged = null;
    const kept = Math.min(data.upto ?? sequence.length, sequence.length);
    if (!at.cancelled && count !== kept) moveUpto(count);
  };

  const nudge = (event) => {
    const step = { ArrowUp: -1, ArrowDown: 1 }[event.key];
    if (step === undefined || upto + step < 0 || upto + step > sequence.length) return;
    event.preventDefault();
    moveUpto(upto + step);
  };

  const recipes = (touch) =>
    Object.entries(touch.recipes)
      .map(([recipe, count]) => `${count} ${recipe.toLowerCase()}`)
      .join(" · ");

  const seeing = async (count) => {
    const planned = answered(
      await buffer.mode.call.plan({ asset: sequenced.subject, cut: cut.slug, upto: count }),
    );
    const entry = planned.at(-1);
    if (!entry.file) return { mark: entry.mark, count, src: null };
    const file = await terminal.client.runtime.entities.file.findOne({ path: entry.file });
    return {
      mark: entry.mark,
      count,
      src: media.address(importing(), terminal.client.runtime, file.id),
      still: file.mime.startsWith("image/"),
    };
  };

  $effect(() => buffer.$data.subscribe((next) => (data = next)));

  $effect(() => {
    let live = true;
    const subscribed = buffer.mode.daemon.entities.literal.subscribe({}, (entity) => {
      if (entity && live) literals = { ...literals, [entity.slug]: entity };
    });
    buffer.mode.daemon.entities.literal
      .find({})
      .then((all) => {
        if (live) {
          literals = {
            ...literals,
            ...Object.fromEntries(all.map((literal) => [literal.slug, literal])),
          };
        }
      })
      .catch((error) => (fault = `literals · ${error.message}`));
    return () => {
      live = false;
      Promise.resolve(subscribed).then((stop) => stop && stop());
    };
  });

  $effect(() => {
    if (!cut) return;
    signature;
    let live = true;
    Promise.all(
      decisions.map(async (decision) => [
        decision.slug,
        answered(await buffer.mode.call.touches({ cut: cut.slug, upto: decision.upto })),
      ]),
    )
      .then((all) => live && (touched = Object.fromEntries(all)))
      .catch((error) => (fault = `touches · ${error.message}`));
    return () => (live = false);
  });

  $effect(() => {
    if (!cut) return;
    signature;
    const after = upto;
    const before = comparing ? data.compare : null;
    let live = true;
    Promise.all([seeing(after), before === null ? null : seeing(before)])
      .then(([next, earlier]) => live && (pictures = { after: next, before: earlier }))
      .catch((error) => (fault = `takes · ${error.message}`));
    return () => (live = false);
  });

  $effect(() => {
    if (!list) return;
    width;
    selection;
    touched;
    const held = entries();
    if (!held.length) return void (seamTop = null);
    seamTop =
      upto === 0
        ? held[0].offsetTop
        : held[upto - 1].offsetTop + held[upto - 1].offsetHeight;
  });
</script>

{#snippet picture(look, word)}
  <figure class="cut-picture">
    <figcaption class="code cut-caption">
      <span>{word}</span>
      <span>{look.count === 0 ? "base" : (decisions[look.count - 1]?.name ?? look.count)}</span>
      <Mark state={look.mark} />
    </figcaption>
    <div class="cut-frame" class:stale={look.mark === "stale"}>
      {#if !look.src}
        <span class="code cut-missing">
          not rendered: {sequenced.subject} at upto {look.count} · render ▸
        </span>
      {:else if look.still}
        <img class="cut-take" src={look.src} alt={sequenced.subject} />
      {:else}
        <video
          class="cut-take"
          src={`${look.src}#t=${data.playhead ? data.playhead / rate : 0.1}`}
          muted
          playsinline
          preload="metadata"><track kind="captions" /></video
        >
      {/if}
    </div>
  </figure>
{/snippet}

{#snippet detail(decision)}
  <div class="cut-detail">
    <span class="label">target</span>
    <span class="code cut-target">{decision.target}</span>
    {#each decision.changes as change}
      <span class="label">{change.trait} · {change.field}</span>
      <span class="code cut-was">− {change.was === undefined ? "—" : fold(change.was)}</span>
      <span class="code cut-now">+ {fold(change.value)}</span>
    {/each}
    {#if decision.notes.length}
      <span class="label">notes</span>
      {#each decision.notes as note}<span class="cut-note">{note.text}</span>{/each}
    {/if}
    <span class="label">touches</span>
    {#if decision.off}
      <span class="code cut-held">held off: it moves nothing</span>
    {:else if touched[decision.slug]}
      <span class="code cut-touches">
        {#each touched[decision.slug].assets as asset}
          <span class="cut-chip">{asset}*</span>
        {:else}
          nothing
        {/each}
      </span>
      <span class="code cut-cost">{recipes(touched[decision.slug]) || "no recipe to run"}</span>
    {:else}
      <span class="code cut-cost">counting</span>
    {/if}
  </div>
{/snippet}

<div class="vega" bind:clientWidth={width}>
  <Theme />

  <header class="cut-head" class:desk={label}>
    {#if cut}<Key icon="back" label="back to the cuts" onpress={leave} />{/if}
    <h1 class="heading cut-title">{cut ? named(cut) : "cuts"}</h1>
    {#if subject}<span class="code cut-subject">subject {sequenced.subject}</span>{/if}
    <span class="cut-spacer"></span>
    {#if cut}<span class="code cut-upto-word">upto {upto} of {sequence.length}</span>{/if}
  </header>

  {#if fault}
    <p class="cut-nothing cut-fault">{fault}</p>
  {:else if !literals}
    <div class="cut-skeleton" aria-busy="true">
      <span class="cut-bone"></span><span class="cut-bone"></span><span class="cut-bone"></span>
    </div>
  {:else if !cut}
    <main class="cut-cuts" aria-label="the cuts">
      {#each cuts as one (one.slug)}
        <button class="cut-pick" type="button" onclick={() => choose(one.slug)}>
          <span class="cut-pick-name">{named(one)}</span>
          <span class="code cut-pick-meta">
            subject {one.trait.SEQUENCED.subject} · {order(one).length} decisions
          </span>
        </button>
      {:else}
        <p class="cut-nothing">no cut stands yet</p>
      {/each}
    </main>
  {:else}
    <div class="cut-body" class:desk={label}>
      {#if label}
        <Rail label="cut" desk>
          <RailKey
            icon="versions"
            word="compare"
            desk
            lit={comparing}
            disabled={upto === 0}
            onpress={toggleCompare}
          />
          <RailKey
            icon="hold"
            word="hold"
            desk
            lit={chosen?.off}
            disabled={!chosen}
            onpress={() => hold(chosen)}
          />
          <RailKey
            icon="undo"
            word="earlier"
            desk
            disabled={upto === 0}
            onpress={() => moveUpto(upto - 1)}
          />
          <RailKey
            icon="redo"
            word="later"
            desk
            disabled={upto === sequence.length}
            onpress={() => moveUpto(upto + 1)}
          />
        </Rail>
      {/if}
      <section class="cut-column" aria-label="decisions">
        <div class="cut-list" bind:this={list}>
          {#each sequenced.sections as section (section.name)}
            <h2 class="label cut-section">{section.name}</h2>
            {@const within = decisions.filter((decision) => decision.section === section.name)}
            {#each within as decision (decision.slug)}
              <div
                class="cut-decision"
                data-decision={decision.slug}
                class:current={decision.slug === selection}
                class:below={decision.upto > upto}
                class:silent={decision.off}
              >
                <div class="cut-entry">
                  <span class="code cut-ordinal">{String(decision.upto).padStart(2, "0")}</span>
                  <button
                    class="cut-decision-main"
                    type="button"
                    onclick={() => select(decision.slug)}
                  >
                    <span class="cut-decision-name">{decision.name}</span>
                    <span class="code cut-decision-meta">
                      → {decision.target} · {decision.changes
                        .map((change) => `${change.trait}.${change.field}`)
                        .join(", ")}
                    </span>
                  </button>
                  <Key
                    icon="hold"
                    label={decision.off ? `fold ${decision.name}` : `hold ${decision.name} off`}
                    lit={decision.off}
                    onpress={() => hold(decision)}
                  />
                </div>
                {#if !label && decision.slug === selection}{@render detail(decision)}{/if}
              </div>
            {/each}
          {/each}
          {#if seamTop !== null}
            <div class="cut-seam" style:top={`${seamTop / root}rem`}>
              <button
                class="code cut-grip"
                class:first={upto === 0}
                type="button"
                role="slider"
                aria-label="upto"
                aria-valuemin="0"
                aria-valuemax={sequence.length}
                aria-valuenow={upto}
                onkeydown={nudge}
                use:pointer.drag={{ start: grab, move: sweep, end: release }}>upto {upto}</button
              >
            </div>
          {/if}
        </div>
      </section>

      <section class="cut-viewer" aria-label="the subject at upto">
        <div class="cut-pictures" class:both={comparing}>
          {#if pictures.after}
            {#if comparing && pictures.before}{@render picture(pictures.before, "before")}{/if}
            {@render picture(pictures.after, comparing ? "after" : "at upto")}
          {/if}
        </div>
        {#if !label && chosen === null}
          <p class="cut-nothing">no decision folded yet: the subject is the base</p>
        {/if}
      </section>

      {#if label}
        <aside class="cut-inspector" data-zone="2" aria-label="decision">
          {#if chosen}
            {@render detail(chosen)}
          {:else}
            <p class="cut-nothing">no decision selected</p>
          {/if}
        </aside>
      {/if}
    </div>

    <footer class="cut-foot" data-zone="2" class:desk={label}>
      <Echo command={echo.command} argument={echo.argument} refused={echo.refused} desk={label} />
      {#if !label}
        <Rail label="cut">
          <RailKey
            icon="versions"
            word="compare"
            lit={comparing}
            disabled={upto === 0}
            onpress={toggleCompare}
          />
          <RailKey
            icon="hold"
            word="hold"
            lit={chosen?.off}
            disabled={!chosen}
            onpress={() => hold(chosen)}
          />
          <RailKey
            icon="undo"
            word="earlier"
            disabled={upto === 0}
            onpress={() => moveUpto(upto - 1)}
          />
          <RailKey
            icon="redo"
            word="later"
            disabled={upto === sequence.length}
            onpress={() => moveUpto(upto + 1)}
          />
          <RailKey number={timecode.short(Math.round(data.playhead ?? 0), rate)} word="playhead" />
        </Rail>
      {/if}
    </footer>
  {/if}
</div>

<style>
  .cut-head {
    flex: none;
    height: 3rem;
    display: flex;
    align-items: center;
    gap: 0.625rem;
    padding: 0 0.875rem 0 0.25rem;
  }

  .cut-head.desk {
    height: 2.75rem;
    padding: 0 1rem;
  }

  .cut-title {
    margin: 0;
    font-size: 0.9375rem;
    padding-left: 0.5rem;
  }

  .cut-spacer {
    flex: 1 1 0;
  }

  .cut-subject,
  .cut-upto-word {
    font-size: var(--size-type-2xs);
    color: var(--text-light);
  }

  .cut-upto-word {
    color: var(--signal-primary-ink);
  }

  .cut-skeleton {
    flex: 1 1 0;
    padding: 0.75rem;
    display: flex;
    flex-direction: column;
    gap: 0.75rem;
  }

  .cut-bone {
    height: 3.5rem;
    background: var(--plane-sunk);
  }

  .cut-nothing {
    margin: 0;
    padding: 1rem 0.875rem;
    color: var(--text-muted);
    font-size: 0.875rem;
  }

  .cut-fault {
    color: var(--signal-caution-ink);
  }

  .cut-cuts {
    flex: 1 1 0;
    min-height: 0;
    overflow-y: auto;
  }

  .cut-pick {
    width: 100%;
    min-height: 3.5rem;
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    justify-content: center;
    gap: 0.25rem;
    padding: 0 0.875rem;
    text-align: left;
  }

  .cut-pick-name {
    font-size: 0.875rem;
    color: var(--text-strong);
  }

  .cut-pick-meta {
    font-size: var(--size-type-2xs);
    color: var(--text-light);
  }

  .cut-body {
    flex: 1 1 0;
    min-height: 0;
    display: flex;
    flex-direction: column;
  }

  .cut-body.desk {
    flex-direction: row;
  }

  .cut-viewer {
    order: -1;
    flex: none;
    padding: 0 0.75rem 0.5rem;
  }

  .desk .cut-viewer {
    order: 0;
    flex: 1 1 0;
    min-width: 0;
    overflow-y: auto;
    padding: 0.75rem;
  }

  .cut-pictures {
    display: flex;
    gap: 0.5rem;
  }

  .cut-picture {
    flex: 1 1 0;
    min-width: 0;
    margin: 0;
  }

  .cut-caption {
    height: 1.5rem;
    display: flex;
    align-items: center;
    gap: 0.5rem;
    font-size: var(--size-type-2xs);
    color: var(--text-light);
  }

  .cut-frame {
    height: 11rem;
    display: grid;
    grid-template: minmax(0, 1fr) / minmax(0, 1fr);
    place-items: center;
    overflow: hidden;
    background: var(--plane-sunk);
    box-shadow: inset 0 0 0 1px var(--boundary);
  }

  .desk .cut-frame {
    height: 18rem;
  }

  .cut-frame.stale {
    opacity: 0.5;
  }

  .cut-take {
    width: 100%;
    height: 100%;
    object-fit: contain;
  }

  .cut-missing {
    padding: 0 0.75rem;
    text-align: center;
    font-size: var(--size-type-2xs);
    color: var(--text-muted);
  }

  .cut-column {
    flex: 1 1 0;
    min-height: 0;
    min-width: 0;
    display: flex;
    flex-direction: column;
  }

  .desk .cut-column {
    flex: none;
    width: 22rem;
  }

  .cut-list {
    position: relative;
    flex: 1 1 0;
    min-height: 0;
    overflow-y: auto;
  }

  .cut-section {
    margin: 0;
    height: 1.75rem;
    display: flex;
    align-items: center;
    padding: 0 0.875rem;
  }

  .cut-decision.current {
    background: var(--control-selected);
    box-shadow: inset 2px 0 0 var(--signal-primary-ink);
  }

  .cut-decision.below .cut-entry {
    opacity: 0.55;
  }

  .cut-decision.silent .cut-decision-name {
    text-decoration: line-through;
  }

  .cut-entry {
    min-height: 3.5rem;
    display: flex;
    align-items: center;
    padding: 0 0.25rem 0 0;
  }

  .cut-ordinal {
    flex: none;
    width: 6rem;
    padding-left: 4.5rem;
    font-size: var(--size-type-2xs);
    color: var(--text-muted);
    box-sizing: border-box;
  }

  .cut-decision-main {
    flex: 1 1 0;
    min-width: 0;
    min-height: 3.5rem;
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    justify-content: center;
    gap: 0.25rem;
    text-align: left;
  }

  .cut-decision-name {
    font-size: 0.875rem;
    color: var(--text-strong);
  }

  .cut-decision-meta {
    max-width: 100%;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    font-size: var(--size-type-2xs);
    color: var(--text-light);
  }

  .cut-detail {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: 0.25rem;
    padding: 0.25rem 0.875rem 0.75rem 6rem;
  }

  .cut-detail .label {
    margin-top: 0.375rem;
  }

  .cut-target,
  .cut-now {
    font-size: var(--size-type-2xs);
    color: var(--text-strong);
  }

  .cut-was {
    font-size: var(--size-type-2xs);
    color: var(--text-muted);
    text-decoration: line-through;
  }

  .cut-now,
  .cut-was,
  .cut-note {
    max-width: 100%;
    overflow-wrap: anywhere;
  }

  .cut-note {
    font-size: 0.8125rem;
    color: var(--text-ink);
  }

  .cut-touches {
    display: flex;
    flex-wrap: wrap;
    gap: 0.25rem 0.5rem;
    font-size: var(--size-type-2xs);
    color: var(--signal-caution-ink);
  }

  .cut-chip {
    color: var(--signal-caution-ink);
  }

  .cut-cost,
  .cut-held {
    font-size: var(--size-type-2xs);
    color: var(--text-light);
  }

  .cut-seam {
    position: absolute;
    left: 0;
    right: 0;
    height: 0;
    border-top: 2px solid var(--signal-primary-ink);
    pointer-events: none;
  }

  .cut-grip {
    position: absolute;
    left: 0.5rem;
    bottom: 0;
    height: 1.625rem;
    padding: 0 0.5rem;
    pointer-events: auto;
    font-size: var(--size-type-2xs);
    background: var(--signal-primary);
    color: var(--signal-primary-on);
    box-shadow: 0 0 0.375rem var(--signal-primary);
    cursor: ns-resize;
  }

  .cut-grip.first {
    bottom: auto;
    top: 0.125rem;
  }

  .cut-inspector {
    flex: none;
    width: 20rem;
    overflow-y: auto;
    background: var(--plane);
    box-shadow: inset 1px 0 0 var(--boundary);
  }

  .cut-inspector .cut-detail {
    padding: 0.75rem 1rem;
  }

  .cut-foot {
    flex: none;
    padding-bottom: 0.625rem;
    background: var(--plane);
  }

  .cut-foot.desk {
    padding-bottom: 0;
  }
</style>
