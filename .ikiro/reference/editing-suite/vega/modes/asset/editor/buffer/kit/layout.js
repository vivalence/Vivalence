export const DESK = 960;

export const desk = (width) => {
  if (!Number.isFinite(width) || width < 0) throw new Error(`a surface's width is a length in px, not ${width}`);
  return width >= DESK;
};
