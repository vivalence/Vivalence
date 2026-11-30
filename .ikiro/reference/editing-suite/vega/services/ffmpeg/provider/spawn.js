export function start(engine, name, command) {
  try {
    return new Deno.Command(engine[name], { ...command, stdout: "piped", stderr: "piped" }).spawn();
  } catch (error) {
    throw new Error(
      `[ffmpeg] cannot start "${engine[name]}" (the ${name} static) — ${error.message}. ` +
        `install it (brew install ffmpeg librsvg) or point VIVA_SERVICE_FFMPEG_${name.toUpperCase()} at it`,
    );
  }
}

export function tail(text) {
  return text.trim().split("\n").slice(-12).join("\n");
}

export async function capture(engine, name, command) {
  const child = start(engine, name, {
    args: command.args,
    env: command.env,
    stdin: command.input === undefined ? "null" : "piped",
  });
  const writing = (async () => {
    if (command.input === undefined) return;
    const writer = child.stdin.getWriter();
    await writer.write(command.input);
    await writer.close();
  })();
  const [{ code, stdout, stderr }] = await Promise.all([child.output(), writing]);
  if (code !== 0) {
    throw new Error(`[ffmpeg] ${engine[name]} exited ${code}: ${tail(new TextDecoder().decode(stderr))}`);
  }
  return stdout;
}
