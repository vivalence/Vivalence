import { Connection } from "@vivalence/typology";

export const signed = (runtime) =>
  runtime.lighthouse ? { token: runtime.lighthouse.authority.access } : {};

export const address = (importing, runtime, id) =>
  importing.connection.url.branch(`/media/${id}`).with(signed(runtime)).absolute;

export const strip = (importing, runtime, id, count, height) =>
  importing.connection.url
    .branch(`/strip/${id}`)
    .with({ count, height, ...signed(runtime) })
    .absolute;

export const poster = (importing, runtime, id, height) =>
  importing.connection.url.branch(`/poster/${id}`).with({ height, ...signed(runtime) }).absolute;

export const peaks = async (importing, id, buckets) => {
  const answered = await importing.connection.call("/peaks", { id, buckets });
  return { refused: answered.refused, answer: answered.answer };
};

export const fonts = (importing, runtime) => {
  const query = new URLSearchParams(signed(runtime)).toString();
  return {
    base: importing.connection.url.branch("/fonts").absolute,
    query: query === "" ? "" : `?${query}`,
  };
};

export const intake = (importing, runtime) => {
  const addressed = new URL(address(importing, runtime, "intake"));
  const token = addressed.searchParams.get("token");
  return {
    connection: new Connection(
      `${addressed.origin}${addressed.pathname.slice(0, addressed.pathname.indexOf("/media/"))}`,
    ),
    query: token === null ? undefined : { token },
  };
};

export const receive = (importing, runtime, file) => {
  const opened = intake(importing, runtime);
  return opened.connection.stream("/receive", undefined, {
    method: "POST",
    raw: { body: file },
    headers: { "x-viva-name": encodeURIComponent(file.name) },
    query: opened.query,
  });
};

export const commit = async (importing, runtime, input) => {
  const opened = intake(importing, runtime);
  const answered = await opened.connection.call("/commit", input, { query: opened.query });
  return { refused: answered.refused, answer: answered.answer };
};

export const slugged = (world, path) => {
  const stem = path
    .split("/")
    .at(-1)
    .replace(/\.[^.]+$/, "")
    .replace(/\.[0-9a-f]{8}$/, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
  const counted = (count) => (count === 1 ? stem : `${stem}-${count}`);
  let count = 1;
  while (Object.hasOwn(world, counted(count))) count += 1;
  return counted(count);
};
