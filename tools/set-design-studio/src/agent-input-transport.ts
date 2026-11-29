import type { AgentInput } from "./adapter.ts";
import {
  buildReviewEvidence,
  resolveReviewEvidence,
  type ReviewEvidence,
} from "./review-evidence.ts";
import { ensure } from "./validation.ts";

/** Observed turn/start transport limit, in characters rather than UTF-8 bytes. */
export const MAX_SDK_PROMPT_CHARACTERS = 1_048_576;

/** Same bound JSON input, using the existing lossless table/reference codec. */
export function agentInputTransport(input: AgentInput): ReviewEvidence {
  const transport = buildReviewEvidence(
    {},
    [{ taskId: input.task.id, inputHash: input.task.inputHash, input }],
    ["project"],
  );
  const restored = resolveReviewEvidence({}, transport, input.task.id);
  ensure(
    JSON.stringify(restored) === JSON.stringify(input),
    "AGENT_INPUT_TRANSPORT_DRIFT",
    "Der vollständige gebundene AgentInput wurde nicht verlustfrei rekonstruiert.",
    409,
  );
  return transport;
}
