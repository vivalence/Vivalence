import { join } from "@std/path";
import { shape, steer, v, Vector } from "@vivalence/typology";

const EDITOR = "/Users/finn/Downloads/editor/modes/editor/nvim";
const { spawn } = await import(`${EDITOR}/nvim.js`);
const { contained } = await import(`${EDITOR}/roots.js`);

const root = await Deno.realPath(await Deno.makeTempDir({ prefix: "editor-probe-" }));
const file = join(root, "hello.txt");
await Deno.writeTextFile(file, "on disk\n");

const nvim = spawn({
  bin: "nvim",
  args: ["-u", `${EDITOR}/init.lua`, file],
  cwd: root,
  env: { VIVA_NVIM_STATE: join(root, ".state"), HOME: root, PATH: Deno.env.get("PATH") },
  on: () => null,
});
const [channel] = await nvim.call("nvim_get_api_info");
await nvim.lua("dofile(...) Viva.attach(select(2, ...))", `${EDITOR}/viva.lua`, channel, [], []);
await nvim.call("nvim_ui_attach", 60, 12, { ext_linegrid: true, rgb: true });
await nvim.call("nvim_input", "ggIunsaved <Esc>");
await new Promise((resolve) => setTimeout(resolve, 200));

const editor = {
  read: async (buffer, path) => {
    const held = contained(root, path);
    const live = await nvim.lua("return Viva.read(...)", held);
    return live === null ? await Deno.readTextFile(held) : live;
  },
  write: async (buffer, path, content) => {
    const held = contained(root, path);
    await Deno.writeTextFile(held, content);
    return await nvim.lua("return Viva.reload(...)", held);
  },
};

const BUFFER = v.string().desc('The editor buffer\'s id. Example: "01JQ…".');
const PATH = v
  .string()
  .desc('Absolute path inside the editor\'s root. Example: "/home/finn/code/a.js".');

export const tools = new Vector()
  .open(
    {
      nature: "/read",
      valence: "Read a file as the editor holds it, unsaved edits included. " +
        'Example: { buffer: "01JQ…", path: "/home/finn/code/a.js" }.',
      input: v.object({ buffer: BUFFER, path: PATH }),
    },
    async (ctx) => ({
      message: await ctx.mode.editor.read(ctx.input.buffer, ctx.input.path),
    }),
  )
  .open(
    {
      nature: "/write",
      valence: "Write a file inside the editor's root; an open buffer reloads, u undoes. " +
        'Example: { buffer: "01JQ…", path: "/home/finn/code/a.js", content: "x" }.',
      input: v.object({ buffer: BUFFER, path: PATH, content: v.string() }),
    },
    async (ctx) => ({
      message: `wrote ${ctx.input.path}`,
      reloaded: await ctx.mode.editor.write(
        ctx.input.buffer,
        ctx.input.path,
        ctx.input.content,
      ),
    }),
  );

const call = (nature, input) =>
  steer.dispatch.invoke(tools, nature, steer.strategy.direct)({ mode: { editor }, input });

const report = {};
report.strip = Object.keys(shape.strip(tools));
report.read = await call("/read", { buffer: "b1", path: file });
report.write = await call("/write", { buffer: "b1", path: file, content: "FROM AGENT\n" });
report.disk = await Deno.readTextFile(file);
report.after = await call("/read", { buffer: "b1", path: file });
report.outside = await call("/read", { buffer: "b1", path: "/etc/hosts" }).catch(
  (error) => error.message,
);
await nvim.call("nvim_input", "u");
await new Promise((resolve) => setTimeout(resolve, 200));
report.undone = await call("/read", { buffer: "b1", path: file });
console.log(JSON.stringify(report, null, 2));

nvim.notify("nvim_command", "qall!");
await nvim.exited;
await Deno.remove(root, { recursive: true });
