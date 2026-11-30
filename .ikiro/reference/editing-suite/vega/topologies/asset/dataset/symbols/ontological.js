export default [
  {
    slug: "asset",
    traits: ["ONTOLOGICAL", "LABELED", "TOPOGRAPHICAL"],
    trait: { ONTOLOGICAL: {}, LABELED: { name: "Asset", description: "What a thing is — one recipe makes its take. Core ontological dimension." }, TOPOGRAPHICAL: {} },
  },
  {
    slug: "kind.character",
    traits: ["ONTOLOGICAL", "LABELED"],
    trait: { ONTOLOGICAL: {}, LABELED: { name: "Character", description: "A person, held as a still the shots are steered by." } },
  },
  {
    slug: "kind.location",
    traits: ["ONTOLOGICAL", "LABELED"],
    trait: { ONTOLOGICAL: {}, LABELED: { name: "Location", description: "A place, held as a still or a plate." } },
  },
  {
    slug: "kind.shot",
    traits: ["ONTOLOGICAL", "LABELED"],
    trait: { ONTOLOGICAL: {}, LABELED: { name: "Shot", description: "One continuous take of picture." } },
  },
  {
    slug: "kind.sequence",
    traits: ["ONTOLOGICAL", "LABELED"],
    trait: { ONTOLOGICAL: {}, LABELED: { name: "Sequence", description: "Shots framed together." } },
  },
  {
    slug: "kind.film",
    traits: ["ONTOLOGICAL", "LABELED"],
    trait: { ONTOLOGICAL: {}, LABELED: { name: "Film", description: "The whole, framed." } },
  },
  {
    slug: "kind.reel",
    traits: ["ONTOLOGICAL", "LABELED"],
    trait: { ONTOLOGICAL: {}, LABELED: { name: "Reel", description: "A short vertical film, framed for a phone." } },
  },
  {
    slug: "kind.meme",
    traits: ["ONTOLOGICAL", "LABELED"],
    trait: { ONTOLOGICAL: {}, LABELED: { name: "Meme", description: "A picture with a caption over it, framed." } },
  },
  {
    slug: "kind.sticker",
    traits: ["ONTOLOGICAL", "LABELED"],
    trait: { ONTOLOGICAL: {}, LABELED: { name: "Sticker", description: "A small picture with its own alpha, laid over a frame." } },
  },
  {
    slug: "kind.text",
    traits: ["ONTOLOGICAL", "LABELED"],
    trait: { ONTOLOGICAL: {}, LABELED: { name: "Text", description: "Words drawn over a frame: a title, a caption, a karaoke line." } },
  },
  {
    slug: "kind.voice",
    traits: ["ONTOLOGICAL", "LABELED"],
    trait: { ONTOLOGICAL: {}, LABELED: { name: "Voice", description: "Speech." } },
  },
  {
    slug: "kind.music",
    traits: ["ONTOLOGICAL", "LABELED"],
    trait: { ONTOLOGICAL: {}, LABELED: { name: "Music", description: "Score or song." } },
  },
  {
    slug: "kind.still",
    traits: ["ONTOLOGICAL", "LABELED"],
    trait: { ONTOLOGICAL: {}, LABELED: { name: "Still", description: "One picture." } },
  },
  {
    slug: "source.camera",
    traits: ["ONTOLOGICAL", "LABELED"],
    trait: { ONTOLOGICAL: {}, LABELED: { name: "Camera", description: "Shot on a camera; the bytes came in." } },
  },
  {
    slug: "source.hallucinated",
    traits: ["ONTOLOGICAL", "LABELED"],
    trait: { ONTOLOGICAL: {}, LABELED: { name: "Hallucinated", description: "Made by a faculty or a graph." } },
  },
  {
    slug: "source.stock",
    traits: ["ONTOLOGICAL", "LABELED"],
    trait: { ONTOLOGICAL: {}, LABELED: { name: "Stock", description: "Licensed from a library." } },
  },
  {
    slug: "source.generated",
    traits: ["ONTOLOGICAL", "LABELED"],
    trait: { ONTOLOGICAL: {}, LABELED: { name: "Generated", description: "Made by a generator of ours." } },
  },
];
