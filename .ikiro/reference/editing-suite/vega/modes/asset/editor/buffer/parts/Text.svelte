<script>
  import * as glyphs from "../../../../../domain/vega/glyphs.js";
  import Field from "../kit/Field.svelte";
  import { generator } from "../kit/rails.js";
  import Rail from "../kit/Rail.svelte";
  import RailKey from "../kit/RailKey.svelte";

  const { session } = $props();

  const RAIL = ["edit", "font", "style", "fill", "stroke", "shadow", "align", "animate", "speak"];
  const FILLS = ["white", "black", "gold", "tomato", "skyblue"];
  const STROKES = [
    ["none", null],
    ["thin", { colour: "black", width: 0.08 }],
    ["bold", { colour: "black", width: 0.16 }],
  ];
  const SHADOWS = [
    ["none", null],
    ["soft", { colour: "black", x: 0, y: 0.04, opacity: 0.5 }],
    ["hard", { colour: "black", x: 0.05, y: 0.05, opacity: 0.8 }],
  ];
  const ALIGNS = ["left", "centre", "right"];
  const ANIMATES = [
    ["fade in", "pose.opacity", "in"],
    ["fade out", "pose.opacity", "out"],
    ["grow in", "pose.scale", "in"],
    ["grow out", "pose.scale", "out"],
  ];
  const SECONDS = 0.5;

  const samples = Object.keys(glyphs.STYLES).map((name) => {
    const side = 18 / glyphs.STYLES[name].size;
    const params = { text: name, style: name };
    const box = { width: side, height: side };
    const layout = glyphs.laid(params, box);
    const drawn =
      name === "karaoke"
        ? glyphs.drawn(layout, (letter) => (letter < 4 ? "lit" : "fill"))
        : glyphs.drawn(layout, () => "fill");
    return { name, svg: drawn, width: layout.width, height: layout.height };
  });

  let drawer = $state("style");
  let typed = $state("");

  const desk = $derived(session.layout === "desk");
  const clip = $derived(session.selected);
  const literal = $derived(clip ? session.world[clip.ref] : null);
  const params = $derived(
    literal && generator(literal) === "title" ? literal.trait.PARAMETRIC.params : null,
  );
  const style = $derived(params ? { ...glyphs.STYLES[params.style], ...params } : null);

  const same = (one, other) => JSON.stringify(one) === JSON.stringify(other);

  $effect(() => {
    if (params) typed = params.text;
  });

  const press = (word) => {
    if (word === "speak") session.run("speak");
    else drawer = word;
  };
</script>

