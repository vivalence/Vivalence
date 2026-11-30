import { join } from "@std/path";
import * as hello from "../../../systems/runtime/tests/scenarios/hello.js";

const EDITOR = "/Users/finn/.viva/registry/editor";

const recipe = {
  ...hello.RECIPE,
  runtime: {
    ...hello.RECIPE.runtime,
    modes: [...hello.RECIPE.runtime.modes, "@editor/editor/nvim"],
  },
};

const world = await hello.launch({
  prefix: "viva-editor-",
  environment: hello.ENVIRONMENT,
  home: async (home) => {
    const ledger = join(home, "../ledger");
    await Deno.writeTextFile(join(home, "instance.viva.json"), JSON.stringify(recipe, null, 2));
    await hello.copy(hello.LEDGER, ledger);
    await Deno.writeTextFile(
      join(ledger, "instances.json"),
      JSON.stringify({ "hello-world": { mount: await Deno.realPath(home) } }),
    );
    await Deno.writeTextFile(
      join(ledger, "registry.json"),
      JSON.stringify({
        "@commons": { slug: "commons", mount: join(hello.REPOSITORY, "commons") },
        "@memo": { slug: "memo", mount: join(hello.REPOSITORY, "commons/fixtures/memo") },
        "@editor": { slug: "editor", mount: EDITOR },
      }),
    );
  },
}).catch((error) => {
  console.log("BOOT FAILED");
  console.log(error.message);
  Deno.exit(1);
});

try {
  console.log("ready:", world.ready);
  console.log("port:", world.port);
  console.log("modes:", JSON.stringify(world.query("select type, slug, traits from Mode")));
  console.log("surfaces:", JSON.stringify(world.query("select slug, mime, mount, entry from Surface")));
  const account = { username: "finn", password: "hunter22" };
  await world.post("/lighthouse/signup", account);
  const finn = await (await world.post("/lighthouse/login", account)).json();
  const path = "/runtime/house/mode/editor/nvim/metadata/aperture";
  const response = await world.get(path, finn.authority.access);
  console.log(path, response.status, (await response.text()).slice(0, 400));
  console.log("log lines naming the editor:");
  for (const line of world.log.filter((held) => /editor|nvim|rror|fault/i.test(held))) console.log(" ", line);
} finally {
  await world.stop();
}
