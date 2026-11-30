export const split = (count, rate) => {
  if (!Number.isInteger(count)) throw new Error(`a timecode counts whole frames, not ${count}`);
  if (!Number.isInteger(rate) || rate < 1) throw new Error(`a timecode needs a whole rate above 0, not ${rate}`);
  const whole = Math.abs(count);
  return {
    sign: count < 0 ? "-" : "+",
    hours: Math.floor(whole / (rate * 3600)),
    minutes: Math.floor(whole / (rate * 60)) % 60,
    seconds: Math.floor(whole / rate) % 60,
    frames: whole % rate,
  };
};

export const short = (count, rate) => {
  const parts = split(count, rate);
  return [
    parts.sign === "-" ? "-" : "",
    [parts.hours * 60 + parts.minutes, parts.seconds, parts.frames].map((part) => String(part).padStart(2, "0")).join(":"),
  ].join("");
};

export const long = (count, rate) => {
  const parts = split(count, rate);
  return [
    parts.sign === "-" ? "-" : "",
    [parts.hours, parts.minutes, parts.seconds, parts.frames].map((part) => String(part).padStart(2, "0")).join(":"),
  ].join("");
};

export const offset = (count, rate) => `${split(count, rate).sign}${short(Math.abs(count), rate)}`;

export const read = (text, rate) => {
  if (!Number.isInteger(rate) || rate < 1) throw new Error(`a timecode needs a whole rate above 0, not ${rate}`);
  const found = /^([+-]?)(\d+):(\d{2}):(\d{2,3})(?::(\d{2,3}))?$/.exec(text.trim());
  if (found === null) throw new Error(`${text} is not a timecode: mm:ss:ff or hh:mm:ss:ff`);
  const [, sign, ...fields] = found;
  const [hours, minutes, seconds, frames] = fields[3] === undefined
    ? [0, ...fields.slice(0, 3).map(Number)]
    : fields.map(Number);
  if (fields[3] !== undefined && minutes > 59) throw new Error(`${text} has ${minutes} minutes`);
  if (seconds > 59) throw new Error(`${text} has ${seconds} seconds`);
  if (frames >= rate) throw new Error(`${text} has ${frames} frames at ${rate} a second`);
  const count = ((hours * 60 + minutes) * 60 + seconds) * rate + frames;
  return sign === "-" ? -count : count;
};
