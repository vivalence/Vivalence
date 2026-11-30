export const CHARACTERS = "" +
  " !\"#$%&'()*+,-./0123456789:;<=>?@ABCDEFGHIJKLMNOPQRSTUVWXYZ[\\]^_`abcdefghijklmnopq" +
  "rstuvwxyz{|}~\u00A0¡¢£¤¥¦§¨©ª«¬\u00AD®¯°±²³´µ¶·¸¹º»¼½¾¿ÀÁÂÃÄÅÆÇÈÉÊËÌÍÎÏÐÑÒÓÔÕÖ×ØÙÚÛÜ" +
  "ÝÞßàáâãäåæçèéêëìíîïðñòóôõö÷øùúûüýþÿĀāĂăĄąĆćĈĉĊċČčĎďĐđĒēĔĕĖėĘęĚěĜĝĞğĠġĢģĤĥĦħĨĩĪīĬĭĮįİ" +
  "ıĲĳĴĵĶķĸĹĺĻļĽľĿŀŁłŃńŅņŇňŉŊŋŌōŎŏŐőŒœŔŕŖŗŘřŚśŜŝŞşŠšŢţŤťŦŧŨũŪūŬŭŮůŰűŲųŴŵŶŷŸŹźŻżŽžſ‘’“”–" +
  "—…€•";

