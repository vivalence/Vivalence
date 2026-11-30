const RATE = 16000;

export const FFMPEG = {
  command: "ffmpeg",
  args: [
    "-loglevel", "error",
    "-f", "avfoundation",
    "-i", ":default",
    "-ar", String(RATE),
    "-ac", "1",
    "-f", "f32le",
    "-",
  ],
};

export const recorder = (held) => async (signal) => {
  const spawned = new Deno.Command(held.command, {
    args: held.args,
    stdout: "piped",
    stderr: "piped",
    signal,
  }).spawn();
  const said = new Response(spawned.stderr).text();
  const samples = (async function* () {
    let carried = new Uint8Array(0);
    for await (const chunk of spawned.stdout) {
      const joined = new Uint8Array(carried.byteLength + chunk.byteLength);
      joined.set(carried);
      joined.set(chunk, carried.byteLength);
      const whole = joined.byteLength - (joined.byteLength % 4);
      carried = joined.slice(whole);
      yield new Float32Array(joined.buffer.slice(0, whole));
    }
    const status = await spawned.status;
    if (signal.aborted || status.success) return;
    throw new Error(`${held.command} exited ${status.code}: ${(await said).trim().split("\n").at(-1)}`);
  })();
  return { rate: RATE, samples };
};
