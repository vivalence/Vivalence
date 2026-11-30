<script>
  import { keyed } from "../../../../../../domain/vega/fold.js";
  import * as glyphs from "../../../../../../domain/vega/glyphs.js";
  import { parametric } from "../../kit/monitor.svelte.js";
  import { kind } from "../../kit/rails.js";
  import Before from "./Before.svelte";
  import Box from "./Box.svelte";

  const { session } = $props();

  const POSING = ["text", "size", "opacity", "pose"];
  const BOXED = ["text", "sticker"];
  const MARGIN = { across: 0.115, down: 0.01 };

  let holding = $state(false);

  const clip = $derived(session.selected);
  const tag = $derived(kind(clip, session.world));
  const wanted = $derived(
    session.box !== null && POSING.includes(session.tool) && BOXED.includes(tag),
  );
  const params = $derived(tag === "text" ? parametric(session, clip.ref).params : null);
  const guided = $derived(wanted && tag === "text" && session.tool === "text");

  const posed = $derived.by(() => {
    const stored = session.world[clip.slug].trait.PLACED.pose;
    const pose =
      tag === "text" && stored === undefined
        ? { ...clip.placed.pose, ...glyphs.STYLES[params.style].pose }
        : clip.placed.pose;
    const inside = session.playhead - clip.at;
    return {
      ...pose,
      x: keyed(clip.placed.keys, "pose.x", inside, pose.x),
      y: keyed(clip.placed.keys, "pose.y", inside, pose.y),
      scale: keyed(clip.placed.keys, "pose.scale", inside, pose.scale),
      turn: keyed(clip.placed.keys, "pose.turn", inside, pose.turn),
    };
  });

  const rect = $derived.by(() => {
    const frame = session.frame;
    const scale = session.box.width / frame.width;
    const laid = tag === "text" ? glyphs.laid(params, frame) : null;
    const size = laid
      ? {
        width: laid.width + 2 * MARGIN.across * frame.width,
        height: laid.height + 2 * MARGIN.down * frame.width,
      }
      : null;
    const take = clip.take;
    const fit = take ? Math.min(frame.width / take.width, frame.height / take.height) : 1;
    const width =
      (size ? size.width : (take ? take.width : frame.width) * fit) * scale * posed.scale;
    const height =
      (size ? size.height : (take ? take.height : frame.height) * fit) * scale * posed.scale;
    return {
      x: posed.x * session.box.width - width / 2,
      y: posed.y * session.box.height - height / 2,
      width,
      height,
    };
  });

  const argument = (next) => ({
    x: Number(((next.x + next.width / 2) / session.box.width).toFixed(4)),
    y: Number(((next.y + next.height / 2) / session.box.height).toFixed(4)),
    scale: Number((posed.scale * (next.width / rect.width)).toFixed(4)),
    turn: Number(next.turn.toFixed(1)),
  });
</script>

<Before {session} />

{#if wanted}
  <div class="posing">
    {#if guided}
      <i class="safe upper" aria-hidden="true"><b>safe</b></i>
      <i class="safe lower" aria-hidden="true"></i>
      <i class="centre" class:holding aria-hidden="true"></i>
    {/if}
    <Box
      {rect}
      turn={posed.turn}
      bind:holding
      ondraft={(next) => session.draft("pose", argument(next))}
      onrun={(next) => session.run("pose", argument(next))}
    />
  </div>
{/if}

<style>
  .posing {
    position: absolute;
    inset: 0;
    z-index: 50;
    pointer-events: none;
  }

  .safe {
    position: absolute;
    left: 0;
    right: 0;
    height: 0;
    border-top: 1px dashed var(--boundary-strong);
  }

  .safe.upper {
    top: 12%;
  }

  .safe.lower {
    bottom: 18%;
  }

  .safe b {
    position: absolute;
    right: 0.5rem;
    top: 0.25rem;
    font-family: var(--font-family-code), ui-monospace, monospace;
    font-size: var(--size-type-2xs);
    font-style: normal;
    font-weight: 400;
    color: var(--text-light);
  }

  .centre {
    position: absolute;
    top: 0;
    bottom: 0;
    left: 50%;
    width: 1px;
    background: var(--signal-primary-ink);
    opacity: 0.5;
  }

  .centre.holding {
    opacity: 1;
  }
</style>
