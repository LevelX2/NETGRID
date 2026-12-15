import type { AiDecisionInput, LegalAction } from "@netgrid/shared";
import { planningCardByDefinitionId } from "@netgrid/cards/planning";
import {
  isVisibleHardEndRunSubroutine,
  visibleDirectDamageAmount,
} from "../../run-analysis/visible-subroutine-semantics";
import type { RunnerRunWindowActionAssessment } from "../../plans/runner-tactical-plan-contracts";

export function assessStrengthBoundBypass(
  input: AiDecisionInput,
  action: LegalAction,
): RunnerRunWindowActionAssessment | undefined {
  const kind = action.payload?.runnerAbility;
  if (
    kind !== "paid_strength_bound_stealth_pass" &&
    kind !== "paid_strength_bound_stealth_boost"
  )
    return;
  const a = action.payload!,
    run = input.playerView.run,
    ice = run?.encounteredIce;
  const owned = input.playerView.own.rig?.find(
    (c) => c.instanceId === action.source && c.known && !c.maintenance,
  );
  const rule = owned?.definitionId
    ? planningCardByDefinitionId(owned.definitionId)?.engine
        .runnerUtilityLongtail
    : undefined;
  const strength = a.strengthBoundBypassStrength,
    required = a.strengthBoundBypassRequired,
    need = a.strengthBoundBypassNeed,
    total = a.strengthBoundBypassTotalCredits,
    budget = a.strengthBoundBypassAvailable;
  const evidenceCodes = ["runner_strength_bound_bypass_exact_stealth_route"];
  if (
    input.side !== "runner" ||
    action.side !== "runner" ||
    action.type !== "trigger_ability" ||
    action.expiresAtStateVersion !== input.playerView.stateVersion ||
    run?.phase !== "encounter_ice" ||
    !ice?.known ||
    ice.instanceId !== a.strengthBoundBypassIceId ||
    ice.definitionId !== a.strengthBoundBypassIceDefinitionId ||
    rule?.kind !== "strength_bound_stealth_bypass" ||
    typeof strength !== "number" ||
    typeof required !== "number" ||
    typeof need !== "number" ||
    typeof total !== "number" ||
    typeof budget !== "number" ||
    ![strength, required, need, total, budget].every(Number.isSafeInteger) ||
    need !==
      Math.max(0, Math.ceil((required - strength) / rule.strengthGain)) ||
    total !== need * rule.strengthCost + rule.passCost ||
    total > budget ||
    action.costs[0]?.credits !==
      (kind === "paid_strength_bound_stealth_pass"
        ? rule.passCost
        : rule.strengthCost)
  )
    return {
      admissible: false,
      evidenceCodes: [
        ...evidenceCodes,
        "runner_strength_bound_bypass_unaffordable_or_unbound",
      ],
    };
  const continueOffer = input.legalActions.find(
    (candidate) =>
      candidate.type === "continue_run" &&
      candidate.payload?.encounterContinue === true,
  );
  const remainingIds = continueOffer?.encounterRemainingSubroutineIds;
  const directThreat =
    continueOffer?.payload?.encounterWillEndRun === true ||
    (ice.effectiveRunQuote?.subroutines.some(
      (s) =>
        (!remainingIds || remainingIds.includes(s.id)) &&
        (isVisibleHardEndRunSubroutine(s) || visibleDirectDamageAmount(s) > 0),
    ) ??
      false);
  const immediateDamage = Number(
    continueOffer?.payload?.encounterFullBreakDamage ?? 0,
  );
  if (!directThreat && immediateDamage <= 0)
    return {
      admissible: false,
      evidenceCodes: [
        ...evidenceCodes,
        "runner_strength_bound_bypass_no_visible_cost_to_continue",
      ],
    };
  const admissible =
    kind === "paid_strength_bound_stealth_pass" ? need === 0 : need > 0;
  return {
    admissible,
    binding: "current_window",
    value:
      650 - total * 12 + (kind === "paid_strength_bound_stealth_pass" ? 60 : 0),
    evidenceCodes,
  };
}
