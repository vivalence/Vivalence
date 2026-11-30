import { Vector } from "@vivalence/typology";
import { COMMIT, EVENT, PEAKS } from "../schematics.js";
import * as media from "../media/index.js";

export const aperture = new Vector()
  .open(
    {
      nature: "/receive",
      valence: 'A dropped or recorded file: its bytes are the request body, its name the x-viva-name header (url-encoded). It lands under intake/ with its true media type, is recorded as a File of this mode and probed through the ffmpeg service; each stage is an event, a refusal is the last. Example: POST /receive with x-viva-name: pier.mp4',
      yields: EVENT,
    },
    (ctx) => media.answer.events(ctx, media.intake.receive(ctx)),
  )
  .open(
    {
      nature: "/commit",
      valence: 'Mint a received file as a SOURCED asset — its slug from the file name unless given, its kind.* from its streams — and keep its take at once. Answers { refused, answer } with the literal. Example: { path: "intake/pier.d10ff661.mp4", slug: "pier" }',
      input: COMMIT,
    },
    (ctx) => media.answer.plain(ctx, () => media.take.commit(ctx)),
  )
  .open(
    {
      nature: "/bring",
      valence: 'Bytes that stand as the take of an asset this machine cannot make: the request body, the x-viva-name header, and the x-viva-asset header naming the asset. The take is written at the asset\'s current stamp. Example: POST /bring with x-viva-name: dusk.mp4, x-viva-asset: dusk',
      yields: EVENT,
    },
    (ctx) => media.answer.events(ctx, media.take.bring(ctx)),
  )
  .open(
    {
      nature: "/media/:id",
      valence: "A File's bytes by its id, ranged: 200 with the whole, 206 with a Range, the File's own media type, a stream. GET, with the access token in the query. Example: GET /media/01a25912-c3b7-74d4-a5d2-6a2d7aefe7fa?token=…",
    },
    (ctx) => media.serve.bytes(ctx),
  )
  .open(
    {
      nature: "/strip/:id",
      valence: "One picture of count frames of a File side by side, each height high; made once, kept by the File's hash. GET with ?count=8&height=90 and the token. Example: GET /strip/01a25912-c3b7-74d4-a5d2-6a2d7aefe7fa?count=8&height=90",
    },
    (ctx) => media.kept.strip(ctx),
  )
  .open(
    {
      nature: "/poster/:id",
      valence: "One frame of a File, height high; made once, kept by the File's hash. GET with ?height=180 and the token. Example: GET /poster/01a25912-c3b7-74d4-a5d2-6a2d7aefe7fa?height=180",
    },
    (ctx) => media.kept.poster(ctx),
  )
  .open(
    {
      nature: "/peaks",
      valence: 'A sound\'s wave as numbers: buckets numbers from 0 to 1, each the loudest sample of its slice; made once, kept by the File\'s hash. Answers { refused, answer }. Example: { id: "01a25912-c3b7-74d4-a5d2-6a2d7aefe7fa", buckets: 64 }',
      input: PEAKS,
    },
    (ctx) => media.answer.plain(ctx, () => media.kept.peaks(ctx)),
  )
  .open(
    {
      nature: "/fonts",
      valence: "The @font-face rules of the package's faces, each file's address carrying the request's own token. GET. Example: GET /fonts?token=…",
    },
    (ctx) => media.fonts.sheet(ctx),
  )
  .open(
    {
      nature: "/fonts/:family/:file",
      valence: "One font file of the package's faces. GET. Example: GET /fonts/Poppins/Poppins-SemiBold.ttf?token=…",
    },
    (ctx) => media.fonts.file(ctx),
  );
