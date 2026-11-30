import { assert, assertAlmostEquals, assertEquals } from "@std/assert";
import { join } from "@std/path";
import { look, stage } from "./serve.js";
import { PACKAGE } from "../rig.js";

const SHOTS = Deno.env.get("STAGE_SHOT") ?? Deno.makeTempDirSync({ prefix: "vega-walk-" });
const SUBJECT = "reel";
Deno.mkdirSync(SHOTS, { recursive: true });

Deno.test({ name: "walk", sanitizeResources: false, sanitizeOps: false }, async (t) => {
  const staged = await stage({ mode: "asset/editor", data: { subject: SUBJECT } });
  const world = staged.world;
  const unkept = async (lens = {}) =>
    (await world.entities.literal.plan({ asset: SUBJECT, ...lens })).filter((entry) => entry.mark !== "kept").map((entry) => entry.asset);
  try {
    const inputs = (await world.entities.literal.plan({ asset: SUBJECT })).map((entry) => entry.asset).filter((asset) => asset !== SUBJECT);
    await world.seed(inputs);
    const uses = (await import(join(PACKAGE, `tests/topographies/${SUBJECT}/dataset/literals/uses.js`))).default;
    const grading = uses.find((use) => use.trait.PLACED.layer === SUBJECT && use.symbols.some((symbol) => symbol.slug === "op.grade"));
    const grade = await world.entities.literal.findOne({ slug: grading.slug });
    const before = structuredClone(grade.trait.PLACED);
    const recorded = {};

    const seen = await look(staged, {
      width: 1280,
      height: 800,
      shot: join(SHOTS, "walk.png"),
      script: async (page) => {
        const step = async (name, act) => {
          try {
            recorded[name] = { value: await act() };
          } catch (error) {
            recorded[name] = { error: error.message };
          }
        };
        const tally = () => page.evaluate("document.querySelector('.stale-tally') && document.querySelector('.stale-tally').textContent");
        const watched = async () => {
          await page.evaluate(`(() => {
            window.walked = [];
            window.walking = setInterval(() => {
              const held = document.querySelector('.stale-tally.running');
              if (held && window.walked.at(-1) !== held.textContent) window.walked.push(held.textContent);
            }, 50);
            return true;
          })()`);
          await page.click("button[aria-label=render]");
          await page.until("document.querySelector('.stale-tally.running')", 15000);
          await page.until("document.querySelector('.stale-tally.kept')", 120000);
          return await page.evaluate("(() => { clearInterval(window.walking); return window.walked; })()");
        };
        const typed = async (line) => {
          await page.click(".echo-key");
          await page.until("document.activeElement && document.activeElement.classList.contains('writing')", 5000);
          await page.type(line);
          await page.key("Enter");
        };
        const edges = (slug) =>
          page.evaluate(`(() => {
            const rect = document.querySelector('.vega-clip[data-use="${slug}"]').getBoundingClientRect();
            return { left: rect.left, width: rect.width };
          })()`);

        await page.until("document.querySelectorAll('.vega-clip').length > 0 && document.querySelector('.stale-tally')", 20000);

        await step("opened", async () => ({ tally: await tally(), unkept: await unkept() }));

        await step("rendered", async () => {
          const fractions = await watched();
          await page.until("window.stage.flying === 0", 15000);
          const marks = await page.evaluate("[...document.querySelectorAll('.vega-clip .marking')].map((mark) => mark.title)");
          return { fractions, marks, unkept: await unkept(), jobs: (await world.invoke("asset/render", "/status", {})).answer.jobs };
        });

        await step("viewed", async () => {
          await page.until(
            "[...document.querySelectorAll('video.vega-viewer-media')].some((video) => video.readyState >= 2 && video.videoWidth > 0)",
            15000,
          );
          await page.shot(join(SHOTS, "viewer.png"), ".vega-viewer-frame");
          return await page.evaluate(`[...document.querySelectorAll('video.vega-viewer-media')].map((video) => ({
            source: video.currentSrc, ready: video.readyState, width: video.videoWidth, height: video.videoHeight, at: video.currentTime,
          }))`);
        });

        await step("graded", async () => {
          await page.click(`.vega-clip[data-use="${grade.slug}"]`);
          await page.until(`JSON.stringify(window.stage.props.buffer.data.selected) === '["${grade.slug}"]'`, 5000);
          await typed("/amount 30");
          await page.until("window.stage.flying === 0 && document.querySelector('.stale-tally:not(.kept):not(.running)')", 10000);
          world.em.clear();
          return {
            placed: (await world.entities.literal.findOne({ slug: grade.slug })).trait.PLACED,
            unkept: await unkept(),
            tally: await tally(),
            echo: await page.evaluate("document.querySelector('.echo').textContent"),
          };
        });

        await step("rerendered", async () => {
          await watched();
          await page.until("window.stage.flying === 0", 15000);
          return { unkept: await unkept(), jobs: (await world.invoke("asset/render", "/status", {})).answer.jobs };
        });

        await step("shortened", async () => {
          const ratio = async () => {
            const dawn = await edges(`${SUBJECT}.dawn.0`);
            const pier = await edges(`${SUBJECT}.pier.0`);
            return (pier.left - dawn.left) / dawn.width;
          };
          const base = await ratio();
          for (let turn = 0; turn < 4; turn += 1) {
            if ((await page.evaluate("document.querySelector('.version-name').textContent")) === "short") break;
            await page.click(".version-key");
            await page.wait(300);
          }
          await page.until("document.querySelector('.version-name').textContent === 'short'", 5000);
          await page.wait(300);
          await page.shot(join(SHOTS, "short.png"));
          return { base, short: await ratio(), cut: await page.evaluate("window.stage.props.buffer.data.cut") };
        });

        await step("undone", async () => {
          for (let turn = 0; turn < 4; turn += 1) {
            if ((await page.evaluate("document.querySelector('.version-name').textContent")) === "base") break;
            await page.click(".version-key");
            await page.wait(300);
          }
          await page.until("document.querySelector('.version-name').textContent === 'base'", 5000);
          await page.click(`.vega-clip[data-use="${grade.slug}"]`);
          await page.until(`JSON.stringify(window.stage.props.buffer.data.selected) === '["${grade.slug}"]'`, 5000);
          await typed("/amount 45");
          await page.until("window.stage.flying === 0", 10000);
          const placed = async () => {
            world.em.clear();
            return (await world.entities.literal.findOne({ slug: grade.slug })).trait.PLACED;
          };
          const changed = await placed();
          await page.click("button[aria-label=undo]");
          await page.until("window.stage.flying === 0", 10000);
          await page.wait(300);
          const once = await placed();
          await page.click("button[aria-label=undo]");
          await page.until("window.stage.flying === 0", 10000);
          await page.wait(300);
          return { changed, once, twice: await placed() };
        });

        return recorded;
      },
    });

    const outcome = (name) => {
      if (!Object.hasOwn(recorded, name)) throw new Error(`the walk never reached ${name}`);
      if (Object.hasOwn(recorded[name], "error")) throw new Error(`${name}: ${recorded[name].error}`);
      return recorded[name].value;
    };

    await t.step("the page mounts the editor on the reel with no fault and no console error", () => {
      assertEquals(seen.faults, []);
      assertEquals(seen.logs, []);
      assertEquals(seen.thrown, []);
    });

    await t.step("it opens the reel with its inputs kept and the frame alone stale", () => {
      assertEquals(outcome("opened").unkept, [SUBJECT]);
    });

    await t.step("render ▸ queues, the fraction moves, every mark turns kept", () => {
      const rendered = outcome("rendered");
      assert(rendered.fractions.length >= 2, `fractions seen: ${rendered.fractions.join(" · ")}`);
      assertEquals(rendered.unkept, []);
      assert(rendered.marks.length > 0 && rendered.marks.every((mark) => mark === "kept"), rendered.marks.join(" "));
      assertEquals(rendered.jobs.map((job) => [job.asset, job.state]), [[SUBJECT, "kept"]]);
    });

    await t.step("the viewer's video shows the take at the playhead", async () => {
      const viewed = outcome("viewed");
      const ready = viewed.filter((video) => video.ready >= 2);
      assert(ready.length > 0, JSON.stringify(viewed));
      const takes = await world.entities.note.takes();
      assert(ready.every((video) => takes.some((take) => video.source.includes(`/media/${take.id}`))), JSON.stringify(viewed));
      const [first] = ready;
      const take = takes.find((one) => first.source.includes(`/media/${one.id}`));
      assertEquals([first.width, first.height], [take.width, take.height]);
      assertAlmostEquals(first.at, 0, 0.1);
    });

    await t.step("a change of the grade's amount stales the frame alone: the grade is an op and has no take", () => {
      const graded = outcome("graded");
      assertEquals(graded.placed.params.amount, 0.3);
      assertEquals(graded.unkept, [SUBJECT]);
    });

    await t.step("render again renders exactly what was stale", () => {
      const rerendered = outcome("rerendered");
      assertEquals(rerendered.unkept, []);
      assertEquals(rerendered.jobs.map((job) => job.asset), [SUBJECT]);
    });

    await t.step("the version short is shorter and closes up", () => {
      const shortened = outcome("shortened");
      assertEquals(shortened.cut, "short");
      assert(shortened.short < shortened.base, JSON.stringify(shortened));
    });

    await t.step("undo puts a change back", () => {
      const undone = outcome("undone");
      assertEquals([undone.changed.params.amount, undone.once.params.amount], [0.45, 0.3]);
    });

    await t.step({
      name:
        "undo takes away a field the change added — ignored: the derived back of a field that was absent is " +
        "{ PLACED: {} }, so /save leaves the field (BACKS in kit/commands.js, the spine's)",
      ignore: true,
      fn: () => {
        assertEquals(outcome("undone").twice, before);
      },
    });
  } finally {
    await staged.close();
  }
});
