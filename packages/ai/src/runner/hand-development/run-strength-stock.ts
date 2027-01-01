import { actionClickCost, actionCreditCost } from "../../runtime/action-cost";
import { actionMatchesCurrentDecision } from "../../actions/current-legal-action";
import type { AiDecisionInput } from "@netgrid/shared";
import { planningCardByDefinitionId } from "@netgrid/cards/planning";
import {
  breakerCardBlocksAccessReachability,
  getStructuredBreakerProfileForCard,
} from "../../breaker-ontology-consumer";
import type {
  RunnerEconomyPosture,
  RunnerRunTargetEvaluation,
} from "../../runner-run-target-evaluation";
import type { RunnerHandDevelopmentEvaluation } from "./runner-hand-development-types";

function strengthStockProfile(definitionId: number | undefined) {
  const engine =
    definitionId && planningCardByDefinitionId(definitionId)?.engine;
  if (!engine) return;
  const boost = engine.runnerRunStrengthBoost;
  if (boost)
    return {
      amount: boost.amount,
      supported:
        boost.cost.tap !== true &&
        boost.amount > 0 &&
        boost.target === "installed_runner_icebreaker" &&
        boost.timing === "during_ice_encounter" &&
        ((boost.cost.trashSelf === true &&
          boost.duration === "current_run" &&
          !boost.dieAlternative) ||
          (boost.cost.trashSelf !== true &&
            boost.duration === "current_encounter")),
      reusable: boost.cost.trashSelf !== true,
      horizon:
        boost.duration === "current_run"
          ? "one_conditional_future_run"
          : "one_conditional_future_encounter",
    };
  const reductions = engine.abilities?.flatMap((a) => {
    if (
      a.kind !== "activated" ||
      a.timing !== "during_run" ||
      a.condition?.kind !== "current_encounter_ice" ||
      a.effects.length !== 1 ||
      a.costs.length !== 1 ||
      a.costs[0]?.kind !== "trash_source" ||
      a.costs[0].amount !== 1
    )
      return [];
    const e = a.effects[0];
    return e?.kind === "add_current_encounter_ice_strength" &&
      e.target === "encountered_ice" &&
      e.expires === "encounter_end" &&
      Number.isSafeInteger(e.amount) &&
      e.amount < 0
      ? [
          {
            amount: -e.amount,
            supported: true,
            reusable: false,
            horizon: "one_conditional_future_encounter",
          },
        ]
      : [];
  });
  return reductions?.length === 1 ? reductions[0] : undefined;
}

/** A bounded inventory option owned by development, not a current run quote.
 * Installation buys readiness for one later run; no future saving is cash.
 */
export function assessRunStrengthStock(
  input: AiDecisionInput,
  evaluation: RunnerHandDevelopmentEvaluation,
  targets: readonly RunnerRunTargetEvaluation[],
  economy: RunnerEconomyPosture,
) {
  const mechanic = strengthStockProfile(evaluation.definitionId);
  if (!mechanic) return undefined;
  const defer = (reason: string) => ({
    admitted: false,
    priorityClass: "P5" as const,
    value: 0,
    evidenceCodes: [`runner_run_strength_stock_deferred:${reason}`],
  });
  const own = input.playerView.own;
  if (
    input.side !== "runner" ||
    input.playerView.timingPoint !== "runner_action.main"
  )
    return defer("not_ordinary_development_window");
  const action = input.legalActions.find(
    (a) =>
      a.actionId === evaluation.legalActionId &&
      a.type === "install_card" &&
      a.side === "runner" &&
      a.source === evaluation.cardInstanceId &&
      actionMatchesCurrentDecision(input, a),
  );
  const card = own.gripOrHq.find(
    (c) => c.known && c.instanceId === evaluation.cardInstanceId,
  );
  if (
    !action ||
    !card ||
    card.definitionId !== evaluation.definitionId ||
    action.payload?.runnerProgramTrashBeforeInstall === true ||
    action.targetRequirements.length > 0 ||
    (action.choiceRequirements?.length ?? 0) > 0 ||
    (card.type === "program" && !Number.isSafeInteger(card.memoryCost)) ||
    !Number.isSafeInteger(own.memoryUsed) ||
    !Number.isSafeInteger(own.memoryLimit) ||
    own.memoryUsed! + (card.type === "program" ? card.memoryCost! : 0) >
      own.memoryLimit!
  )
    return defer("no_direct_install_capacity");
  const credits = actionCreditCost(action);
  const clicks = actionClickCost(action);
  if (
    !Number.isSafeInteger(credits) ||
    credits < 0 ||
    !Number.isSafeInteger(clicks) ||
    clicks < 0 ||
    clicks > own.clicks ||
    own.credits - credits < economy.minimumCreditFloor
  )
    return defer("preserve_resources");
  if (
    own.tags > 0 ||
    own.stackOrRdCount < 2 ||
    input.playerView.opponent.deckCount < 2 ||
    targets.some(
      (t) =>
        t.scoreThreat ||
        t.accessPayoff === "agenda" ||
        t.accessPayoff === "score_threat",
    )
  )
    return defer("urgent_or_short_horizon");
  if (!mechanic.supported) return defer("unsupported_stock_cost");
  const rig = own.rig ?? [];
  // One unspent consumable is inventory already. Reassess after it is used;
  // do not consume the rest of the rig's MU with speculative extra copies.
  if (
    rig.some(
      (c) => c.known && c.definitionId && strengthStockProfile(c.definitionId),
    )
  )
    return defer("stock_already_installed");
  const consumer = rig.find((c) => {
    const profile = getStructuredBreakerProfileForCard(c.definitionId);
    return (
      c.known &&
      c.type === "program" &&
      !breakerCardBlocksAccessReachability(c.definitionId) &&
      (profile?.coverage?.length ?? 0) > 0 &&
      (profile?.pumpCost ?? 0) > 0
    );
  });
  if (!consumer) return defer("no_installed_pumping_consumer");
  // Policy value of keeping a useful consumable ready. No invented ICE,
  // guaranteed number of encounters, or summed mutually exclusive savings.
  const value = Math.min(
    80,
    Math.round(
      mechanic.amount * (mechanic.reusable ? 60 : 30) -
        credits * 10 -
        clicks * 10,
    ),
  );
  if (value <= 0) return defer("investment_too_expensive");
  return {
    admitted: true,
    priorityClass: "P5" as const,
    value,
    evidenceCodes: [
      "runner_run_strength_stock_option",
      `runner_run_strength_stock_consumer:${consumer.instanceId}`,
      `runner_run_strength_stock_amount:${mechanic.amount}`,
      `runner_run_strength_stock_horizon:${mechanic.horizon}`,
      "runner_run_strength_stock_future_savings_not_spendable",
    ],
  };
}
