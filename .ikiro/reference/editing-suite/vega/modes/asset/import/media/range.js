export const CHUNK = 262144;

export function parse(header, size) {
  const found = header === undefined ? null : /^bytes=(\d*)-(\d*)$/.exec(header.trim());
  if (found === null) return { status: 200, start: 0, end: size - 1 };
  const [, from, to] = found;
  if (from === "" && to === "") return { status: 200, start: 0, end: size - 1 };
  const start = from === "" ? Math.max(0, size - Number(to)) : Number(from);
  const end = from === "" || to === "" ? size - 1 : Math.min(Number(to), size - 1);
  if (start >= size || start > end) return { status: 416, start, end };
  return { status: 206, start, end };
}

export async function slice(path, start, end) {
  const handle = await Deno.open(path, { read: true });
  await handle.seek(start, Deno.SeekMode.Start);
  let remaining = end - start + 1;
  return new ReadableStream({
    async pull(controller) {
      const chunk = new Uint8Array(Math.min(CHUNK, remaining));
      const read = await handle.read(chunk);
      if (read === null) {
        handle.close();
        return controller.close();
      }
      remaining -= read;
      controller.enqueue(chunk.subarray(0, read));
      if (remaining === 0) {
        handle.close();
        controller.close();
      }
    },
    cancel() {
      handle.close();
    },
  });
}
