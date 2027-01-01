import { actionCreditCost } from "../../runtime/action-cost";
import { planningCardByDefinitionId } from "@netgrid/cards/planning";
import type { AiDecisionInput, LegalAction } from "@netgrid/shared";

/** Only compare currently legal visible steals; the click payout is not current cash. */
export function voluntaryNonScoreAccessValue(
  input: AiDecisionInput,
  action: LegalAction | undefined,
): number | undefined {
  const view = input.playerView;
  const sourceId = action?.payload?.agendaVoluntaryDeclineSourceDefinitionId;
  const agenda = view.run?.accessedCard;
  if (
    typeof sourceId !== "number" ||
    !Number.isSafeInteger(sourceId) ||
    action?.expiresAtStateVersion !== view.stateVersion ||
    !agenda?.known ||
    agenda.type !== "agenda" ||
    typeof agenda.agendaPoints !== "number" ||
    view.own.clicks < 1 ||
    view.own.agendaPoints + agenda.agendaPoints >= view.agendaPointsToWin
  )
    return;
  const source = view.own.rig?.find(
    (card) =>
      card.known &&
      card.type === "hardware" &&
      card.controller === "runner" &&
      card.definitionId === sourceId &&
      !card.maintenance,
  );
  const mechanics = source && planningCardByDefinitionId(sourceId)?.engine;
  if (
    mechanics?.runnerAgendaStealOptional?.kind !==
    "allow_runner_to_decline_agenda_steal"
  )
    return;
  const laterIncome = (mechanics.abilities ?? [])
    .find(
      (ability) =>
        ability.kind === "activated" &&
        ability.timing === "runner_main" &&
        ability.condition?.kind ===
          "runner_accessed_unscored_agenda_this_turn" &&
        ability.costs.length === 1 &&
        ability.costs[0]?.kind === "action" &&
        ability.costs[0].amount === 1,
    )
    ?.effects.find(
      (effect) =>
        effect.kind === "gain_credits" &&
        effect.per === undefined &&
        effect.recipient === "controller" &&
        !effect.condition,
    );
  if (laterIncome?.kind !== "gain_credits" || laterIncome.amount <= 1) return;
  const steal = input.legalActions.find(
    (candidate) =>
      candidate.type === "steal_agenda" &&
      candidate.source === agenda.instanceId &&
      candidate.expiresAtStateVersion === view.stateVersion &&
      candidate.payload?.agendaAccessReplacement === undefined,
  );
  if (!steal) return;
  const stealCost = actionCreditCost(steal);
  // Save an action's worth of cash only in a concrete liquidity crunch;
  // a normal inexpensive point gain should not be traded for this income.
  if (
    stealCost >= 4 &&
    view.own.credits - stealCost <= 1 &&
    agenda.agendaPoints <= 2 &&
    view.own.agendaPoints + agenda.agendaPoints + 1 < view.agendaPointsToWin
  )
    return 435 + Math.min(45, (laterIncome.amount + stealCost - 1) * 3);
}