export const FACES = {
  anton: {
    name: "Anton",
    family: "Anton, Impact, sans-serif",
    file: null,
    weight: 400,
    ascent: 1009,
    descent: 211,
    advances: [
      176, 270, 370, 626, 547, 693, 576, 185, 313, 313, 281, 533, 168, 294, 185, 396, 536, 381, 502,
      530, 500, 537, 542, 392, 535, 542, 202, 202, 533, 533, 533, 525, 775, 508, 552, 554, 553, 416,
      398, 551, 555, 288, 331, 537, 380, 717, 542, 546, 502, 546, 539, 517, 461, 547, 523, 814, 482,
      473, 397, 282, 396, 282, 483, 552, 333, 504, 520, 495, 520, 511, 289, 519, 524, 274, 280, 478,
      274, 771, 523, 511, 519, 518, 358, 471, 305, 522, 437, 669, 434, 448, 351, 370, 271, 370, 525,
      176, 270, 517, 535, 548, 473, 271, 484, 333, 784, 325, 371, 533, 0, 784, 552, 347, 533, 318,
      326, 333, 471, 576, 333, 333, 245, 330, 371, 624, 645, 691, 525, 508, 508, 508, 508, 508, 508,
      713, 554, 416, 416, 416, 416, 288, 288, 288, 288, 559, 542, 546, 546, 546, 546, 546, 533, 546,
      547, 547, 547, 547, 473, 502, 550, 504, 504, 504, 504, 504, 504, 753, 495, 511, 511, 511, 511,
      274, 274, 274, 274, 511, 523, 511, 511, 511, 511, 511, 533, 511, 522, 522, 522, 522, 448, 519,
      448, 508, 504, 508, 504, 508, 504, 554, 495, 554, 495, 554, 495, 554, 495, 553, 660, 559, 520,
      416, 511, 416, 511, 416, 511, 415, 511, 416, 511, 551, 519, 551, 519, 551, 519, 551, 519, 555,
      524, 555, 524, 288, 274, 288, 274, 288, 274, 288, 274, 288, 274, 626, 553, 331, 280, 537, 478,
      517, 380, 274, 380, 274, 432, 429, 426, 426, 383, 286, 542, 523, 542, 523, 542, 523, 655, 553,
      523, 546, 511, 546, 511, 546, 511, 688, 765, 539, 358, 539, 358, 539, 358, 517, 471, 517, 471,
      517, 471, 517, 471, 461, 305, 461, 461, 461, 304, 547, 522, 547, 522, 547, 522, 547, 522, 547,
      522, 547, 522, 814, 669, 473, 448, 473, 397, 351, 397, 351, 397, 351, 288, 168, 168, 345, 345,
      500, 1000, 553, 531, 348,
    ],
  },
  inter: {
    name: "Inter",
    family: "Inter, sans-serif",
    file: "Inter/Inter-Variable.ttf",
    weight: 600,
    ascent: 969,
    descent: 241,
    advances: [
      226, 238, 449, 616, 640, 906, 634, 266, 321, 321, 513, 646, 236, 440, 236, 351, 638, 381, 586,
      613, 644, 592, 606, 538, 603, 606, 236, 239, 646, 646, 646, 553, 996, 693, 642, 725, 697, 598,
      572, 734, 715, 250, 553, 668, 550, 882, 720, 748, 625, 748, 644, 640, 627, 704, 688, 981, 680,
      674, 627, 321, 351, 321, 454, 468, 277, 541, 587, 545, 587, 553, 349, 587, 573, 232, 233, 536,
      232, 869, 573, 570, 587, 587, 356, 505, 350, 573, 540, 796, 527, 540, 508, 421, 330, 421, 646,
      226, 241, 545, 601, 722, 537, 287, 538, 573, 888, 436, 586, 646, 0, 635, 395, 432, 646, 393,
      406, 277, 583, 568, 236, 306, 266, 459, 586, 768, 799, 853, 553, 693, 693, 693, 693, 693, 693,
      1000, 725, 598, 598, 598, 598, 250, 250, 250, 250, 740, 720, 748, 748, 748, 748, 748, 646,
      748, 704, 704, 704, 704, 674, 629, 613, 541, 541, 541, 541, 541, 541, 880, 545, 553, 553, 553,
      553, 232, 232, 232, 232, 566, 573, 570, 570, 570, 570, 570, 646, 570, 573, 573, 573, 573, 540,
      587, 540, 693, 541, 693, 541, 693, 541, 725, 545, 725, 545, 725, 545, 725, 545, 697, 702, 740,
      587, 598, 553, 598, 553, 598, 553, 598, 553, 598, 553, 734, 587, 734, 587, 734, 587, 734, 587,
      715, 573, 761, 573, 250, 232, 250, 232, 250, 232, 250, 232, 250, 232, 803, 465, 553, 233, 668,
      536, 533, 550, 232, 550, 232, 550, 348, 547, 388, 586, 232, 720, 573, 720, 573, 720, 573, 611,
      720, 573, 748, 570, 748, 570, 748, 570, 1014, 940, 644, 356, 644, 356, 644, 356, 640, 505,
      640, 505, 640, 505, 640, 505, 627, 350, 627, 416, 627, 350, 704, 573, 704, 573, 704, 573, 704,
      573, 704, 573, 704, 573, 981, 796, 674, 540, 674, 627, 508, 627, 508, 627, 508, 283, 215, 215,
      402, 397, 500, 1000, 709, 652, 452,
    ],
  },
  poppins: {
    name: "Poppins",
    family: "Poppins, sans-serif",
    file: "Poppins/Poppins-SemiBold.ttf",
    weight: 600,
    ascent: 1050,
    descent: 350,
    advances: [
      238, 354, 364, 887, 654, 829, 778, 195, 485, 485, 518, 674, 254, 583, 260, 486, 646, 362, 574,
      599, 661, 644, 640, 548, 643, 626, 263, 324, 584, 738, 567, 538, 1051, 716, 643, 768, 717,
      532, 530, 768, 717, 278, 570, 663, 459, 899, 735, 785, 608, 787, 641, 609, 577, 697, 711,
      1024, 686, 636, 576, 497, 756, 496, 680, 790, 271, 678, 678, 602, 678, 617, 345, 678, 661,
      278, 278, 584, 278, 1048, 661, 638, 678, 678, 404, 545, 388, 661, 599, 844, 540, 605, 483,
      508, 309, 508, 592, 238, 354, 663, 654, 561, 636, 350, 582, 338, 785, 462, 521, 681, 0, 516,
      402, 444, 676, 360, 357, 250, 678, 666, 270, 295, 228, 450, 521, 730, 757, 811, 538, 716, 716,
      716, 716, 716, 716, 937, 768, 532, 532, 532, 532, 278, 278, 278, 278, 726, 735, 785, 785, 785,
      785, 785, 670, 785, 697, 697, 697, 697, 636, 608, 727, 678, 678, 678, 678, 678, 678, 1077,
      602, 617, 617, 617, 617, 290, 290, 290, 290, 638, 661, 638, 638, 638, 638, 638, 648, 634, 661,
      661, 661, 661, 605, 678, 605, 716, 678, 716, 678, 716, 678, 768, 602, 722, 556, 768, 602, 768,
      602, 717, 806, 726, 684, 532, 617, 532, 617, 532, 617, 532, 617, 532, 617, 778, 611, 768, 678,
      768, 678, 769, 678, 722, 611, 722, 611, 278, 290, 278, 290, 278, 290, 278, 278, 278, 290, 834,
      556, 556, 310, 673, 584, 556, 459, 278, 460, 278, 491, 449, 459, 345, 463, 290, 735, 661, 747,
      661, 735, 661, 611, 722, 611, 785, 638, 785, 638, 785, 638, 1072, 1052, 641, 404, 649, 404,
      641, 404, 609, 545, 667, 556, 609, 545, 609, 545, 577, 388, 577, 391, 611, 333, 697, 661, 697,
      661, 697, 661, 697, 661, 697, 661, 697, 661, 1024, 844, 636, 605, 636, 576, 483, 576, 483,
      576, 483, 333, 275, 275, 477, 477, 702, 927, 695, 799, 480,
    ],
  },
  mono: {
    name: "Victor Mono",
    family: "Victor Mono, monospace",
    file: "VictorMono/VictorMono-Regular.ttf",
    weight: 400,
    ascent: 1000,
    descent: 227,
    advances: [
      545, 545, 545, 545, 545, 545, 545, 545, 545, 545, 545, 545, 545, 545, 545, 545, 545, 545, 545,
      545, 545, 545, 545, 545, 545, 545, 545, 545, 545, 545, 545, 545, 545, 545, 545, 545, 545, 545,
      545, 545, 545, 545, 545, 545, 545, 545, 545, 545, 545, 545, 545, 545, 545, 545, 545, 545, 545,
      545, 545, 545, 545, 545, 545, 545, 545, 545, 545, 545, 545, 545, 545, 545, 545, 545, 545, 545,
      545, 545, 545, 545, 545, 545, 545, 545, 545, 545, 545, 545, 545, 545, 545, 545, 545, 545, 545,
      545, 545, 545, 545, 545, 545, 545, 545, 545, 545, 545, 545, 545, 0, 545, 545, 545, 545, 545,
      545, 545, 545, 545, 545, 545, 545, 545, 545, 545, 545, 545, 545, 545, 545, 545, 545, 545, 545,
      545, 545, 545, 545, 545, 545, 545, 545, 545, 545, 545, 545, 545, 545, 545, 545, 545, 545, 545,
      545, 545, 545, 545, 545, 545, 545, 545, 545, 545, 545, 545, 545, 545, 545, 545, 545, 545, 545,
      545, 545, 545, 545, 545, 545, 545, 545, 545, 545, 545, 545, 545, 545, 545, 545, 545, 545, 545,
      545, 545, 545, 545, 545, 545, 545, 545, 545, 545, 545, 545, 545, 545, 545, 545, 545, 545, 545,
      545, 545, 545, 545, 545, 545, 545, 545, 545, 545, 545, 545, 545, 545, 545, 545, 545, 545, 545,
      545, 545, 545, 545, 545, 545, 545, 545, 545, 545, 545, 545, 545, 602, 602, 545, 545, 545, 545,
      602, 545, 545, 545, 545, 545, 545, 602, 602, 545, 545, 545, 545, 545, 545, 545, 545, 602, 545,
      545, 545, 545, 545, 545, 545, 545, 545, 545, 545, 545, 545, 545, 545, 545, 545, 545, 545, 545,
      545, 545, 545, 545, 545, 545, 545, 545, 545, 545, 545, 545, 545, 545, 545, 545, 545, 545, 545,
      545, 545, 545, 545, 545, 545, 545, 545, 545, 545, 545, 545, 545, 545, 602, 545, 545, 545, 545,
      545, 545, 545, 545, 545,
    ],
  },
};

