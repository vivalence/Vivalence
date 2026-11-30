export async function call(engine, path, init = {}) {
  let answer;
  try {
    answer = await fetch(`${engine.address}${path}`, init);
  } catch (error) {
    if (error.name === "AbortError") throw error;
    throw new Error(
      `[comfyui] no ComfyUI answers at ${engine.address} — start one, or point VIVA_SERVICE_COMFYUI_ADDRESS at it (${error.message})`,
    );
  }
  if (!answer.ok) {
    throw new Error(`[comfyui] ${engine.address}${path} answered ${answer.status}: ${(await answer.text()).slice(0, 600)}`);
  }
  return answer;
}
