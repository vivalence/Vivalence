<script>
  import { untrack } from "svelte";
  import * as glyphs from "../../../../../domain/vega/glyphs.js";
  import { generator } from "../kit/rails.js";
  import Icon from "../kit/Icon.svelte";
  import Mark from "../kit/Mark.svelte";
  import Sheet from "../kit/Sheet.svelte";
  import Tabs from "../kit/Tabs.svelte";

  const { session } = $props();

  const TABS = ["all", "shot", "still", "sound", "text", "sticker", "meme"];
  const KINDS = {
    all: null,
    shot: ["kind.shot"],
    still: ["kind.still", "kind.character", "kind.location"],
    sound: ["kind.voice", "kind.music"],
    text: ["kind.text"],
    sticker: ["kind.sticker"],
    meme: ["kind.meme"],
  };
  const OPENED = { media: "all", sound: "sound", sticker: "sticker", replace: "all", make: "all" };
  const ASPECTS = ["9:16", "1:1", "4:5", "16:9"];
  const SECONDS = [2, 4, 6, 8];
  const SAMPLED = 20;
  const BUCKETS = 12;
  const FLOOR = 0.06;

  let prompt = $state("");
  let kind = $state("all");
  let faculties = $state([]);
  let faculty = $state(null);
  let sentence = $state(null);
  let aspect = $state("9:16");
  let seconds = $state(4);
  let seed = $state(7);
  let reference = $state(null);
  let choosing = $state(false);
  let notice = $state(null);
  let peaked = $state.raw({});
  let landed = $state(null);
  let recording = $state(false);
  let picker;
  let recorder = null;
  const asked = new Set();

  const open = $derived(session.sheet === "add");
  const opener = $derived(
    session.intent !== null && Object.hasOwn(OPENED, session.intent.command)
      ? session.intent.command
      : "media",
  );
  const marked = $derived(
    Object.fromEntries(
      session.tree.filter((entry) => entry.mark !== null).map((entry) => [entry.asset, entry.mark]),
    ),
  );

  const assets = $derived(
    Object.values(session.world)
      .filter((literal) => literal.ontology === "asset")
      .filter(
        (literal) => literal.slug !== session.subject && !session.trail.includes(literal.slug),
      )
      .filter((literal) => !String(generator(literal)).startsWith("op."))
      .filter((literal) => {
        const wanted = KINDS[kind];
        return (
          wanted === null || session.kinds[literal.slug].some((symbol) => wanted.includes(symbol))
        );
      })
      .toSorted(
        (one, other) =>
          Number(other.slug === landed) - Number(one.slug === landed) ||
          one.slug.localeCompare(other.slug),
      ),
  );

  $effect(() => {
    if (!open) return;
    untrack(() => {
      kind = OPENED[opener];
      choosing = false;
      notice = null;
      landed = null;
      reference = session.selected ? session.selected.ref : null;
      if (!session.frame) return;
      const shape = session.frame.width / session.frame.height;
      aspect =
        ASPECTS.find((name) => {
          const [across, down] = name.split(":").map(Number);
          return Math.abs(across / down - shape) < 0.02;
        }) ?? aspect;
    });
    session
      .call("/faculties", {})
      .then((answered) => {
        if (answered.refused !== null) return (sentence = answered.refused);
        faculties = answered.answer.faculties.map((one) => one.id);
        sentence = answered.answer.sentence;
        if (faculty === null || !faculties.includes(faculty)) faculty = faculties[0] ?? null;
      })
      .catch((error) => (sentence = error.message));
  });

  $effect(() => {
    if (!open) return;
    for (const asset of assets) {
      const take = Object.hasOwn(session.takes, asset.slug) ? session.takes[asset.slug] : null;
      if (take === null || take.sounds !== true || take.width > 0 || asked.has(take.id)) continue;
      asked.add(take.id);
      untrack(() => session.peaks(take.id, BUCKETS))
        .then((answered) => {
          if (answered.refused !== null) {
            notice = { text: answered.refused, refused: true };
            return;
          }
          peaked = { ...peaked, [take.id]: answered.answer };
        })
        .catch((error) => (notice = { text: error.message, refused: true }));
    }
  });

  const mark = (slug) =>
    Object.hasOwn(session.marks, slug) ? session.marks[slug] : (marked[slug] ?? "never");

  const sample = (literal) => {
    const take = Object.hasOwn(session.takes, literal.slug) ? session.takes[literal.slug] : null;
    if (generator(literal) === "title") {
      const params = literal.trait.PARAMETRIC.params;
      const named = { ...glyphs.STYLES[params.style], ...params };
      const side = SAMPLED / named.size;
      const first = params.text.split(/\s+/).filter(Boolean).slice(0, 2).join(" ");
      const layout = glyphs.laid(
        { ...params, text: first === "" ? "Aa" : first },
        { width: side, height: side },
      );
      return {
        tag: "words",
        svg: glyphs.drawn(layout, () => "fill"),
        width: layout.width,
        height: layout.height,
      };
    }
    if (take !== null && take.width > 0) {
      return { tag: "picture", address: session.poster(take.id, 180) };
    }
    if (take !== null && take.sounds === true) {
      return { tag: "wave", peaks: Object.hasOwn(peaked, take.id) ? peaked[take.id] : [] };
    }
    return { tag: "initials", text: literal.slug.slice(0, 2) };
  };

  const settle = async (answered) => {
    if (answered.refused === null) session.show(null);
  };

  const pick = (slug) => {
    if (choosing) {
      reference = slug;
      choosing = false;
      return;
    }
    return session.run(opener, slug).then(settle);
  };

  const make = () =>
    session.run("make", { prompt, faculty, aspect, seconds, seed, reference }).then(settle);

  const bring = async (file) => {
    notice = { text: `receiving ${file.name}`, refused: false };
    try {
      let probed = null;
      for await (const event of session.receive(file)) {
        if (event.refused) {
          notice = { text: event.refused, refused: true };
          return;
        }
        if (event.stage === "probed") probed = event;
      }
      if (probed === null) {
        notice = { text: "the intake ended before it said what the file is", refused: true };
        return;
      }
      const answered = await session.commit({ path: probed.path, kind: probed.kind });
      if (answered.refused) {
        notice = { text: answered.refused, refused: true };
        return;
      }
      landed = answered.answer.slug;
      kind = "all";
      notice = { text: `${landed} landed · ${probed.kind}`, refused: false };
    } catch (error) {
      notice = { text: error.message, refused: true };
    }
  };

  const record = async () => {
    if (recorder !== null) return recorder.stop();
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: true });
      const chunks = [];
      recorder = new MediaRecorder(stream);
      recorder.ondataavailable = (event) => chunks.push(event.data);
      recorder.onstop = () => {
        for (const track of stream.getTracks()) track.stop();
        const stamp = new Date().toISOString().slice(11, 19).replaceAll(":", "");
        const file = new File(chunks, `camera-${stamp}.webm`, { type: recorder.mimeType });
        recorder = null;
        recording = false;
        bring(file);
      };
      recorder.start();
      recording = true;
      notice = { text: "recording · tap record to stop", refused: false };
    } catch (error) {
      notice = { text: `the browser would not record: ${error.message}`, refused: true };
    }
  };

  $effect(() => () => {
    if (recorder !== null) recorder.stop();
  });

  const cycle = (names, now) => names[(names.indexOf(now) + 1) % names.length];
