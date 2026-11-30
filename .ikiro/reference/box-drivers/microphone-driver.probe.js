import { atom } from "nanostores";
import { pcm, Pipe } from "@vivalence/typology";
import { samples } from "../../../systems/ghost/subjects/app/prototypes/box/device/microphone/recorder.js";

class Microphone {
  $claimed = atom(false);
  $error = atom(null);
  $level = atom(0);
  $paused = atom(false);
  in = new Pipe();
  driver = null;
  feed = null;
  rate = null;
  inflight = null;

  constructor(box) {
    this.box = box;
  }

  get claimed() { return this.$claimed.get(); }
  get paused() { return this.$paused.get(); }

  async claim() {
    if (this.$claimed.get()) return;
    if (this.inflight) return this.inflight;
    this.inflight = listen(this);
    try {
      await this.inflight;
    } finally {
      this.inflight = null;
    }
  }

  release(exit) {
    teardown(this, null, exit);
  }

  async *frames(signal = this.feed.signal) {
    let pts = 0;
    for await (const samples of this.in.drain(signal)) {
      yield {
        event: "/audio/packet",
        pts,
        audio: { data: pcm.encode(samples), mime: `audio/pcm;rate=${this.rate};channels=1` },
      };
      pts += samples.length / this.rate;
    }
  }
}

async function listen(microphone) {
  try {
    const feed = new AbortController();
    const heard = await microphone.driver(feed.signal);
    hear(microphone, heard.samples);
    microphone.feed = feed;
    microphone.rate = heard.rate;
    microphone.$claimed.set(true);
    microphone.$error.set(null);
  } catch (err) {
    teardown(microphone, err);
    throw err;
  }
}

async function hear(microphone, heard) {
  try {
    for await (const chunk of heard) {
      const level = Math.sqrt(chunk.reduce((sum, sample) => sum + sample * sample, 0) / chunk.length);
      microphone.$level.set(level);
      if (!microphone.paused) microphone.in.send(chunk);
    }
  } catch (err) {
    teardown(microphone, err);
  }
}

function teardown(microphone, err, exit = "stop") {
  microphone.feed?.abort(exit);
  microphone.feed = null;
  microphone.$level.set(0);
  microphone.$paused.set(false);
  microphone.$claimed.set(false);
  if (err) microphone.$error.set(err.message ?? String(err));
}

const SPEAKING = `
const chunk = new Uint8Array(new Float32Array(1600).fill(0.25).buffer);
for (let sent = 0; sent < 50; sent++) { await Deno.stdout.write(chunk); await new Promise((wake) => setTimeout(wake, 20)); }
`;

const DRIVERS = {
  tty: (signal) => ({
    rate: 16000,
    samples: samples({ command: Deno.execPath(), args: ["eval", SPEAKING] }, signal),
  }),
  rig: (signal) => ({
    rate: 48000,
    samples: (async function* () {
      while (!signal.aborted) {
        yield new Float32Array(480).fill(0.5);
        await new Promise((wake) => setTimeout(wake, 5));
      }
    })(),
  }),
  absent: (signal) => ({ rate: 16000, samples: samples({ command: "viva-no-such-recorder", args: [] }, signal) }),
};

for (const [name, driver] of Object.entries(DRIVERS)) {
  const microphone = new Microphone({ drivers: {} });
  microphone.driver = driver;
  try {
    await microphone.claim();
  } catch (error) {
    console.log(JSON.stringify({ driver: name, claimed: microphone.claimed, error: error.name }));
    continue;
  }
  const seen = [];
  for await (const frame of microphone.frames()) {
    seen.push([Number(frame.pts.toFixed(3)), frame.audio.mime]);
    if (seen.length === 3) microphone.release("stop");
  }
  console.log(JSON.stringify({ driver: name, seen, claimed: microphone.claimed, level: microphone.$level.get() }));
}
