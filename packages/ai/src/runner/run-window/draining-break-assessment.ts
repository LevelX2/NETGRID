import type { AiDecisionInput, LegalAction } from "@netgrid/shared";
import { planningCardByDefinitionId } from "@netgrid/cards/planning";
import type { RunnerRunWindowActionAssessment } from "../../plans/runner-tactical-plan-contracts";
import { currentRunRemainingIce } from "../../runtime/current-encounter";
import { visibleRunnerRunPathCreditBudgetForRig } from "../../run-analysis/visible-run-credit-budget";

/** First pump must be bound to a fully paid native route, including self-trash
 * and any result of a changed board. Without an exact source-removal path,
 * leave nonterminal encounters to the existing full-path assessment. */
export function assessDrainingBreak(
  input: AiDecisionInput,
  action: LegalAction,
): RunnerRunWindowActionAssessment | undefined {
  const run = input.playerView.run;
  const ice = run?.encounteredIce;
  if (
    action.side !== "runner" ||
    (action.type !== "pump_breaker" && action.type !== "break_subroutine") ||
    run?.phase !== "encounter_ice" ||
    !ice?.known ||
    currentRunRemainingIce(input).length
  )
    return;
  const own = input.playerView.own.rig?.find(
    (c) => c.instanceId === action.source && c.known && !c.maintenance,
  );
  if (
    !own?.definitionId ||
    !planningCardByDefinitionId(
      own.definitionId,
    )?.engine.icebreakerAbilities?.some(
      (ability) =>
        ability.kind === "break_subroutine" &&
        ability.additionalCost?.kind === "trash_source" &&
        ability.onUse?.some((e) => e.kind === "drain_all_stealth_credits"),
    )
  )
    return;
  const p = action.payload;
  const q = action.runnerRunActionQuote;
  if (
    action.type === "break_subroutine" &&
    p?.breakerDrainsAllStealthOnUse !== true
  )
    return;
  const total =
    action.type === "pump_breaker" ? p?.drainBreakPrepTotalCredits : q?.price;
  const proven =
    action.type === "pump_breaker"
      ? p?.drainBreakPrepSourceId === action.source &&
        p?.drainBreakPrepIceId === ice.instanceId &&
        typeof p?.drainBreakPrepPumps === "number" &&
        p.drainBreakPrepPumps > 0
      : q?.complete === true &&
        q.sourceCardInstanceId === action.source &&
        q.encounterAfter?.iceInstanceId === ice.instanceId &&
        q.encounterAfter.remainingSubroutineIds.length === 0;
  const threat = input.legalActions.some(
    (next) =>
      next.type === "continue_run" &&
      next.payload?.encounterContinue === true &&
      (next.payload?.encounterWillEndRun === true ||
        Number(next.payload?.encounterFullBreakDamage ?? 0) > 0),
  );
  if (
    !proven ||
    typeof total !== "number" ||
    !Number.isSafeInteger(total) ||
    total < 0 ||
    !threat ||
    action.expiresAtStateVersion !== input.playerView.stateVersion
  )
    return {
      admissible: false,
      evidenceCodes: ["runner_draining_break_no_complete_useful_route"],
    };
  const lostStealth = Object.values(
    visibleRunnerRunPathCreditBudgetForRig(input.playerView.own.rig ?? [])
      .stealthCreditsBySourceId,
  ).reduce((a, b) => a + b, 0);
  return {
    admissible: true,
    binding: "current_window",
    value: 475 - 12 * total - 7 * lostStealth,
    evidenceCodes: [
      "runner_native_funded_consuming_break",
      `runner_drained_stealth:${lostStealth}`,
    ],
  };
}