</script>

<Sheet
  {open}
  label="add"
  height="38.25rem"
  desk={session.layout === "desk"}
  onclose={() => session.show(null)}
>
  <div class="adding">
    <label class="label" for="vega-make">make</label>
    <div class="making">
      <textarea
        id="vega-make"
        class="prompting"
        rows="2"
        spellcheck="false"
        placeholder="a gull lands on the pier, last light"
        bind:value={prompt}
      ></textarea>
      <button type="button" class="go" onclick={make}>make ▸</button>
    </div>

    <div class="recipe">
      <button type="button" class="setting" onclick={() => (faculty = cycle(faculties, faculty))}>
        {faculty ?? "no faculty"}
      </button>
      <button type="button" class="setting" onclick={() => (aspect = cycle(ASPECTS, aspect))}>
        {aspect}
      </button>
      <button type="button" class="setting" onclick={() => (seconds = cycle(SECONDS, seconds))}>
        {seconds}s
      </button>
      <button type="button" class="setting" onclick={() => (seed += 1)}>seed {seed}</button>
      <button
        type="button"
        class="setting reference"
        class:asking={choosing}
        onclick={() => (choosing = !choosing)}
      >
        {choosing ? "ref: pick one" : `ref ${reference ?? "none"}`}
      </button>
    </div>

    {#if notice}
      <p class="refusing" class:telling={!notice.refused}>{notice.text}</p>
    {:else if session.echo.refused || sentence}
      <p class="refusing">{session.echo.refused ?? sentence}</p>
    {/if}

    <div class="kinds">
      <Tabs
        label="kinds"
        form="underlined"
        tabs={TABS}
        chosen={kind}
        onchoose={(next) => (kind = next)}
      />
    </div>

    <div class="shelves">
      <input
        class="picker"
        type="file"
        multiple
        accept="video/*,audio/*,image/*"
        aria-label="files"
        bind:this={picker}
        onchange={(event) => {
          for (const file of event.currentTarget.files) bring(file);
          event.currentTarget.value = "";
        }}
      />
      <button
        type="button"
        class="tile bring"
        aria-label="import a file"
        onclick={() => picker.click()}
      >
        <Icon name="plus" />
        <span>import</span>
      </button>
      <button
        type="button"
        class="tile bring"
        aria-label="record"
        class:asking={recording}
        onclick={record}
      >
        <Icon name="record" />
        <span>{recording ? "stop" : "record"}</span>
      </button>
      {#each assets as asset (asset.slug)}
        {@const sampled = sample(asset)}
        <button
          type="button"
          class="tile asset"
          class:referenced={asset.slug === reference}
          class:landed={asset.slug === landed}
          aria-label={asset.slug}
          onclick={() => pick(asset.slug)}
        >
          <i
            class="face"
            class:ground={sampled.tag !== "initials"}
            style:background-image={sampled.tag === "picture"
              ? `url("${sampled.address}")`
              : undefined}
          >
            {#if sampled.tag === "words"}
              <span
                class="words"
                style:width="{sampled.width / 16}rem"
                style:height="{sampled.height / 16}rem"
              >{@html sampled.svg}</span>
            {:else if sampled.tag === "wave"}
              <span class="wave">
                {#each sampled.peaks as peak, index (index)}
                  <i class="bar" style:height="{Math.max(peak, FLOOR) * 100}%"></i>
                {/each}
              </span>
            {:else if sampled.tag === "initials"}
              <b class="emblem">{sampled.text}</b>
            {/if}
          </i>
          <span class="base">
            <span class="called">{asset.slug}</span>
            <Mark state={mark(asset.slug)} />
          </span>
        </button>
      {/each}
    </div>
  </div>
</Sheet>

<style>
  .adding {
    flex: 1;
    min-height: 0;
    display: flex;
    flex-direction: column;
  }

  .making {
    display: flex;
    height: 3.5625rem;
    margin-top: 0.5rem;
    background: var(--control-field);
    box-shadow: inset 0 0 0 1px var(--boundary-strong);
  }

  .prompting {
    flex: 1;
    min-width: 0;
    box-sizing: border-box;
    padding: 0.625rem 0.75rem;
    border: 0;
    outline: 0;
    resize: none;
    background: none;
    color: var(--text-strong);
    caret-color: var(--control-field-caret);
    font: inherit;
    font-size: var(--size-type-sm);
    line-height: 1.35;
  }

  .prompting::placeholder {
    color: var(--text-strong);
  }

  .go {
    flex: none;
    width: 4.75rem;
    background: var(--signal-primary);
    color: var(--signal-primary-on);
    font-size: var(--size-type-xs);
    font-weight: 600;
  }

  .recipe {
    display: flex;
    flex-wrap: wrap;
    gap: 0 0.875rem;
    min-height: 1.75rem;
    align-items: center;
  }

  .setting {
    font-family: var(--font-family-code), ui-monospace, monospace;
    font-size: var(--size-type-2xs);
    color: var(--text-light);
  }

  .reference {
    margin-left: auto;
    color: var(--signal-primary-ink);
  }

  .asking {
    color: var(--signal-caution-ink);
  }

  .refusing {
    margin: 0.25rem 0 0;
    font-family: var(--font-family-code), ui-monospace, monospace;
    font-size: var(--size-type-2xs);
    color: var(--signal-caution-ink);
  }

  .telling {
    color: var(--text-light);
  }

  .kinds {
    margin: 0.5rem -0.75rem 0.5rem;
  }

  .shelves {
    flex: 1;
    min-height: 0;
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    grid-auto-rows: 8rem;
    gap: 0.375rem;
    overflow-y: auto;
    scrollbar-width: none;
  }

  .shelves::-webkit-scrollbar {
    display: none;
  }

  .tile {
    min-width: 0;
    display: flex;
    flex-direction: column;
    text-align: left;
    font-size: var(--size-type-xs);
    color: var(--text-ink);
  }

  .bring {
    align-items: center;
    justify-content: center;
    gap: 0.5rem;
    box-shadow: inset 0 0 0 1px var(--boundary-strong);
    color: var(--text-light);
  }

  .asset {
    background: var(--plane-sunk);
  }

  .picker {
    display: none;
  }

  .landed {
    box-shadow: inset 0 0 0 2px var(--signal-positive-ink);
  }

  .referenced {
    box-shadow: inset 0 0 0 2px var(--signal-primary-ink);
  }

  .face {
    flex: 1;
    min-height: 0;
    display: grid;
    place-items: center;
    font-style: normal;
    background-color: var(--plane-lift);
    background-size: cover;
    background-position: center;
  }

  .emblem {
    font-family: var(--font-family-code), ui-monospace, monospace;
    font-size: var(--size-type-sm);
    font-weight: 400;
    color: var(--text-header);
  }

  .ground {
    background-color: color-mix(in oklab, var(--plane-sunk) 25%, black);
  }

  .words {
    display: block;
    max-width: 90%;
    max-height: 90%;
  }

  .words :global(svg) {
    display: block;
    width: 100%;
    height: 100%;
  }

  .wave {
    width: 60%;
    height: 40%;
    display: flex;
    align-items: center;
    gap: 0.125rem;
  }

  .bar {
    flex: 1 1 0;
    background: var(--text-header);
  }

  .base {
    flex: none;
    height: 2.5rem;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.25rem;
    padding: 0 0.75rem 0 1rem;
  }

  .called {
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
</style>
