import { capture } from "./spawn.js";

export async function peaks(engine, path, { buckets }) {
  const stdout = await capture(engine, "binary", {
    args: ["-hide_banner", "-v", "error", "-i", path, "-vn", "-ac", "1", "-ar", "8000", "-f", "s16le", "-"],
  });
  const samples = new Int16Array(stdout.slice().buffer);
  return Array.from({ length: buckets }, (_, bucket) => {
    let peak = 0;
    const end = Math.floor(((bucket + 1) * samples.length) / buckets);
    for (let at = Math.floor((bucket * samples.length) / buckets); at < end; at++) {
      peak = Math.max(peak, Math.abs(samples[at]));
    }
    return Math.min(1, peak / 32768);
  });
}
