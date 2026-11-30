import { basename } from "@std/path";
import { call } from "./call.js";

export async function upload(engine, path) {
  const form = new FormData();
  form.set("image", new Blob([await Deno.readFile(path)]), basename(path));
  form.set("overwrite", "true");
  const { name, subfolder } = await (await call(engine, "/upload/image", { method: "POST", body: form })).json();
  return subfolder === "" ? name : `${subfolder}/${name}`;
}
