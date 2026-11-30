export const RESTING = { phone: 22, desk: 40 };

export const STEPS = [10 / 22, 1, 48 / 22];

export const RULED = [1, 2, 5, 10, 30, 60];

export const TICK = 40;

export const GAPS = { phone: TICK, desk: 2 * TICK };

export const pace = (session) => RESTING[session.layout] * session.zoom;

export const finer = (session) => STEPS.find((step) => step > session.zoom + 0.001) ?? STEPS[0];

export const pinched = (session, scale) => {
  if (scale > 1.2) return STEPS.find((step) => step > session.zoom + 0.001) ?? STEPS.at(-1);
  if (scale < 0.83) return STEPS.findLast((step) => step < session.zoom - 0.001) ?? STEPS[0];
  return session.zoom;
};

export const ruled = (session) =>
  RULED.find((seconds) => seconds * pace(session) >= TICK) ?? RULED.at(-1);

export const labelled = (session) =>
  RULED.find((seconds) => seconds * pace(session) >= GAPS[session.layout]) ?? RULED.at(-1);

export const pixels = (session, frames) => (frames / session.frame.rate) * pace(session);

export const frames = (session, pixels) =>
  Math.round((pixels / pace(session)) * session.frame.rate);
