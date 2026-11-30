<script>
  import Mark from "../kit/Mark.svelte";
  import { monitor } from "../kit/monitor.svelte.js";

  let { session, children } = $props();
  const screen = monitor(session);
  let width = $state(0);
  let height = $state(0);

  const box = $derived.by(() => {
    const scale = Math.min(width / session.frame.width, height / session.frame.height);
    const fitted = { width: session.frame.width * scale, height: session.frame.height * scale };
    return { left: (width - fitted.width) / 2, top: (height - fitted.height) / 2, ...fitted };
  });

  $effect(() => {
    session.box = box;
  });
</script>

<main class="vega-viewer" class:vega-viewer-desk={session.layout === "desk"}>
  <div class="vega-viewer-room" bind:clientWidth={width} bind:clientHeight={height}>
    <div
      class="vega-viewer-frame"
      style:left="{box.left / 16}rem"
      style:top="{box.top / 16}rem"
      style:width="{box.width / 16}rem"
      style:height="{box.height / 16}rem"
    >
      <div class="vega-viewer-pictures">
        <svg class="vega-viewer-looks" aria-hidden="true">
          {#each screen.pool as picture, index (index)}
            {#if picture !== null && picture.filter !== null}
              <filter
                id="vega-look-{index}"
                color-interpolation-filters="sRGB"
                x="0"
                y="0"
                width="1"
                height="1"
              >
                <feColorMatrix type="matrix" values={picture.filter} />
              </filter>
            {/if}
          {/each}
        </svg>
        {#each screen.pool as picture, index (index)}
          <div
            class="vega-viewer-picture"
            hidden={picture === null}
            style:z-index={picture === null ? 0 : picture.depth + 1}
            style:opacity={picture !== null && picture.dim ? 0.5 : 1}
          >
            <div
              class="vega-viewer-posed"
              style={picture === null ? "" : picture.style}
              style:filter={picture === null || picture.filter === null
                ? null
                : `url(#vega-look-${index})`}
            >
              <video
                class="vega-viewer-media"
                use:screen.picture={index}
                hidden={picture === null || picture.kind !== "movie"}
                muted
                playsinline
                preload="auto"
              ></video>
              {#if picture !== null && picture.kind === "still"}
                <img class="vega-viewer-media" src={picture.address} alt={picture.name} />
              {:else if picture !== null && picture.kind === "text"}
                <div class="vega-viewer-glyphs">{@html picture.svg}</div>
              {:else if picture !== null && picture.kind === "absent"}
                <div class="vega-viewer-absent code">
                  <Mark state={picture.mark} text={picture.name} />
                </div>
              {/if}
            </div>
          </div>
        {/each}
      </div>
      {#each screen.voices as voice, index (index)}
        <audio use:screen.sound={index} preload="auto" hidden></audio>
      {/each}
      <button
        type="button"
        class="vega-viewer-size code"
        class:vega-viewer-lit={session.tool === "frame"}
        aria-label="frame"
        onclick={() => session.pick(session.tool === "frame" ? null : "frame")}
      >{session.frame.width} × {session.frame.height}</button>
      {#if screen.main !== null}
        <span class="vega-viewer-take">
          <Mark state={screen.main.mark} text={screen.main.name} />
        </span>
      {/if}
      {#if children}{@render children()}{/if}
    </div>
  </div>
</main>

<style>
  .vega-viewer {
    flex: 1 1 0;
    min-height: 0;
    min-width: 0;
    display: flex;
    padding: .125rem 0 .375rem;
    box-sizing: border-box;
  }

  .vega-viewer-desk {
    padding: .5rem 0;
  }

  .vega-viewer-room {
    position: relative;
    flex: 1 1 0;
    min-width: 0;
    min-height: 0;
  }

  .vega-viewer-frame {
    position: absolute;
    background: var(--plane-sunk);
    box-shadow: 0 0 0 1px var(--boundary);
  }

  .vega-viewer-pictures {
    position: absolute;
    inset: 0;
    overflow: hidden;
  }

  .vega-viewer-looks {
    position: absolute;
    width: 0;
    height: 0;
  }

  .vega-viewer-picture {
    position: absolute;
    inset: 0;
  }

  .vega-viewer-picture[hidden] {
    display: none;
  }

  .vega-viewer-posed {
    position: absolute;
  }

  .vega-viewer-media {
    display: block;
    width: 100%;
    height: 100%;
    object-fit: fill;
  }

  .vega-viewer-media[hidden] {
    display: none;
  }

  .vega-viewer-glyphs,
  .vega-viewer-glyphs :global(svg) {
    display: block;
    width: 100%;
    height: 100%;
  }

  .vega-viewer-absent {
    position: absolute;
    inset: 0;
    display: grid;
    place-items: center;
    font-size: .6875rem;
  }

  .vega-viewer-size {
    position: absolute;
    left: 0;
    top: 0;
    z-index: 100;
    height: 2rem;
    padding: 0 .5rem;
    font-size: .625rem;
    color: var(--text-light);
  }

  .vega-viewer-lit {
    color: var(--signal-primary-ink);
  }

  .vega-viewer-take {
    position: absolute;
    right: .5rem;
    top: .5rem;
    z-index: 100;
    font-size: .625rem;
  }
</style>