<div class="texting" class:desk aria-label="text">
  <div class="drawer">
    {#if !params}
      <p class="vacant">select a text to set its style</p>
    {/if}

    <div class="shelf" hidden={!params || drawer !== "style"}>
      {#each samples as sample (sample.name)}
        <button
          type="button"
          class="pick sampled"
          class:chosen={params && sample.name === params.style}
          aria-pressed={params ? sample.name === params.style : false}
          aria-label="{sample.name} style"
          onclick={() => session.run("style", sample.name)}
        >
          <span
            class="sample"
            style:width="{sample.width / 16}rem"
            style:height="{sample.height / 16}rem"
          >{@html sample.svg}</span>
        </button>
      {/each}
    </div>

    <div class="shelf" hidden={!params || drawer !== "font"}>
      {#each Object.entries(glyphs.FACES) as [name, face] (name)}
        <button
          type="button"
          class="pick"
          class:chosen={style && name === style.face}
          aria-pressed={style ? name === style.face : false}
          aria-label="{name} face"
          onclick={() => session.run("font", name)}
        >
          <span
            class="specimen"
            style:font-family={face.family}
            style:font-weight={face.weight}
          >Aa</span>
          <span class="named">{name}</span>
        </button>
      {/each}
    </div>

    <div class="shelf" hidden={!params || drawer !== "fill"}>
      {#each FILLS as name (name)}
        <button
          type="button"
          class="pick"
          class:chosen={style && name === style.fill}
          aria-pressed={style ? name === style.fill : false}
          aria-label="{name} fill"
          onclick={() => session.run("fill", name)}
        >
          <i class="paint" style:background={name}></i>
          <span class="named">{name}</span>
        </button>
      {/each}
    </div>

    <div class="shelf" hidden={!params || drawer !== "stroke"}>
      {#each STROKES as [name, held] (name)}
        <button
          type="button"
          class="pick"
          class:chosen={style && same(style.stroke, held)}
          aria-pressed={style ? same(style.stroke, held) : false}
          aria-label="{name} stroke"
          onclick={() => session.run("stroke", held)}
        >{name}</button>
      {/each}
    </div>

    <div class="shelf" hidden={!params || drawer !== "shadow"}>
      {#each SHADOWS as [name, held] (name)}
        <button
          type="button"
          class="pick"
          class:chosen={style && same(style.shadow, held)}
          aria-pressed={style ? same(style.shadow, held) : false}
          aria-label="{name} shadow"
          onclick={() => session.run("shadow", held)}
        >{name}</button>
      {/each}
    </div>

    <div class="shelf" hidden={!params || drawer !== "align"}>
      {#each ALIGNS as name (name)}
        <button
          type="button"
          class="pick"
          class:chosen={style && name === style.align}
          aria-pressed={style ? name === style.align : false}
          aria-label="{name} align"
          onclick={() => session.run("align", name)}
        >{name}</button>
      {/each}
    </div>

    <div class="shelf" hidden={!params || drawer !== "animate"}>
      {#each ANIMATES as [name, number, edge] (name)}
        <button
          type="button"
          class="pick"
          aria-label="{name} animation"
          onclick={() => session.run("animate", { name: number, edge, seconds: SECONDS })}
        >{name}</button>
      {/each}
    </div>

    <div class="typing" hidden={!params || drawer !== "edit"}>
      <Field
        label="text"
        placeholder="the words"
        bind:value={typed}
        onsubmit={(words) => session.run("edit", words)}
      />
    </div>
  </div>

  <Rail label="text tools">
    {#each RAIL as word (word)}
      <RailKey
        {word}
        icon={word}
        lit={params !== null && word === drawer}
        onpress={() => press(word)}
      />
    {/each}
  </Rail>
</div>

<style>
  .texting {
    display: flex;
    flex-direction: column;
    padding-bottom: 0.625rem;
  }

  .drawer {
    height: 4.5rem;
    display: flex;
    align-items: center;
  }

  .shelf {
    flex: 1;
    min-width: 0;
    height: 100%;
    display: flex;
    gap: 0.375rem;
    align-items: center;
    overflow-x: auto;
    scrollbar-width: none;
    padding: 0 0.75rem;
  }

  .shelf[hidden],
  .typing[hidden] {
    display: none;
  }

  .shelf::-webkit-scrollbar {
    display: none;
  }

  .typing {
    flex: 1;
    min-width: 0;
    padding: 0 0.75rem;
  }

  .pick {
    flex: none;
    min-width: 5.25rem;
    height: 3.5rem;
    padding: 0 0.75rem;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 0.125rem;
    background: var(--plane-lift);
    font-size: var(--size-type-xs);
    color: var(--text-light);
  }

  .pick.sampled {
    background: color-mix(in oklab, var(--plane-sunk) 25%, black);
  }

  .pick.chosen {
    box-shadow: inset 0 0 0 2px var(--signal-primary-ink);
    color: var(--text-header);
  }

  .sample {
    display: block;
  }

  .sample :global(svg) {
    display: block;
    width: 100%;
    height: 100%;
  }

  .specimen {
    font-size: var(--size-type-sm);
  }

  .named {
    font-size: var(--size-type-2xs);
  }

  .paint {
    width: 1.25rem;
    height: 1.25rem;
    box-shadow: inset 0 0 0 1px var(--boundary-strong);
  }

  .vacant {
    margin: auto;
    font-size: var(--size-type-xs);
    color: var(--text-muted);
  }

  .desk {
    width: 20rem;
    flex-direction: column-reverse;
    padding-bottom: 0;
  }

  .desk .drawer {
    height: auto;
    min-height: 4.5rem;
  }

  .desk .shelf {
    height: auto;
    flex-wrap: wrap;
    overflow: visible;
    padding: 0.5rem 0.75rem;
  }
</style>
