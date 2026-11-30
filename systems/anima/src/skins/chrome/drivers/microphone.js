import { belt, Queue } from "@vivalence/typology";

export const microphone = async (signal, device) => {
  const lost = new AbortController();
  signal.addEventListener("abort", () => lost.abort(), { once: true });
  const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true } });
  const stopped = () => stream.getTracks().forEach((track) => track.stop());
  lost.signal.addEventListener("abort", stopped, { once: true });
  for (const track of stream.getAudioTracks())
    track.onended = () => lost.abort(new Error("track ended"));
  const context = device.box.drivers.audio.acquire();
  if (context.state === "suspended") await context.resume();
  await context.audioWorklet.addModule(new URL("./microphone.worklet.js", import.meta.url).href);
  const source = context.createMediaStreamSource(stream);
  const worklet = new AudioWorkletNode(context, "microphone-pcm");
  const heard = new Queue();
  worklet.port.onmessage = (event) => heard.enqueue(event.data);
  source.connect(worklet);
  const unwired = () => {
    worklet.disconnect();
    source.disconnect();
  };
  lost.signal.addEventListener("abort", unwired, { once: true });
  belt.atom
    .until(device.box.drivers.audio.$state, (state) => state === "closed", lost.signal)
    .then(
      () => lost.abort(new Error("audio context closed")),
      () => {},
    );
  const samples = (async function* () {
    yield* heard.drain(lost.signal);
    if (!signal.aborted) throw lost.signal.reason;
  })();
  return { rate: context.sampleRate, samples };
};

export const permitted = async (device) => {
  if (!navigator.permissions?.query) return;
  try {
    const status = await navigator.permissions.query({ name: "microphone" });
    device.$permission.set(status.state);
    status.onchange = () => device.$permission.set(status.state);
  } catch {}
};