export const STYLES = {
  meme: {
    face: "anton",
    case: "upper",
    size: 0.11,
    leading: 1,
    measure: 0.84,
    fill: "white",
    stroke: { colour: "black", width: 0.16 },
    shadow: null,
    chip: null,
    align: "centre",
    pose: { x: 0.5, y: 0.21, scale: 1, turn: 0, opacity: 1, blend: "normal" },
    moves: null,
  },
  caption: {
    face: "inter",
    case: "kept",
    size: 0.042,
    leading: 1.4,
    measure: 0.8,
    fill: "black",
    stroke: null,
    shadow: null,
    chip: { colour: "white", across: 0.35, down: 0.1 },
    align: "centre",
    pose: { x: 0.5, y: 0.8, scale: 1, turn: 0, opacity: 1, blend: "normal" },
    moves: null,
  },
  title: {
    face: "poppins",
    case: "kept",
    size: 0.08,
    leading: 1.15,
    measure: 0.84,
    fill: "white",
    stroke: null,
    shadow: { colour: "black", x: 0, y: 0.04, opacity: 0.5 },
    chip: null,
    align: "centre",
    pose: { x: 0.5, y: 0.42, scale: 1, turn: 0, opacity: 1, blend: "normal" },
    moves: null,
  },
  karaoke: {
    face: "inter",
    case: "kept",
    size: 0.055,
    leading: 1.25,
    measure: 0.84,
    fill: "white",
    stroke: { colour: "black", width: 0.12 },
    shadow: null,
    chip: null,
    align: "centre",
    pose: { x: 0.5, y: 0.78, scale: 1, turn: 0, opacity: 1, blend: "normal" },
    moves: { kind: "sung", colour: "gold", over: 1 },
  },
  typed: {
    face: "mono",
    case: "kept",
    size: 0.045,
    leading: 1.3,
    measure: 0.8,
    fill: "white",
    stroke: null,
    shadow: { colour: "black", x: 0.05, y: 0.05, opacity: 0.8 },
    chip: null,
    align: "left",
    pose: { x: 0.5, y: 0.5, scale: 1, turn: 0, opacity: 1, blend: "normal" },
    moves: { kind: "typed", over: 0.6 },
  },
};

