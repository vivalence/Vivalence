<script>
  import Icon from "../kit/Icon.svelte";
  import * as pointer from "../kit/pointer.js";
  import Clip from "./timeline/Clip.svelte";
  import Ruler from "./timeline/Ruler.svelte";
  import * as gesture from "./timeline/gesture.js";
  import { folded, lanes, MEASURES } from "./timeline/lanes.js";
  import * as scale from "./timeline/scale.js";

  let { session } = $props();
  let width = $state(0);
  let scroller = $state(null);
  let grab = $state.raw(null);

  const desk = $derived(session.layout === "desk");
  const fold = $derived(desk ? null : folded(session.clips, session.tool, session.selected));
  const laid = $derived(fold === null ? lanes(session.clips, session.layout) : fold.lanes);
  const shown = $derived(
    session.clips
      .filter((clip) => fold === null || fold.slugs.includes(clip.slug))
      .filter((clip) => clip.live || !clip.placed.active)
      .filter((clip) =>
        clip.joins === null ||
        clip.joins.every((name) => session.clips.some((one) => one.name === name && one.live))
      ),
  );
  const room = $derived(width - MEASURES[session.layout].names);
  const anchor = $derived(
    desk ? scale.pixels(session, session.playhead) : Math.round(room / 2) - 1,
  );
  const offset = $derived(desk ? 0 : anchor - scale.pixels(session, session.playhead));
  const seconds = $derived(
    Math.max(session.length / session.frame.rate, room / scale.pace(session)),
  );
  const strip = $derived(scale.pixels(session, session.length) + 440);
  const bottom = $derived(laid.at(-1).top + laid.at(-1).height);
  const pictures = $derived(laid.find((lane) => lane.track === "V1"));
  const last = $derived(
    Math.max(
      0,
      ...shown
        .filter((clip) => clip.track === "V1" && clip.joins === null && clip.live)
        .map((clip) => clip.at + clip.duration),
    ),
  );

  const stems = $derived(
    (fold === null ? shown : [])
      .filter((clip) =>
        clip.live && clip.placed.from !== undefined && clip.placed.from.edge === "start"
      )
      .map((clip) => ({
        clip,
        ridden: shown.find((other) => other.name === clip.placed.from.use),
      }))
      .filter(({ ridden }) => ridden !== undefined)
      .map(({ clip, ridden }) => {
        const rider = laid.find((lane) => lane.track === clip.track);
        const under = laid.find((lane) => lane.track === ridden.track);
        const above = rider.top < under.top;
        return {
          slug: clip.slug,
          left: scale.pixels(session, clip.at),
          top: above ? rider.top + rider.height : under.top + under.height,
          height: Math.max(
            0,
            above
              ? under.top - rider.top - rider.height
              : rider.top - under.top - under.height,
          ),
        };
      }),
  );

  const seated = (clip) =>
    laid.find((one) =>
      one.track ===
        (clip.kind === "xf"
          ? session.clips.find((joined) => joined.name === clip.joins.at(-1)).track
          : clip.track)
    );

  $effect(() => {
    if (!desk || !session.playing || scroller === null) return;
    const margin = 48;
    const seen = scroller.clientWidth;
    if (anchor >= scroller.scrollLeft && anchor <= scroller.scrollLeft + seen - margin) return;
    scroller.scrollLeft = Math.max(0, anchor - margin);
  });

  const across = (at) => at.x - (desk ? -scroller.scrollLeft : offset);

  const down = (at) => at.y + scroller.scrollTop;

  const lane = (y) => laid.find((one) => y >= one.top && y < one.top + one.height);

  const drafted = () => {
    const delta = scale.frames(session, grab.dx - grab.lifted);
    if (grab.mode === "start" || grab.mode === "end") {
      const trimmed = gesture.trimmed(session.frame.rate, grab.clip, delta, grab.mode);
      return [[
        "trim",
        { start: trimmed.span.start, duration: trimmed.span.duration, at: trimmed.at },
      ]];
    }
    const under = lane(grab.y);
    const steady = grab.clip.lane === "T" || grab.clip.lane === "fx";
    const track = under !== undefined && under.kind === grab.clip.lane && !steady
      ? under.track
      : grab.clip.track;
    return gesture.moved(grab.clips, grab.clip, delta, track).map((write) => ["move", write]);
  };

  const along = () => {
    const delta = scale.frames(session, grab.dx - grab.lifted);
    const from = grab.clip.placed.from === undefined ? null : grab.clip.placed.from;
    return { slug: grab.clip.slug, at: grab.clip.placed.at + delta, from, track: grab.clip.track };
  };

  const start = (at) => {
    const touched = at.event.target.closest("[data-use]");
    const target = touched === null || !touched.matches(".vega-clip-seam")
      ? touched
      : document.elementsFromPoint(at.event.clientX, at.event.clientY)
        .filter((node) => node.matches("[data-use]:not(.vega-clip-seam)"))
        .find((node) => gesture.zone(node, at.event) !== "body") ?? touched;
    const clip = target === null
      ? null
      : session.clips.find((one) => one.slug === target.dataset.use);
    const zone = clip === null || clip.kind === "xf" ? "body" : gesture.zone(target, at.event);
    const body = clip !== null && desk && clip.kind !== "xf" ? "move" : desk ? "seek" : "scrub";
    grab = {
      tapped: touched === null ? null : touched.dataset.use,
      clip: clip === null ? null : $state.snapshot(clip),
      clips: $state.snapshot(session.clips),
      add: at.event.target.closest("[data-add]") !== null,
      mode: zone !== "body" ? zone : body,
      origin: session.playhead,
      top: scroller.scrollTop,
      x: across(at),
      y: down(at),
      dx: 0,
      dy: 0,
      lifted: 0,
      moved: false,
    };
  };

  const scrubbed = () => {
    scroller.scrollTop = grab.top - grab.dy;
    const frame = grab.origin - scale.frames(session, grab.dx);
    session.seek(Math.min(Math.max(frame, 0), session.length));
  };

  const MOVES = {
    scrub: scrubbed,
    seek: () =>
      session.seek(Math.min(Math.max(scale.frames(session, grab.x + grab.dx), 0), session.length)),
    move: () => session.draft("move", along()),
    start: () => session.draft(...drafted()[0]),
    end: () => session.draft(...drafted()[0]),
  };

  const editing = () => grab.mode !== "scrub" && grab.mode !== "seek";

  const move = (at) => {
    if (grab === null) return;
    grab.dx = at.dx;
    grab.dy = at.dy;
    grab.y = down(at);
    if (!grab.moved && Math.hypot(at.dx, at.dy) > gesture.SLOP) {
      grab.moved = true;
      if (editing() && session.selection !== grab.clip.slug) session.select(grab.clip.slug);
    }
    if (grab.moved) MOVES[grab.mode]();
  };

  const tap = () => {
    if (grab.tapped !== null) {
      return session.select(session.selection === grab.tapped ? null : grab.tapped);
    }
    if (grab.add) return session.show("add");
    if (desk) {
      return session.seek(Math.min(Math.max(scale.frames(session, grab.x), 0), session.length));
    }
  };

  const undraft = () => {
    grab.dx = grab.lifted;
    MOVES[grab.mode]();
  };

  const end = async (at) => {
    if (grab === null) return;
    if (!at.cancelled && !grab.moved) tap();
    if (at.cancelled && grab.moved && editing()) undraft();
    const writes = !at.cancelled && grab.moved && editing() ? drafted() : [];
    grab = null;
    for (const [name, argument] of writes) {
      const answer = await session.run(name, argument);
      if (answer.refused !== null) return;
    }
  };

  const lift = () => {
    if (grab === null || grab.clip === null || grab.mode !== "scrub") return;
    if (grab.clip.kind === "xf") return;
    session.seek(grab.origin);
    scroller.scrollTop = grab.top;
    grab.mode = "move";
    grab.lifted = grab.dx;
    grab.moved = true;
    if (session.selection !== grab.clip.slug) session.select(grab.clip.slug);
  };

  const pinch = {
    start: () => {
      if (grab !== null && grab.moved && editing()) undraft();
      grab = null;
    },
    change: () => {},
    end: (at) => session.scale(scale.pinched(session, at.scale)),
  };
