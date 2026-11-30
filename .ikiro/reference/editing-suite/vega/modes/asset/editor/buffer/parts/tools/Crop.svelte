<script>
  import { kind } from "../../kit/rails.js";
  import Box from "./Box.svelte";

  const { session } = $props();

  const PICTURES = ["clip", "graph", "made"];

  const clip = $derived(session.selected);
  const wanted = $derived(
    session.box !== null && session.tool === "crop" && PICTURES.includes(kind(clip, session.world)),
  );

  const picture = $derived.by(() => {
    const frame = session.frame;
    const scale = session.box.width / frame.width;
    const pose = clip.placed.pose;
    const take = clip.take;
    const fit = take ? Math.min(frame.width / take.width, frame.height / take.height) : 1;
    const width = (take ? take.width : frame.width) * fit * scale * pose.scale;
    const height = (take ? take.height : frame.height) * fit * scale * pose.scale;
    return {
      x: pose.x * session.box.width - width / 2,
      y: pose.y * session.box.height - height / 2,
      width,
      height,
    };
  });

  const rect = $derived({
    x: clip.placed.crop.x * picture.width,
    y: clip.placed.crop.y * picture.height,
    width: clip.placed.crop.width * picture.width,
    height: clip.placed.crop.height * picture.height,
  });

  const argument = (next) => {
    const fraction = (value) => Number(Math.min(Math.max(value, 0), 1).toFixed(4));
    const x = fraction(next.x / picture.width);
    const y = fraction(next.y / picture.height);
    return {
      x,
      y,
      width: Math.min(fraction(next.width / picture.width), Number((1 - x).toFixed(4))),
      height: Math.min(fraction(next.height / picture.height), Number((1 - y).toFixed(4))),
    };
  };
</script>

{#if wanted}
  <div
    class="picture"
    style:left="{picture.x / 16}rem"
    style:top="{picture.y / 16}rem"
    style:width="{picture.width / 16}rem"
    style:height="{picture.height / 16}rem"
    style:transform="rotate({clip.placed.pose.turn}deg)"
  >
    <Box
      {rect}
      form="crop"
      spin={clip.placed.pose.turn}
      ondraft={(next) => session.draft("crop", argument(next))}
      onrun={(next) => session.run("crop", argument(next))}
    />
  </div>
{/if}

<style>
  .picture {
    position: absolute;
    z-index: 50;
    pointer-events: none;
  }
</style>
