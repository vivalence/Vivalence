export function of(ctx) {
  if (ctx.providers.ffmpeg === undefined) {
    throw new Error("[vega] the daemon consumes no ffmpeg service — its recipe wants consume.ffmpeg = @vega/service/ffmpeg");
  }
  return ctx.providers.ffmpeg;
}
