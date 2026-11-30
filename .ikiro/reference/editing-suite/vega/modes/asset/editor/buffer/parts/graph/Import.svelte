<script>
  let { session } = $props();

  let input;

  export function pick() {
    input.click();
  }

  export async function read(file) {
    if (file === undefined) return;
    const text = await file.text();
    let workflow;
    try {
      workflow = JSON.parse(text);
    } catch (error) {
      session.refuse("import", `${file.name} is not JSON: ${error.message}`);
      return;
    }
    if (workflow === null || typeof workflow !== "object") {
      session.refuse("import", `${file.name} is JSON, but not a ComfyUI workflow or prompt`);
      return;
    }
    session.run("import", { name: file.name, workflow });
  }

  const chosen = (event) => {
    const [file] = event.currentTarget.files;
    event.currentTarget.value = "";
    return read(file);
  };
</script>

<input
  bind:this={input}
  class="import-file"
  type="file"
  accept=".json,application/json"
  aria-label="a ComfyUI workflow or prompt"
  tabindex="-1"
  onchange={chosen}
/>

<style>
  .import-file {
    position: absolute;
    width: 0;
    height: 0;
    opacity: 0;
    pointer-events: none;
  }
</style>
