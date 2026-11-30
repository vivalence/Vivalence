<script>
  import { untrack } from "svelte";
  import Theme from "./kit/Theme.svelte";
  import Icon from "./kit/Icon.svelte";
  import Key from "./kit/Key.svelte";
  import RailKey from "./kit/RailKey.svelte";
  import Rail from "./kit/Rail.svelte";
  import Echo from "./kit/Echo.svelte";
  import Mark from "./kit/Mark.svelte";
  import { desk } from "./kit/layout.js";
  import * as timecode from "./kit/timecode.js";

  const { terminal, buffer } = $props();

  let width = $state(0);
  let jobs = $state(
    untrack(() => buffer.data.jobs ?? []).map((job) => ({
      key: job.path,
      name: job.path,
      path: job.path,
      asset: job.asset,
      log: [...job.log],
      state: job.asset ? "done" : "received",
    })),
  );
  let active = $state(untrack(() => buffer.data.active ?? null));
  let issued = 0;
  let echo = $state({ command: null, argument: null, refused: null });
  let over = $state(false);
  let recording = $state(null);
  let elapsed = $state(0);
  let preview = $state(null);
  let picker = $state(null);
  let queue = Promise.resolve();
  let recorder = null;
  let ticker = null;

  const slugged = (job) =>
    job.name
      .replace(/\.[^.]+$/, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "");
  const current = $derived(
    jobs.find((job) => job.key === active || job.path === active) ?? jobs.at(-1) ?? null,
  );
  const ready = $derived(jobs.filter((job) => job.state === "probed" || job.state === "received"));
  const label = $derived(desk(width));

  const editing = () =>
    buffer.mode.daemon.modes.find((mode) => mode.type === "asset" && mode.slug === "editor");
  const kindOf = (job) => job.chosen ?? job.kind;
  const sentence = (error) => {
    const body = error.context?.response?.body;
    const held = body?.error ?? body;
    return (typeof held === "string" ? held : held?.message) || error.message;
  };

  const keep = () => {
    buffer.data = {
      ...buffer.data,
      jobs: jobs
        .filter((job) => job.path)
        .map((job) => ({
          path: job.path,
          ...(job.asset && { asset: job.asset }),
          log: [...job.log],
        })),
      ...(current?.path && { active: current.path }),
    };
    terminal.client.runtime.entities.buffer
      .updateOne({ id: buffer.id }, { data: buffer.data })
      .catch(
        (error) =>
          (echo = {
            command: null,
            argument: null,
            refused: `the buffer would not keep: ${error.message}`,
          }),
      );
  };

  const bytes = (count) =>
    count < 1048576
      ? `${Math.max(1, Math.round(count / 1024))} kB`
      : `${(count / 1048576).toFixed(1)} MB`;

  const meta = (job) =>
    [
      job.kind,
      job.seconds !== undefined && timecode.short(Math.round(job.seconds * 30), 30),
      job.width && `${job.width}×${job.height}`,
      job.bytes && bytes(job.bytes),
    ]
      .filter(Boolean)
      .join(" · ");

  const follow = (job, event) => {
    if (event.refused) {
      job.state = "refused";
      job.refused = event.refused;
      job.log.push(`refused · ${event.refused}`);
      return;
    }
    Object.assign(job, event);
    job.state = event.stage;
    job.log.push(`${event.stage} · ${event.stage === "probed" ? meta(job) : job.name}`);
  };

  async function receive(job, file) {
    job.state = "receiving";
    echo = { command: "receive", argument: file.name, refused: null };
    try {
      for await (const event of buffer.mode.connection.stream("/receive", undefined, {
        method: "POST",
        raw: { body: file },
        headers: { "x-viva-name": encodeURIComponent(file.name) },
      }))
        follow(job, event);
      if (job.state === "receiving") {
        follow(job, { refused: "the intake ended before it said what the file is" });
      }
    } catch (error) {
      follow(job, { refused: sentence(error) });
    }
    if (job.refused) echo = { command: "receive", argument: file.name, refused: job.refused };
    keep();
  }

  function enqueue(list) {
    for (const file of [...list]) {
      issued += 1;
      jobs.push({
        key: `drop-${issued}`,
        name: file.name,
        bytes: file.size,
        state: "wait",
        log: [],
      });
      const job = jobs[jobs.length - 1];
      active = job.key;
      queue = queue.then(() => receive(job, file));
    }
  }

  const choose = (job, kind) => {
    job.chosen = kind;
    echo = { command: "kind", argument: kind, refused: null };
  };

  async function marked(job) {
    const reply = await editing()
      .connection.call("/plan", { asset: job.asset })
      .catch((error) => ({ refused: sentence(error) }));
    if (reply.refused) {
      echo = { command: "plan", argument: job.asset, refused: reply.refused };
      return;
    }
    job.mark = reply.answer.at(-1).mark;
  }

  async function commit(job) {
    const slug = slugged(job);
    echo = { command: "commit", argument: slug, refused: null };
    const reply = await buffer.mode.call
      .commit({ path: job.path, slug, ...(job.kind && { kind: kindOf(job) }) })
      .catch((error) => ({ refused: sentence(error) }));
    if (reply.refused) {
      job.log.push(`refused · ${reply.refused}`);
      echo = { command: "commit", argument: slug, refused: reply.refused };
      return;
    }
    job.asset = slug;
    job.state = "done";
    job.log.push(`committed · ${job.asset}`);
    keep();
    await marked(job);
    job.log.push(`${job.asset} · ${job.mark}`);
    echo = { command: "commit", argument: `${slug} · ${job.mark}`, refused: null };
  }

  async function record(camera) {
    if (recorder) return recorder.stop();
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: camera });
      const chunks = [];
      const kind = camera ? "camera" : "sound";
      recorder = new MediaRecorder(stream);
      recorder.ondataavailable = (event) => chunks.push(event.data);
      recorder.onstop = () => {
        for (const track of stream.getTracks()) track.stop();
        clearInterval(ticker);
        const stamp = new Date().toISOString().slice(11, 19).replaceAll(":", "");
        const file = new File(chunks, `${kind}-${stamp}.webm`, { type: recorder.mimeType });
        recorder = null;
        recording = null;
        preview = null;
        enqueue([file]);
      };
      recorder.start();
      recording = kind;
      preview = camera ? stream : null;
      elapsed = 0;
      ticker = setInterval(() => (elapsed += 1), 1000);
      echo = { command: "record", argument: kind, refused: null };
    } catch (error) {
      echo = {
        command: "record",
        argument: camera ? "camera" : "sound",
        refused: `the browser would not record: ${error.message}`,
      };
    }
  }

  const live = (node, stream) => {
    node.srcObject = stream;
    return { destroy: () => (node.srcObject = null) };
  };

  $effect(() => {
    for (const job of untrack(() => jobs)) if (job.asset) marked(job);
  });

  $effect(() => () => {
    clearInterval(ticker);
    if (recorder) recorder.stop();
  });
