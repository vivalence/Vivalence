import { call } from "./call.js";

const pause = (milliseconds) => new Promise((resolve) => setTimeout(resolve, milliseconds));

export async function follow(engine, id, { signal = new AbortController().signal, progress = () => {} } = {}) {
  const started = Date.now();
  while (true) {
    if (signal.aborted) {
      await call(engine, "/interrupt", { method: "POST" });
      throw signal.reason;
    }
    const held = await (await call(engine, `/history/${id}`)).json();
    if (Object.hasOwn(held, id)) {
      const { status, outputs } = held[id];
      if (status.status_str === "error") {
        const failure = status.messages.find(([kind]) => kind === "execution_error");
        throw new Error(`[comfyui] prompt ${id} failed: ${failure ? failure[1].exception_message : "no reason given"}`);
      }
      return { outputs };
    }
    progress(Date.now() - started);
    await pause(engine.interval);
  }
}
