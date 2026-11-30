import { call } from "./call.js";

export async function result(engine, { filename, subfolder, type }) {
  const answer = await call(engine, `/view?${new URLSearchParams({ filename, subfolder, type })}`);
  return { bytes: new Uint8Array(await answer.arrayBuffer()), type: answer.headers.get("content-type") };
}
