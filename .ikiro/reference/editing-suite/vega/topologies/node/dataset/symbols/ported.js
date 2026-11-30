const node = (slug, name, description, ported) => ({
  slug,
  traits: ["ONTOLOGICAL", "LABELED", "PORTED"],
  trait: { ONTOLOGICAL: {}, LABELED: { name, description }, PORTED: ported },
});

export default [
  node("node.asset", "Asset", "Another asset's take, read into the graph; its kind is its asset's.", {
    inputs: {},
    outputs: { take: "picture" },
    values: { asset: { type: "string" } },
    comfy: {
      loads: {
        picture: { class: "LoadImage", input: "image" },
        movie: { class: "LoadVideo", input: "file" },
      },
      widgets: ["asset", null],
      controls: [],
    },
  }),
  node("node.text", "Text", "A string, inlined into the port it feeds.", {
    inputs: {},
    outputs: { text: "text" },
    values: { text: { type: "string" } },
  }),
  node("node.comfy.wan", "Wan", "ComfyUI's Wan image-to-video, as ComfyUI's object_info lists it.", {
    inputs: { subject: "picture", prompt: "text" },
    outputs: { take: "movie" },
    values: { steps: { type: "integer" } },
    comfy: { class: "WanVideo", widgets: ["steps"], controls: [] },
  }),
];
