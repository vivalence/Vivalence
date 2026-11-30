export async function plain(ctx, work) {
  try {
    return { refused: null, answer: await work() };
  } catch (error) {
    if (error instanceof ctx.domain.Refusal) return { refused: error.message };
    throw error;
  }
}

export async function* events(ctx, source) {
  try {
    yield* source;
  } catch (error) {
    if (!(error instanceof ctx.domain.Refusal)) throw error;
    yield { refused: error.message };
  }
}

export function missing(sentence, status = 404) {
  return new Response(sentence, { status, headers: { "content-type": "text/plain; charset=utf-8" } });
}
