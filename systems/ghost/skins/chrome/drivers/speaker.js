const RATE = 16000;

export const FFPLAY = {
  command: "ffplay",
  args: [
    "-loglevel", "error",
    "-nodisp",
    "-autoexit",
    "-f", "f32le",
    "-ar", String(RATE),
    "-ch_layout", "mono",
    "-i", "-",
  ],
};

export const player = (held) => async (signal, speaker) => {
  const spawned = new Deno.Command(held.command, {
    args: held.args,
    stdin: "piped",
    stdout: "null",
    stderr: "null",
    signal,
  }).spawn();
  const writer = spawned.stdin.getWriter();
  let played = 0;
  return {
    write: async (frame) => {
      await writer.write(new Uint8Array(frame.buffer, frame.byteOffset, frame.byteLength));
      played += frame.length;
      speaker.$played.set(played / RATE);
      if (speaker.out.depth === 0) speaker.$playing.set(false);
    },
    flush: () => undefined,
  };
};
