// Bidirectional translation: vivalence turns/parts ↔ Anthropic messages API
import { belt, v } from "@vivalence/typology";

// --- outbound: turns/parts → Anthropic format ---

const signed = (part) => part.type !== "thinking" || part.signature !== undefined;

export function translateTurns(turns) {
  const system = [];
  const messages = [];

  for (const turn of turns) {
    const parts = turn.parts.filter(signed);
    if (turn.role === "system") {
      for (const part of parts) {
        system.push(partToAnthropic(part));
      }
      continue;
    }
    if (parts.length === 0) continue;
    if (turn.role === "assistant" && parts.some((part) => part.type === "tool_result")) {
      const results = parts.filter((part) => part.type === "tool_result");
      const remainder = parts.filter((part) => part.type !== "tool_result");
      if (remainder.length)
        messages.push({ role: "assistant", content: remainder.map(partToAnthropic) });
      messages.push({ role: "user", content: results.map(partToAnthropic) });
      continue;
    }
    messages.push({
      role: turn.role,
      content: parts.map(partToAnthropic),
    });
  }

  return { system, messages };
}

const STATES = {
  end_turn: "complete",
  stop_sequence: "complete",
  tool_use: "tools",
  max_tokens: "length",
  refusal: "filter",
};

function partToAnthropic(part) {
  switch (part.type) {
    case "alien":
      return part.block;
    case "text":
      return { type: "text", text: part.text };
    case "thinking":
      return { type: "thinking", thinking: part.text, signature: part.signature };
    case "image":
      return {
        type: "image",
        source: { type: "base64", media_type: part.mime, data: part.data },
      };
    case "document":
      return {
        type: "document",
        source: { type: "base64", media_type: part.mime, data: part.data },
      };
    case "tool_use":
      return {
        type: "tool_use",
        id: part.id,
        name: part.name, //@beef move away from name on contract side. signature.
        input: part.input ?? {},
      };
    case "tool_result":
      return {
        type: "tool_result",
        tool_use_id: part.id,
        content: belt.hallucinate.speak(part.product),
        ...(part.condition === "ERROR" && { is_error: true }),
      };
    default:
      return { type: "text", text: typeof part === "string" ? part : JSON.stringify(part) };
  }
}

// --- outbound: a Request → Anthropic messages.create params ---

export const RESPOND = {
  name: "respond",
  description:
    "Return the final result as structured data. Finish by calling this tool, never in plain text.",
};

export function buildParams(model, request, stream = false) {
  const { system: hoisted, messages } = translateTurns(request.turns);
  const sections = Object.entries(request.system ?? {}).map(([key, content]) => ({
    key,
    block: { type: "text", text: typeof content === "string" ? content : JSON.stringify(content) },
  }));
  const system = [...sections.map((section) => section.block), ...hoisted];
  const settings = request.settings ?? {};
  const thinks = model.thinking.some((level) => level !== "none");
  const effort =
    settings.effort ??
    v.primitives.hallucination.EFFORTS.find((level) => model.thinking.includes(level));
  if (!model.thinking.includes(effort))
    throw new Error(
      `[anthropic] '${model.id}' thinks at ${model.thinking.join(" · ")}, not ${effort}`,
    );
  const marks = new Set(request.cache?.marks ?? []);
  const structured = request.output?.schema;
  const tool_choice = structured ? { type: "auto" } : settings.tool_choice;
  const params = {
    model: model.id,
    system,
    messages,
    max_tokens: settings.maxTokens ?? (thinks ? (stream ? 64000 : 16000) : 8192),
  };
  for (const section of sections)
    if (marks.has(section.key)) section.block.cache_control = { type: "ephemeral" };
  if (marks.has("context") && system.length) system.at(-1).cache_control = { type: "ephemeral" };
  if (stream) params.stream = true;
  if (thinks && effort === "none") params.thinking = { type: "disabled" };
  else if (thinks) {
    params.thinking = { type: "adaptive", display: "summarized" };
    params.output_config = { effort };
  }
  if (request.tools?.length) {
    params.tools = translateTools(request.tools);
    if (marks.has("tools")) params.tools.at(-1).cache_control = { type: "ephemeral" };
  }
  if (structured)
    params.tools = [
      ...(params.tools ?? []),
      { name: RESPOND.name, description: RESPOND.description, input_schema: structured },
    ];
  if (tool_choice) params.tool_choice = tool_choice;
  return params;
}