export function measured(text, face) {
  return [...text].reduce(
    (sum, character) => sum + (face.advances[CHARACTERS.indexOf(character)] ?? 1000),
    0,
  ) / 1000;
}

export function hewn(word, face, room) {
  if (measured(word, face) <= room) return [word];
  const characters = [...word];
  let count = 1;
  while (
    count < characters.length &&
    measured(characters.slice(0, count + 1).join(""), face) <= room
  ) count += 1;
  const rest = characters.slice(count).join("");
  return [characters.slice(0, count).join(""), ...hewn(rest, face, room)];
}

export function broken(text, face, room) {
  const verses = [];
  let letters = 0;
  for (const paragraph of text.split("\n")) {
    let current = { text: "", width: 0, first: letters };
    for (const word of paragraph.split(/\s+/).filter(Boolean)) {
      for (const piece of hewn(word, face, room)) {
        const joined = current.text ? `${current.text} ${piece}` : piece;
        if (current.text && measured(joined, face) > room) {
          verses.push(current);
          current = { text: piece, width: measured(piece, face), first: letters };
        } else {
          current = { ...current, text: joined, width: measured(joined, face) };
        }
        letters += [...piece].length;
      }
    }
    verses.push(current);
  }
  return verses;
}

export function laid(params, box) {
  if (!Object.hasOwn(STYLES, params.style)) throw new RangeError(`no text style ${params.style}`);
  if (typeof params.text !== "string") throw new TypeError(`a text is a string: ${params.text}`);
  const look = { ...STYLES[params.style], ...params };
  if (!Object.hasOwn(FACES, look.face)) throw new RangeError(`no face ${look.face}`);
  if (!(look.size > 0)) throw new RangeError(`a text's size is above 0, not ${look.size}`);
  if (!["left", "centre", "right"].includes(look.align)) {
    throw new RangeError(`no alignment ${look.align}`);
  }
  if (!(box.width > 0 && box.height > 0)) throw new RangeError(`a box has a width and a height`);
  const face = FACES[look.face];
  const size = look.size * Math.min(box.width, box.height);
  const text = {
    upper: params.text.toUpperCase(),
    lower: params.text.toLowerCase(),
    kept: params.text,
  }[look.case];
  const verses = broken(text, face, (box.width * look.measure) / size);
  const pitch = size * look.leading;
  const edge = size * (
    0.08 +
    (look.stroke ? look.stroke.width / 2 : 0) +
    (look.chip ? look.chip.across : 0) +
    (look.shadow ? Math.max(Math.abs(look.shadow.x), Math.abs(look.shadow.y)) : 0)
  );
  const width = Math.ceil(Math.max(...verses.map((verse) => verse.width)) * size + 2 * edge);
  const height = Math.ceil(verses.length * pitch + 2 * edge);
  const baseline = (pitch + ((face.ascent - face.descent) / 1000) * size) / 2;
  const x = { left: edge, centre: width / 2, right: width - edge }[look.align];
  return {
    look,
    face,
    size,
    width,
    height,
    verses: verses.map((verse, index) => ({
      ...verse,
      width: verse.width * size,
      x,
      top: edge + index * pitch,
      y: edge + index * pitch + baseline,
    })),
  };
}

