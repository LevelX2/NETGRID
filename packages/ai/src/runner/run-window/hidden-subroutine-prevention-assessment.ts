import { planningCardByDefinitionId } from "@netgrid/cards/planning";
import type { AiDecisionInput, LegalAction } from "@netgrid/shared";
import type { RunnerRunWindowActionAssessment } from "../../plans/runner-tactical-plan-contracts";
import { isVisibleHardEndRunSubroutine, visibleDirectDamageAmount } from "../../run-analysis/visible-subroutine-semantics";

export function assessHiddenSubroutinePrevention(
  input: AiDecisionInput,
  action: LegalAction,
): RunnerRunWindowActionAssessment | undefined {
  const payload = action.payload;
  if (payload?.runnerAbility !== "hidden_prevent_encountered_subroutine") return;
  const run = input.playerView.run, ice = run?.encounteredIce;
  const index = payload.insideInformationSubroutineIndex;
  const routines = ice?.effectiveRunQuote?.subroutines;
  const routine = typeof index === "number" && Number.isSafeInteger(index) ? routines?.[index] : undefined;
  const source = input.playerView.own.rig?.find((c) => c.instanceId === action.source && c.known && !c.maintenance);
  const rule = source?.definitionId ? planningCardByDefinitionId(source.definitionId)?.engine.runnerUtilityLongtail : undefined;
  const continuation = input.legalActions.find((a) => a.type === "continue_run" && a.payload?.encounterContinue === true);
  const remaining = continuation?.encounterRemainingSubroutineIds;
  if (
    input.side !== "runner" || action.side !== "runner" || action.type !== "trigger_ability" ||
    action.expiresAtStateVersion !== input.playerView.stateVersion || run?.phase !== "encounter_ice" ||
    !ice?.known || ice.instanceId !== payload.targetIceId ||
    rule?.kind !== "hidden_resource_prevent_encountered_subroutine" ||
    action.costs.length !== 1 || action.costs[0]?.credits !== rule.creditCost || action.costs[0].trashInstalledCardId !== action.source ||
    !routine || action.subroutineIndexes?.[0] !== index || action.encounterSubroutineIds?.[0] !== routine.id || routine.type !== payload.insideInformationSubroutineType ||
    remaining?.includes(routine.id) !== true
  ) return { admissible: false, evidenceCodes: ["runner_prevention_no_current_visible_subroutine"] };
  const alternateBreak = input.legalActions.some((other) =>
    other.type === "break_subroutine" && other.encounterSubroutineIds?.includes(routine.id) &&
    other.costs.length === 1 && Object.keys(other.costs[0]!).every((key) => key === "credits") &&
    (other.costs[0]?.credits ?? Infinity) <= rule.creditCost
  );
  const endsRun = isVisibleHardEndRunSubroutine(routine);
  const damage = visibleDirectDamageAmount(routine);
  const trace = routine.type === "initiate_trace";
  const otherEnd = routines?.some((other) =>
    other.id !== routine.id && remaining.includes(other.id) && isVisibleHardEndRunSubroutine(other),
  );
  if (alternateBreak || otherEnd || (!endsRun && !damage && !trace))
    return { admissible: false, evidenceCodes: ["runner_prevention_preserve_hidden_resource"] };
  return {
    admissible: true,
    binding: "current_window",
    value: (endsRun ? 625 : damage ? 540 + 10 * damage : 515) - 12 * rule.creditCost,
    evidenceCodes: ["runner_prevention_exact_visible_subroutine_not_a_break"],
  };
}
