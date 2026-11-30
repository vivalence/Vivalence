const JITTER_BUFFER_SAMPLES = 1600;

export const speaker = async (signal, device) => {
  const context = device.box.drivers.audio.acquire();
  if (context.state === "suspended") await context.resume();
  await context.audioWorklet.addModule(new URL("./speaker.worklet.js", import.meta.url).href);
  const worklet = new AudioWorkletNode(context, "speaker-pcm", {
    processorOptions: { jitter: JITTER_BUFFER_SAMPLES },
  });
  worklet.port.onmessage = (event) => {
    if (event.data?.playing !== undefined) device.$playing.set(event.data.playing);
    if (event.data?.played !== undefined) device.$played.set(event.data.played / context.sampleRate);
  };
  worklet.connect(context.destination);
  signal.addEventListener("abort", () => worklet.disconnect(), { once: true });
  return {
    write: (frame) => {
      if (context.state === "closed") throw new Error("audio context closed");
      worklet.port.postMessage(frame, [frame.buffer]);
    },
    flush: () => worklet.port.postMessage({ flush: true }),
  };
};
