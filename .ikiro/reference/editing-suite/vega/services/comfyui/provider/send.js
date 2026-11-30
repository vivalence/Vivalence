import { call } from "./call.js";

export async function send(engine, prompt) {
  const answer = await call(engine, "/prompt", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ prompt, client_id: engine.client }),
  });
  const { prompt_id: id } = await answer.json();
  return { id };
}
