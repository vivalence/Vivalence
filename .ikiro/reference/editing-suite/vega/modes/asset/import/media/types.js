export const EXTENSIONS = {
  mp4: "video/mp4",
  m4v: "video/mp4",
  mov: "video/quicktime",
  webm: "video/webm",
  mkv: "video/x-matroska",
  avi: "video/x-msvideo",
  ogv: "video/ogg",
  m4a: "audio/mp4",
  mp3: "audio/mpeg",
  aac: "audio/aac",
  wav: "audio/wav",
  ogg: "audio/ogg",
  oga: "audio/ogg",
  opus: "audio/ogg",
  flac: "audio/flac",
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  gif: "image/gif",
  webp: "image/webp",
  bmp: "image/bmp",
  tif: "image/tiff",
  tiff: "image/tiff",
  avif: "image/avif",
};

export const STILLS = ["png", "mjpeg", "webp", "bmp", "tiff", "avif", "jpegls", "jpeg2000"];

export const MEDIA = /^(?:video|audio|image)\/[A-Za-z0-9][A-Za-z0-9.+-]*$/;

export function of(name, declared) {
  const held = EXTENSIONS[name.split(".").pop().toLowerCase()];
  if (held !== undefined) return held;
  const bare = declared.split(";")[0].trim().toLowerCase();
  return MEDIA.test(bare) ? bare : null;
}

export function playable(type, facts) {
  return facts.pictures ? type : type.replace(/^video\//, "audio/");
}