</script>

<div class="vega" bind:clientWidth={width}>
  <Theme />

  <header class="imp-head" class:desk={label}>
    <h1 class="heading imp-title">import</h1>
    <span class="imp-spacer"></span>
    <span class="code imp-count">
      {jobs.length} held · {jobs.filter((job) => job.asset).length} committed
    </span>
  </header>

  <div class="imp-body" class:desk={label}>
    {#if label}
      <Rail label="intake" desk>
        <RailKey icon="import" word="file" desk onpress={() => picker.click()} />
        <RailKey
          icon="sound"
          word="sound"
          desk
          lit={recording === "sound"}
          onpress={() => record(false)}
        />
        <RailKey
          icon="record"
          word="camera"
          desk
          lit={recording === "camera"}
          onpress={() => record(true)}
        />
        <RailKey
          icon="plus"
          word="commit"
          desk
          disabled={!current || !ready.includes(current)}
          onpress={() => commit(current)}
        />
      </Rail>
    {/if}

    <section class="imp-intake" aria-label="intake">
      <div
        class="imp-drop"
        class:over
        role="presentation"
        ondragover={(event) => {
          event.preventDefault();
          over = true;
        }}
        ondragleave={() => (over = false)}
        ondrop={(event) => {
          event.preventDefault();
          over = false;
          enqueue(event.dataTransfer.files);
        }}
      >
        {#if preview}
          <video class="imp-preview" muted autoplay playsinline use:live={preview}></video>
        {/if}
        <Icon name={recording ? "record" : "import"} size={32} />
        <span class="imp-drop-word">
          {recording ? `recording ${recording}` : "drop footage, a still or a sound"}
        </span>
        <span class="code imp-drop-meta">
          {recording
            ? timecode.short(elapsed * 30, 30)
            : "mp4 · mov · webm · png · jpg · m4a · wav"}
        </span>
      </div>
      <input
        class="imp-picker"
        type="file"
        multiple
        accept="video/*,audio/*,image/*"
        aria-label="files"
        bind:this={picker}
        onchange={(event) => enqueue(event.currentTarget.files)}
      />
    </section>

    <main class="imp-list" aria-label="the drops">
      {#each jobs as job (job.key)}
        <div class="imp-job" class:current={job === current}>
          <button
            class="imp-job-main"
            type="button"
            onclick={() => ((active = job.key), keep())}
          >
            <span class="imp-job-text">
              <span class="imp-job-name">{job.asset ?? job.name}</span>
              {#if !(job === current && job.state === "refused")}
                <span class="code imp-job-meta" class:refused={job.state === "refused"}>
                  {job.state === "refused" ? job.refused : meta(job) || job.state}
                </span>
              {/if}
            </span>
            {#if job.mark}
              <Mark state={job.mark} text={job.mark} />
            {:else}
              <span class="code imp-job-state" class:refused={job.state === "refused"}>
                {job.state}
              </span>
            {/if}
          </button>
          {#if job === current}
            <ol class="code imp-log">
              {#each job.log as entry}
                <li class:refused={entry.startsWith("refused")}>{entry}</li>
              {/each}
            </ol>
            {#if job.state === "probed" || job.state === "received"}
              <div class="imp-commit">
                {#if job.state === "probed" && job.kinds.length > 1}
                  <span class="label imp-as">as</span>
                  {#each job.kinds as kind (kind)}
                    <Key
                      text={kind}
                      label={`commit as ${kind}`}
                      lit={kind === kindOf(job)}
                      onpress={() => choose(job, kind)}
                    />
                  {/each}
                {/if}
                <Key
                  text={`commit ${slugged(job)}${job.kind ? ` · ${kindOf(job)}` : ""}`}
                  label="commit"
                  primary
                  onpress={() => commit(job)}
                />
              </div>
            {/if}
          {/if}
        </div>
      {:else}
        <p class="imp-nothing">nothing dropped yet</p>
      {/each}
    </main>
  </div>

  <footer class="imp-foot" data-zone="2" class:desk={label}>
    <Echo command={echo.command} argument={echo.argument} refused={echo.refused} desk={label} />
    {#if !label}
      <Rail label="intake">
        <RailKey icon="import" word="file" onpress={() => picker.click()} />
        <RailKey
          icon="sound"
          word="sound"
          lit={recording === "sound"}
          onpress={() => record(false)}
        />
        <RailKey
          icon="record"
          word="camera"
          lit={recording === "camera"}
          onpress={() => record(true)}
        />
        <RailKey
          icon="plus"
          word="commit"
          disabled={!current || !ready.includes(current)}
          onpress={() => commit(current)}
        />
      </Rail>
    {/if}
  </footer>
</div>

<style>
  .imp-head {
    flex: none;
    height: 3rem;
    display: flex;
    align-items: center;
    padding: 0 0.875rem;
  }

  .imp-head.desk {
    height: 2.75rem;
    padding: 0 1rem;
  }

  .imp-title {
    margin: 0;
    font-size: 0.9375rem;
  }

  .imp-spacer {
    flex: 1 1 0;
  }

  .imp-count {
    font-size: var(--size-type-2xs);
    color: var(--text-light);
  }

  .imp-body {
    flex: 1 1 0;
    min-height: 0;
    display: flex;
    flex-direction: column;
  }

  .imp-body.desk {
    flex-direction: row;
  }

  .imp-intake {
    flex: none;
    padding: 0 0.75rem 0.75rem;
  }

  .desk .imp-intake {
    width: 22rem;
    padding: 0.75rem;
    display: flex;
    flex-direction: column;
  }

  .imp-drop {
    position: relative;
    height: 9rem;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 0.5rem;
    overflow: hidden;
    background: var(--control-field);
    box-shadow: inset 0 0 0 1px var(--boundary-strong);
    color: var(--text-light);
  }

  .desk .imp-drop {
    flex: 1 1 0;
    height: auto;
  }

  .imp-drop.over {
    box-shadow: inset 0 0 0 2px var(--signal-primary-ink);
    color: var(--signal-primary-ink);
  }

  .imp-drop-word {
    font-size: 0.875rem;
    color: var(--text-strong);
  }

  .imp-drop-meta {
    font-size: var(--size-type-2xs);
    color: var(--text-muted);
  }

  .imp-preview {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    object-fit: cover;
    opacity: 0.4;
  }

  .imp-picker {
    position: absolute;
    width: 1px;
    height: 1px;
    opacity: 0;
    pointer-events: none;
  }

  .imp-list {
    flex: 1 1 0;
    min-height: 0;
    min-width: 0;
    overflow-y: auto;
  }

  .imp-job.current {
    background: var(--control-selected);
    box-shadow: inset 2px 0 0 var(--signal-primary-ink);
  }

  .imp-job-main {
    width: 100%;
    min-height: 3.5rem;
    display: flex;
    align-items: center;
    gap: 0.625rem;
    padding: 0 0.875rem 0 0.75rem;
    text-align: left;
  }

  .imp-job-text {
    flex: 1 1 0;
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: 0.25rem;
    align-items: flex-start;
  }

  .imp-job-name {
    font-size: 0.875rem;
    color: var(--text-strong);
  }

  .imp-job-meta,
  .imp-job-state {
    font-size: var(--size-type-2xs);
    color: var(--text-light);
    overflow-wrap: anywhere;
  }

  .refused {
    color: var(--signal-caution-ink);
  }

  .imp-log {
    margin: 0;
    padding: 0 0.875rem 0.5rem 0.75rem;
    list-style: none;
    display: flex;
    flex-direction: column;
    gap: 0.25rem;
    font-size: var(--size-type-2xs);
    color: var(--text-light);
  }

  .imp-commit {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.25rem;
    padding: 0 0.75rem 0.75rem;
  }

  .imp-as {
    padding-right: 0.25rem;
  }

  .imp-nothing {
    margin: 0;
    padding: 1.5rem 0.875rem;
    color: var(--text-muted);
    font-size: 0.875rem;
  }

  .imp-foot {
    flex: none;
    padding-bottom: 0.625rem;
    background: var(--plane);
  }

  .imp-foot.desk {
    padding-bottom: 0;
  }
</style>
