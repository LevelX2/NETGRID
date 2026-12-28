import type { PublicEventPayload } from "./events";
import { isCardDefinitionId } from "./identifiers";
import { integer } from "./chronicle-sequence";

export const COMPLETION_DRAW_PREFIXES = {
  maintenance: "normalMaintenance", installation: "runnerInstallation", damage: "firstDamage",
} as const;
export type CompletionDrawProfile = keyof typeof COMPLETION_DRAW_PREFIXES;
export type CompletionDrawPhase = "opened" | "result";

/** One reader for optional reward draws' existing canonical public fields. */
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
