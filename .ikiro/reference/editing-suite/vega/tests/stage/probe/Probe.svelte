<script>
  import { onMount } from "svelte";

  const { terminal, buffer, skin } = $props();

  let tree = $state([]);
  let pushes = $state([]);
  let data = $state(buffer.data);
  let picture = $state(null);
  let saved = $state(null);

  onMount(() => {
    const following = buffer.$data.subscribe((next) => (data = next));
    buffer.mode.connection.call("/tree", {}).then((answered) => (tree = answered.answer));
    terminal.client.runtime.entities.file
      .find({ path: "mara.png" })
      .then(([file]) => (picture = terminal.client.runtime.attached(`/file/${file.id}`)));
    const listening = buffer.mode.daemon.entities.literal.subscribe({}, (literal, event) => {
      const placed = event.entity.traits.includes("PLACED") ? ` at ${event.entity.trait.PLACED.at}` : "";
      pushes = [...pushes, `${event.op} ${event.entity.slug}${placed}`];
    });
    return () => {
      following();
      listening();
    };
  });

  const save = async () => {
    const [use] = tree.filter((entry) => entry.use);
    const [literal] = await buffer.mode.daemon.entities.literal.find({ slug: use.use });
    const at = literal.trait.PLACED.at + 6;
    await buffer.mode.daemon.call.save({ target: use.use, trait: { PLACED: { at } } });
    saved = `${use.use} to ${at}`;
    buffer.data = { ...buffer.data, selected: [use.use] };
    await terminal.client.runtime.entities.buffer.updateOne({ id: buffer.id }, { data: buffer.data });
  };
</script>

<div class="stage-probe" data-zone="2">
  <header class="stage-probe-head">
    <strong>stage probe</strong>
    <span>{skin.kind} · {buffer.mode.type}/{buffer.mode.slug}</span>
  </header>

  <section class="stage-probe-part">
    <h2>tree</h2>
    <ol class="stage-probe-tree">
      {#each tree as entry (entry.use ?? entry.asset)}
        <li style:padding-left="{entry.depth}rem" data-mark={entry.mark ?? "op"}>
          {entry.use ?? entry.asset} <em>{entry.mark ?? "op"}</em>
        </li>
      {/each}
    </ol>
  </section>

  <section class="stage-probe-part">
    <h2>write</h2>
    <button class="stage-probe-save" type="button" onclick={save} disabled={tree.length === 0}>save the first use 6 frames later</button>
    <p class="stage-probe-saved">{saved ?? "nothing saved"}</p>
    <p class="stage-probe-data">buffer {JSON.stringify(data)}</p>
  </section>

  <section class="stage-probe-part">
    <h2>pushed</h2>
    <ul class="stage-probe-pushes">
      {#each pushes as push, index (index)}
        <li>{push}</li>
      {/each}
    </ul>
  </section>

  <section class="stage-probe-part">
    <h2>file bytes</h2>
    {#if picture}
      <img class="stage-probe-picture" src={picture} alt="mara" />
    {/if}
  </section>
</div>

<style>
  .stage-probe {
    width: 100%;
    height: 100%;
    overflow: auto;
    display: flex;
    flex-direction: column;
    gap: 0.75rem;
    padding: 1rem;
    box-sizing: border-box;
    background: var(--plane);
    color: var(--text-ink);
    font-family: var(--font-family-sans-text);
  }
  .stage-probe-head {
    display: flex;
    justify-content: space-between;
    color: var(--text-strong);
  }
  .stage-probe-part h2 {
    margin: 0 0 0.25rem;
    font-size: 0.75rem;
    text-transform: uppercase;
    color: var(--text-muted);
  }
  .stage-probe-tree,
  .stage-probe-pushes {
    margin: 0;
    padding: 0;
    list-style: none;
    font-family: var(--font-family-code);
    font-size: 0.8rem;
  }
  .stage-probe-tree em {
    color: var(--text-muted);
  }
  .stage-probe-pushes li {
    color: var(--signal-positive-ink);
  }
  .stage-probe-save {
    padding: 0.5rem 0.75rem;
    border: none;
    border-radius: 0.375rem;
    background: var(--signal-primary);
    color: var(--signal-primary-on);
    font: inherit;
  }
  .stage-probe-saved,
  .stage-probe-data {
    margin: 0.25rem 0 0;
    font-family: var(--font-family-code);
    font-size: 0.75rem;
  }
  .stage-probe-picture {
    width: 6rem;
    border-radius: 0.375rem;
  }
</style>
