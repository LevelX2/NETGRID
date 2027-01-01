import { actionCreditCost } from "../../runtime/action-cost";
import type { RunnerPostPassDerezPreparationFacts } from "@netgrid/shared";
import { currentPostPassDerezQuote } from "../../actions/post-pass-derez-quote";
import type {
  AiDecisionInput,
  LegalAction,
  VisibleCard,
} from "@netgrid/shared";
import { actionMatchesCurrentDecision } from "../../actions/current-legal-action";
import { continuingPostBreakDerezProfile } from "../../run-analysis/post-break-derez-profile";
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
  const installCredits = actionCreditCost(action);
  return assessPostBreakDerezInvestment(
    input,
    action,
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
  action: LegalAction,
  preparationCredits: number,
  targets: readonly RunnerRunTargetEvaluation[],
  economy: Pick<RunnerEconomyPosture, "minimumCreditFloor">,
) {
  const q = currentPostPassDerezQuote(input, action);
  if (!q) return undefined;
  if (!preparationWindow(input, targets))
    return defer("deadline_or_short_horizon");
  if (!q.complete) return defer(q.reason);
  if (q.context === "current_post_pass") return defer("not_a_preparation");
  return assessPreparedPostBreakDerezFunction(
    input,
    q,
    preparationCredits,
    targets,
    economy,
  );
}

/** Shared valuation of an Engine-restored function, independent of its payer. */
export function assessPreparedPostBreakDerezFunction(
  input: AiDecisionInput,
  q: RunnerPostPassDerezPreparationFacts,
  preparationCredits: number,
  targets: readonly RunnerRunTargetEvaluation[],
  economy: Pick<RunnerEconomyPosture, "minimumCreditFloor">,
) {
  if (!preparationWindow(input, targets))
    return defer("deadline_or_short_horizon");
  const activationCredits = q.cost.kind === "credit" ? q.cost.amount : 0;
  const source = q.prepared.own.rig?.find(
    (c) => c.instanceId === q.sourceCardInstanceId,
  );
  const finiteInvestment =
    q.cost.kind === "trash_source" ? source?.installCost : 0;
  if (!Number.isSafeInteger(finiteInvestment))
    return defer("unpriced_finite_source");
  const payment = (ice: VisibleCard, rig: readonly VisibleCard[]) => {
    const quote = ice.effectiveRunQuote;
    if (
      !ice.known ||
      !ice.rezzed ||
      !quote ||
      !quote.subroutines.length ||
      quote.conditionalEncounterEffects?.length
    )
      return;
    return rig
      .flatMap((breaker) => {
        if (!breaker.known || breaker.maintenance || breaker.rezzed === false)
          return [];
        const p = creditsToBreakEndTheRunSubroutinesWithBreaker(
          breaker,
          {
            ...ice,
            strength: quote.encounterStrength ?? quote.effectiveStrength,
          },
          quote.subroutines.length,
          undefined,
          quote.breakSubroutineAdditionalCostPerSubroutine ?? 0,
          quote.subroutines,
          true,
        );
        return !p ||
          !Number.isSafeInteger(p.cost) ||
          p.conditionalAccessReason ||
          p.conditionalRiskReason ||
          p.futureClicksLost ||
          p.stateChangesAfterUse?.length
          ? []
          : [{ ice, breaker, cost: p.cost }];
      })
      .sort(
        (a, b) =>
          a.cost - b.cost ||
          a.breaker.instanceId.localeCompare(b.breaker.instanceId),
      )[0];
  };
  for (const outcome of q.outcomes) {
    if (!outcome.complete) continue;
    const before = q.prepared.servers.find(
      (s) => s.id === outcome.targetServerId,
    );
    const after = outcome.after.servers.find(
      (s) => s.id === outcome.targetServerId,
    );
    if (!before || !after || !q.prepared.own.rig || !outcome.after.own.rig)
      continue;
    const targetIndex = before.ice.findIndex(
      (c) => c.instanceId === outcome.targetIceId,
    );
    const target = before.ice[targetIndex];
    if (
      !target ||
      !Number.isSafeInteger(target.rezCost) ||
      target.rezCost! <= activationCredits + finiteInvestment!
    )
      continue;
    // ICE order is inner to outer. Before the target is passed, pay a complete
    // full-break prefix on the prepared board; afterwards price the inner path
    // from fresh Engine facts including relative ICE and source disappearance.
    const prefix = before.ice
      .slice(targetIndex)
      .map((ice) => payment(ice, q.prepared.own.rig!));
    const tail = after.ice
      .slice(0, targetIndex)
      .map((ice) => payment(ice, outcome.after.own.rig!));
    if ([...prefix, ...tail].some((p) => !p)) continue;
    const pathCost = [...prefix, ...tail].reduce((n, p) => n + p!.cost, 0);
    if (outcome.after.own.credits - pathCost < economy.minimumCreditFloor)
      continue;
    return {
      admitted: true,
      value: Math.min(
        90,
        Math.max(
          1,
          target.rezCost! * 20 -
            preparationCredits * 10 -
            (activationCredits + finiteInvestment!) * 10,
        ),
      ),
      priorityClass: "P5" as const,
      evidenceCodes: [
        "runner_derez_readiness_visible_funded_full_break",
        `runner_derez_readiness_consumer:${prefix[0]!.breaker.instanceId}`,
        `runner_derez_readiness_target:${target.instanceId}`,
        `runner_derez_readiness_full_break_credits:${pathCost}`,
        `runner_derez_readiness_full_path_ice_count:${before.ice.length}`,
        `runner_derez_readiness_activation_credits:${activationCredits}`,
        `runner_derez_readiness_preparation_credits:${preparationCredits}`,
        `runner_derez_readiness_source_cost:${q.cost.kind}`,
        "runner_derez_readiness_fresh_engine_board_after_full_source_cost",
        "runner_derez_readiness_horizon:one_conditional_followup_run",
        "runner_derez_future_rez_pressure_not_spendable_or_guaranteed",
      ],
    };
  }
  return defer("no_visible_complete_full_break_consumer");
}
