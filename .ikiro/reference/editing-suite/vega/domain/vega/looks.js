export const LOOKS = {
  none: [
    [1, 0, 0, 0],
    [0, 1, 0, 0],
    [0, 0, 1, 0],
  ],
  warm: [
    [1.256, -0.041, -0.009, 0.06],
    [0, 1.068, -0.008, 0.025],
    [-0.016, -0.009, 0.795, -0.02],
  ],
  cold: [
    [0.807, 0.03, 0.003, -0.01],
    [0.04, 0.959, 0.051, 0.015],
    [0.013, 0.176, 1.011, 0.07],
  ],
  mono: [
    [0.2339, 0.7867, 0.0794, -0.02],
    [0.2339, 0.7867, 0.0794, -0.02],
    [0.2339, 0.7867, 0.0794, -0.02],
  ],
  fade: [
    [0.5, 0.2, 0.05, 0.16],
    [0.06, 0.62, 0.05, 0.16],
    [0.06, 0.2, 0.42, 0.14],
  ],
  film: [
    [1.08, 0.08, 0, -0.02],
    [0.02, 0.98, 0.02, 0.035],
    [0, 0.1, 0.8, 0.05],
  ],
  neon: [
    [1.78, -0.58, -0.06, 0.05],
    [-0.16, 1.27, -0.05, -0.06],
    [-0.18, -0.6, 1.99, 0.12],
  ],
};

export function adjusted({ saturation, contrast, brightness }) {
  for (const value of [saturation, contrast, brightness]) {
    if (!Number.isFinite(value)) throw new TypeError(`an adjustment is a number, not ${value}`);
  }
  return [0, 1, 2].map((out) => [
    ...[0.2126, 0.7152, 0.0722].map((weight, into) =>
      contrast * ((1 - saturation) * weight + (out === into ? saturation : 0))
    ),
    0.5 * (1 - contrast) + brightness,
  ]);
}

export function composed(first, second) {
  return second.map((channel) =>
    [0, 1, 2, 3].map((into) =>
      channel[0] * first[0][into] +
      channel[1] * first[1][into] +
      channel[2] * first[2][into] +
      (into === 3 ? channel[3] : 0)
    )
  );
}

export function blended(transform, amount) {
  if (!(amount >= 0 && amount <= 1)) {
    throw new RangeError(`an amount lies in 0 to 1, not ${amount}`);
  }
  return transform.map((channel, out) =>
    channel.map((value, into) => LOOKS.none[out][into] + (value - LOOKS.none[out][into]) * amount)
  );
}

export function filter(transform) {
  const gains = transform.flatMap((channel, out) =>
    channel.map((value, into) => {
      if (!(value >= -2 && value <= 2)) {
        throw new RangeError(`ffmpeg mixes a gain in -2 to 2, not ${value}`);
      }
      return `${["r", "g", "b"][out]}${["r", "g", "b", "a"][into]}=${value.toFixed(4)}`;
    })
  );
  return `format=gbrap,colorchannelmixer=${gains.join(":")}`;
}

export function matrix(transform) {
  return [
    ...transform.flatMap((channel) => [channel[0], channel[1], channel[2], 0, channel[3]]),
    ...[0, 0, 0, 1, 0],
  ].map((value) => Number(value.toFixed(4))).join(" ");
}
