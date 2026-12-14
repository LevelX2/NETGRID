import type { AiDecisionInput } from "@netgrid/shared";
import type { AiDecisionInputWithDeckCapabilities } from "../../runtime/ai-decision-input";
import { actionMatchesCurrentDecision } from "../../actions/current-legal-action";
import { costProfileForAction } from "../../actions/action-cost-timing";
import { postPassCounterProfile } from "../../run-analysis/post-pass-counter-profile";
import type { RunnerHandDevelopmentEvaluation } from "./runner-hand-development-types";
import type {
  RunnerEconomyPosture,
  RunnerRunTargetEvaluation,
} from "../../runner-run-target-evaluation";
import {
  boundSupportInstall,
  strategicSupportPrograms,
  successfulRunStrengthCounter,
} from "./strategic-support-development";

/** Admission of one conditional future-run investment by the development owner.
 * This is preparedness value, never a current-run discount or guaranteed purge.
 */
export function assessConditionalStrengthSupportDevelopment(
  input: AiDecisionInput,
  evaluation: RunnerHandDevelopmentEvaluation,
  targets: readonly RunnerRunTargetEvaluation[],
  economy: RunnerEconomyPosture,
  requestedKind?:
    | "successful_run_strength_counter"
    | "conditional_breaker_strength"
    | "post_pass_strength_counter",
) {
  const supportKind =
    requestedKind ??
    (postPassCounterProfile(evaluation.definitionId)
      ? "post_pass_strength_counter"
      : "successful_run_strength_counter");
  if (
    input.side !== "runner" ||
    (supportKind === "successful_run_strength_counter" &&
      !successfulRunStrengthCounter(evaluation.definitionId))
  )
    return undefined;
  const evidencePrefix =
    supportKind === "conditional_breaker_strength"
      ? "runner_conditional_breaker_strength"
      : supportKind === "post_pass_strength_counter"
        ? "runner_post_pass_counter_preparation"
        : "runner_success_counter";
  const deferred = {
    admitted: false as const,
    value: 0,
    priorityClass: "P5" as const,
    evidenceCodes: [`${evidencePrefix}_deferred_no_safe_stock_opportunity`],
  };
  const support = strategicSupportPrograms(
    input,
    economy.minimumCreditFloor,
    (input as AiDecisionInputWithDeckCapabilities).ownRunnerStrategicIntent,
  ).find(
    (s) =>
      s.card.instanceId === evaluation.cardInstanceId && s.kind === supportKind,
  );
  const action = input.legalActions.find(
    (a) =>
      a.actionId === evaluation.legalActionId &&
      a.type === "install_card" &&
      a.source === evaluation.cardInstanceId &&
      actionMatchesCurrentDecision(input, a),
  );
  if (!support || !action) return deferred;
  const installPrice = costProfileForAction(action);
  if (
    installPrice.creditCost === undefined ||
    installPrice.clickCost === undefined
  )
    throw new Error("runner_strength_support_install_quote_missing");
  const expiring =
    postPassCounterProfile(evaluation.definitionId)?.limit ===
    "once_per_turn_per_definition_after_normal_maintenance";
  // A normal maintenance receipt expires at turn end. Only prepare for a
  // currently reachable run and never finance this run from a later saving.
  const opportunity = support.postPass;
  if (
    expiring &&
    (!opportunity ||
      !targets.some(
        (t) =>
          t.targetServerId === opportunity.serverId &&
          t.runActionProjection.sourceKind === "basic_action" &&
          t.pathPassability === "reachable" &&
          t.recommendation === "run_now" &&
          t.creditsAfterRun >=
            economy.minimumCreditFloor +
              installPrice.creditCost! +
              support.activationCreditReserve &&
          (t.futureClicksLost ?? 0) + installPrice.clickCost! <
            input.playerView.own.clicks,
      ))
  )
    return deferred;
  const { memoryUsed, memoryLimit } = input.playerView.own;
  if (
    typeof memoryUsed !== "number" ||
    !Number.isSafeInteger(memoryUsed) ||
    memoryUsed < 0 ||
    typeof memoryLimit !== "number" ||
    !Number.isSafeInteger(memoryLimit) ||
    memoryLimit < 0
  ) {
    return {
      ...deferred,
      evidenceCodes: [`${evidencePrefix}_deferred_missing_memory_quote`],
    };
  }
  if (
    !boundSupportInstall(action, support.card) ||
    (support.card.type === "resource" &&
      installPrice.clickCost >= input.playerView.own.clicks) ||
    installPrice.clickCost > input.playerView.own.clicks ||
    input.playerView.own.credits -
      installPrice.creditCost -
      support.activationCreditReserve <
      economy.minimumCreditFloor ||
    memoryUsed + support.memoryUnits > memoryLimit ||
    targets.some(
      (t) =>
        t.scoreThreat ||
        t.accessPayoff === "agenda" ||
        t.accessPayoff === "score_threat",
    )
  )
    return deferred;
  return {
    admitted: true as const,
    purposeCode:
      supportKind === "post_pass_strength_counter"
        ? "prepare_post_pass_strength_counters"
        : supportKind === "conditional_breaker_strength"
          ? "prepare_conditional_breaker_strength"
          : "prepare_successful_run_strength_counters",
    value:
      support.value +
      (expiring && opportunity ? 20 * opportunity.conditionalSaving : 0),
    priorityClass:
      expiring &&
      opportunity &&
      opportunity.conditionalSaving >=
        installPrice.creditCost + support.activationCreditReserve
        ? ("P3" as const)
        : ("P5" as const),
    evidenceCodes: [
      supportKind === "conditional_breaker_strength"
        ? "runner_conditional_breaker_strength_prepare_visible_counter_consumer"
        : supportKind === "post_pass_strength_counter"
          ? "runner_post_pass_counter_prepare_quoted_strength_pressure"
          : "runner_success_counter_prepare_repeat_runs",
      `${evidencePrefix}_consumer:${support.consumerId}`,
      `${evidencePrefix}_strategy_bonus:${support.strategyBonus}`,
      supportKind === "conditional_breaker_strength"
        ? "runner_conditional_breaker_strength_requires_encounter_counter"
        : supportKind === "post_pass_strength_counter"
          ? "runner_post_pass_counter_requires_full_break_and_pass"
          : "runner_success_counter_requires_successful_full_break",
      supportKind === "conditional_breaker_strength"
        ? "runner_conditional_breaker_strength_future_savings_not_guaranteed"
        : supportKind === "post_pass_strength_counter"
          ? "runner_post_pass_counter_future_runs_and_savings_not_guaranteed"
          : "runner_success_counter_future_savings_and_purge_not_guaranteed",
    ],
  };
}
