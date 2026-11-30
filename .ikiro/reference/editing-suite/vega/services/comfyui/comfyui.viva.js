export { provider } from "./provider/index.js";
export { statics } from "./statics.js";

export const manifest = {
  type: "service",
  slug: "comfyui",
  name: "ComfyUI",
  description:
    "A ComfyUI server behind one provider — send a prompt, upload a loader's file, follow a prompt to its end, fetch a result's bytes. " +
    "The address is a static; a call that finds no ComfyUI there says so, and boot never fails on it.",
  version: "0.1.0",
  traits: [],
};
