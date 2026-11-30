<script>
  import { drag } from "../../kit/pointer.js";
  import * as grade from "./grade.js";

  const { session } = $props();

  const graded = $derived(session.tool === "look" && session.selected ? grade.of(session) : null);

  let before = null;

  const hold = {
    start: () => {
      const held = grade.params(session, graded);
      before = { filter: held.filter, amount: Math.round(100 * grade.amount(session, graded)) };
      session.draft("look", { filter: "none", amount: 0 });
    },
    move: () => {},
    end: () => {
      session.draft("look", before);
      session.pick("look");
      before = null;
    },
  };
</script>

{#if graded}
  <button type="button" class="before" aria-label="hold to see the picture before" use:drag={hold}>
    hold · before
  </button>
{/if}

<style>
  .before {
    position: absolute;
    right: 0;
    bottom: 0;
    z-index: 50;
    height: 2.75rem;
    padding: 0 0.75rem;
    font-size: 0.6875rem;
    color: var(--text-strong);
    user-select: none;
  }
</style>
