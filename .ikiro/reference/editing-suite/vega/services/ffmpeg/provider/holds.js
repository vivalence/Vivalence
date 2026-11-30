import { capture } from "./spawn.js";

const LISTED = /^ [A-Z.]{1,6} (\w\S*)/;

export async function holds(engine, name) {
  engine.names ??= Promise.all(
    ["-filters", "-encoders"].map((flag) => capture(engine, "binary", { args: ["-hide_banner", flag] })),
  )
    .then((listings) =>
      new Set(
        listings.flatMap((stdout) =>
          new TextDecoder()
            .decode(stdout)
            .split("\n")
            .map((entry) => LISTED.exec(entry))
            .filter((match) => match !== null)
            .map((match) => match[1]),
        ),
      )
    )
    .catch((error) => {
      engine.names = null;
      throw error;
    });
  return (await engine.names).has(name);
}
