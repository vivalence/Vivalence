import { capture } from "./spawn.js";

const fraction = (text) => {
  const [numerator, denominator] = text.split("/").map(Number);
  return Math.round((numerator / denominator) * 1000) / 1000;
};

export async function probe(engine, path) {
  const stdout = await capture(engine, "probe", {
    args: ["-v", "error", "-print_format", "json", "-show_format", "-show_streams", path],
  });
  const { format, streams } = JSON.parse(new TextDecoder().decode(stdout));
  const picture = streams.find((stream) => stream.codec_type === "video" && stream.disposition.attached_pic === 0);
  const sound = streams.find((stream) => stream.codec_type === "audio");
  return {
    seconds: Number(format.duration) || 0,
    rate: picture ? fraction(picture.avg_frame_rate) || fraction(picture.r_frame_rate) : null,
    width: picture ? picture.width : null,
    height: picture ? picture.height : null,
    pictures: picture !== undefined,
    sounds: sound !== undefined,
    codecs: { picture: picture ? picture.codec_name : null, sound: sound ? sound.codec_name : null },
  };
}