// --- outbound: tools → Anthropic tool definitions ---

const plain = (schema) =>
  Array.isArray(schema)
    ? schema.map(plain)
    : schema && typeof schema === "object"
    ? Object.fromEntries(Object.entries(schema).filter(([key]) => key !== "$id").map(([key, held]) => [key, plain(held)]))
    : schema;

export function translateTools(tools) {
  return tools.map((declaration) => ({
    name: declaration.name,
    description: declaration.valence ?? "",
    input_schema: plain(declaration.input ?? { type: "object" }),
  }));
}

export const fault = (error) =>
  Object.assign(new Error(`anthropic ${error.status ?? ""} ${error.message}`.trim(), { cause: error }), {
    kind: error.status === 529 ? "overloaded" : error.status === 429 ? "throttled" : "request",
    retryable: [408, 429, 500, 529].includes(error.status),
    provider: { status: error.status, message: error.message },
  });

// --- inbound: Anthropic response → turn ---

const counted = (usage) => [
  { name: "input", unit: "tokens", amount: usage.input_tokens },
  { name: "output", unit: "tokens", amount: usage.output_tokens },
  ...(usage.cache_read_input_tokens === undefined
    ? []
    : [{ name: "cached", unit: "tokens", amount: usage.cache_read_input_tokens }]),
];

export function translateResponse(response) {
  return {
    role: response.role,
    parts: response.content.map(blockToPart),
    meta: {
      state: STATES[response.stop_reason] ?? "error",
      usage: counted(response.usage),
      provider: { stop_reason: response.stop_reason, model: response.model, usage: response.usage },
    },
  };
}

function blockToPart(block) {
  switch (block.type) {
    case "text":
      return { type: "text", text: block.text };
    case "thinking":
      return { type: "thinking", text: block.thinking, signature: block.signature };
    case "tool_use":
      return {
        type: "tool_use",
        id: block.id,
        name: block.name,
        input: block.input ?? {},
      };
    default:
      return { type: "alien", dialect: "anthropic", block };
  }
}

// --- inbound: Anthropic stream events → packets ---

export function streamTranslator() {
  const held = new Map();
  let started = null;

  function translate(event) {
    switch (event.type) {
      case "message_start":
        started = event.message.usage;
        return [{ event: "/turn/open", turn: { role: event.message.role } }];

      case "content_block_start": {
        const part = blockToPart(event.content_block);
        if (part.type === "tool_use") {
          part.input = {}; // stream fills via input_json_delta
          held.set(event.index, "");
        }
        return [{ event: "/part/open", index: event.index, part }];
      }

      case "content_block_delta": {
        if (event.delta.type === "input_json_delta") {
          held.set(event.index, held.get(event.index) + event.delta.partial_json);
          return [];
        }
        const part = {};
        if (event.delta.type === "text_delta") part.text = event.delta.text;
        else if (event.delta.type === "thinking_delta") part.text = event.delta.thinking;
        else if (event.delta.type === "signature_delta") part.signature = event.delta.signature;
        return [{ event: "/part/delta", index: event.index, part }];
      }

      case "content_block_stop": {
        if (!held.has(event.index)) return [{ event: "/part/close", index: event.index }];
        const text = held.get(event.index);
        held.delete(event.index);
        const input = text ? JSON.parse(text) : {};
        return [
          { event: "/part/delta", index: event.index, part: { input } },
          { event: "/part/close", index: event.index },
        ];
      }

      case "message_delta": {
        const usage = { ...started, ...event.usage };
        return [{
          event: "/turn/close",
          turn: {
            meta: {
              state: STATES[event.delta.stop_reason] ?? "error",
              usage: counted(usage),
              provider: { stop_reason: event.delta.stop_reason, usage },
            },
          },
        }];
      }

      default:
        return []; // ping, etc — skip
    }
  }

  return { translate };
}
