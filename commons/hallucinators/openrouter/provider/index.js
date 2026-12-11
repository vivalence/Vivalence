import { OpenAI } from "openai";
import { v } from "@vivalence/typology";
import {
  buildParams,
  buildPicture,
  fault,
  readChoice,
  RESPOND,
  streamTranslator,
  translateChoice,
  translatePicture,
  translateResponse,
} from "./translate.js";

const DECISIONS = "https://openrouter.ai/api/alpha/decisions";
const IMAGES = "https://openrouter.ai/api/v1/images";

function extractObject(turn, schema) {
  const done = turn.parts.find((part) =>
    part.type === "tool_use" && part.name === RESPOND.name
  );
  if (!done) return turn;
  const data = schema ? v.fill(schema, done.input) : done.input;
  return {
    role: "assistant",
    parts: [{ type: "object", data }],
    meta: { ...turn.meta, state: "complete" },
  };
}

const Tune = v.primitives.hallucination.Tune;

const Dialogue = v.object({
  type: v.const("dialogue"),
  id: v.string(),
  model: v.string().optional(),
  upstream: v.string().optional(),
  tune: Tune,
  context: v.integer(),
  thinking: v.array(v.primitives.hallucination.Effort, { minItems: 1 }).default(["none"]),
});

const Choice = v.object({
  type: v.const("choice"),
  id: v.string(),
  tune: Tune,
  context: v.integer(),
  options: v.integer({ minimum: 2 }),
  choices: v.union([v.integer({ minimum: 1 }), v.null()]),
});

const Picture = v.object({
  type: v.const("picture"),
  id: v.string(),
  tune: Tune,
  limits: v.object({
    references: v.integer(),
    mask: v.boolean(),
    aspects: v.array(v.string()),
  }),
});

const Faculties = v.array(v.union([Dialogue, Choice, Picture]));

export default async function provider(service) {
  const faculties = Faculties.fill(service.faculties);
  const [violation] = v.faults(Faculties, faculties);
  if (violation) throw new Error(`[openrouter] faculties${violation.at} ${violation.reason}`);
  const client = new OpenAI({
    apiKey: service.secrets.key,
    baseURL: "https://openrouter.ai/api/v1",
  });

  function makeDialogue(model) {
    const render = async (request, { signal } = {}) => {
      const body = buildParams(model, request);
      try {
        const answer = await client.chat.completions.create(body, { signal });
        const turn = translateResponse(answer);
        return request.output?.schema
          ? extractObject(turn, request.output.schema)
          : turn;
      } catch (error) {
        throw fault(error);
      }
    };

    const stream = async (request, { signal } = {}) => {
      const body = buildParams(model, request, true);
      let raw;
      try {
        raw = await client.chat.completions.create(body, { signal });
      } catch (error) {
        throw fault(error);
      }
      return (async function* () {
        const translator = streamTranslator();
        for await (const chunk of raw) {
          for (const packet of translator.translate(chunk)) yield packet;
        }
        for (const packet of translator.flush()) yield packet;
      })();
    };

    return { render, stream };
  }

  function makeChoice(model) {
    const render = async (round, { signal } = {}) => {
      const sent = translateChoice(model, round);
      const response = await fetch(DECISIONS, {
        method: "POST",
        signal,
        headers: { authorization: `Bearer ${service.secrets.key}`, "content-type": "application/json" },
        body: JSON.stringify(sent),
      }).catch((error) => { throw fault(error); });
      const body = await response.json().catch(() => ({}));
      if (!response.ok) throw fault(Object.assign(new Error(body.error?.message ?? response.statusText), { status: response.status }));
      return readChoice(body, round);
    };
    return render;
  }

  function makePicture(model) {
    const render = async (request, { signal } = {}) => {
      if (request.mask) throw new Error(`[openrouter] ${model.id}: openrouter paints no mask`);
      if (request.settings?.aspect && !model.limits.aspects.includes(request.settings.aspect)) {
        throw new Error(`[openrouter] ${model.id} paints ${model.limits.aspects.join(" · ")}, not ${request.settings.aspect}`);
      }
      const sent = buildPicture(model, request);
      const response = await fetch(IMAGES, {
        method: "POST",
        signal,
        headers: { Authorization: `Bearer ${service.secrets.key}`, "Content-Type": "application/json" },
        body: JSON.stringify(sent),
      }).catch((error) => { throw fault(error); });
      const body = await response.json().catch(() => ({}));
      if (!response.ok) throw fault(Object.assign(new Error(body.error?.message ?? response.statusText), { status: response.status }));
      return translatePicture(body);
    };
    return render;
  }

  const dialogue = (model) => {
    const { render, stream } = makeDialogue(model);
    const sides = {
      in: [
        { type: "text" },
        { type: "image" },
        { type: "document" },
        { type: "tool_use" },
        { type: "tool_result" },
        { type: "thinking" },
      ],
      out: [
        { type: "text" },
        { type: "tool_use" },
        ...(model.thinking.some((effort) => effort !== "none") ? [{ type: "thinking" }] : []),
      ],
    };
    return {
      ...model,
      type: "dialogue",
      id: model.id,
      ...(model.model && { model: model.model }),
      ...(model.upstream && { upstream: model.upstream }),
      tune: model.tune,
      context: model.context,
      channels: {
        stream: { ...sides, via: stream },
        render: {
          in: sides.in,
          out: [...sides.out, { type: "object" }],
          via: render,
        },
      },
    };
  };

  const choice = (model) => ({
    ...model,
    type: "choice",
    id: model.id,
    tune: model.tune,
    context: model.context,
    options: model.options,
    choices: model.choices,
    channels: {
      render: {
        in: [{ type: "text" }, { type: "object" }],
        out: [{ type: "object" }],
        via: makeChoice(model),
      },
    },
  });

  const picture = (model) => ({
    ...model,
    type: "picture",
    id: model.id,
    tune: model.tune,
    channels: {
      render: {
        in: [{ type: "text" }, { type: "image", count: model.limits.references }],
        out: [{ type: "image" }],
        via: makePicture(model),
      },
    },
  });

  const TYPES = { dialogue, choice, picture };

  return faculties.map((entry) => TYPES[entry.type](entry));
}
