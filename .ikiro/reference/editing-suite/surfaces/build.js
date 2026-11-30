import { dirname, fromFileUrl, join } from "@std/path";
import { design } from "../../../../subsystems/dapper/mod.js";

const here = dirname(fromFileUrl(import.meta.url));
const root = join(here, "../../../..");
const scratch = await Deno.makeTempDir({ prefix: "vega-surfaces-" });

try {
  await Deno.writeTextFile(join(scratch, "map.json"), JSON.stringify({ imports: { "@vivalence/typology": join(root, "subsystems/typology/mod.client.js") } }));
  const bundled = await new Deno.Command("deno", {
    args: ["bundle", "--platform", "browser", "--minify", "--import-map", "map.json", "-o", "app.js", join(here, "app.js")],
    cwd: scratch,
    stderr: "piped",
  }).output();
  if (bundled.code !== 0) throw new Error(new TextDecoder().decode(bundled.stderr));
  const dapper = await design();
  const page = (await Deno.readTextFile(join(here, "index.html")))
    .replace("/*dapper*/", () => dapper.product.css)
    .replace("/*sheet*/", () => Deno.readTextFileSync(join(here, "app.css")))
    .replace("<!--themes-->", () => Object.keys(dapper.themes).map((name) => `<option>${name}</option>`).join(""))
    .replace("/*app*/", () => Deno.readTextFileSync(join(scratch, "app.js")).replaceAll("</script", "<\\/script"));
  await Deno.writeTextFile(join(here, "../surfaces.html"), page);
  console.log(`surfaces.html ${(page.length / 1024).toFixed(0)} kB`);
} finally {
  await Deno.remove(scratch, { recursive: true });
}
