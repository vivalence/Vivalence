<script>
  import * as looks from "../../../../../../domain/vega/looks.js";

  const { name, picture, chosen, onpress } = $props();
</script>

<button
  type="button"
  class="swatch"
  class:chosen
  aria-pressed={chosen}
  aria-label="{name} filter"
  onclick={onpress}
>
  <i
    class="sample"
    class:ground={picture === null}
    style:filter="url(#vega-look-{name})"
    style:background-image={picture === null ? undefined : `url("${picture}")`}
  ></i>
  <span class="caption">{name}</span>
</button>

<svg class="defs" width="0" height="0" aria-hidden="true" focusable="false">
  <filter id="vega-look-{name}" color-interpolation-filters="sRGB" x="0" y="0" width="1" height="1">
    <feColorMatrix type="matrix" values={looks.matrix(looks.LOOKS[name])} />
  </filter>
</svg>

<style>
  .swatch {
    flex: none;
    width: 3.75rem;
    height: 4rem;
    display: flex;
    flex-direction: column;
    background: var(--plane-sunk);
    font-size: var(--size-type-2xs);
    color: var(--text-light);
  }

  .sample {
    flex: none;
    height: 2.5rem;
    background-size: cover;
    background-position: center;
  }

  .ground {
    background-color: var(--text-light);
  }

  .caption {
    flex: 1;
    display: grid;
    place-items: center;
  }

  .chosen {
    box-shadow: inset 0 0 0 2px var(--signal-primary-ink);
    color: var(--text-header);
  }

  .defs {
    position: absolute;
  }
</style>
