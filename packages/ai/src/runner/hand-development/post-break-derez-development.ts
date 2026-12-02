import type { AiDecisionInput } from "@netgrid/shared";
import { actionMatchesCurrentDecision } from "../../actions/current-legal-action";
import {
  continuingPostBreakDerezProfile,
  postPassDerezLeavesRemainingIceUnchanged,
} from "../../run-analysis/post-break-derez-profile";
import { creditsToBreakEndTheRunSubroutinesWithBreaker } from "../../visible-run-analysis";
import type {
  RunnerEconomyPosture,
  RunnerRunTargetEvaluation,
} from "../../runner-run-target-evaluation";
import type { RunnerHandDevelopmentEvaluation } from "./runner-hand-development-types";
import { strategicSupportWindow } from "./strategic-support-development";

const defer = (reason: string) => ({
  admitted: false,
  value: 0,
  priorityClass: "P5" as const,
  evidenceCodes: [`runner_derez_readiness_deferred:${reason}`],
});

function preparationWindow(
  input: AiDecisionInput,
  targets: readonly RunnerRunTargetEvaluation[],
) {
  return (
    strategicSupportWindow(input) &&
    input.playerView.own.clicks >= 1 &&
    !targets.some(
      (t) =>
        t.scoreThreat ||
        t.accessPayoff === "agenda" ||
        t.accessPayoff === "score_threat",
    )
  );
}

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
  const own = input.playerView.own,
    rig = own.rig ?? [];
  if (!preparationWindow(input, targets))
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
  return assessPostBreakDerezInvestment(
    input,
    evaluation.definitionId,
    installCredits,
    targets,
    economy,
  );
}

/** One conditional future option, paid by the actual current install or repair.
 * An already installed source does not consume another MU or install payment.
 */
export function assessPostBreakDerezInvestment(
  input: AiDecisionInput,
  definitionId: number | undefined,
  preparationCredits: number,
  targets: readonly RunnerRunTargetEvaluation[],
  economy: Pick<RunnerEconomyPosture, "minimumCreditFloor">,
) {
  const mechanic = continuingPostBreakDerezProfile(definitionId);
  if (!mechanic) return undefined;
  if (!preparationWindow(input, targets))
    return defer("deadline_or_short_horizon");
  const own = input.playerView.own,
    rig = own.rig ?? [];
  const budget =
    own.credits -
    preparationCredits -
    mechanic.cost.amount -
    economy.minimumCreditFloor;
  if (budget < 0) return defer("preserve_run_funding");
  for (const server of input.playerView.servers) {
    // Reserve a complete known path. Resetting strength for each ICE is
    // conservative; no persistent pump or finite resource is spent twice.
    // The setup may use the last click: its horizon is one conditional later
    // run, never an invented additional action in the current turn.
    if (!server.ice.length) continue;
    const payments = server.ice.map((ice) => {
      const q = ice.effectiveRunQuote;
      if (
        !ice.known ||
        !ice.rezzed ||
        !q ||
        !q.subroutines.length ||
        q.conditionalEncounterEffects?.length
      )
        return undefined;
      return rig
        .flatMap((breaker) => {
          if (!breaker.known || breaker.maintenance || breaker.rezzed === false)
            return [];
          const payment = creditsToBreakEndTheRunSubroutinesWithBreaker(
            breaker,
            { ...ice, strength: q.encounterStrength ?? q.effectiveStrength },
            q.subroutines.length,
            undefined,
            q.breakSubroutineAdditionalCostPerSubroutine ?? 0,
            q.subroutines,
            true,
          );
          return !payment ||
            !Number.isSafeInteger(payment.cost) ||
            payment.conditionalAccessReason ||
            payment.conditionalRiskReason ||
            payment.futureClicksLost ||
            payment.stateChangesAfterUse?.length
            ? []
            : [{ ice, breaker, cost: payment.cost }];
        })
        .sort(
          (a, b) =>
            a.cost - b.cost ||
            a.breaker.instanceId.localeCompare(b.breaker.instanceId),
        )[0];
    });
    if (payments.some((p) => !p)) continue;
    const pathCost = payments.reduce((sum, p) => sum + p!.cost, 0);
    if (pathCost > budget) continue;
    const target = payments
      .filter(
        (p) =>
          p &&
          Number.isSafeInteger(p.ice.rezCost) &&
          p.ice.rezCost! > mechanic.cost.amount &&
          (p.ice.instanceId === server.ice[0]!.instanceId ||
            postPassDerezLeavesRemainingIceUnchanged(p.ice.definitionId)),
      )
      .sort((a, b) => b!.ice.rezCost! - a!.ice.rezCost!)[0];
    if (target) {
      return {
        admitted: true,
        value: Math.min(
          90,
          Math.max(
            1,
            target.ice.rezCost! * 20 -
              preparationCredits * 10 -
              mechanic.cost.amount * 10,
          ),
        ),
        priorityClass: "P5" as const,
        evidenceCodes: [
          "runner_derez_readiness_visible_funded_full_break",
          `runner_derez_readiness_consumer:${target.breaker.instanceId}`,
          `runner_derez_readiness_target:${target.ice.instanceId}`,
          `runner_derez_readiness_full_break_credits:${pathCost}`,
          `runner_derez_readiness_full_path_ice_count:${server.ice.length}`,
          `runner_derez_readiness_activation_credits:${mechanic.cost.amount}`,
          `runner_derez_readiness_preparation_credits:${preparationCredits}`,
          "runner_derez_readiness_horizon:one_conditional_followup_run",
          "runner_derez_future_rez_pressure_not_spendable_or_guaranteed",
        ],
      };
    }
  }
  return defer("no_visible_complete_full_break_consumer");
}
