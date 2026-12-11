import { canonicalCapabilityId } from "@netgrid/cards/planning";
import type { AiDecisionInput, LegalAction } from "@netgrid/shared";
import { AI_HINTS_BY_CARD } from "../ai-hints";
import { actionMatchesCurrentDecision } from "./current-legal-action";
/** Only current Engine bindings and generated CardSpec parameters. Valuation stays with each owner. */
export function strengthCounterTransferFacts(
  input: AiDecisionInput,
  action: LegalAction,
) {
  const p = action.payload;
  if (p?.strengthCounterTransfer !== true) return;
  const id = p.sourceDefinitionId;
  const profile =
    typeof id === "number"
      ? AI_HINTS_BY_CARD.get(id)?.strengthCounterTransfer
      : undefined;
  if (
    !profile ||
    !actionMatchesCurrentDecision(input, action) ||
    !input.legalActions.includes(action) ||
    action.type !== "continue_run" ||
    p.strengthCounterType !== profile.counterType ||
    p.strengthCounterAmount !== profile.transferAmount ||
    p.paymentAmount !== profile.alternativeCredits ||
    p.cardImplementationAbilityKey !== profile.capabilityKey ||
    p.cardImplementationAbilityId !==
      canonicalCapabilityId(id as number, profile.capabilityKey) ||
    action.abilityRef?.sourceCardInstanceId !== action.source ||
    action.abilityRef?.sourceAbilityId !== p.cardImplementationAbilityId ||
    typeof p.targetCardId !== "string" ||
    typeof p.serverId !== "string"
  )
    throw Error("strength_counter_transfer_binding_invalid");
  const rig =
    input.side === "runner"
      ? input.playerView.own.rig
      : input.playerView.opponent.rig;
  const target = rig?.find((c) => c.instanceId === p.targetCardId);
  if (!target?.known || target.definitionId !== p.targetDefinitionId)
    throw Error("strength_counter_transfer_target_invalid");
  return {
    profile,
    target,
    sourceDefinitionId: id as number,
    serverId: p.serverId,
    decision: p.decision,
  };
}
