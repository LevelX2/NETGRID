import type { AiDecisionInput } from "@netgrid/shared";
import type { ActionSemanticCandidate } from "../../action-semantic-candidate-types";
import type { CorpGenericDefenseSignal } from "../../plans/corp-defense-contracts";
import { strengthCounterTransferFacts } from "../../actions/strength-counter-transfer-facts";
/** Defense selects a used breaker from Engine-derived public strength outcomes. */
export function corpStrengthCounterTransferSignal(
  input: AiDecisionInput,
  candidate: ActionSemanticCandidate,
): CorpGenericDefenseSignal | undefined {
  const action = input.legalActions.find(
    (a) => a.actionId === candidate.actionId,
  );
  if (
    !action ||
    input.side !== "corp" ||
    action.payload?.strengthCounterTransfer !== true
  )
    return;
  const f = strengthCounterTransferFacts(input, action)!;
  if (f.decision !== "target")
    throw Error("corp_strength_counter_transfer_decision_invalid");
  const before = action.payload.strengthCounterStrengthBefore,
    after = action.payload.strengthCounterStrengthAfter;
  if (typeof before !== "number" || typeof after !== "number")
    throw Error("corp_strength_counter_transfer_outcome_missing");
  return {
    kind: "generic",
    defenseId: `strength-transfer:${action.actionId}`,
    serverId: f.serverId,
    phase: "resolve_strength_counter_transfer",
    sourceDefinitionIds: [f.sourceDefinitionId],
    sourceCardInstanceId: action.source,
    actionIds: [action.actionId],
    urgent: true,
    value: 1 + Math.max(0, before - after) * 100,
    evidenceCode: `corp_strength_counter_transfer_public_burden:${f.target.instanceId}:${before}:${after}`,
  };
}
