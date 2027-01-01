import type { AiDecisionInput, PlayerView } from "@netgrid/shared";
import type { CorpPlanDomain } from "../../plans/corp-tactical-plan-contracts";
import { corpGeneralCredits } from "../../plans/corp-credit-obligation";
import { matchpointPlacementRoutes } from "../score/score-matchpoint-support";

// The same bound cards apply before a draw and at the real discard choice.
// A preference for a card, its score and its rank are not commitments.
export function requiredHandCards(domain: CorpPlanDomain) {
  const requiredCardIds = new Set<string>();
  for (const score of domain.scoreProjects) {
    if (
      !score.feasible ||
      (!score.continuationReserve && !score.sameTurnCloseout)
    )
      continue;
    if (score.agendaInstanceId) requiredCardIds.add(score.agendaInstanceId);
    if (score.setupNeed?.sourceCardInstanceId)
      requiredCardIds.add(score.setupNeed.sourceCardInstanceId);
  }
  for (const defense of domain.defenseNeeds) {
    if (defense.kind === "score_protection_terminal_install")
      requiredCardIds.add(defense.sourceCardInstanceId);
    if (
      defense.kind === "generic" &&
      defense.urgent &&
      defense.installRoute?.disposition === "productive"
    )
      requiredCardIds.add(defense.installRoute.projection.sourceCardInstanceId);
  }
  return requiredCardIds;
}

// Recompute on the projected board. A surviving funded placement is an
// opportunity cost of replacing a credit, never an executable future action.
export function heldPlacementCost(
  input: AiDecisionInput,
  view: Omit<PlayerView, "legalActions" | "publicEvents">,
  free: number,
) {
  if (!view.own.gripOrHq.some((c) => c.type === "operation")) return null;
  const routes = matchpointPlacementRoutes(
    {
      ...input,
      legalActions: [],
      eventTail: [],
      playerView: { ...view, legalActions: [], publicEvents: [] },
    },
    free,
  );
  return routes?.some((route) => route.sources.length)
    ? Math.min(...routes.map((route) => route.credits))
    : null;
}

// Count different known cards, not actions, uses or future draws. A single
// funded placement route must survive as a whole; interchangeable sources
// require one free copy, not a reservation for every possible placement.
export function handReleaseCapacity(
  input: AiDecisionInput,
  required: ReadonlySet<string>,
) {
  const own = input.playerView.own;
  const free = new Set(
    own.gripOrHq.flatMap((card) =>
      card.known &&
      card.type &&
      card.type !== "agenda" &&
      !required.has(card.instanceId)
        ? [card.instanceId]
        : [],
    ),
  );
  const credits =
    corpGeneralCredits(own) -
    (own.corpEndTurnCreditObligation?.creditsDue ?? 0);
  const initial = matchpointPlacementRoutes(input, credits);
  return (consumed?: string, creditChange = 0) => {
    const routes = creditChange
      ? matchpointPlacementRoutes(input, credits + creditChange)
      : initial;
    const remaining =
      free.size - Number(consumed !== undefined && free.has(consumed));
    let reserve = 0;
    let retained: boolean | null = routes === undefined ? null : false;
    for (const route of routes ?? []) {
      if (route.id === consumed) continue;
      if (!route.sources.length) {
        retained = true;
        reserve = 0;
        break;
      }
      for (const source of route.sources) {
        if (source === consumed) continue;
        retained = true;
        if (!free.has(source))
          return { available: remaining, retained, reserve: 0 };
        reserve = 1;
      }
    }
    return { available: remaining - reserve, retained, reserve };
  };
}
