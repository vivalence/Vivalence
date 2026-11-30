export default [
  {
    slug: "harbour-cut",
    symbols: [{ slug: "cut" }],
    traits: ["LABELED", "SEQUENCED"],
    trait: {
      LABELED: { name: "Harbour, the cut" },
      SEQUENCED: {
        subject: "harbour",
        sections: [
          { name: "casting", decisions: ["recast-mara"] },
          { name: "grade", decisions: ["dawn-warmer"] },
        ],
        off: [],
      },
    },
  },
];
