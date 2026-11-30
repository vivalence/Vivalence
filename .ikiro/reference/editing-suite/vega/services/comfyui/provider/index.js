import { follow } from "./follow.js";
import { result } from "./result.js";
import { send } from "./send.js";
import { upload } from "./upload.js";
import { statics } from "../statics.js";

export function provider(service) {
  const given = { ...statics, ...service.statics };
  const engine = {
    address: given.address.replace(/\/+$/, ""),
    interval: given.interval,
    client: crypto.randomUUID(),
  };

  return {
    send: (prompt) => send(engine, prompt),
    upload: (path) => upload(engine, path),
    follow: (id, control) => follow(engine, id, control),
    fetch: (entry) => result(engine, entry),
    about: () => ({ address: engine.address, interval: engine.interval }),
  };
}
