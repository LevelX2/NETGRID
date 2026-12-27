import { planningCardByDefinitionId } from "@netgrid/cards/planning";
import type { AiDecisionInput, VisibleCard } from "@netgrid/shared";
import { decisionDerivedValue } from "../../decision-derived-cache";
import { corpGeneralCredits } from "../../plans/corp-credit-obligation";
import {
  corpFixedOperationPlayCredits,
  corpGuaranteedOnPlayAdvancementCountersPerTarget,
} from "../../runtime/corp-canonical-card-facts";
import {
  requireVisibleAgendaAdvancementRequirement,
  requireVisibleAgendaPoints,
  visibleHqAgendas,
} from "../../runtime/visible-agenda-facts";
import { visibleCardIsAgenda } from "../../runtime/visible-action-facts";
import { visibleInstalledRoot } from "../../runtime/visible-server-cards";
import { scoringTurns } from "./score-funding-windows";

function matchpointTargets(input: AiDecisionInput) {
  return decisionDerivedValue(input, matchpointTargets, () => {
    const { own, servers, agendaPointsToWin } = input.playerView;
    function target(card: VisibleCard, install: 0 | 1) {
      const points = requireVisibleAgendaPoints(input, card);
      if (points <= 0 || own.agendaPoints + points < agendaPointsToWin)
        return [];
      const required = requireVisibleAgendaAdvancementRequirement(input, card);
      return [
        {
          id: card.instanceId,
          delayed:
            install === 1 &&
            planningCardByDefinitionId(card.definitionId!)?.engine
              .scoreRestriction?.kind === "not_installed_this_turn",
          install,
          advances: Math.max(0, required - (card.advancementCounters ?? 0)),
        },
      ];
    }
    return [
      ...visibleHqAgendas(input).flatMap((card) => target(card, 1)),
      ...servers
        .flatMap(visibleInstalledRoot)
        .filter((card) => visibleCardIsAgenda(input, card))
        .flatMap((card) => target(card, 0)),
    ];
  });
}

/** Per-card retention estimate. A funded target alone does not establish a deadline. */
export function corpAffordableMatchpointAccelerationSupport(
  input: AiDecisionInput,
  operationDefinitionId: number,
  operationCost: number,
) {
  if (!Number.isSafeInteger(operationCost) || operationCost < 0) return false;
  const credits = corpGeneralCredits(input.playerView.own) - operationCost;
  if (credits < 0) return false;
  const placed = corpGuaranteedOnPlayAdvancementCountersPerTarget(
    operationDefinitionId,
  );
  return matchpointTargets(input).some(
    ({ advances }) => advances - placed <= credits,
  );
}

/** Price the surviving combination once per discard window. Installation,
 * play and scoring all happen on the next Corp turn, with no intermediate
 * Runner turn. The unknown mandatory card supplies neither money nor help. */
export function prepareMatchpointPlacement(input: AiDecisionInput) {
  const view = input.playerView;
  const { own } = view;
  const clicks = own.corpFutureFlexibleClicks?.[0];
  const draws = scoringTurns(view);
  if (view.pendingChoice?.source !== "discard_phase" || !clicks || !draws)
    return;
  const credits =
    corpGeneralCredits(own) -
    (own.corpEndTurnCreditObligation?.creditsDue ?? 0);
  const placements = own.gripOrHq.flatMap((card) => {
    if (!card.known || !card.definitionId) return [];
    const amount = corpGuaranteedOnPlayAdvancementCountersPerTarget(
      card.definitionId,
      "single_target",
    );
    if (!amount) return [];
    const cost = corpFixedOperationPlayCredits(card.definitionId);
    return cost !== undefined && cost <= credits
      ? [{ id: card.instanceId, amount, cost }]
      : [];
  });
  if (!placements.length) return;
  const routes = matchpointTargets(input).flatMap(
    ({ id, install, advances, delayed }) => {
      if (delayed) return [];
      if (advances + install <= clicks && advances <= credits)
        return [{ id, sources: [] as string[] }];
      const sources = placements.flatMap((op) => {
        const remaining = Math.max(0, advances - op.amount);
        return install + 1 + remaining <= clicks &&
          op.cost + remaining <= credits
          ? [op.id]
          : [];
      });
      return sources.length ? [{ id, sources }] : [];
    },
  );
  if (!routes.some((route) => route.sources.length)) return;
  return (discarded: ReadonlySet<string>) =>
    routes.some(
      ({ id, sources }) =>
        !discarded.has(id) &&
        (!sources.length || sources.some((source) => !discarded.has(source))),
    );
}
