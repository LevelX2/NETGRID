import { isCardDefinitionId } from "./identifiers";
import type { PublicEventPayload } from "./events";
import { integer, type PublicChroniclePart } from "./chronicle-sequence";

/** A slot is local to this event. The binding is compared across steps,
 * never exposed in diagnostics or used as the sequence's identity. */
export function chronicleReceiptBinding(
  payload: PublicEventPayload,
  part: PublicChroniclePart,
): string | undefined {
  const { receipt, sourceDefinitionId, owner, status, step } = part;
  if (receipt.kind === "effect") {
    if (!Array.isArray(payload.resolvedEffects)) return;
    const matches = payload.resolvedEffects.filter(
      (effect) => effect?.effectId === receipt.effectId,
    );
    const effect = matches[0];
    if (
      !effect ||
      matches.length !== 1 ||
      effect.visibility !== "public" ||
      typeof effect.kind !== "string" ||
      !effect.kind.trim() ||
      (sourceDefinitionId !== undefined &&
        effect.sourceDefinitionId !== sourceDefinitionId)
    )
      return;
    return "effect";
  }
  const gain = payload.creditGainReplacement;
  const opening = receipt.kind === "creditGainOpened";
  const facts = opening ? gain?.opened : gain?.resolved;
  if (
    !facts ||
    owner !== "corp" ||
    !isValidCreditGainReceipt(gain, receipt.kind) ||
    ((opening || sourceDefinitionId !== undefined) &&
      sourceDefinitionId !== facts.sourceDefinitionId) ||
    (opening
      ? step !== 0 || status !== "open"
      : step !== 1 || status !== "completed")
  )
    return;
  return JSON.stringify([facts.choiceId, facts.requestedCredits]);
}

/** A broken sequence must never turn a valid, independent receipt into an
 * inferred payment or allow an invalid amount to reach the renderer. */
export function isValidCreditGainReceipt(
  gain: PublicEventPayload["creditGainReplacement"],
  kind: "creditGainOpened" | "creditGainResolved",
): boolean {
  const opening = kind === "creditGainOpened";
  const facts = opening ? gain?.opened : gain?.resolved;
  if (
    !facts ||
    typeof facts.choiceId !== "string" ||
    !facts.choiceId.trim() ||
    !integer(facts.requestedCredits) ||
    facts.requestedCredits === 0 ||
    (facts.sourceDefinitionId !== undefined &&
      !isCardDefinitionId(facts.sourceDefinitionId)) ||
    (facts.serverLabel !== undefined &&
      typeof facts.serverLabel !== "string") ||
    (facts.serverId !== undefined && typeof facts.serverId !== "string")
  )
    return false;
  if (!opening) {
    const result = gain?.resolved;
    if (
      !result ||
      !integer(result.poolCredits) ||
      !integer(result.interceptedCredits) ||
      !integer(result.redirectedCredits) ||
      !integer(result.hostedCredits) ||
      (result.redirectedCredits > 0
        ? !isCardDefinitionId(result.targetDefinitionId) ||
          typeof result.targetCardInstanceId !== "string" ||
          !result.targetCardInstanceId.trim() ||
          // Investment Firm receipts always contain a 2:1 allocation.
          // Never infer or repair either reported amount.
          result.hostedCredits !== result.redirectedCredits * 2
        : result.targetDefinitionId !== undefined ||
          result.targetCardInstanceId !== undefined ||
          result.hostedCredits !== 0) ||
      result.poolCredits +
        result.interceptedCredits +
        result.redirectedCredits !==
        result.requestedCredits
    )
      return false;
  }
  return true;
}
