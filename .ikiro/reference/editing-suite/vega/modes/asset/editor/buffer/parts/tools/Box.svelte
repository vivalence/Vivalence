<script>
  import { drag } from "../../kit/pointer.js";

  let {
    rect,
    turn = 0,
    form = "pose",
    spin = 0,
    holding = $bindable(false),
    ondraft,
    onrun,
  } = $props();

  const STEM = 27.5;
  const MINIMUM = 12;
  const CORNERS = [[-1, -1], [1, -1], [-1, 1], [1, 1]];

  let held = $state(null);

  const shown = $derived(held ?? { ...rect, turn });
  const centre = $derived({ x: shown.x + shown.width / 2, y: shown.y + shown.height / 2 });

  const rotate = (x, y, degrees) => {
    const radians = (degrees * Math.PI) / 180;
    return [
      x * Math.cos(radians) - y * Math.sin(radians),
      x * Math.sin(radians) + y * Math.cos(radians),
    ];
  };

  const bounded = (next) => ({
    ...next,
    width: Math.max(next.width, MINIMUM),
    height: Math.max(next.height, MINIMUM),
  });

  const settle = (next) => {
    held = next;
    holding = true;
    ondraft(next);
  };

  const finish = async (next, cancelled) => {
    if (!cancelled) await onrun(next);
    held = null;
    holding = false;
  };

  const body = () => {
    let start = null;
    return {
      start: () => (start = { ...rect, turn }),
      move: (at) => {
        const [dx, dy] = rotate(at.dx, at.dy, -spin);
        settle({ ...start, x: start.x + dx, y: start.y + dy });
      },
      end: (at) => {
        const [dx, dy] = rotate(at.dx, at.dy, -spin);
        finish({ ...start, x: start.x + dx, y: start.y + dy }, at.cancelled);
      },
    };
  };

  const corner = ([across, down]) => {
    let start = null;
    const next = (at) => {
      const [dx, dy] = rotate(at.dx, at.dy, -spin);
      if (form === "crop") {
        const left = across < 0 ? start.x + dx : start.x;
        const right = across < 0 ? start.x + start.width : start.x + start.width + dx;
        const top = down < 0 ? start.y + dy : start.y;
        const bottom = down < 0 ? start.y + start.height : start.y + start.height + dy;
        return bounded({
          ...start,
          x: Math.min(left, right - MINIMUM),
          y: Math.min(top, bottom - MINIMUM),
          width: Math.abs(right - left),
          height: Math.abs(bottom - top),
        });
      }
      const [startX, startY] = rotate(
        (across * start.width) / 2,
        (down * start.height) / 2,
        start.turn,
      );
      const factor = Math.hypot(startX + dx, startY + dy) / Math.hypot(startX, startY);
      const width = start.width * factor;
      const height = start.height * factor;
      return bounded({
        ...start,
        x: start.x + (start.width - width) / 2,
        y: start.y + (start.height - height) / 2,
        width,
        height,
      });
    };
    return {
      start: () => (start = { ...rect, turn }),
      move: (at) => settle(next(at)),
      end: (at) => finish(next(at), at.cancelled),
    };
  };

  const rotation = () => {
    let start = null;
    const next = (at) => {
      const [startX, startY] = rotate(0, start.height / 2 + STEM, start.turn);
      const before = Math.atan2(startY, startX);
      const after = Math.atan2(startY + at.dy, startX + at.dx);
      return { ...start, turn: start.turn + ((after - before) * 180) / Math.PI };
    };
    return {
      start: () => (start = { ...rect, turn }),
      move: (at) => settle(next(at)),
      end: (at) => finish(next(at), at.cancelled),
    };
  };
</script>

<div
  class="transform"
  style:left="{shown.x / 16}rem"
  style:top="{shown.y / 16}rem"
  style:width="{shown.width / 16}rem"
  style:height="{shown.height / 16}rem"
  style:transform="rotate({shown.turn}deg)"
>
  <div class="grip" role="presentation" use:drag={body()}></div>
  {#each CORNERS as handle (handle.join())}
    <i
      class="handle"
      class:westward={handle[0] < 0}
      class:eastward={handle[0] > 0}
      class:northward={handle[1] < 0}
      class:southward={handle[1] > 0}
      role="presentation"
      use:drag={corner(handle)}
    ></i>
  {/each}
  {#if form === "pose"}
    <i class="stem"></i>
    <i class="turner" role="presentation" use:drag={rotation()}></i>
  {/if}
</div>

<style>
  .transform {
    position: absolute;
    box-sizing: border-box;
    box-shadow: inset 0 0 0 1.5px var(--signal-primary-ink);
    pointer-events: none;
  }

  .grip {
    position: absolute;
    inset: 0;
    cursor: move;
    pointer-events: auto;
  }

  .handle {
    position: absolute;
    width: 0.5625rem;
    height: 0.5625rem;
    box-sizing: border-box;
    background: var(--plane-sunk);
    box-shadow: inset 0 0 0 1.5px var(--signal-primary-ink);
    pointer-events: auto;
    cursor: nwse-resize;
  }

  .handle::after {
    content: "";
    position: absolute;
    inset: -0.75rem;
  }

  .westward {
    left: -0.3125rem;
  }

  .eastward {
    right: -0.3125rem;
  }

  .northward {
    top: -0.3125rem;
  }

  .southward {
    bottom: -0.3125rem;
  }

  .westward.southward,
  .eastward.northward {
    cursor: nesw-resize;
  }

  .stem {
    position: absolute;
    left: 50%;
    top: 100%;
    width: 1.5px;
    height: 1.375rem;
    transform: translateX(-50%);
    background: var(--signal-primary-ink);
  }

  .turner {
    position: absolute;
    left: 50%;
    top: calc(100% + 1.375rem);
    width: 0.6875rem;
    height: 0.6875rem;
    box-sizing: border-box;
    border-radius: 50%;
    transform: translateX(-50%);
    box-shadow: inset 0 0 0 1.5px var(--signal-primary-ink);
    background: var(--plane-sunk);
    pointer-events: auto;
    cursor: grab;
  }

  .turner::after {
    content: "";
    position: absolute;
    inset: -0.75rem;
  }
</style>
