import { belt, v } from "@vivalence/typology";

const STATES = {
  stop: "complete",
  tool_calls: "tools",
  length: "length",
  content_filter: "filter",
  error: "error",
};

export function translateTurns(turns) {
  const messages = [];

  for (const turn of turns) {
    if (turn.role === "system") {
      messages.push({ role: "system", content: turn.parts.map(partToContent) });
      continue;
    }
    if (turn.role === "assistant") {
      messages.push(assistantToMessage(turn));
      for (const part of turn.parts.filter((part) => part.type === "tool_result"))
        messages.push(resultToMessage(part));
      continue;
    }
    const results = turn.parts.filter((part) => part.type === "tool_result");
    const remainder = turn.parts.filter((part) => part.type !== "tool_result");
    for (const part of results) messages.push(resultToMessage(part));
    if (remainder.length) messages.push({ role: turn.role, content: remainder.map(partToContent) });
  }

  return messages;
}

function resultToMessage(part) {
  const spoken = belt.hallucinate.speak(part.product);
  return {
    role: "tool",
    tool_call_id: part.id,
    content: `${part.condition === "ERROR" ? "error: " : ""}${spoken}`,
  };
}

function assistantToMessage(turn) {
  const message = { role: "assistant" };
  const content = [];
  const calls = [];
  let reasoning = "";

  for (const part of turn.parts) {
    if (part.type === "tool_result") {
      continue;
    } else if (part.type === "tool_use") {
      calls.push({
        id: part.id,
        type: "function",
        function: { name: part.name, arguments: JSON.stringify(part.input ?? {}) },
      });
    } else if (part.type === "thinking") {
      reasoning += part.text;
    } else {
      content.push(partToContent(part));
    }
  }

  if (content.length) message.content = content;
  if (calls.length) message.tool_calls = calls;
  if (reasoning) message.reasoning = reasoning;
  return message;
}

function partToContent(part) {
  switch (part.type) {
    case "alien":
      return part.block;
    case "text":
      return { type: "text", text: part.text };
    case "image":
      return { type: "image_url", image_url: { url: `data:${part.mime};base64,${part.data}` } };
    case "document":
      return {
        type: "file",
        file: { filename: part.filename ?? "document.pdf", file_data: `data:${part.mime};base64,${part.data}` },
      };
    default:
      return { type: "text", text: typeof part === "string" ? part : JSON.stringify(part) };
  }
}

export const RESPOND = {
  name: "respond",
  description: "Return the final result as structured data.",
};

export function buildParams(model, request, stream = false) {
  const sections = Object.values(request.system ?? {}).map((content) => ({
    type: "text",
    text: typeof content === "string" ? content : JSON.stringify(content),
  }));
  const messages = [
    ...(sections.length ? [{ role: "system", content: sections }] : []),
    ...translateTurns(request.turns),
  ];
  const settings = request.settings ?? {};
  const thinks = model.thinking.some((level) => level !== "none");
  const marks = new Set(request.cache?.marks ?? []);
  const structured = request.output?.schema;
  const tool_choice = structured
    ? { type: "function", function: { name: RESPOND.name } }
    : settings.tool_choice;
  const params = {
    model: model.model ?? model.id,
    messages,
    max_tokens: settings.maxTokens ?? (thinks ? 32000 : 8192),
  };
  if (model.upstream) params.provider = { only: [model.upstream], allow_fallbacks: false };
  if (marks.has("context")) {
    const system = messages.findLast((message) => message.role === "system");
    if (system?.content?.length) system.content.at(-1).cache_control = { type: "ephemeral" };
  }
  if (stream) {
    params.stream = true;
    params.usage = { include: true };
  }
  const effort =
    settings.effort ??
    v.primitives.hallucination.EFFORTS.find((level) => model.thinking.includes(level));
  if (!model.thinking.includes(effort))
    throw new Error(
      `[openrouter] '${model.id}' thinks at ${model.thinking.join(" · ")}, not ${effort}`,
    );
  params.reasoning = effort === "none" ? { enabled: false } : { effort };
  if (request.tools?.length) params.tools = translateTools(request.tools);
  if (structured)
    params.tools = [
      ...(params.tools ?? []),
      { type: "function", function: { name: RESPOND.name, description: RESPOND.description, parameters: structured } },
    ];
  if (tool_choice) params.tool_choice = tool_choice;
  return params;
}

const plain = (schema) =>
  Array.isArray(schema)
    ? schema.map(plain)
    : schema && typeof schema === "object"
    ? Object.fromEntries(Object.entries(schema).filter(([key]) => key !== "$id").map(([key, held]) => [key, plain(held)]))
    : schema;

export function translateTools(tools) {
  return tools.map((declaration) => ({
    type: "function",
    function: {
      name: declaration.name,
      description: declaration.valence ?? "",
      parameters: plain(declaration.input ?? { type: "object" }),
    },
  }));
}

export const fault = (error) =>
  Object.assign(new Error(`openrouter ${error.status ?? ""} ${error.error?.metadata?.raw ?? error.message}`.trim(), { cause: error }), {
    kind: error.status === 429 ? "throttled" : [502, 503, 529].includes(error.status) ? "overloaded" : "request",
    retryable: [408, 429, 500, 502, 503, 529].includes(error.status),
    provider: { status: error.status, message: error.message },
  });

