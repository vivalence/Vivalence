<script>
  import { generator } from "../kit/rails.js";
  import * as fold from "../../../../../domain/vega/fold.js";
  import * as looks from "../../../../../domain/vega/looks.js";
  import { POSE } from "../../../../../domain/vega/schematics.js";
  import Icon from "../kit/Icon.svelte";
  import Key from "../kit/Key.svelte";
  import Tabs from "../kit/Tabs.svelte";
  import Dialing from "./tools/Dialing.svelte";
  import * as grading from "./tools/grade.js";
  import Swatch from "./tools/Swatch.svelte";

  const { session } = $props();

  const PANELS = ["filter", "adjust", "effect", "blend"];
  const ADJUSTS = [
    { name: "saturation", min: 0, max: 2, step: 0.05, digits: 2 },
    { name: "contrast", min: 0.5, max: 1.5, step: 0.05, digits: 2 },
    { name: "brightness", min: -0.5, max: 0.5, step: 0.01, digits: 2 },
  ];
  const BLENDS = POSE.properties.blend.anyOf.map((one) => one.const);
  const EFFECTS = [
    { symbol: "op.mask", word: "mask ellipse", command: "mask", argument: "ellipse" },
    { symbol: "op.mask", word: "mask rect", command: "mask", argument: "rect" },
    { symbol: "op.duck", word: "duck", command: "duck", argument: undefined },
  ];

  let drawer = $state("filter");
  let installed = $state(null);
  let vacancy = $state("asking which effects are installed");

  const desk = $derived(session.layout === "desk");
  const clip = $derived(session.selected);

  const grade = $derived(clip ? grading.of(session) : null);
  const params = $derived(grade ? grading.params(session, grade) : null);
  const filter = $derived(params ? params.filter : "none");
  const keys = $derived(grade ? (grade.placed.keys["params.amount"] ?? []) : []);
  const inside = $derived(grade ? session.playhead - grade.at : 0);
  const keyed = $derived(keys.some((key) => key.at === inside));
  const amount = $derived(grade ? Math.round(100 * grading.amount(session, grade)) : 100);
  const adjusted = $derived(
    params ? Object.fromEntries(ADJUSTS.map((one) => [one.name, params[one.name]])) : null,
  );

  const framed = $derived.by(() => {
    if (!clip) return null;
    if (clip.joins === null) return clip;
    return session.clips.find((one) => one.joins === null && clip.joins.includes(one.name)) ?? null;
  });

  const stills = $derived.by(() => {
    if (framed === null || framed.take === null || !(framed.take.width > 0)) return null;
    return session.strip(framed.take.id, 1);
  });

  const effects = $derived(
    installed === null ? [] : EFFECTS.filter((one) => installed.includes(one.symbol)),
  );

  const joined = $derived(
    session.clips
      .filter((one) => one.joins !== null && one.joins.includes(clip.name))
      .map((one) => generator(session.world[one.ref])),
  );

  $effect(() => {
    if (drawer !== "effect" || installed !== null) return;
    session
      .call("/vocabulary", {})
      .then((answered) => {
        if (answered.refused !== null) return (vacancy = answered.refused);
        installed = answered.answer.op;
        vacancy = "no effect beyond the grade is installed";
      })
      .catch((error) => (vacancy = error.message));
  });
</script>

