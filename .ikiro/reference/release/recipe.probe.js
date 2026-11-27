import * as jsonc from "@std/jsonc";
import { v } from "@vivalence/typology";
for (const file of Deno.args) {
  const own = jsonc.parse(await Deno.readTextFile(file));
  const faults = v.primitives.instance.InstanceRecipe.faults(own);
  console.log(file.split("/").pop(), JSON.stringify(faults));
}
