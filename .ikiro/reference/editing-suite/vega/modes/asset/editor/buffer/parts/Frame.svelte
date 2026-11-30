<script>
  import Key from "../kit/Key.svelte";
  import Dialing from "./tools/Dialing.svelte";

  const { session } = $props();

  const SHAPES = [
    ["9:16", 9, 16],
    ["1:1", 1, 1],
    ["4:5", 4, 5],
    ["16:9", 16, 9],
  ];
  const NUMBERS = [
    { name: "width", min: 240, max: 4320, step: 2 },
    { name: "height", min: 240, max: 4320, step: 2 },
    { name: "rate", min: 12, max: 120, step: 1 },
  ];
  const SIDE = { min: 240, max: 4320 };

  let open = $state(null);
  let origin = null;

  const desk = $derived(session.layout === "desk");
  const frame = $derived(session.frame);
  const dialed = $derived(NUMBERS.find((one) => one.name === open));

  const even = (side) => Math.min(Math.max(Math.round(side / 2) * 2, SIDE.min), SIDE.max);

  const shaped = (across, down) => {
    const unit = Math.min(frame.width, frame.height) / Math.min(across, down);
    return { width: even(across * unit), height: even(down * unit), rate: frame.rate };
  };
</script>

<div class="framing" class:desk aria-label="frame">
  {#if dialed}
    <div class="turning">
      <Dialing
        label={dialed.name}
        min={dialed.min}
        max={dialed.max}
        step={dialed.step}
        value={frame[dialed.name]}
        {desk}
        onback={() => (open = null)}
        ondraft={(next) => {
          origin = origin ?? { ...frame };
          session.draft("frame", { ...origin, [dialed.name]: next });
        }}
        onrun={(next) => {
          const start = origin;
          origin = null;
          session.draft("frame", start);
          return session.run("frame", { ...start, [dialed.name]: next });
        }}
      />
    </div>
  {:else}
    <div class="shapes">
      {#if !desk}
        <Key icon="back" label="back to the rail" onpress={() => session.pick(null)} />
      {/if}
      {#each SHAPES as [name, across, down] (name)}
        <Key
          text={name}
          label="{name} frame"
          lit={frame.width * down === frame.height * across}
          onpress={() => session.run("frame", shaped(across, down))}
        />
      {/each}
      <Key
        text="swap"
        label="swap width and height"
        onpress={() =>
          session.run("frame", { width: frame.height, height: frame.width, rate: frame.rate })}
      />
    </div>
    <div class="numbers">
      {#each NUMBERS as one (one.name)}
        <button
          type="button"
          class="number"
          aria-label="{one.name} {frame[one.name]}"
          onclick={() => (open = one.name)}
        >
          <b>{frame[one.name]}</b>
          <span>{one.name}</span>
        </button>
      {/each}
    </div>
  {/if}
</div>

<style>
  .framing {
    height: 7.5rem;
    display: flex;
    flex-direction: column;
    justify-content: center;
    padding-bottom: 0.625rem;
  }

  .shapes {
    height: 2.75rem;
    display: flex;
    align-items: center;
  }

  .numbers {
    display: flex;
    justify-content: center;
    gap: 0.375rem;
    margin-top: 0.5rem;
    padding: 0 0.75rem;
  }

  .number {
    flex: 1;
    max-width: 7rem;
    height: 3.5rem;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 0.125rem;
    background: var(--plane-lift);
    color: var(--text-light);
  }

  .number b {
    font-family: var(--font-family-code), ui-monospace, monospace;
    font-variant-numeric: tabular-nums;
    font-weight: 400;
    font-size: var(--size-type-sm);
    color: var(--text-header);
  }

  .number span {
    font-size: var(--size-type-2xs);
  }

  .turning {
    display: flex;
    align-items: center;
  }

  .desk {
    width: 20rem;
    box-sizing: border-box;
    padding-bottom: 0;
  }

  .desk .shapes {
    padding: 0 0.25rem;
  }

  .desk .numbers {
    padding: 0 0.75rem;
  }
</style>
