import { assert, assertEquals } from "@std/assert";
import { dirname, fromFileUrl, join } from "@std/path";
import * as glyphs from "../glyphs.js";
import { open, serve } from "../../../../build/checks/look.js";

const fonts = join(dirname(fromFileUrl(import.meta.url)), "../fonts");
const BOX = { width: 1080, height: 1920 };
const TEXT = "Shot once, recast in post, and kept for the harbour";

const run = async (command, args, env = {}) => {
  const { success, stdout, stderr } = await new Deno.Command(command, { args, env, stdout: "piped", stderr: "piped" })
    .output();
  if (!success) throw new Error(`${command} ${args.join(" ")}\n${new TextDecoder().decode(stderr).slice(-1200)}`);
  return stdout;
};

const pixels = (png, scale = 1) =>
  run("ffmpeg", [
    ...["-v", "error", "-i", png, "-vf", `scale=iw/${scale}:ih/${scale}:flags=area`],
    ...["-f", "rawvideo", "-pix_fmt", "rgb24", "-"],
  ]);

const apart = (first, second) => {
  assertEquals(first.length, second.length);
  let sum = 0;
  let inked = 0;
  let inkedSum = 0;
  for (let pixel = 0; pixel < first.length; pixel += 3) {
    const difference = Math.abs(first[pixel] - second[pixel]) + Math.abs(first[pixel + 1] - second[pixel + 1]) +
      Math.abs(first[pixel + 2] - second[pixel + 2]);
    sum += difference;
    const ink = [0, 1, 2].some((channel) => first[pixel + channel] !== 128 || second[pixel + channel] !== 128);
    if (ink) {
      inked += 1;
      inkedSum += difference;
    }
  }
  return { mean: sum / first.length, inked: inkedSum / Math.max(inked, 1) / 3 };
};

