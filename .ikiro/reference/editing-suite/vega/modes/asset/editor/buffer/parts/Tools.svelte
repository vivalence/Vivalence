<script>
  import Rail from "../kit/Rail.svelte";
  import RailKey from "../kit/RailKey.svelte";
  import { COMMANDS } from "../kit/commands.js";
  import { ICONS } from "../kit/icons.js";
  import { rail } from "../kit/rails.js";

  const { session } = $props();

  const names = $derived(session.ready ? rail(session).names : []);

  const press = (name) => {
    const command = COMMANDS[name];
    if (command !== undefined && (command.dial !== undefined || command.opens !== undefined)) {
      session.pick(session.tool === name ? null : name);
      return;
    }
    session.say(`/${name}`);
  };
</script>

<div class="tools-column">
  <Rail label="tools" desk>
    {#each names as name (name)}
      {#if Object.hasOwn(ICONS, name)}
        <RailKey
          desk
          word={name}
          icon={name}
          lit={session.tool === name}
          onpress={() => press(name)}
        />
      {:else}
        <RailKey
          desk
          word={name.split(" ").at(-1)}
          number={name.split(" ")[0]}
          onpress={() => press(name)}
        />
      {/if}
    {/each}
  </Rail>
</div>

<style>
  .tools-column {
    flex: none;
    min-height: 0;
    display: flex;
  }

  .tools-column :global(.rail) {
    scroll-snap-type: y proximity;
    scrollbar-width: thin;
    scrollbar-color: var(--boundary-strong) transparent;
  }

  .tools-column :global(.railkey) {
    scroll-snap-align: start;
  }
</style>
