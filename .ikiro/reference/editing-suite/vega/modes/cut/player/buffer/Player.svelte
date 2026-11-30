<script>
  import { untrack } from "svelte";
  import Theme from "./kit/Theme.svelte";
  import Key from "./kit/Key.svelte";
  import RailKey from "./kit/RailKey.svelte";
  import Rail from "./kit/Rail.svelte";
  import Echo from "./kit/Echo.svelte";
  import Mark from "./kit/Mark.svelte";
  import { desk } from "./kit/layout.js";
  import * as timecode from "./kit/timecode.js";
  import * as pointer from "./kit/pointer.js";
  import * as media from "./kit/media.js";
  import * as fold from "../../../../domain/vega/fold.js";

  const { terminal, buffer } = $props();

  let width = $state(0);
  let data = $state.raw(untrack(() => buffer.data));
  let chapters = $state.raw(null);
  let playable = $state.raw({});
  let literals = $state.raw(null);
  let take = $state.raw(null);
  let fault = $state(null);
  let echo = $state({ command: null, argument: null, refused: null });
  let video = $state(null);
  let track = $state(null);
  let seconds = $state(0);
  let duration = $state(0);
  let playing = $state(false);
  let scrubbing = $state(false);

  const label = $derived(desk(width));
  const last = $derived(chapters ? chapters.length - 1 : 0);
  const upto = $derived(chapters ? Math.min(data.upto ?? last, last) : 0);
  const here = $derived(playable[upto] ?? null);
  const cut = $derived(
    literals && Object.hasOwn(literals, data.cut) ? literals[data.cut] : null,
  );
  const subject = $derived(cut ? literals[cut.trait.SEQUENCED.subject] : null);
  const rate = $derived(
    subject && subject.traits.includes("FRAMED") ? subject.trait.FRAMED.rate : 30,
  );
  const ends = $derived.by(() => {
    if (!cut || !subject.traits.includes("FRAMED")) return null;
    const world = fold.fold(literals, { cut: cut.slug, upto });
    const seen = fold
      .timed(world, subject.slug)
      .filter((one) => one.live && fold.lane(fold.placed(world[one.use]).track) !== "sound")
      .map((one) => one.at + one.duration);
    return seen.length ? Math.max(...seen) : null;
  });
  const length = $derived(ends === null ? duration : Math.min(ends / rate, duration));
  const sections = $derived(
    cut
      ? Object.fromEntries(
          cut.trait.SEQUENCED.sections.flatMap((section) =>
            section.decisions.map((slug) => [slug, section.name]),
          ),
        )
      : {},
  );
  const importing = () =>
    buffer.mode.daemon.modes.find((mode) => mode.type === "asset" && mode.slug === "import");
  const named = (literal) =>
    literal.traits.includes("LABELED") ? literal.trait.LABELED.name : literal.slug;
  const answered = (reply) => {
    if (reply.refused) throw new Error(reply.refused);
    return reply.answer;
  };
  const clock = (count) => timecode.short(Math.round(count * rate), rate);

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

  const chapter = (count) => {
    if (count < 0 || count > last) return;
    echo = { command: "upto", argument: String(count), refused: null };
    retain({ upto: count, playhead: undefined });
  };

  const toggle = () => {
    echo = { command: playing ? "pause" : "play", argument: null, refused: null };
    if (playing) video.pause();
    else video.play();
  };

  const settle = () => retain({ playhead: Math.round(seconds * rate) });

  const seek = (across) => {
    seconds = Math.min(Math.max(across / track.clientWidth, 0), 1) * length;
    video.currentTime = seconds;
  };

  const advance = () => {
    if (scrubbing) return;
    seconds = video.currentTime;
    if (video.currentTime < length) return;
    video.pause();
    video.currentTime = seconds = length;
  };

  const loaded = () => {
    duration = video.duration;
    if (data.playhead) video.currentTime = seconds = data.playhead / rate;
  };

  async function wire() {
    const reply = answered(await buffer.mode.call.chapters({ cut: data.cut }));
    const all = await Promise.all(
      reply.map(async (one) =>
        answered(await buffer.mode.call.playable({ cut: data.cut, upto: one.upto })),
      ),
    );
    chapters = reply;
    playable = Object.fromEntries(all.map((one, index) => [reply[index].upto, one]));
  }

  $effect(() => buffer.$data.subscribe((next) => (data = next)));

  $effect(() => {
    if (!data.cut) return;
    let live = true;
    buffer.mode.daemon.entities.literal
      .find({})
      .then((all) => {
        if (!live) return;
        literals = Object.fromEntries(all.map((literal) => [literal.slug, literal]));
        if (!Object.hasOwn(literals, data.cut)) throw new Error(`no cut named "${data.cut}"`);
      })
      .catch((error) => (fault = `cut · ${error.message}`));
    wire().catch((error) => (fault = `chapters · ${error.message}`));
    return () => (live = false);
  });

  $effect(() => {
    take = null;
    seconds = 0;
    duration = 0;
    playing = false;
    if (!here || !here.file) return;
    let live = true;
    terminal.client.runtime.entities.file
      .findOne({ path: here.file })
      .then(
        (file) =>
          live &&
          (take = {
            src: media.address(importing(), terminal.client.runtime, file.id),
            still: file.mime.startsWith("image/"),
          }),
      )
      .catch((error) => (fault = `take · ${error.message}`));
    return () => (live = false);
  });