</script>

<section
  data-zone="3"
  class="vega-timeline"
  class:vega-timeline-desk={desk}
  aria-label="timeline"
  bind:clientWidth={width}
>
  {#if desk}
    {#each laid as one (one.track)}
      <span
        class="vega-timeline-name code"
        style:top="{one.top / 16}rem"
        style:height="{one.height / 16}rem"
      >{one.track}</span>
    {/each}
  {/if}
  <div
    class="vega-timeline-lanes"
    bind:this={scroller}
    use:pointer.drag={{ start, move, end }}
    use:pointer.pinch={pinch}
    use:pointer.press={{ long: lift }}
  >
    <div
      class="vega-timeline-strip"
      class:vega-timeline-gliding={grab === null && !desk}
      style:width="{Math.max(strip, room) / 16}rem"
      style:height="{bottom / 16}rem"
      style:transform="translateX({offset / 16}rem)"
    >
      <Ruler {session} {seconds} plain={fold !== null && fold.plain} />
      {#each stems as stem (stem.slug)}
        <i
          class="vega-timeline-stem"
          style:left="{stem.left / 16}rem"
          style:top="{stem.top / 16}rem"
          style:height="{stem.height / 16}rem"
        ></i>
      {/each}
      {#each shown as clip (clip.slug)}
        <Clip
          {session}
          {clip}
          lane={seated(clip)}
          folded={fold !== null}
          worked={fold !== null && fold.worked === clip.slug}
        />
      {/each}
      {#if fold === null}
        <button
          type="button"
          class="vega-timeline-add"
          data-add
          aria-label="add to the timeline"
          style:left="{(scale.pixels(session, last) + 6) / 16}rem"
          style:top="{pictures.top / 16}rem"
          style:height="{pictures.height / 16}rem"
          onclick={() => session.show("add")}
        >
          <Icon name="plus" />
        </button>
      {/if}
      {#if desk}
        <i class="vega-timeline-playhead" style:left="{anchor / 16}rem"></i>
      {/if}
    </div>
  </div>
  {#if !desk}
    <i class="vega-timeline-playhead" style:left="{anchor / 16}rem"></i>
  {/if}
</section>

<style>
  .vega-timeline {
    flex: 1 1 0;
    min-height: 0;
    height: 100%;
    position: relative;
    overflow: hidden;
    background: var(--plane);
  }

  .vega-timeline-name {
    position: absolute;
    left: 0;
    width: 3.5rem;
    display: grid;
    place-items: center;
    font-size: .625rem;
    color: var(--text-light);
  }

  .vega-timeline-lanes {
    position: absolute;
    inset: 0;
    overflow-x: clip;
    overflow-y: auto;
    scrollbar-width: none;
  }

  .vega-timeline-desk .vega-timeline-lanes {
    left: 3.5rem;
    overflow: auto;
  }

  .vega-timeline-strip {
    position: relative;
  }

  .vega-timeline-gliding {
    transition: transform .1s linear;
  }

  .vega-timeline-stem {
    position: absolute;
    width: 1px;
    background: var(--boundary-strong);
    pointer-events: none;
  }

  .vega-timeline-add {
    position: absolute;
    width: 2.75rem;
    display: grid;
    place-items: center;
    color: var(--text-light);
    box-shadow: inset 0 0 0 1px var(--boundary);
  }

  .vega-timeline-playhead {
    position: absolute;
    top: 0;
    bottom: 0;
    width: 2px;
    z-index: 4;
    background: var(--inverse);
    pointer-events: none;
  }

  .vega-timeline-desk .vega-timeline-playhead {
    height: 100%;
  }
</style>
