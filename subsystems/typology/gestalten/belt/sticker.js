const STICKER = /(?<=^|\s)@([\w.-]+(?:\/[\w.:,-]*)*)/g;

export const stuck = (text) =>
  [...text.matchAll(STICKER)].map((held) => ({
    from: held.index,
    to: held.index + held[0].length,
    nature: held[1].replace(/[.:,/-]+$/, ""),
  }));