</script>

{#snippet chaptered()}
  <ol class="ply-chapters" aria-label="chapters">
    {#each chapters as one (one.upto)}
      <li class="ply-chapter" class:current={one.upto === upto} class:silent={one.off}>
        <button class="ply-chapter-main" type="button" onclick={() => chapter(one.upto)}>
          <span class="code ply-ordinal">{String(one.upto).padStart(2, "0")}</span>
          <span class="ply-chapter-text">
            <span class="ply-chapter-name">{one.name}</span>
            <span class="code ply-chapter-meta">
              {one.upto === 0
                ? "the base"
                : `${sections[one.slug]}${one.off ? " · held off" : ""}`}
            </span>
          </span>
          {#if playable[one.upto]}<Mark state={playable[one.upto].mark} />{/if}
        </button>
      </li>
    {/each}
  </ol>
{/snippet}

<div class="vega" bind:clientWidth={width}>
  <Theme />

  <header class="ply-head" class:desk={label}>
    <h1 class="heading ply-title">{cut ? named(cut) : (data.cut ?? "player")}</h1>
    <span class="ply-spacer"></span>
    {#if chapters}<span class="code ply-upto">upto {upto} of {last}</span>{/if}
  </header>

  {#if fault}
    <p class="ply-nothing ply-fault">{fault}</p>
  {:else if !data.cut}
    <p class="ply-nothing">nothing to play: no cut is open</p>
  {:else if !chapters || !cut}
    <div class="ply-skeleton" aria-busy="true">
      <span class="ply-bone"></span>
      <span class="ply-bone small"></span>
    </div>
  {:else}
    <div class="ply-body" class:desk={label}>
      <section class="ply-stage" aria-label="the take">
        <div class="ply-frame" class:stale={here.mark === "stale"}>
          {#if !here.file}
            <span class="code ply-missing">
              not rendered: {here.asset} at upto {upto} · render ▸
            </span>
          {:else if !take}
            <span class="code ply-missing">fetching the take</span>
          {:else if take.still}
            <img class="ply-take" src={take.src} alt={here.asset} />
          {:else}
            <video
              class="ply-take"
              src={take.src}
              bind:this={video}
              playsinline
              preload="metadata"
              onloadedmetadata={loaded}
              ontimeupdate={advance}
              onplay={() => (playing = true)}
              onpause={() => ((playing = false), settle())}
              onended={() => (playing = false)}
            ><track kind="captions" /></video>
          {/if}
        </div>
        {#if here.mark === "stale"}
          <p class="code ply-said">
            stale: this take is of an older recipe of {here.asset} at upto {upto} · render ▸
          </p>
        {/if}

        <div class="ply-transport">
          <Key
            icon={playing ? "pause" : "play"}
            label={playing ? "pause" : "play"}
            disabled={!take || take.still}
            onpress={toggle}
          />
          <div
            class="ply-track"
            role="slider"
            tabindex="0"
            aria-label="position"
            aria-valuemin="0"
            aria-valuemax={length}
            aria-valuenow={seconds}
            bind:this={track}
            use:pointer.drag={{
              start: (at) => ((scrubbing = Boolean(video)), video && seek(at.x)),
              move: (at) => video && seek(at.x),
              end: () => ((scrubbing = false), video && settle()),
            }}
          >
            <span class="ply-bar"></span>
            <span
              class="ply-head-mark"
              style:left={`${length ? (seconds / length) * 100 : 0}%`}
            ></span>
          </div>
          <span class="code ply-clock">
            <span class="ply-now">{clock(seconds)}</span> / {clock(length)}
          </span>
        </div>

        <nav class="ply-marks" aria-label="chapter bar">
          <span class="ply-marks-rule"></span>
          {#each chapters as one (one.upto)}
            <button
              class="ply-mark"
              class:current={one.upto === upto}
              class:silent={one.off}
              data-mark={playable[one.upto].mark}
              type="button"
              aria-label={`chapter ${one.upto} ${one.name}`}
              style:left={`${last ? (one.upto / last) * 100 : 0}%`}
              onclick={() => chapter(one.upto)}><span class="ply-tick"></span></button
            >
          {/each}
        </nav>
      </section>

      {#if label}
        <aside class="ply-side" data-zone="2" aria-label="chapters">{@render chaptered()}</aside>
      {:else}
        <div class="ply-list">{@render chaptered()}</div>
      {/if}
    </div>

    <footer class="ply-foot" data-zone="2" class:desk={label}>
      <Echo command={echo.command} argument={echo.argument} refused={echo.refused} desk={label} />
      {#if !label}
        <Rail label="player">
          <RailKey
            icon="undo"
            word="earlier"
            disabled={upto === 0}
            onpress={() => chapter(upto - 1)}
          />
          <RailKey
            icon={playing ? "pause" : "play"}
            word={playing ? "pause" : "play"}
            lit={playing}
            disabled={!take || take.still}
            onpress={toggle}
          />
          <RailKey
            icon="redo"
            word="later"
            disabled={upto === last}
            onpress={() => chapter(upto + 1)}
          />
        </Rail>
      {/if}
    </footer>
  {/if}
</div>

<style>
  .ply-head {
    flex: none;
    height: 3rem;
    display: flex;
    align-items: center;
    padding: 0 0.875rem;
  }

  .ply-head.desk {
    height: 2.75rem;
    padding: 0 1rem;
  }

  .ply-title {
    margin: 0;
    font-size: 0.9375rem;
  }

  .ply-spacer {
    flex: 1 1 0;
  }

  .ply-upto {
    font-size: var(--size-type-2xs);
    color: var(--signal-primary-ink);
  }

  .ply-skeleton {
    flex: 1 1 0;
    padding: 0.75rem;
    display: flex;
    flex-direction: column;
    gap: 0.75rem;
  }

  .ply-bone {
    flex: 1 1 0;
    background: var(--plane-sunk);
  }

  .ply-bone.small {
    flex: none;
    height: 3rem;
  }

  .ply-nothing {
    margin: 0;
    padding: 1rem 0.875rem;
    color: var(--text-muted);
    font-size: 0.875rem;
  }

  .ply-fault {
    color: var(--signal-caution-ink);
  }

  .ply-body {
    flex: 1 1 0;
    min-height: 0;
    display: flex;
    flex-direction: column;
  }

  .ply-body.desk {
    flex-direction: row;
  }

  .ply-stage {
    flex: 1 1 0;
    min-height: 0;
    min-width: 0;
    display: flex;
    flex-direction: column;
    padding: 0 0.75rem;
  }

  .ply-frame {
    flex: 1 1 0;
    min-height: 8rem;
    display: grid;
    place-items: center;
    overflow: hidden;
    background: var(--plane-sunk);
    box-shadow: inset 0 0 0 1px var(--boundary);
  }

  .ply-frame.stale {
    opacity: 0.5;
  }

  .ply-take {
    width: 100%;
    height: 100%;
    object-fit: contain;
  }

  .ply-missing {
    padding: 0 1rem;
    text-align: center;
    font-size: var(--size-type-2xs);
    color: var(--text-muted);
  }

  .ply-said {
    margin: 0;
    padding: 0.375rem 0;
    font-size: var(--size-type-2xs);
    color: var(--signal-caution-ink);
  }

  .ply-transport {
    flex: none;
    height: 2.75rem;
    display: flex;
    align-items: center;
    gap: 0.5rem;
  }

  .ply-track {
    position: relative;
    flex: 1 1 0;
    height: 2.75rem;
    cursor: ew-resize;
  }

  .ply-bar {
    position: absolute;
    left: 0;
    right: 0;
    top: 50%;
    height: 2px;
    background: var(--boundary-strong);
  }

  .ply-head-mark {
    position: absolute;
    top: 0.5rem;
    bottom: 0.5rem;
    width: 2px;
    margin-left: -1px;
    background: var(--signal-primary-ink);
    box-shadow: 0 0 0.375rem var(--signal-primary);
  }

  .ply-clock {
    flex: none;
    font-size: var(--size-type-2xs);
    color: var(--text-muted);
  }

  .ply-now {
    color: var(--text-strong);
  }

  .ply-marks {
    position: relative;
    flex: none;
    height: 2rem;
    margin: 0 0.75rem 0.25rem;
  }

  .ply-marks-rule {
    position: absolute;
    left: 0;
    right: 0;
    top: 50%;
    height: 1px;
    background: var(--boundary);
  }

  .ply-mark {
    position: absolute;
    top: 0;
    width: 2rem;
    height: 2rem;
    margin-left: -1rem;
    display: grid;
    place-items: center;
  }

  .ply-tick {
    width: 0.625rem;
    height: 0.625rem;
    box-shadow: inset 0 0 0 1px var(--boundary-strong);
    background: var(--plane);
  }

  .ply-mark[data-mark="kept"] .ply-tick {
    background: var(--signal-positive);
    box-shadow: none;
  }

  .ply-mark[data-mark="stale"] .ply-tick {
    background: var(--signal-caution);
    box-shadow: none;
  }

  .ply-mark.current .ply-tick {
    box-shadow: 0 0 0 2px var(--signal-primary-ink);
  }

  .ply-mark.silent {
    opacity: 0.45;
  }

  .ply-list {
    flex: none;
    max-height: 40%;
    overflow-y: auto;
  }

  .ply-side {
    flex: none;
    width: 20rem;
    overflow-y: auto;
    background: var(--plane);
    box-shadow: inset 1px 0 0 var(--boundary);
  }

  .ply-chapters {
    margin: 0;
    padding: 0;
    list-style: none;
  }

  .ply-chapter.current {
    background: var(--control-selected);
    box-shadow: inset 2px 0 0 var(--signal-primary-ink);
  }

  .ply-chapter.silent .ply-chapter-name {
    text-decoration: line-through;
    color: var(--text-muted);
  }

  .ply-chapter-main {
    width: 100%;
    min-height: 2.75rem;
    display: flex;
    align-items: center;
    gap: 0.625rem;
    padding: 0 0.875rem;
    text-align: left;
  }

  .ply-ordinal {
    flex: none;
    font-size: var(--size-type-2xs);
    color: var(--text-muted);
  }

  .ply-chapter-text {
    flex: 1 1 0;
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: 0.125rem;
  }

  .ply-chapter-name {
    font-size: 0.875rem;
    color: var(--text-strong);
  }

  .ply-chapter-meta {
    font-size: var(--size-type-2xs);
    color: var(--text-light);
  }

  .ply-foot {
    flex: none;
    padding-bottom: 0.625rem;
    background: var(--plane);
  }

  .ply-foot.desk {
    padding-bottom: 0;
  }
</style>
