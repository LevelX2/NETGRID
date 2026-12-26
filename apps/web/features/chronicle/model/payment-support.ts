import {
  isPublicResolvedGameEffectId,
  publicEventIdentity,
  type PublicGameEvent,
} from "@netgrid/shared";
import { cardDefinitionIdValue } from "../../cards/card-definition-id";
import type { ChronicleViewer } from "./types";

export function isPaymentSupport(event: PublicGameEvent) {
  const p = event.publicPayload;
  return (
    (p.actionType ?? event.type) === "activated_card_ability" &&
    p.cardImplementationAbilityTiming === "runner_cost_penalty_support"
  );
}

// Only this activation's receipted payout is also reported by the main entry.
// Other effects keep their normal visibility and their original identifiers.
export function paymentSupport(
  event: PublicGameEvent,
  viewer: ChronicleViewer,
) {
  if (!isPaymentSupport(event)) return;
  const p = event.publicPayload;
  const source = cardDefinitionIdValue(p.sourceDefinitionId);
  const receipt = p.paymentSupport;
  const gain = p.gainedCredits;
  if (
    !receipt ||
    !isPublicResolvedGameEffectId(receipt.gainEffectId) ||
    !Number.isSafeInteger(receipt.paidCredits) ||
    receipt.paidCredits < 0 ||
    typeof gain !== "number" ||
    !Number.isSafeInteger(gain) ||
    gain < 0 ||
    !source ||
    p.actor !== "runner" ||
    p.cardImplementationAbility !== "activated" ||
    p.cardDefinitionId !== source ||
    p.sourceTrashed !== true ||
    p.trashedCardDefinitionId !== source ||
    (p.publicRevealDefinitionId !== undefined &&
      p.publicRevealDefinitionId !== source)
  )
    throw Error("chronicle_payment_support_receipt_invalid");
  // Spectators receive the common public amounts, never the barrier effect.
  const matches =
    p.resolvedEffects?.filter((e) => e.effectId === receipt.gainEffectId) ?? [];
  const effect = matches[0];
  if (
    viewer === "observer"
      ? matches.length !== 0
      : !effect ||
        matches.length !== 1 ||
        effect.kind !== "gain_credits" ||
        effect.visibility !== "hidden_info_barrier" ||
        effect.sourceDefinitionId !== source ||
        effect.reason !== "card_resolver" ||
        effect.side !== "runner" ||
        effect.amount !== gain
  )
    throw Error("chronicle_payment_support_receipt_invalid");
  return {
    origin: publicEventIdentity(event),
    effectId: receipt.gainEffectId,
    source,
    payer: p.actor,
    price: receipt.paidCredits,
    gain,
  };
}