<div class="look" class:desk aria-label="look">
  <div class="tabbing">
    {#if !desk}<Key icon="back" label="back to the rail" onpress={() => session.pick(null)} />{/if}
    <Tabs label="look" tabs={PANELS} chosen={drawer} onchoose={(next) => (drawer = next)} />
  </div>

  <div class="drawer">
    {#if !clip}
      <p class="vacant">select a clip to grade</p>
    {:else if drawer === "filter"}
      <div class="shelf">
        {#each Object.keys(looks.LOOKS) as name (name)}
          <Swatch
            {name}
            picture={stills}
            chosen={name === filter}
            onpress={() => session.run("look", { filter: name, amount })}
          />
        {/each}
      </div>
      <div class="amount">
        <button
          type="button"
          class="stamp"
          aria-label="key at the playhead"
          aria-pressed={keyed}
          disabled={!grade}
          onclick={() => session.run("key")}
        >
          <i class="diamond" class:struck={keyed}></i>
        </button>
        <Dialing
          label="amount"
          min={0}
          max={100}
          step={1}
          value={amount}
          unit="%"
          {desk}
          ondraft={(next) => session.draft("look", { filter, amount: next })}
          onrun={(next) => session.run("look", { filter, amount: next })}
        />
      </div>
    {:else if drawer === "adjust" && !grade}
      <p class="vacant">pick a filter first</p>
    {:else if drawer === "adjust"}
      <div class="adjusts">
        {#each ADJUSTS as one (one.name)}
          <div class="adjust">
            <span class="label">{one.name}</span>
            <Dialing
              label={one.name}
              min={one.min}
              max={one.max}
              step={one.step}
              value={adjusted[one.name]}
              digits={one.digits}
              {desk}
              ondraft={(next) => session.draft("adjust", { ...adjusted, [one.name]: next })}
              onrun={(next) => session.run("adjust", { ...adjusted, [one.name]: next })}
            />
          </div>
        {/each}
      </div>
    {:else if drawer === "effect"}
      <div class="shelf">
        {#each effects as one (one.word)}
          <button
            type="button"
            class="pick"
            class:chosen={joined.includes(one.symbol)}
            aria-pressed={joined.includes(one.symbol)}
            aria-label="{one.word} effect"
            onclick={() => session.run(one.command, one.argument)}
          >
            <Icon name="effect" />
            <span>{one.word}</span>
          </button>
        {:else}
          <p class="vacant">{vacancy}</p>
        {/each}
      </div>
    {:else}
      <div class="shelf">
        {#each BLENDS as name (name)}
          <button
            type="button"
            class="pick"
            class:chosen={name === clip.placed.pose.blend}
            aria-pressed={name === clip.placed.pose.blend}
            onclick={() => session.run("blend", name)}
          >{name}</button>
        {/each}
      </div>
    {/if}
  </div>
</div>

<style>
  .look {
    display: flex;
    flex-direction: column;
    padding-bottom: 0.625rem;
  }

  .tabbing {
    height: 2.75rem;
    display: flex;
    align-items: center;
  }

  .drawer {
    height: 7.75rem;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
  }

  .shelf {
    height: 4rem;
    margin-top: 0.75rem;
    display: flex;
    gap: 0.375rem;
    align-items: stretch;
    overflow-x: auto;
    scrollbar-width: none;
    padding: 0 0.875rem;
  }

  .shelf::-webkit-scrollbar {
    display: none;
  }

  .amount {
    height: 3rem;
    display: flex;
    align-items: center;
    padding-left: 0.875rem;
  }

  .stamp {
    flex: none;
    width: 2.75rem;
    height: 2.75rem;
    display: grid;
    place-items: center;
    color: var(--text-light);
  }

  .stamp:disabled {
    opacity: var(--text-disabled);
  }

  .diamond {
    width: 0.625rem;
    height: 0.625rem;
    transform: rotate(45deg);
    box-shadow: inset 0 0 0 1.5px currentColor;
  }

  .struck {
    background: var(--signal-primary-ink);
    box-shadow: 0 0 0.375rem var(--signal-primary);
    color: var(--signal-primary-ink);
  }

  .amount :global(.dialbox) {
    height: 3rem;
  }

  .adjusts {
    display: flex;
    flex-direction: column;
    justify-content: center;
    height: 100%;
  }

  .adjust {
    height: 2.5rem;
    display: flex;
    align-items: center;
    padding-left: 0.875rem;
  }

  .adjust :global(.dialbox) {
    height: 2.5rem;
  }

  .adjust :global(.dial) {
    height: 2.5rem;
  }

  .label {
    width: 5.5rem;
    flex: none;
    font-family: var(--font-family-code), ui-monospace, monospace;
    font-size: var(--size-type-2xs);
    color: var(--text-light);
  }

  .pick {
    flex: none;
    min-width: 3.75rem;
    padding: 0 0.75rem;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 0.25rem;
    background: var(--plane-sunk);
    font-size: var(--size-type-xs);
    color: var(--text-light);
  }

  .pick.chosen {
    box-shadow: inset 0 0 0 2px var(--signal-primary-ink);
    color: var(--text-header);
  }

  .vacant {
    margin: auto;
    padding: 0 0.875rem;
    font-size: var(--size-type-xs);
    color: var(--text-muted);
  }

  .desk {
    width: 20rem;
    padding-bottom: 0;
  }

  .desk .tabbing {
    height: 2.5rem;
  }

  .desk .drawer {
    height: auto;
    gap: 0.5rem;
  }

  .desk .shelf {
    height: auto;
    flex-wrap: wrap;
    overflow: visible;
    padding: 0 0.75rem;
  }

  .desk .amount {
    padding: 0 0.75rem 0 0.75rem;
  }

  .desk .amount :global(.dialbox) {
    flex: 1 1 0;
    min-width: 0;
  }
</style>