export function drawn(layout, paint) {
  const escaped = (text) =>
    String(text)
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;");
  const number = (value) => Number(value.toFixed(2));
  const look = layout.look;
  const anchor = { left: "start", centre: "middle", right: "end" }[look.align];
  const runs = (verse) => {
    let letter = verse.first;
    let previous = paint(verse.first);
    const found = [];
    for (const character of verse.text) {
      const kind = character === " " ? previous : paint(letter);
      if (character !== " ") letter += 1;
      previous = kind;
      if (found.length && found.at(-1).kind === kind) found.at(-1).text += character;
      else found.push({ kind, text: character });
    }
    return found;
  };
  const written = (verse, ink) =>
    `<text x="${number(verse.x + ink.x)}" y="${number(verse.y + ink.y)}" text-anchor="${anchor}" ` +
    `font-family="${escaped(layout.face.family)}" font-weight="${layout.face.weight}" ` +
    `font-size="${number(layout.size)}" ` +
    `fill="${escaped(ink.fill)}" fill-opacity="${ink.opacity}" ` +
    (look.stroke
      ? `stroke="${escaped(ink.edging)}" stroke-opacity="${ink.opacity}" ` +
        `stroke-width="${number(look.stroke.width * layout.size)}" stroke-linejoin="round" `
      : `stroke="none" `) +
    `paint-order="stroke fill">` +
    runs(verse).map((run) => ({
      fill: () => escaped(run.text),
      lit: () => `<tspan fill="${escaped(ink.lit)}">${escaped(run.text)}</tspan>`,
      hidden: () => `<tspan fill-opacity="0" stroke-opacity="0">${escaped(run.text)}</tspan>`,
    })[run.kind]()).join("") +
    `</text>`;
  const chips = look.chip
    ? layout.verses.filter((verse) => verse.text).map((verse) => {
      const across = look.chip.across * layout.size;
      const down = look.chip.down * layout.size;
      const left = {
        start: verse.x - across,
        middle: verse.x - verse.width / 2 - across,
        end: verse.x - verse.width - across,
      }[anchor];
      const top = verse.y - (layout.face.ascent / 1000) * layout.size - down;
      const tall = ((layout.face.ascent + layout.face.descent) / 1000) * layout.size + 2 * down;
      return `<rect x="${number(left)}" y="${number(top)}" ` +
        `width="${number(verse.width + 2 * across)}" height="${number(tall)}" ` +
        `fill="${escaped(look.chip.colour)}"/>`;
    })
    : [];
  const shadows = look.shadow
    ? layout.verses.map((verse) =>
      written(verse, {
        x: look.shadow.x * layout.size,
        y: look.shadow.y * layout.size,
        fill: look.shadow.colour,
        lit: look.shadow.colour,
        edging: look.shadow.colour,
        opacity: look.shadow.opacity,
      })
    )
    : [];
  const texts = layout.verses.map((verse) =>
    written(verse, {
      x: 0,
      y: 0,
      fill: look.fill,
      lit: look.moves && look.moves.colour,
      edging: look.stroke && look.stroke.colour,
      opacity: 1,
    })
  );
  return `<svg xmlns="http://www.w3.org/2000/svg" ` +
    `width="${layout.width}" height="${layout.height}" ` +
    `viewBox="0 0 ${layout.width} ${layout.height}" xml:space="preserve">` +
    [...chips, ...shadows, ...texts].join("") +
    `</svg>`;
}

