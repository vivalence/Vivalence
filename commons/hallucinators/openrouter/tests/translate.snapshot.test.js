import { join } from "@std/path";
import { specimen, v } from "@vivalence/typology";
import {
  buildParams,
  streamTranslator,
  translateResponse,
  translateTools,
} from "../provider/translate.js";

const SNAPSHOTS = new URL("./snapshots", import.meta.url).pathname;
const HOT = Deno.env.get("SNAPSHOT_HOT") === "1";

function pin(subject, file) {
  const pojo = JSON.parse(JSON.stringify(subject));
  if (HOT) {
    specimen.snapshot(pojo, {
      base: SNAPSHOTS,
      locate: file,
      parse: (value) => value,
    });
  }
  const frozen = JSON.parse(Deno.readTextFileSync(join(SNAPSHOTS, file)));
  specimen.expect(pojo).toEqual(frozen);
  return pojo;
}

const strong = { id: "openai/gpt-5.1", tune: [0.9, 0.3, 0.5], thinking: ["none", "low", "medium", "high"] };
const light = {
  id: "google/gemini-2.5-flash-lite",
  tune: [0.1, 1.0, 0.5],
  thinking: ["none"],
};

const LookupInputSchema = {
  type: "object",
  properties: { query: { type: "string" } },
  required: ["query"],
};

const conversation = {
  turns: [
    {
      role: "system",
      parts: [{ type: "text", text: "You are the translation pin." }],
    },
    { role: "user", parts: [{ type: "text", text: "casa" }] },
  ],
};

specimen.describe(
  "openrouter translate snapshot — pure outbound/inbound pins, offline",
  () => {
    specimen.it("a faculty with an upstream pins the request to it, no fallback", () => {
      const seat = { id: "oss-groq", model: "openai/gpt-oss-120b", upstream: "groq", tune: [0.4, 1.0, 0.4], thinking: ["none", "low", "medium", "high"] };
      const pinned = buildParams(seat, conversation);
      specimen.expect(pinned.model).toBe("openai/gpt-oss-120b");
      specimen.expect(pinned.provider).toEqual({ only: ["groq"], allow_fallbacks: false });
      const free = buildParams(light, conversation);
      specimen.expect(free.model).toBe(light.id);
      specimen.expect("provider" in free).toBe(false);
    });

    specimen.it(
      "buildParams across plain, reasoning, effort, tools, structured, stream, cache marks",
      () => {
        pin(
          {
            plain: buildParams(light, conversation),
            reasoningDefaults: buildParams(strong, conversation),
            reasoningEffort: buildParams(strong, {
              ...conversation,
              settings: { effort: "high" },
            }),
            toolCarrying: buildParams(light, {
              ...conversation,
              tools: [{ name: "bare" }, {
                name: "dressed",
                valence: "looks up a word",
                input: LookupInputSchema,
              }],
            }),
            structuredOutput: buildParams(light, {
              ...conversation,
              tools: [{ name: "lookup" }],
              output: { object: LookupInputSchema },
            }),
            streaming: buildParams(light, conversation, true),
            cacheMarked: buildParams(light, {
              ...conversation,
              cache: { marks: ["context"] },
            }),
            explicitMaxTokensUnderReasoning: buildParams(strong, {
              ...conversation,
              settings: { maxTokens: 512 },
            }),
          },
          "translate-build-params.snapshot.json",
        );
      },
    );

    specimen.it("translateTools: dressed spec, hollow spec", () => {
      pin(
        translateTools([{
          name: "dressed",
          valence: "looks up a word",
          input: LookupInputSchema,
        }, { name: "hollow" }]),
        "translate-tools.snapshot.json",
      );
    });

    specimen.it("translateResponse: reasoning, text, tool_calls", () => {
      pin(
        translateResponse({
          model: "openai/gpt-5.1",
          usage: { prompt_tokens: 11, completion_tokens: 29 },
          choices: [
            {
              finish_reason: "tool_calls",
              message: {
                role: "assistant",
                content: "considering the word",
                reasoning: "weighing cognates",
                tool_calls: [{
                  id: "call-1",
                  type: "function",
                  function: { name: "lookup", arguments: '{"query":"casa"}' },
                }],
              },
            },
          ],
        }),
        "translate-response.snapshot.json",
      );
    });

    specimen.it(
      "streamTranslator over a full chunk sequence: reasoning → text → tool_call → finish → usage",
      () => {
        const chunks = [
          {
            choices: [{ delta: { role: "assistant", reasoning: "weighing" } }],
          },
          { choices: [{ delta: { reasoning: " cognates" } }] },
          { choices: [{ delta: { content: "let me look that up" } }] },
          {
            choices: [{
              delta: {
                tool_calls: [{
                  index: 0,
                  id: "call-1",
                  function: { name: "lookup", arguments: '{"query":' },
                }],
              },
            }],
          },
          {
            choices: [{
              delta: {
                tool_calls: [{ index: 0, function: { arguments: '"casa"}' } }],
              },
            }],
          },
          {
            model: "openai/gpt-5.1",
            choices: [{ delta: {}, finish_reason: "tool_calls" }],
          },
          {
            model: "openai/gpt-5.1",
            choices: [],
            usage: { prompt_tokens: 11, completion_tokens: 29 },
          },
        ];

        const translator = streamTranslator();
        const packets = [
          ...chunks.flatMap((chunk) => translator.translate(chunk)),
          ...translator.flush(),
        ];
        specimen.expect(packets.at(-1).event).toBe("/turn/close");
        specimen.expect(packets.at(-1).turn.meta.usage).toEqual([{ name: "input", unit: "tokens", amount: 11 }, { name: "output", unit: "tokens", amount: 29 }]);
        for (const packet of packets) {
          specimen.expect(v.primitives.hallucination.Packet.Response.check(packet)).toBe(true);
        }
        pin(packets, "translate-stream-events.snapshot.json");
      },
    );
  },
);

specimen.describe("translateTools — Q15: output never reaches the wire", () => {
  specimen.it("a declaration's output schema is dropped; the provider's tool takes no output field", () => {
    const declared = {
      name: "web_search",
      valence: "Searches the web.",
      input: v.object({ query: v.string() }),
      output: v.object({ pages: v.array(v.string()) }),
    };
    const wire = translateTools([declared]);
    console.log(JSON.stringify(wire, null, 2));
    specimen.expect(JSON.stringify(wire).includes('"pages"')).toBe(false);
    specimen.expect(JSON.stringify(wire).includes('"query"')).toBe(true);
  });
});
