import type { AiDecisionInput } from "@netgrid/shared";
import { actionMatchesCurrentDecision } from "../../actions/current-legal-action";
import { continuingPostBreakDerezProfile } from "../../run-analysis/post-break-derez-profile";
import { creditsToBreakEndTheRunSubroutinesWithBreaker } from "../../visible-run-analysis";
import type {
  RunnerEconomyPosture,
  RunnerRunTargetEvaluation,
} from "../../runner-run-target-evaluation";
import type { RunnerHandDevelopmentEvaluation } from "./runner-hand-development-types";
import { strategicSupportWindow } from "./strategic-support-development";

/** One prepared option for a visible full-break consumer. Future Corp payment
 * is conditional pressure, never income, a forced re-rez or an invented run.
 */
export function assessPostBreakDerezDevelopment(
  input: AiDecisionInput,
  evaluation: RunnerHandDevelopmentEvaluation,
  targets: readonly RunnerRunTargetEvaluation[],
  economy: Pick<RunnerEconomyPosture, "minimumCreditFloor">,
) {
  const mechanic = continuingPostBreakDerezProfile(evaluation.definitionId);
  if (!mechanic) return undefined;
  const defer = (reason: string) => ({
    admitted: false,
    value: 0,
    priorityClass: "P5" as const,
    evidenceCodes: [`runner_derez_readiness_deferred:${reason}`],
  });
  const own = input.playerView.own,
    rig = own.rig ?? [];
  if (
    !strategicSupportWindow(input) ||
    own.clicks < 2 ||
    targets.some(
      (t) =>
        t.scoreThreat ||
        t.accessPayoff === "agenda" ||
        t.accessPayoff === "score_threat",
    )
  )
    return defer("deadline_or_short_horizon");
  const card = own.gripOrHq.find(
    (c) => c.instanceId === evaluation.cardInstanceId && c.known,
  );
  const action = input.legalActions.find(
    (a) =>
      a.actionId === evaluation.legalActionId &&
      a.type === "install_card" &&
      a.source === card?.instanceId &&
      actionMatchesCurrentDecision(input, a),
  );
  if (
    !card ||
    !action ||
    action.payload?.runnerProgramTrashBeforeInstall ||
    action.targetRequirements.length ||
    action.choiceRequirements?.length ||
    !Number.isSafeInteger(card.memoryCost) ||
    !Number.isSafeInteger(own.memoryUsed) ||
    !Number.isSafeInteger(own.memoryLimit) ||
    own.memoryUsed! + card.memoryCost! > own.memoryLimit! ||
    action.costs.some((c) =>
      Object.keys(c).some((k) => !["credits", "clicks"].includes(k)),
    )
  )
    return defer("no_direct_funded_install");
  if (rig.some((c) => continuingPostBreakDerezProfile(c.definitionId)))
    return defer("source_already_installed");
  const installCredits = action.costs.reduce((n, c) => n + (c.credits ?? 0), 0);
  const budget =
    own.credits -
    installCredits -
    mechanic.cost.amount -
    economy.minimumCreditFloor;
  if (budget < 0) return defer("preserve_run_funding");
  for (const server of input.playerView.servers) {
    // Narrow complete witness: no omitted inner ICE or unknown subroutine.
    // This buys one future option even after today's known access is exhausted.
    // It does not create or certify a currently profitable run.
    if (server.ice.length !== 1) continue;
    const ice = server.ice[0]!,
      q = ice.effectiveRunQuote;
    if (
      !ice.known ||
      !ice.rezzed ||
      !q ||
      !q.subroutines.length ||
      q.conditionalEncounterEffects?.length ||
      !Number.isSafeInteger(ice.rezCost) ||
      ice.rezCost! <= mechanic.cost.amount
    )
      continue;
    for (const breaker of rig) {
      if (!breaker.known || breaker.maintenance || breaker.rezzed === false)
        continue;
      const payment = creditsToBreakEndTheRunSubroutinesWithBreaker(
        breaker,
        { ...ice, strength: q.encounterStrength ?? q.effectiveStrength },
        q.subroutines.length,
        undefined,
        q.breakSubroutineAdditionalCostPerSubroutine ?? 0,
        q.subroutines,
        true,
      );
      if (
        !payment ||
        !Number.isSafeInteger(payment.cost) ||
        payment.cost > budget ||
        payment.conditionalAccessReason ||
        payment.conditionalRiskReason ||
        payment.futureClicksLost ||
        payment.stateChangesAfterUse?.length
      )
        continue;
      return {
        admitted: true,
        value: Math.min(
          90,
          Math.max(
            1,
            ice.rezCost! * 20 - installCredits * 10 - mechanic.cost.amount * 10,
          ),
        ),
        priorityClass: "P5" as const,
        evidenceCodes: [
          "runner_derez_readiness_visible_funded_full_break",
          `runner_derez_readiness_consumer:${breaker.instanceId}`,
          `runner_derez_readiness_target:${ice.instanceId}`,
          `runner_derez_readiness_full_break_credits:${payment.cost}`,
          `runner_derez_readiness_activation_credits:${mechanic.cost.amount}`,
          "runner_derez_readiness_horizon:one_conditional_followup_run",
          "runner_derez_future_rez_pressure_not_spendable_or_guaranteed",
        ],
      };
    }
  }
  return defer("no_visible_complete_full_break_consumer");
}
