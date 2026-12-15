import type { AiDecisionInput } from "@netgrid/shared";
import type { ActionSemanticCandidate } from "../../action-semantic-candidate-types";
import type { CorpHandManagementSignal } from "./hand-management-types";

/** Admit a known overwrite as immediate hand development, never as assumed drawn identities. */
export function corpRootDepartureDrawSignal(
  input: AiDecisionInput,
  candidates: readonly ActionSemanticCandidate[],
): CorpHandManagementSignal | undefined {
  const own = input.playerView.own;
  if (
    input.side !== "corp" ||
    input.playerView.timingPoint !== "corp_action.main" ||
    input.playerView.pendingChoice ||
    own.clicks < 1 ||
    own.gripOrHq.length > own.maxHandSize ||
    own.gripOrHq.some((c) => c.known && c.type === "agenda")
  )
    return undefined;
  const choices = candidates
    .flatMap((candidate) => {
      const action = input.legalActions.find(
        (a) => a.actionId === candidate.actionId,
      );
      const draw = action?.payload?.rootDepartureDrawCount;
      if (
        candidate.actionType !== "install_card" ||
        action?.payload?.placement !== "root" ||
        action.expiresAtStateVersion !== input.playerView.stateVersion ||
        action.payload.rootDepartureDrawDeckout !== false ||
        typeof draw !== "number" ||
        !Number.isSafeInteger(draw) ||
        draw < 3 ||
        draw > own.maxHandSize + 1 - own.gripOrHq.length ||
        own.stackOrRdCount - draw < 3 ||
        (action.costs ?? []).reduce(
          (sum, cost) => sum + (cost.credits ?? 0),
          0,
        ) > own.credits
      )
        return [];
      return [{ candidate, draw }];
    })
    .sort(
      (a, b) =>
        b.draw - a.draw ||
        a.candidate.actionId.localeCompare(b.candidate.actionId),
    );
  const best = choices[0];
  if (!best) return undefined;
  return {
    handPlanId: `root-departure-draw:${best.candidate.actionId}`,
    phase: "root_departure_draw",
    actionIds: [best.candidate.actionId],
    exactActionRoute: true,
    agendaCount: 0,
    handSize: own.gripOrHq.length,
    maximumHandSize: own.maxHandSize,
    concretePurposeCode:
      "Replace the outgoing root card to draw from its current public counters.",
    priorityClass: "P3",
    routeAllowed: true,
    value: 20 + 10 * best.draw,
    evidenceCode: "corp_root_departure_draw_bound_to_overwrite",
  };
}
