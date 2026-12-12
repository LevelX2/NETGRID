import type { AiDecisionInput, VisibleCard } from "@netgrid/shared";
import { AI_HINTS_BY_CARD } from "../../ai-hints";
import { runnerReserveTradeProfile } from "../../runner-canonical-hint-semantics";
import { currentRunnerReserveTradePreparation } from "../../actions/runner-reserve-trade-facts";
import { runnerPreparedCardNeed } from "./hand-development-evaluation";
import type { RunnerHandDevelopmentEvaluation } from "./runner-hand-development-types";
import type { RunnerDevelopmentSignal } from "./development-types";
import type { RunnerEconomyPosture } from "../../runner-run-target-evaluation";
import type { PlanActionDisposition } from "../../plans/plan-scheduler";
import type { DiscardKeepScorer } from "../../runtime/discard-choice-selection";

import { deckTactic, reinstallationRun } from "../../deck-tactics";

function workshopFollowUp(input: AiDecisionInput) {
  return (
    deckTactic(input) === "workshop_reinstallation" &&
    input.playerView.own.gripOrHq.some(
      (c) => c.known && c.definitionId && reinstallationRun(c.definitionId),
    ) &&
    (input.playerView.opponent.handCount > 1 ||
      input.playerView.opponent.deckCount > 1)
  );
}

function surplus(input: AiDecisionInput, card: VisibleCard) {
  const need = runnerPreparedCardNeed({ input }, card);
  return (
    need.currentNeed === "none" ||
    need.developmentRole === "duplicate_or_low_value"
  );
}
function productiveReserve(
  input: AiDecisionInput,
  target: VisibleCard,
  profile: NonNullable<ReturnType<typeof runnerReserveTradeProfile>>,
) {
  return profile.saleCredits !== null
    ? surplus(input, target) && profile.saleCredits > profile.actions
    : !surplus(input, target);
}

function materialTradeValue(
  input: AiDecisionInput,
  target: VisibleCard,
  material: VisibleCard,
  keepScore: DiscardKeepScorer | undefined,
) {
  if (!keepScore) throw Error("reserve_trade_retention_owner_missing");
  const kept = keepScore(input, material),
    recovered = keepScore(input, target);
  if (!Number.isFinite(kept.total) || !Number.isFinite(recovered.total))
    throw Error("reserve_trade_retention_value_unknown");
  const need = runnerPreparedCardNeed({ input }, material);
  if (
    need.currentNeed === "acute" ||
    need.currentNeed === "useful_now" ||
    ["current_plan_route", "support_for_need", "campaign_hold"].includes(
      kept.planDisposition ?? "",
    )
  )
    return 0;
  // Same retention owner compares the real lost hand card with the public recovery target.
  return Math.max(0, recovered.total - kept.total);
}

/** Development owns material opportunity cost and conditional next-turn demand.
 * No future price, installation or income is asserted before its actual Engine window. */
export function assessReserveTradeSource(
  input: AiDecisionInput,
  e: RunnerHandDevelopmentEvaluation,
  economy: RunnerEconomyPosture,
  keepScore: DiscardKeepScorer | undefined,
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
  const zone =
    profile.fromZone === "heap"
      ? input.playerView.own.heapOrArchives
      : input.playerView.own.gripOrHq;
  const target = zone.find(
    (c) =>
      c.known &&
      profile.target.some((t) => t === c.type) &&
      productiveReserve(input, c, profile),
  );
  const material =
    profile.trashGripSubtype === undefined
      ? undefined
      : input.playerView.own.gripOrHq.find(
          (c) =>
            c.known &&
            c.instanceId !== target?.instanceId &&
            c.instanceId !== e.cardInstanceId &&
            c.subtypes?.includes(profile.trashGripSubtype!) &&
            !!target &&
            materialTradeValue(input, target, c, keepScore) > 0,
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
    !!target &&
    !existing &&
    (profile.trashGripSubtype === undefined || !!material) &&
    input.playerView.own.tags === 0 &&
    input.playerView.own.credits -
      action.costs.reduce((n, c) => n + (c.credits ?? 0), 0) >=
      economy.minimumCreditFloor &&
    input.playerView.own.clicks >=
      profile.actions + action.costs.reduce((n, c) => n + (c.clicks ?? 0), 0);
  const workshop =
    admitted &&
    !!material &&
    profile.fromZone === "heap" &&
    workshopFollowUp(input);
  return {
    admitted,
    value: admitted ? (workshop ? 220 : 160) : 0,
    priorityClass: workshop ? ("P4" as const) : ("P5" as const),
    evidenceCodes: [
      ...(workshop ? ["deck_tactic:workshop_reinstallation"] : []),
      `reserve_trade_source:${admitted ? "admitted" : "deferred"}`,
      ...(target ? [`reserve_trade_target:${target.instanceId}`] : []),
      ...(material ? [`reserve_trade_material:${material.instanceId}`] : []),
      "next_owner_turn_conditional_value",
      "no_current_sale_income",
    ],
  };
}

export function runnerReserveTradePreparations(
  input: AiDecisionInput,
  keepScore: DiscardKeepScorer | undefined,
): RunnerDevelopmentSignal[] {
  return input.legalActions.flatMap((action) => {
    const f = currentRunnerReserveTradePreparation(input, action);
    if (!f) return [];
    const materialValue = f.material
      ? materialTradeValue(input, f.target, f.material, keepScore)
      : 0;
    const admitted =
      productiveReserve(input, f.target, f.profile) &&
      (!f.material || materialValue > 0);
    if (!admitted) return [];
    const workshop =
      !!f.material && f.profile.fromZone === "heap" && workshopFollowUp(input);
    return [
      {
        developmentId: `reserve-trade-prepare:${action.actionId}`,
        definitionId: f.source.definitionId!,
        targetKind: "capability",
        phase: "execute",
        purposeCode: "prepare_reserve_for_next_turn",
        assignedDomainPlanIds: [],
        duplicateAlreadyInstalled: false,
        affordableOrSupportable: true,
        semanticActionTypes: ["card_ability.trigger"],
        actionIds: [action.actionId],
        priorityClass: "P4",
        value: (workshop ? 240 : 180) + Math.min(200, materialValue),
        evidenceCode: workshop
          ? "deck_tactic:workshop_reinstallation"
          : "reserve_trade_productive_preparation",
        evidenceCodes: [
          `reserve_trade_target:${f.target.instanceId}`,
          ...(f.material
            ? [`reserve_trade_material:${f.material.instanceId}`]
            : []),
          "next_owner_turn_conditional_value",
          "no_current_sale_income",
        ],
      },
    ];
  });
}

export function runnerReserveTradeDispositions(
  input: AiDecisionInput,
  bound: ReadonlySet<string>,
  existing: readonly PlanActionDisposition[],
): PlanActionDisposition[] {
  return input.legalActions.flatMap((action) => {
    if (
      bound.has(action.actionId) ||
      existing.some((d) => d.actionId === action.actionId) ||
      !currentRunnerReserveTradePreparation(input, action)
    )
      return [];
    return [
      {
        actionId: action.actionId,
        ownerModuleId: "runner.develop_board_and_hand",
        disposition: "explicitly_nonproductive",
        evidenceCode: "reserve_trade_preserve_useful_material",
      },
    ];
  });
}
