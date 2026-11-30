<script>
  import { tick } from "svelte";
  import Echo from "../kit/Echo.svelte";
  import Field from "../kit/Field.svelte";
  import Rail from "../kit/Rail.svelte";
  import RailKey from "../kit/RailKey.svelte";
  import Dial from "../kit/Dial.svelte";
  import { COMMANDS } from "../kit/commands.js";
  import Text from "./Text.svelte";
  import Look from "./Look.svelte";
  import Frame from "./Frame.svelte";

  const { session } = $props();
  let typed = $state("");
  let writing = $state(false);
  let field;
  let moving = null;

  export async function focus() {
    writing = true;
    await tick();
    field.focus();
  }

  const desk = $derived(session.layout === "desk");
  const valued = $derived(session.tool !== null && session.tool.startsWith("value "));
  const command = $derived(
    session.tool !== null && Object.hasOwn(COMMANDS, session.tool) ? COMMANDS[session.tool] : null,
  );

  const schema = $derived.by(() => {
    if (!valued) return null;
    const name = session.tool.slice("value ".length);
    const node = session.graphed.nodes[session.node];
    const values = session.ported[node.type] ? session.ported[node.type].values : {};
    const held = values[name] ?? {};
    return {
      name,
      value: node.values[name],
      min: held.minimum ?? 0,
      max: held.maximum ?? Math.max(1, node.values[name] * 2),
      step: held.multipleOf ?? 1,
    };
  });

  const dial = $derived.by(() => {
    if (schema) return { ...schema, unit: "", digits: 0, label: schema.name };
    if (!command || !command.dial || !session.selected) return null;
    return { ...command.dial, label: session.tool, value: command.read(session) };
  });

  const keyed = (name) => {
    if (name.startsWith("value ")) {
      const word = name.slice("value ".length);
      return { word, number: String(session.graphed.nodes[session.node].values[word]) };
    }
    const held = COMMANDS[name];
    const selected = Boolean(session.selected);
    const lit = name === "hold" ? selected && !session.selected.placed.active
      : name === "reverse" ? selected && session.selected.placed.reversed
      : name === "bypass"
        ? Boolean(session.node) && Boolean(session.graphed.nodes[session.node].bypass)
      : false;
    const onward = ["graph", "takes", "open"].includes(name);
    if (held.dial && session.selected) {
      return { word: name, number: held.echo(held.read(session), session), lit };
    }
    return { word: name, icon: held.icon, lit, onward };
  };

  const press = (name) => {
    if (name.startsWith("value ")) return session.pick(name);
    return session.run(name);
  };

  const moved = (next) => {
    moving = next;
    if (schema) return session.draft("value", { name: schema.name, value: next });
    session.draft(session.tool, next);
  };

  const released = () => {
    if (moving === null) return;
    const next = moving;
    moving = null;
    if (schema) return session.run("value", { name: schema.name, value: next });
    session.run(session.tool, next);
  };

  const releasing = (band) => {
    band.addEventListener("change", released);
    band.addEventListener("pointerup", released);
    return () => {
      band.removeEventListener("change", released);
      band.removeEventListener("pointerup", released);
    };
  };

  const said = (signal) => {
    typed = "";
    writing = false;
    session.say(signal);
  };
</script>

<footer
  data-zone="2"
  class="deck"
  class:roomy={desk}
  class:paneled={["text", "look", "frame"].includes(session.tool)}
  aria-label="commands"
>
  <div class="echo-band">
    <button
      type="button"
      class="echo-key"
      class:away={writing}
      aria-label="type a command"
      onclick={focus}
    >
      <Echo
        command={session.echo.command}
        argument={session.echo.argument}
        refused={session.echo.refused}
        {desk}
      />
    </button>
    <div class="typing" class:away={!writing} onfocusout={() => (writing = false)}>
      <Field
        label="command"
        placeholder="/speed 2"
        bind:value={typed}
        onsubmit={said}
        bind:this={field}
      />
    </div>
  </div>

  {#if !desk && session.frame}
    {#each ["text", "look", "frame"] as panel (panel)}
      <div class="tool-panel" class:away={session.tool !== panel}>
        {#if panel === "text"}
          <Text {session} />
        {:else if panel === "look"}
          <Look {session} />
        {:else}
          <Frame {session} />
        {/if}
      </div>
    {/each}
  {/if}
  {#if !desk}
    {#if dial}
      <div class="dial-band" {@attach releasing}>
        <Dial
          label={dial.label}
          min={dial.min}
          max={dial.max}
          step={dial.step}
          value={dial.value}
          unit={dial.unit}
          digits={dial.digits}
          onback={() => session.pick(null)}
          oninput={moved}
        />
      </div>
    {:else if !["text", "look", "frame"].includes(session.tool)}
      <Rail label="tools">
        {#each session.rail.names as name (name)}
          <RailKey {...keyed(name)} onpress={() => press(name)} />
        {/each}
      </Rail>
    {/if}
  {/if}
</footer>

<style>
  .deck {
    flex: none;
    display: flex;
    flex-direction: column;
    padding-bottom: 0.625rem;
    background: var(--plane);
  }

  .deck.roomy,
  .deck.paneled {
    padding-bottom: 0;
  }

  .echo-band {
    position: relative;
    display: flex;
    flex-direction: column;
  }

  .echo-key {
    display: flex;
    min-width: 0;
    text-align: left;
  }

  .echo-key :global(.echo) {
    flex: 1 1 0;
  }

  .typing {
    display: flex;
    padding: 0 0.5rem;
  }

  .away {
    display: none;
  }

  .dial-band {
    display: flex;
    flex-direction: column;
  }
</style>
