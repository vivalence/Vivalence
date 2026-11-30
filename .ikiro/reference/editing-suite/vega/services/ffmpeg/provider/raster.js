import { capture } from "./spawn.js";

const SYSTEM = [
  "/opt/homebrew/etc/fonts/fonts.conf",
  "/usr/local/etc/fonts/fonts.conf",
  "/etc/fonts/fonts.conf",
];

export async function raster(engine, svg, { width, height, fonts } = {}) {
  const scratch = await Deno.makeTempDir({ prefix: "vega-raster-" });
  try {
    if (fonts !== undefined) {
      await Deno.writeTextFile(
        `${scratch}/fonts.conf`,
        `<?xml version="1.0"?>\n<!DOCTYPE fontconfig SYSTEM "fonts.dtd">\n<fontconfig>\n` +
          [...SYSTEM, Deno.env.get("FONTCONFIG_FILE")]
            .filter((path) => path)
            .map((path) => `  <include ignore_missing="yes">${path}</include>\n`)
            .join("") +
          `  <dir>${fonts}</dir>\n</fontconfig>\n`,
      );
    }
    return await capture(engine, "raster", {
      args: [
        "-f",
        "png",
        ...Object.entries({ "-w": width, "-h": height })
          .filter(([, size]) => size !== undefined)
          .flatMap(([flag, size]) => [flag, String(size)]),
      ],
      env: {
        PANGOCAIRO_BACKEND: "fc",
        ...(fonts === undefined ? {} : { FONTCONFIG_FILE: `${scratch}/fonts.conf` }),
      },
      input: new TextEncoder().encode(svg),
    });
  } finally {
    await Deno.remove(scratch, { recursive: true });
  }
}
