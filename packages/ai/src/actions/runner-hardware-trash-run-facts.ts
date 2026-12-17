import { canonicalCapabilityId, planningCardByDefinitionId } from "@netgrid/cards/planning";
import type { AiDecisionInput, LegalAction } from "@netgrid/shared";
import { actionMatchesCurrentDecision } from "./current-legal-action";

export function boundRunnerHardwareTrashRun(
  input: AiDecisionInput,
  action: LegalAction | undefined,
  stage: "bank" | "spend",
) {
  if (
    input.side !== "runner" ||
    !actionMatchesCurrentDecision(input, action) ||
    action.side !== "runner" ||
    action.type !== (stage === "bank" ? "trigger_ability" : "start_run") ||
    action.payload?.runnerAbility !== (stage === "bank" ? "bank_hardware_trash_restricted_run" : "spend_hardware_trash_restricted_run") ||
    typeof action.payload.sourceDefinitionId !== "number"
  ) return;
  const sourceDefinitionId = action.payload.sourceDefinitionId;
  const rule = planningCardByDefinitionId(sourceDefinitionId)?.engine.runnerUtilityLongtail;
  if (rule?.kind !== "hardware_trash_restricted_run") return;
  const abilityId = canonicalCapabilityId(sourceDefinitionId, rule.capabilityKey);
  if (
    action.abilityRef?.sourceCardInstanceId !== action.source ||
    action.abilityRef.sourceAbilityId !== abilityId ||
    action.payload.cardImplementationAbilityId !== abilityId ||
    action.payload.cardImplementationAbilityKey !== rule.capabilityKey
  ) return;
  if (stage === "spend")
    return action.payload.nontraceDamageBreakRestriction === true
      ? { sourceDefinitionId, action } : undefined;
  const target = input.playerView.own.rig?.find((card) =>
    card.instanceId === action.payload?.targetCardId && card.known &&
    card.type === "hardware" &&
    card.definitionId === action.payload?.targetDefinitionId,
  );
  if (!target || action.payload.hardwareTrashRunCapacity !== 1) return;
  return { sourceDefinitionId, action, target };
}
