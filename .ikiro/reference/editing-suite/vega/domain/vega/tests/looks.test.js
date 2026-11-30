import { assert, assertEquals, assertThrows } from "@std/assert";
import { encodeBase64 } from "@std/encoding/base64";
import { dirname, fromFileUrl, join } from "@std/path";
import * as looks from "../looks.js";
import { open } from "../../../../build/checks/look.js";

const dawn = join(dirname(fromFileUrl(import.meta.url)), "../../../tests/topographies/harbour/freight/dawn.mp4");
const AMOUNTS = [0, 0.5, 1];

const run = async (command, args) => {
  const { success, stdout, stderr } = await new Deno.Command(command, { args, stdout: "piped", stderr: "piped" }).output();
  if (!success) throw new Error(`${command} ${args.join(" ")}\n${new TextDecoder().decode(stderr).slice(-1200)}`);
  return stdout;
};

const pixels = (png) => run("ffmpeg", ["-v", "error", "-i", png, "-f", "rawvideo", "-pix_fmt", "rgb24", "-"]);

const apart = (first, second) => {
  assertEquals(first.length, second.length);
  let sum = 0;
  let most = 0;
  for (let index = 0; index < first.length; index += 1) {
    const difference = Math.abs(first[index] - second[index]);
    sum += difference;
    most = Math.max(most, difference);
  }
  return { mean: sum / first.length, most };
};

const near = (first, second) =>
  assert(first.flat().every((value, index) => Math.abs(value - second.flat()[index]) < 1e-9), `${first} is not ${second}`);

const mean = (bytes) =>
  [0, 1, 2].map((channel) => {
    let sum = 0;
    for (let index = channel; index < bytes.length; index += 3) sum += bytes[index];
    return sum / (bytes.length / 3);
  });

Deno.test("looks", async (t) => {
  const folder = await Deno.makeTempDir({ prefix: "vega-looks-" });
  const pictures = Deno.env.get("PICTURES");
  const before = structuredClone(looks.LOOKS);
  const frame = join(folder, "frame.png");
  await run("ffmpeg", ["-v", "error", "-ss", "3", "-i", dawn, "-frames:v", "1", "-pix_fmt", "rgb24", frame]);
  const untouched = await pixels(frame);
  const source = `data:image/png;base64,${encodeBase64(await Deno.readFile(frame))}`;
  const browser = await open();
  const page = await browser.page(540, 960, 1);

  const graded = async (name, transform) => {
    const png = join(folder, `${name}.ffmpeg.png`);
    await run("ffmpeg", ["-v", "error", "-i", frame, "-vf", `${looks.filter(transform)},format=rgb24`, png]);
    return png;
  };
  const shown = async (name, transform) => {
    await page.evaluate(`(async () => {
      document.body.style.margin = "0";
      document.body.innerHTML = ${JSON.stringify(
        `<svg id="frame" width="540" height="960" style="display: block">` +
          `<filter id="look" color-interpolation-filters="sRGB" x="0" y="0" width="1" height="1">` +
          `<feColorMatrix type="matrix" values="${looks.matrix(transform)}"/></filter>` +
          `<image href="${source}" width="540" height="960" filter="url(#look)"/></svg>`,
      )};
      await document.querySelector("image").decode();
      return true;
    })()`);
    await page.wait(30);
    return await page.shot(join(folder, `${name}.chrome.png`), "#frame");
  };

  try {
    await page.goto("about:blank");

    await t.step("the algebra", () => {
      for (const transform of Object.values(looks.LOOKS)) {
        near(looks.blended(transform, 0), looks.LOOKS.none);
        near(looks.blended(transform, 1), transform);
        near(looks.composed(looks.LOOKS.none, transform), transform);
        near(looks.composed(transform, looks.LOOKS.none), transform);
      }
      near(looks.adjusted({ saturation: 1, contrast: 1, brightness: 0 }), looks.LOOKS.none);
      const grey = looks.adjusted({ saturation: 0, contrast: 1, brightness: 0 });
      assertEquals(grey[0], grey[1]);
      assertEquals(grey[1], grey[2]);
      const lifted = looks.adjusted({ saturation: 1, contrast: 0.5, brightness: 0.1 });
      near(lifted.map((channel) => channel[3]), [0.35, 0.35, 0.35]);
      assertEquals(looks.matrix(looks.LOOKS.none).split(" ").length, 20);
      assert(looks.filter(looks.LOOKS.warm).startsWith("format=gbrap,colorchannelmixer=rr=1.2560:"));
      assertThrows(() => looks.blended(looks.LOOKS.warm, 1.5), RangeError);
      assertThrows(() => looks.adjusted({ saturation: 1, contrast: 1 }), TypeError);
      assertThrows(() => looks.filter([[3, 0, 0, 0], [0, 1, 0, 0], [0, 0, 1, 0]]), RangeError);
    });

    await t.step("amount 0 is the untouched frame on both sides", async () => {
      for (const [name, transform] of Object.entries(looks.LOOKS)) {
        const still = looks.blended(transform, 0);
        assertEquals(apart(await pixels(await graded(`${name}-0`, still)), untouched).most, 0);
        assertEquals(apart(await pixels(await shown(`${name}-0`, still)), untouched).most, 0);
      }
    });

    await t.step("ffmpeg and the browser grade alike", async () => {
      const found = {};
      for (const [name, transform] of Object.entries(looks.LOOKS)) {
        for (const amount of AMOUNTS.slice(1)) {
          const blended = looks.blended(transform, amount);
          const rendered = await pixels(await graded(`${name}-${amount}`, blended));
          const previewed = await pixels(await shown(`${name}-${amount}`, blended));
          found[`${name} ${amount}`] = apart(rendered, previewed);
        }
      }
      console.log("ffmpeg against chrome, mean and largest per channel:", JSON.stringify(found));
      for (const [key, difference] of Object.entries(found)) {
        assert(difference.mean < 1.25, `${key} is ${difference.mean} apart`);
        assert(difference.most <= 2, `${key} has a channel ${difference.most} apart`);
      }
    });

    await t.step("each look reads as its name", async () => {
      const ground = mean(untouched);
      const of = async (name) => mean(await pixels(await graded(`${name}-1`, looks.LOOKS[name])));
      const warm = await of("warm");
      const cold = await of("cold");
      const mono = await of("mono");
      const fade = await of("fade");
      const film = await of("film");
      const neon = await of("neon");
      console.log("mean colour at amount 1:", JSON.stringify({ ground, warm, cold, mono, fade, film, neon }));
      assert(warm[0] > warm[2] && ground[0] < ground[2], "warm turns the blue night red over blue");
      assert(cold[2] - cold[0] > ground[2] - ground[0], "cold is bluer than the ground");
      assert(Math.max(...mono) - Math.min(...mono) < 0.5, "mono has no hue");
      assert(fade[0] + fade[1] + fade[2] > 3 * (ground[0] + ground[1] + ground[2]), "fade lifts the blacks");
      assert(film[1] > ground[1] && film[0] <= ground[0] + 1, "film tints the shadows teal");
      assert(neon[0] > ground[0] && neon[2] > ground[2] && neon[1] < ground[1], "neon is violet");
    });

    await t.step("source is not mutated", () => {
      assertEquals(looks.LOOKS, before);
    });
  } finally {
    if (pictures) {
      await Deno.mkdir(pictures, { recursive: true });
      for await (const entry of Deno.readDir(folder)) await Deno.copyFile(join(folder, entry.name), join(pictures, entry.name));
    }
    await page.close();
    await browser.close();
    await Deno.remove(folder, { recursive: true });
  }
});
