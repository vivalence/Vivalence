import { shape } from "@vivalence/typology";
import { call } from "../../../gestalten/commands/content/call.js";

export const CONVERSATION = async (mode) => {
  mode.metadata.conversation = await mode.connection.call("/metadata/conversation");
  mode.conversation = shape.connection.wire(
    mode.connection.branch("/conversation"),
    mode.metadata.conversation.references,
  );
  if (mode.conversation.call) mode.repl.graft(call);
};
