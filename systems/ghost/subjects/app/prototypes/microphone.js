import { atom } from "nanostores";
import { pcm, Pipe } from "@vivalence/typology";

const SPEAKING_THRESHOLD = 0.02;
const SPEAKING_RISE_MS = 100;
const SPEAKING_FALL_MS = 600;

export class Microphone {
  $claimed = atom(false);
  $permission = atom("prompt");
  $error = atom(null);
  $level = atom(0);
  $speaking = atom(false);
  $paused = atom(false);
  in = new Pipe();
  feed = null;
  rate = null;
  inflight = null;
  riseSince = 0;
  fallSince = 0;

  constructor(box) {
    this.box = box;
  }

  get claimed() { return this.$claimed.get(); }
  get permission() { return this.$permission.get(); }
  get error() { return this.$error.get(); }
  get level() { return this.$level.get(); }
  get speaking() { return this.$speaking.get(); }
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

  pause() {
    if (!this.$claimed.get() || this.$paused.get()) return;
    this.$paused.set(true);
  }

  resume() {
    if (!this.$claimed.get() || !this.$paused.get()) return;
    this.$paused.set(false);
  }
}

async function listen(microphone) {
  const feed = new AbortController();
  try {
    const heard = await microphone.box.drivers.microphone(feed.signal, microphone);
    hear(microphone, heard.samples);
    microphone.feed = feed;
    microphone.rate = heard.rate;
    microphone.$permission.set("granted");
    microphone.$claimed.set(true);
    microphone.$error.set(null);
  } catch (err) {
    feed.abort("stop");
    teardown(microphone, err);
    throw err;
  }
}

async function hear(microphone, heard) {
  try {
    for await (const chunk of heard) {
      const level = Math.sqrt(chunk.reduce((sum, sample) => sum + sample * sample, 0) / chunk.length);
      microphone.$level.set(level);
      updateSpeaking(microphone, level);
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
  microphone.$speaking.set(false);
  microphone.$paused.set(false);
  microphone.riseSince = 0;
  microphone.fallSince = 0;
  microphone.$claimed.set(false);
  if (err) {
    if (err.name === "NotAllowedError") microphone.$permission.set("denied");
    microphone.$error.set(err.message ?? String(err));
  }
}

function updateSpeaking(microphone, level) {
  const now = performance.now();
  if (level > SPEAKING_THRESHOLD) {
    microphone.fallSince = 0;
    if (!microphone.$speaking.get()) {
      if (!microphone.riseSince) microphone.riseSince = now;
      if (now - microphone.riseSince > SPEAKING_RISE_MS) {
        microphone.$speaking.set(true);
      }
    }
  } else {
    microphone.riseSince = 0;
    if (microphone.$speaking.get()) {
      if (!microphone.fallSince) microphone.fallSince = now;
      if (now - microphone.fallSince > SPEAKING_FALL_MS) {
        microphone.$speaking.set(false);
      }
    }
  }
}