export function glyphs(params, box) {
  const layout = laid(params, box);
  return { svg: drawn(layout, () => "fill"), width: layout.width, height: layout.height };
}

export function steps(params, box, frames) {
  if (!(Number.isInteger(frames) && frames > 0)) {
    throw new RangeError(`a text lasts whole frames, not ${frames}`);
  }
  const layout = laid(params, box);
  const moves = layout.look.moves;
  if (!moves) return [{ at: 0, svg: drawn(layout, () => "fill") }];
  const letters = layout.verses.reduce(
    (sum, verse) => sum + [...verse.text.replaceAll(" ", "")].length,
    0,
  );
  const ends = {
    sung: layout.verses.flatMap((verse) =>
      verse.text.split(" ").filter(Boolean).map((word, index, words) =>
        verse.first + [...words.slice(0, index + 1).join("")].length
      )
    ),
    typed: [...Array(letters).keys()].map((index) => index + 1),
  }[moves.kind];
  const kinds = { sung: ["lit", "fill"], typed: ["fill", "hidden"] }[moves.kind];
  const answered = ends.map((reach, index) => ({
    at: Math.floor((index * frames * moves.over) / ends.length),
    svg: drawn(layout, (letter) => (letter < reach ? kinds[0] : kinds[1])),
  }));
  return answered.filter((step, index) =>
    index === answered.length - 1 || answered[index + 1].at !== step.at
  );
}

export function fontconfig(folder) {
  return `<?xml version="1.0"?>\n<!DOCTYPE fontconfig SYSTEM "urn:fontconfig:fonts.dtd">\n` +
    `<fontconfig><include ignore_missing="yes">fonts.conf</include>` +
    `<dir>${folder}</dir></fontconfig>\n`;
}

export const FONTS = import.meta.url.replace(/[^/]*$/, "fonts/");

export function sheet(base, query = "") {
  return Object.values(FACES)
    .filter((face) => face.file)
    .map((face) =>
      `@font-face { font-family: "${face.name}"; src: url("${base}/${face.file}${query}"); ` +
      `font-weight: ${face.weight}; font-display: block; }`
    )
    .join("\n");
}
