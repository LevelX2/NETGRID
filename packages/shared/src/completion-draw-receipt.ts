import type { PublicEventPayload } from "./events";
import { isCardDefinitionId } from "./identifiers";
import {
  COMPLETION_DRAW_PREFIXES,
  integer,
  type CompletionDrawPhase,
  type CompletionDrawProfile,
} from "./chronicle-sequence";

/** One reader for both completion owners' existing canonical public fields. */
export function readCompletionDrawReceipt(
  payload: PublicEventPayload, profile: CompletionDrawProfile, phase: CompletionDrawPhase,
) {
  const prefix = COMPLETION_DRAW_PREFIXES[profile];
  const status = phase === "opened" ? "opened" : payload[prefix + "DrawStatus"];
  const sourceDefinitionId = payload[prefix + (phase === "opened" ? "DrawOpenedSourceDefinitionId" : "DrawSourceDefinitionId")];
  const amount = payload[prefix + (phase === "opened" ? "DrawOfferedAmount" : "DrawnCount")];
  const targetDefinitionId = payload[prefix + "TargetDefinitionId"];
  if (!isCardDefinitionId(sourceDefinitionId) || !integer(amount) ||
      (status !== "opened" && status !== "pending" && status !== "completed" && status !== "declined") ||
      (phase === "result" && status === "opened") ||
      (status === "declined" && amount !== 0) ||
      (targetDefinitionId !== undefined && !isCardDefinitionId(targetDefinitionId)) ||
      (profile === "installation" && targetDefinitionId === undefined)) return;
  return { prefix, status, sourceDefinitionId, amount,
    ...(targetDefinitionId !== undefined && { targetDefinitionId }) };
}
