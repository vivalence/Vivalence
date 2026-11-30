<script>
  import { ICONS } from "./icons.js";

  const { name, size = 20 } = $props();

  const path = $derived.by(() => {
    if (!Object.hasOwn(ICONS, name)) throw new Error(`vega has no icon named ${name}`);
    return ICONS[name];
  });
</script>

<svg class="icon" viewBox="0 0 20 20" aria-hidden="true" style:width="{size / 16}rem" style:height="{size / 16}rem">
  <path d={path}></path>
</svg>

<style>
  .icon {
    flex: none;
    display: block;
    fill: none;
    stroke: currentColor;
    stroke-width: 1.5;
    stroke-linecap: round;
    stroke-linejoin: round;
  }
</style>
