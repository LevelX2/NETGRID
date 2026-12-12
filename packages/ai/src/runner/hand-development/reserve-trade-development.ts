import type { AiDecisionInput, VisibleCard } from "@netgrid/shared";
import { AI_HINTS_BY_CARD } from "../../ai-hints";
import { runnerReserveTradeProfile } from "../../runner-canonical-hint-semantics";
import { currentRunnerReserveTradePreparation } from "../../actions/runner-reserve-trade-facts";
import { runnerPreparedCardNeed } from "./hand-development-evaluation";
import type { RunnerHandDevelopmentEvaluation } from "./runner-hand-development-types";
import type { RunnerDevelopmentSignal } from "./development-types";
import type { RunnerEconomyPosture } from "../../runner-run-target-evaluation";

function surplus(input: AiDecisionInput, card: VisibleCard) {
  const need = runnerPreparedCardNeed({ input }, card);
  return (
    need.currentNeed === "none" ||
    need.developmentRole === "duplicate_or_low_value"
  );
}

/** Conditional next-turn value belongs to Development, never to today's liquid income.
 * The current hand donor and both preparation actions must be present/funded. */
export function assessReserveTradeSource(
  input: AiDecisionInput,
  e: RunnerHandDevelopmentEvaluation,
  economy: RunnerEconomyPosture,
) {
  const profile = runnerReserveTradeProfile(
    e.definitionId ? AI_HINTS_BY_CARD.get(e.definitionId) : undefined,
  );
  if (!profile) return;
  const action = input.legalActions.find(
    (a) =>
      a.actionId === e.legalActionId &&
      a.type === "install_card" &&
      a.payload?.cardId === e.cardInstanceId,
  );
  const donor = input.playerView.own.gripOrHq.find(
    (c) =>
      c.known && profile.target.some((t) => t === c.type) && surplus(input, c),
  );
  const existing = input.playerView.own.rig?.some(
    (c) =>
      !c.maintenance &&
      runnerReserveTradeProfile(
        c.definitionId ? AI_HINTS_BY_CARD.get(c.definitionId) : undefined,
      ),
  );
  const admitted =
    !!action &&
    !!donor &&
    !existing &&
    input.playerView.own.tags === 0 &&
    profile.saleCredits > profile.actions &&
    input.playerView.own.credits -
      action.costs.reduce((n, c) => n + (c.credits ?? 0), 0) >=
      economy.minimumCreditFloor &&
    input.playerView.own.clicks >=
      profile.actions + action.costs.reduce((n, c) => n + (c.clicks ?? 0), 0);
  return {
    admitted,
    value: admitted ? 160 : 0,
    priorityClass: "P5" as const,
    evidenceCodes: [
      `reserve_trade_source:${admitted ? "admitted" : "deferred"}`,
      ...(donor ? [`reserve_trade_donor:${donor.instanceId}`] : []),
      "next_owner_turn_conditional_value",
      "no_current_sale_income",
    ],
  };
}

export function runnerReserveTradePreparations(
  input: AiDecisionInput,
): RunnerDevelopmentSignal[] {
  return input.legalActions.flatMap((action) => {
    const f = currentRunnerReserveTradePreparation(input, action);
    if (!f) return [];
    const admitted =
      surplus(input, f.target) && f.profile.saleCredits > f.profile.actions;
    return [
      {
        developmentId: `reserve-trade-prepare:${action.actionId}`,
        definitionId: f.source.definitionId!,
        targetKind: "capability",
        phase: "execute",
        purposeCode: "prepare_surplus_for_next_turn",
        assignedDomainPlanIds: [],
        duplicateAlreadyInstalled: false,
        affordableOrSupportable: admitted,
        semanticActionTypes: ["card_ability.trigger"],
        actionIds: [action.actionId],
        priorityClass: admitted ? "P4" : "P6",
        value: admitted ? 180 : -1,
        evidenceCode: admitted
          ? "reserve_trade_surplus_donor"
          : "reserve_trade_preserve_useful_hand",
        evidenceCodes: [
          `reserve_trade_donor:${f.target.instanceId}`,
          "next_owner_turn_conditional_value",
          "no_current_sale_income",
        ],
      },
    ];
  });
}
