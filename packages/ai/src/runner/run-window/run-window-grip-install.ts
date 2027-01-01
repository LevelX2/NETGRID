import { actionCreditCost } from "../../runtime/action-cost";
import { visibleInstalledRoot } from "../../runtime/visible-server-cards";
import type { RunnerRunOrigin } from "../../plans/runner-run-origin-contract";
import type { RunnerRunContinuationPayment } from "./run-window-services";
import { currentPreEncounterInstallFacts } from "../../actions/pre-encounter-install-facts";
import type { AiDecisionInput, LegalAction } from "@netgrid/shared";
import { actionMatchesCurrentDecision } from "../../actions/current-legal-action";
import type { RunnerRunWindowActionAssessment } from "../../plans/runner-tactical-plan-contracts";
import { currentRunPathContext } from "../../run-analysis/current-run-path-context";
import {
  assessKnownRezzedIcePath,
  runnerRunPathCreditBudgetWithVisiblePools,
  type KnownRezzedIcePathAssessment,
} from "../../visible-run-analysis";
import { visibleRunnerRunOnlyCredits } from "../../run-analysis/visible-run-credit-budget";
import { inputWithRunContinuationBoard } from "../../actions/runner-run-continuation-board";

export function isRunnerPreEncounterInstallAction(
  action: LegalAction,
): boolean {
  return (
    action.type === "install_card" &&
    typeof action.payload?.preEncounterInstallSourceId === "string"
  );
}

/** Current run conversion owns this granted install, never the main-phase rig plan. */
export function runnerPreEncounterInstallAssessment(
  input: AiDecisionInput,
  action: LegalAction,
  origin: RunnerRunOrigin | undefined,
  preservesReserve: (
    payment: RunnerRunContinuationPayment,
    afterInstall: AiDecisionInput,
    completePath: KnownRezzedIcePathAssessment,
  ) => boolean,
): RunnerRunWindowActionAssessment | undefined {
  const isContinue =
    action.type === "continue_run" &&
    action.payload?.preEncounterInstallContinue === true;
  if (!isContinue && !isRunnerPreEncounterInstallAction(action))
    return undefined;
  const reject = (reason: string): RunnerRunWindowActionAssessment => ({
    admissible: false,
    evidenceCodes: ["runner_pre_encounter_install_not_admissible", reason],
  });
  const run = input.playerView.run;
  if (
    input.side !== "runner" ||
    input.playerView.timingPoint !== "run.approach_ice" ||
    run?.phase !== "approach_ice" ||
    run.position?.kind !== "ice" ||
    !actionMatchesCurrentDecision(input, action)
  )
    return reject("current_window_binding_missing");
  const server = input.playerView.servers.find(
    (s) => s.id === run.attackedServerId,
  );
  const ice = server?.ice[run.position.iceIndex];
  if (
    !ice?.known ||
    ice.rezzed !== true ||
    action.payload?.iceId !== ice.instanceId
  )
    return reject("current_rezzed_ice_binding_missing");
  if (isContinue)
    return {
      admissible: true,
      value: 5,
      binding: "current_window",
      evidenceCodes: ["runner_pre_encounter_install_window_continue"],
    };
  const facts = currentPreEncounterInstallFacts(input, action);
  if (!facts) return reject("source_program_or_cost_binding_missing");
  const { sourceCard, target } = facts;
  if (!facts.quote.complete)
    return reject(
      "installation_outcome_requires_separate_choice_or_projection",
    );
  const installCost = actionCreditCost(action);
  if (!Number.isSafeInteger(installCost) || installCost < 0)
    return reject("normal_credit_payment_not_bound");
  const rig = input.playerView.own.rig ?? [];
  const projected = inputWithRunContinuationBoard(input, facts.quote.after);
  projected.playerView.run = { ...run, ...facts.quote.runAfter };
  projected.playerView.own.gripOrHq = projected.playerView.own.gripOrHq.filter(
    (c) => c.instanceId !== target.instanceId,
  );
  const preparedRig = projected.playerView.own.rig!;
  const afterServer = projected.playerView.servers.find(
    (s) => s.id === server!.id,
  )!;
  const path = server!.ice.slice(0, run.position.iceIndex + 1);
  if (path.some((c) => !c.known || c.rezzed !== true || !c.effectiveRunQuote))
    return reject("remaining_path_is_not_fully_public_and_rezzed");
  const runCredits = visibleRunnerRunOnlyCredits(run);
  const context = currentRunPathContext(input);
  const budget = (credits: number, cards: typeof rig, runOnlyCredits: number) =>
    runnerRunPathCreditBudgetWithVisiblePools(credits + runOnlyCredits, cards, {
      liquidCredits: credits,
      excludeStealthCredits: context.excludeStealthTraceCredits === true,
    });
  const before = assessKnownRezzedIcePath(
    path,
    rig,
    budget(input.playerView.own.credits, rig, runCredits),
    visibleInstalledRoot(server!),
    input.playerView.opponent.credits,
    context,
  );
  const afterInstallBudget = budget(
    projected.playerView.own.credits,
    preparedRig,
    visibleRunnerRunOnlyCredits(projected.playerView.run),
  );
  const after = assessKnownRezzedIcePath(
    afterServer.ice.slice(0, run.position.iceIndex + 1),
    preparedRig,
    afterInstallBudget,
    visibleInstalledRoot(afterServer),
    projected.playerView.opponent.credits,
    currentRunPathContext(projected),
  );
  if (
    !after.canReachAccess ||
    after.visibleBreakCost === undefined ||
    after.conditionalAccessReasons?.length ||
    after.conditionalRiskReasons?.length ||
    after.futureClicksLost
  )
    return reject("no_complete_funded_current_path_after_installation");
  if (
    origin?.runRiskContract &&
    (!after.creditBudgetAfterPath ||
      !preservesReserve(
        {
          cost: installCost + after.visibleBreakCost,
          rig: preparedRig,
          budget: afterInstallBudget,
        },
        projected,
        after,
      ))
  )
    return reject("bound_run_reserve_is_not_preserved");
  const repairCredits = sourceCard!.engine.maintenance?.repair.credits;
  if (repairCredits === undefined) return reject("repair_cost_missing");
  const repairsCoverage = before.knownPathBlockedByMissingCoverage;
  const savings =
    before.visibleBreakCost === undefined
      ? undefined
      : before.visibleBreakCost -
        after.visibleBreakCost -
        installCost -
        repairCredits;
  if (!repairsCoverage && !(savings !== undefined && savings > 0))
    return reject("no_current_coverage_or_net_payment_improvement");
  return {
    admissible: true,
    value: repairsCoverage ? 450 : 150 + savings!,
    binding: "current_window",
    evidenceCodes: [
      "runner_pre_encounter_install_current_path_improved",
      `runner_pre_encounter_install_program:${target.instanceId}`,
      `runner_pre_encounter_install_normal_credits:${installCost}`,
      `runner_pre_encounter_install_break_credits:${after.visibleBreakCost}`,
    ],
  };
}
