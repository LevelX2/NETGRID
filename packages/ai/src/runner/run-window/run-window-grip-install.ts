import type { RunnerRunOrigin } from "../../plans/runner-run-origin-contract";
import type { RunnerRunContinuationPayment } from "./run-window-services";
import { currentPreEncounterInstallFacts } from "../../actions/pre-encounter-install-facts";
import { planningCardByDefinitionId } from "@netgrid/cards/planning";
import type {
  AiDecisionInput,
  LegalAction,
  VisibleCard,
} from "@netgrid/shared";
import { actionMatchesCurrentDecision } from "../../actions/current-legal-action";
import type { RunnerRunWindowActionAssessment } from "../../plans/runner-tactical-plan-contracts";
import { currentRunPathContext } from "../../run-analysis/current-run-path-context";
import {
  assessKnownRezzedIcePath,
  runnerRunPathCreditBudgetWithVisiblePools,
} from "../../visible-run-analysis";
import { visibleRunnerRunOnlyCredits } from "../../run-analysis/visible-run-credit-budget";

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
  preservesReserve: (payment: RunnerRunContinuationPayment) => boolean,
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
  const { source, sourceCard, target } = facts;
  // These legal normal installations remain playable; this closed current-path
  // assessment does not invent their choice, lifecycle or payment outcome.
  const targetCard = planningCardByDefinitionId(facts.targetDefinitionId);
  if (
    action.payload?.runnerProgramTrashBeforeInstall === true ||
    action.payload?.selectedSubtype !== undefined ||
    Number(action.payload?.runnerInstallPaymentHostedCredits ?? 0) !== 0 ||
    targetCard?.engine.lifecycle?.on_install?.length ||
    targetCard?.engine.virusCounter ||
    targetCard?.engine.installCapabilities?.length
  )
    return reject(
      "installation_outcome_requires_separate_choice_or_projection",
    );
  const installCost = action.costs.reduce(
    (sum, c) => sum + (c.credits ?? 0),
    0,
  );
  if (
    !Number.isSafeInteger(installCost) ||
    installCost < 0 ||
    installCost > input.playerView.own.credits
  )
    return reject("normal_credit_payment_not_bound");
  const rig = input.playerView.own.rig ?? [];
  const installed: VisibleCard = {
    ...target,
    rezzed: true,
    ...(typeof action.payload?.hostOnCardId === "string"
      ? { hostedOn: action.payload.hostOnCardId }
      : {}),
  };
  const preparedRig = [
    ...rig.map((c) =>
      c.instanceId === source.instanceId
        ? { ...c, maintenance: true as const }
        : c,
    ),
    installed,
  ];
  const path = server!.ice.slice(0, run.position.iceIndex + 1);
  if (path.some((c) => !c.known || c.rezzed !== true || !c.effectiveRunQuote))
    return reject("remaining_path_is_not_fully_public_and_rezzed");
  const runCredits = visibleRunnerRunOnlyCredits(run);
  const context = currentRunPathContext(input);
  const budget = (credits: number, cards: VisibleCard[]) =>
    runnerRunPathCreditBudgetWithVisiblePools(credits + runCredits, cards, {
      liquidCredits: credits,
      excludeStealthCredits: context.excludeStealthTraceCredits === true,
    });
  const before = assessKnownRezzedIcePath(
    path,
    rig,
    budget(input.playerView.own.credits, rig),
    server!.root,
    input.playerView.opponent.credits,
    context,
  );
  const after = assessKnownRezzedIcePath(
    path,
    preparedRig,
    budget(input.playerView.own.credits - installCost, preparedRig),
    server!.root,
    input.playerView.opponent.credits,
    context,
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
      !preservesReserve({
        cost: installCost + after.visibleBreakCost,
        rig: preparedRig,
        budget: after.creditBudgetAfterPath,
      }))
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