const counted = (usage) => [
  { name: "input", unit: "tokens", amount: usage.prompt_tokens },
  { name: "output", unit: "tokens", amount: usage.completion_tokens },
  ...(usage.prompt_tokens_details === undefined
    ? []
    : [{ name: "cached", unit: "tokens", amount: usage.prompt_tokens_details.cached_tokens }]),
  ...(usage.cost === undefined ? [] : [{ name: "cost", unit: "usd", amount: usage.cost }]),
];

export function translateResponse(response) {
  const choice = response.choices[0];
  const parts = [];
  if (choice.message.reasoning) parts.push({ type: "thinking", text: choice.message.reasoning });
  if (choice.message.content) parts.push({ type: "text", text: choice.message.content });
  for (const call of choice.message.tool_calls ?? []) {
    parts.push({
      type: "tool_use",
      id: call.id,
      name: call.function.name,
      input: JSON.parse(call.function.arguments || "{}"),
    });
  }
  return {
    role: choice.message.role,
    parts,
    meta: {
      state: STATES[choice.finish_reason] ?? "error",
      usage: counted(response.usage),
      provider: {
        finish_reason: choice.finish_reason,
        model: response.model,
        usage: response.usage,
      },
    },
  };
}

export function streamTranslator() {
  const opening = belt.fn.once((packets, role) => packets.push({ event: "/turn/open", turn: { role } }));
  let index = -1;
  let current = null;
  let closing = null;
  let held = null;

  function close(packets) {
    if (held !== null) {
      packets.push({ event: "/part/delta", index, part: { input: held ? JSON.parse(held) : {} } });
      held = null;
    }
    packets.push({ event: "/part/close", index });
  }

  function open(kind, part, packets) {
    if (current !== null) close(packets);
    index += 1;
    current = kind;
    packets.push({ event: "/part/open", index, part });
  }

  function translate(chunk) {
    const packets = [];
    const choice = chunk.choices?.[0];
    const delta = choice?.delta;

    if (delta) opening(packets, delta.role ?? "assistant");

    if (delta?.reasoning) {
      if (current !== "thinking") open("thinking", { type: "thinking", text: "" }, packets);
      packets.push({ event: "/part/delta", index, part: { text: delta.reasoning } });
    }

    if (delta?.content) {
      if (current !== "text") open("text", { type: "text", text: "" }, packets);
      packets.push({ event: "/part/delta", index, part: { text: delta.content } });
    }

    for (const call of delta?.tool_calls ?? []) {
      const kind = `tool_use:${call.index}`;
      if (current !== kind) {
        const part = { type: "tool_use", id: call.id, name: call.function?.name, input: {} };
        open(kind, part, packets);
        held = "";
      }
      if (call.function?.arguments) held += call.function.arguments;
    }

    if (choice?.finish_reason) {
      if (current !== null) {
        close(packets);
        current = null;
      }
      closing = {
        event: "/turn/close",
        turn: {
          meta: {
            state: STATES[choice.finish_reason] ?? "error",
            provider: { finish_reason: choice.finish_reason, model: chunk.model },
          },
        },
      };
    }

    if (chunk.usage && closing) {
      closing.turn.meta.usage = counted(chunk.usage);
      closing.turn.meta.provider.usage = chunk.usage;
      packets.push(closing);
      closing = null;
    }

    return packets;
  }

  function flush() {
    if (!closing) return [];
    const packets = [closing];
    closing = null;
    return packets;
  }

  return { translate, flush };
}

const criteria = (question) => (question.options ? { criteria: question.options } : question.levels ? { criteria: question.levels } : {});

export function translateChoice(model, { system, questions }) {
  return {
    model: model.id,
    state: system,
    questions: Object.fromEntries(
      Object.entries(questions).map(([key, question]) => [key, { type: question.type, instructions: question.ask, ...criteria(question) }]),
    ),
  };
}

const folded = {
  choice: (answer, question) => Object.fromEntries(Object.keys(question.options).map((name) => [name, answer.probabilities[name] ?? 0])),
  score: (answer, question) => question.levels.map((_, index) => answer.probabilities[String(index)] ?? 0),
  noul: (answer) => answer.noul,
};

export function readChoice(response, { questions }) {
  return Object.fromEntries(
    Object.entries(questions).map(([key, question]) => {
      const answer = response.answers?.[key];
      if (!answer) throw new Error(`[openrouter] ${response.model} answered no "${key}"`);
      return [key, folded[answer.type](answer, question)];
    }),
  );
}

const dataUrl = (image) => `data:${image.mime};base64,${image.data}`;

export function buildPicture(model, request) {
  const { size, aspect, count, format, background, ...rest } = request.settings ?? {};
  return {
    model: model.id,
    prompt: request.prompt,
    ...(request.images.length && { input_references: request.images.map((reference) => ({ type: "image_url", image_url: { url: dataUrl(reference.image) } })) }),
    ...(aspect && { aspect_ratio: aspect }),
    ...(size && { size }),
    ...(count && { n: count }),
    ...(format && { output_format: format }),
    ...(background && { background }),
    ...rest,
  };
}

export function translatePicture(body) {
  return {
    images: body.data.map(({ b64_json, media_type }) => ({ type: "image", mime: media_type, data: b64_json })),
    ...(body.usage && { meta: { usage: counted(body.usage), provider: { usage: body.usage } } }),
  };
}
