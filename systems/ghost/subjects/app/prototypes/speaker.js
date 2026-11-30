import { atom } from "nanostores";
import { pcm, Queue } from "@vivalence/typology";

export class Speaker {
  $claimed = atom(false);
  $playing = atom(false);
  $error = atom(null);
  $played = atom(0);
  out = new Queue();
  feed = null;
  sink = null;
  inflight = null;

  constructor(box) {
    this.box = box;
  }

  get claimed() { return this.$claimed.get(); }
  get playing() { return this.$playing.get(); }
  get error() { return this.$error.get(); }
  get played() { return this.$played.get(); }

  async claim() {
    if (this.$claimed.get()) return;
    if (this.inflight) return this.inflight;
    this.inflight = sound(this);
    try {
      await this.inflight;
    } finally {
      this.inflight = null;
    }
  }

  release() {
    teardown(this, null);
  }

  play(packet) {
    this.out.enqueue(pcm.decode(packet.audio.data));
  }

  flush() {
    this.out.flush();
    this.sink?.flush();
    this.$playing.set(false);
    this.$played.set(0);
  }
}

async function sound(speaker) {
  const feed = new AbortController();
  try {
    const sink = await speaker.box.drivers.speaker(feed.signal, speaker);
    speaker.feed = feed;
    speaker.sink = sink;
    pour(speaker, sink, feed.signal);
    speaker.$claimed.set(true);
    speaker.$error.set(null);
  } catch (err) {
    feed.abort();
    teardown(speaker, err);
    throw err;
  }
}

async function pour(speaker, sink, signal) {
  try {
    for await (const frame of speaker.out.drain(signal)) {
      speaker.$playing.set(true);
      await sink.write(frame);
    }
  } catch (err) {
    teardown(speaker, err);
  }
}

function teardown(speaker, err) {
  speaker.feed?.abort();
  speaker.feed = null;
  speaker.sink = null;
  speaker.$played.set(0);
  speaker.out.flush();
  speaker.$playing.set(false);
  speaker.$claimed.set(false);
  if (err) speaker.$error.set(err.message ?? String(err));
}
