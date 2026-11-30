import { decodeBase64, encodeBase64 } from "@std/encoding/base64";
import { Refusal } from "../refusal.js";

export const PICTURES = { png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", webp: "image/webp" };

export const hallucinated = async (job) => {
  const held = job.literal.trait.HALLUCINATED;
  if (held.settings.seconds) {
    throw new Refusal(
      `[vega] "${job.literal.slug}" asks ${held.faculty} for ${held.settings.seconds} s of movie — no movie faculty exists; a picture faculty makes a still`,
    );
  }
  const images = [];
  for (const reference of held.references) {
    const extension = job.takes[reference.asset].path.split(".").pop().toLowerCase();
    if (!Object.hasOwn(PICTURES, extension)) {
      throw new Refusal(`[vega] the take of "${reference.asset}" is a .${extension} — a reference of a picture is a picture`);
    }
    images.push({
      role: reference.role,
      image: { type: "image", mime: PICTURES[extension], data: encodeBase64(await Deno.readFile(job.takes[reference.asset].path)) },
    });
  }
  const rendered = await job.mode.harness.picture.render({
    thread: job.thread,
    id: held.faculty,
    prompt: held.prompt,
    images,
    settings: { ...held.settings, count: 1, ...(held.seed !== undefined && { seed: held.seed }) },
  });
  const [image] = rendered.images;
  const path = job.scratch(`${job.literal.slug}.${image.mime.split("/")[1]}`);
  await Deno.writeFile(path, decodeBase64(image.data));
  return { path, type: image.mime };
};
