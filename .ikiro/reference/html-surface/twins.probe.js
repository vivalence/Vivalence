import esbuild from "esbuild";
import paladin from "@vivalence/paladin";
import { MEMBERS } from "../../../subsystems/paladin/gestalten/belt/bundle.js";
import * as anima from "../../../subsystems/typology/mod.client.js";

MEMBERS.push("@vivalence/typology");
const built = await paladin.bundle.members();
const directory = await Deno.makeTempDir({ dir: Deno.args[0], prefix: "twins-" });
try {
  const bare = Object.values(built.files).flatMap((text) => [...text.matchAll(/^(?:import|export)[^"\n]*from\s*"([^."][^"]*)";?$/gm)].map((match) => match[1]));
  console.log("bare imports left in member files:", [...new Set(bare)]);
  for (const [name, text] of Object.entries(built.files)) await Deno.writeTextFile(`${directory}/${name}`, text);
  const member = await import(`file://${directory}/${built.imports["@vivalence/typology"]}`);
  const mine = Object.keys(anima).sort();
  const theirs = Object.keys(member).sort();
  console.log("exports: client module", mine.length, "· member", theirs.length, "· missing in member:", mine.filter((key) => !theirs.includes(key)));
  console.log("same class object:", member.Signal === anima.Signal);
  const foreign = new member.Signal("/hello");
  console.log("member Signal instanceof anima Signature:", foreign instanceof anima.Signature);
  const vector = new anima.Vector().open("/hello", () => "answered");
  console.log("anima execute, member Signal:", await Promise.resolve().then(() => anima.steer.dispatch.execute(vector, {}, foreign)).catch((error) => `throws ${error.message.slice(0, 80)}`));
  console.log("anima execute, string:      ", await anima.steer.dispatch.execute(vector, {}, "/hello"));
  const mode = new member.Vector().open("/hello", () => "from a member vector");
  console.log("anima grafts a member Vector:", await Promise.resolve().then(() => anima.steer.dispatch.execute(new anima.Vector().graft(mode), {}, "/hello")).catch((error) => `throws ${error.message.slice(0, 80)}`));
} finally {
  await esbuild.stop();
  await Deno.remove(directory, { recursive: true });
}