Deno.test("glyphs", async (t) => {
  const folder = await Deno.makeTempDir({ prefix: "vega-glyphs-" });
  const pictures = Deno.env.get("PICTURES");
  const conf = join(folder, "fonts.conf");
  await Deno.writeTextFile(conf, glyphs.fontconfig(fonts));
  const before = structuredClone({ styles: glyphs.STYLES, faces: glyphs.FACES });
  const params = Object.keys(glyphs.STYLES).map((style) => ({ text: TEXT, style }));
  const paramsBefore = structuredClone(params);
  const server = serve(fonts);
  const browser = await open();
  const page = await browser.page(1080, 1920, 1);

  const rasterised = async (name, svg, env) => {
    await Deno.writeTextFile(join(folder, `${name}.svg`), svg);
    await run("rsvg-convert", ["-b", "gray", "-o", join(folder, `${name}.rsvg.png`), join(folder, `${name}.svg`)], env);
    return join(folder, `${name}.rsvg.png`);
  };
  const shown = async (name, svg, sheet) => {
    await page.evaluate(`(async () => {
      document.head.innerHTML = ${JSON.stringify(`<style>${sheet}\nbody { margin: 0; background: gray; }</style>`)};
      document.body.innerHTML = ${JSON.stringify(`<div id="text" style="display: inline-block">${svg}</div>`)};
      for (const face of ${JSON.stringify(Object.values(glyphs.FACES))}) {
        await document.fonts.load(face.weight + " 40px " + face.family);
      }
      await document.fonts.ready;
      return true;
    })()`);
    await page.wait(50);
    return await page.shot(join(folder, `${name}.chrome.png`), "#text svg");
  };
  const fontconfig = { FONTCONFIG_FILE: conf, PANGOCAIRO_BACKEND: "fc" };

  try {
    await page.goto(`${server.origin}/`);

    await t.step("the breaks are the function's", async () => {
      const layout = glyphs.laid({ text: TEXT, style: "meme" }, BOX);
      assert(layout.verses.length > 1);
      assertEquals(layout.verses.map((verse) => verse.text).join(" "), TEXT.toUpperCase());
      const { svg } = glyphs.glyphs({ text: TEXT, style: "meme" }, BOX);
      assertEquals([...svg.matchAll(/<text [^>]*>([^<]*)<\/text>/g)].map((found) => found[1]), layout.verses.map((verse) => verse.text));
      for (const [style, measure] of Object.entries(glyphs.STYLES).map(([name, one]) => [name, one.measure])) {
        const laid = glyphs.laid({ text: TEXT, style }, BOX);
        await shown(`breaks-${style}`, glyphs.glyphs({ text: TEXT, style }, BOX).svg, glyphs.sheet(server.origin));
        const lengths = await page.evaluate(
          `[...document.querySelectorAll("#text text:not([fill-opacity='0.5']):not([fill-opacity='0.8'])")].map((text) => text.getComputedTextLength())`,
        );
        assertEquals(lengths.length, laid.verses.length);
        lengths.forEach((length, index) => {
          const estimate = laid.verses[index].width;
          assert(Math.abs(length - estimate) / estimate < 0.03, `${style} verse ${index}: chrome ${length}, data ${estimate}`);
          assert(length <= BOX.width * measure * 1.03, `${style} verse ${index} runs past its measure`);
        });
      }
    });

    await t.step("every style draws alike in rsvg and in chrome", async () => {
      const found = {};
      for (const one of params) {
        const moving = glyphs.steps(one, BOX, 48);
        const svg = moving[Math.floor(moving.length / 2)].svg;
        const first = await rasterised(one.style, svg, fontconfig);
        const second = await shown(one.style, svg, glyphs.sheet(server.origin));
        found[one.style] = {
          sharp: apart(await pixels(first), await pixels(second)),
          quarter: apart(await pixels(first, 4), await pixels(second, 4)),
        };
      }
      console.log("rsvg against chrome, mean per channel over all pixels and over inked ones:", JSON.stringify(found));
      for (const [style, difference] of Object.entries(found)) {
        assert(difference.quarter.inked < 16, `${style} differs by ${difference.quarter.inked} on its ink`);
      }
    });

    await t.step("a text in Poppins is not the fallback's picture", async () => {
      const { svg } = glyphs.glyphs({ text: TEXT, style: "title" }, BOX);
      const shipped = await pixels(await rasterised("poppins", svg, fontconfig));
      const fallen = await pixels(await rasterised("fallback", svg, { PANGOCAIRO_BACKEND: "fc" }));
      const across = apart(await pixels(await rasterised("poppins", svg, fontconfig)), await pixels(await shown("poppins", svg, glyphs.sheet(server.origin))));
      const fallback = apart(shipped, fallen);
      console.log("poppins against its fallback:", JSON.stringify(fallback), "rsvg against chrome:", JSON.stringify(across));
      assert(fallback.inked > 4 * across.inked, `the fallback is ${fallback.inked}, the two renderers ${across.inked}`);
      const unloaded = apart(await pixels(await shown("unloaded", svg, "")), await pixels(await shown("loaded", svg, glyphs.sheet(server.origin))));
      assert(unloaded.inked > 4 * across.inked, `chrome without the file is ${unloaded.inked} away`);
    });

    await t.step("a moving style answers its steps", () => {
      const sung = glyphs.steps({ text: TEXT, style: "karaoke" }, BOX, 90);
      const words = TEXT.split(" ");
      assertEquals(sung.map((step) => step.at), words.map((word, index) => Math.floor((index * 90) / words.length)));
      assert(sung[0].svg.includes(`<tspan fill="gold">Shot </tspan>`));
      const typed = glyphs.steps({ text: "Hi there", style: "typed" }, BOX, 20);
      const over = glyphs.STYLES.typed.moves.over;
      assertEquals(typed.map((step) => step.at), [...Array(7).keys()].map((index) => Math.floor((index * 20 * over) / 7)));
      assert(typed.at(-1).svg.includes("Hi there"));
      assert(!typed.at(-1).svg.includes("tspan"));
      assertEquals(glyphs.steps({ text: "still", style: "meme" }, BOX, 30).length, 1);
    });

    await t.step("the meme reads upper case, white inside black", () => {
      const { svg, width, height } = glyphs.glyphs({ text: "shot once", style: "meme" }, BOX);
      assert(svg.includes(`fill="white"`) && svg.includes(`stroke="black"`) && svg.includes(">SHOT ONCE</text>"));
      assert(svg.includes(`font-family="Anton, Impact, sans-serif"`));
      assertEquals([width, height], [width, height].map(Math.ceil));
    });

    await t.step("a wrong param is loud", () => {
      for (const wrong of [{ text: "a", style: "comic" }, { text: "a", style: "meme", face: "comic" }, { style: "meme" }]) {
        let thrown = null;
        try {
          glyphs.glyphs(wrong, BOX);
        } catch (error) {
          thrown = error;
        }
        assert(thrown, `${JSON.stringify(wrong)} passed`);
      }
    });

    await t.step("source is not mutated", () => {
      assertEquals({ styles: glyphs.STYLES, faces: glyphs.FACES }, before);
      assertEquals(params, paramsBefore);
    });
  } finally {
    if (pictures) {
      await Deno.mkdir(pictures, { recursive: true });
      for await (const entry of Deno.readDir(folder)) await Deno.copyFile(join(folder, entry.name), join(pictures, entry.name));
    }
    await page.close();
    await browser.close();
    await server.close();
    await Deno.remove(folder, { recursive: true });
  }
});

Deno.test("sheet appends its query to every font address, and the folder is the faces' own", async () => {
  const sheet = glyphs.sheet("/fonts", "?token=abc%2B1");
  const files = Object.values(glyphs.FACES).filter((face) => face.file).map((face) => face.file);
  assertEquals([...sheet.matchAll(/url\("([^"]+)"\)/g)].map((found) => found[1]), files.map((file) => `/fonts/${file}?token=abc%2B1`));
  assertEquals(glyphs.sheet("/fonts"), glyphs.sheet("/fonts", ""));
  for (const file of files) assert((await Deno.stat(join(fromFileUrl(glyphs.FONTS), file))).isFile, file);
});
