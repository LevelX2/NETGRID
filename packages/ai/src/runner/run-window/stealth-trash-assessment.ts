import type { AiDecisionInput, LegalAction } from "@netgrid/shared";
import { planningCardByDefinitionId } from "@netgrid/cards/planning";
import type { RunnerRunWindowActionAssessment } from "../../plans/runner-tactical-plan-contracts";
import { currentRunRemainingIce } from "../../runtime/current-encounter";
import { visibleRunnerRunPathCreditBudgetForRig } from "../../run-analysis/visible-run-credit-budget";

export function assessStealthTrash(
  input: AiDecisionInput,
  a: LegalAction,
): RunnerRunWindowActionAssessment | undefined {
  if (
    a.side !== "runner" ||
    (a.type !== "pump_breaker" &&
      (a.type !== "trigger_ability" ||
        a.payload?.runnerAbility !== "paid_strength_bound_stealth_trash"))
  )
    return;
  const run = input.playerView.run;
  const ice = run?.encounteredIce;
  if (run?.phase !== "encounter_ice" || !ice?.known) return;
  const rig = input.playerView.own.rig ?? [];
  const source = rig.find(
    (c) => c.instanceId === a.source && c.known && !c.maintenance,
  );
  if (
    !source?.definitionId ||
    planningCardByDefinitionId(source.definitionId)?.engine
      .runnerUtilityLongtail?.kind !== "strength_bound_stealth_trash"
  )
    return;
  const reject = (reason: string) => ({
    admissible: false,
    evidenceCodes: [reason],
  });
  if (a.expiresAtStateVersion !== input.playerView.stateVersion)
    return reject("runner_stealth_trash_offer_stale");
  // Commit to a payment only for a visible stop/damage, not for a harmless
  // outer encounter. Do not predict that an unknown inner ICE is stranded.
  const danger = input.legalActions.some(
    (next) =>
      next.type === "continue_run" &&
      next.payload?.encounterContinue === true &&
      (next.payload?.encounterWillEndRun === true ||
        Number(next.payload?.encounterFullBreakDamage ?? 0) > 0),
  );
  if (!danger || currentRunRemainingIce(input).length)
    return reject("runner_stealth_trash_no_proven_terminal_reward");
  const p = a.payload!;
  if (a.type === "pump_breaker") {
    if (
      p.stealthTrashPrepSourceId !== a.source ||
      p.stealthTrashPrepIceId !== ice.instanceId ||
      typeof p.stealthTrashPrepPumps !== "number" ||
      p.stealthTrashPrepPumps < 1 ||
      typeof p.stealthTrashPrepTotalCredits !== "number" ||
      !Number.isSafeInteger(p.stealthTrashPrepTotalCredits) ||
      p.stealthTrashPrepTotalCredits < 0
    )
      return reject("runner_stealth_trash_no_complete_native_preparation");
    return {
      admissible: true,
      binding: "current_window",
      value: 530 - p.stealthTrashPrepTotalCredits * 12,
      evidenceCodes: ["runner_stealth_trash_exact_funded_prep"],
    };
  }
  const target = rig.find(
    (c) =>
      c.instanceId === p.targetCardId &&
      c.known &&
      c.subtypes?.includes("stealth") &&
      c.definitionId === p.stealthTrashCostDefinitionId,
  );
  if (
    !target?.definitionId ||
    p.iceId !== ice.instanceId ||
    a.costs.length !== 2 ||
    a.costs[0]?.credits !== 0 ||
    a.costs[1]?.trashInstalledCardId !== target.instanceId ||
    typeof p.currentStrengthBoundTrashStrength !== "number" ||
    typeof p.currentStrengthBoundTrashRequired !== "number" ||
    p.currentStrengthBoundTrashStrength < p.currentStrengthBoundTrashRequired
  )
    return reject("runner_stealth_trash_cost_or_target_unbound");
  const budget = visibleRunnerRunPathCreditBudgetForRig(rig);
  const loss = budget.stealthCreditsBySourceId[target.instanceId] ?? 0;
  const profile = planningCardByDefinitionId(target.definitionId)?.engine;
  const capacity = profile?.restrictedHostedCreditSource?.capacity ?? 0;
  const installCost = target.installCost ?? 0;
  const supportPenalty =
    profile?.runnerUtilityLongtail?.kind === "strength_bound_stealth_bypass"
      ? 50
      : 0;
  return {
    admissible: true,
    binding: "current_window",
    value: 600 - 20 * loss - 9 * capacity - 4 * installCost - supportPenalty,
    evidenceCodes: [
      "runner_stealth_trash_exact_visible_sacrifice",
      `stealth_lost:${loss}`,
    ],
  };
}
