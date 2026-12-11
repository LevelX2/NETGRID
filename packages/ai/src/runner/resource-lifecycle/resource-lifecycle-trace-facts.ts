import type {
  AiDecisionInput,
  VisibleEffectiveSubroutine,
} from "@netgrid/shared";
import {
  corpDefinitionHasMainTraceSource,
  corpDefinitionHasTraceSource,
} from "../../runtime/corp-canonical-card-facts";
import { PlanResolutionFailure } from "../../plans/plan-resolution-failure";

export type ResourceLifecycleTraceSources = {
  runSourceIds: string[];
  corpTurnSourceIds: string[];
};

/** Current public sources only. A capability is a risk, never a promised future action. */
export function resourceLifecycleTraceSources(
  input: AiDecisionInput,
): ResourceLifecycleTraceSources {
  const runSourceIds: string[] = [];
  const corpTurnSourceIds: string[] = [];
  for (const server of input.playerView.servers) {
    for (const ice of server.ice) {
      if (!ice.known || !ice.rezzed) continue;
      const quote = ice.effectiveRunQuote;
      if (
        !quote ||
        quote.iceInstanceId !== ice.instanceId ||
        quote.iceDefinitionId !== ice.definitionId
      ) {
        throw invalidTraceFacts(
          input,
          ice.instanceId,
          "Provide the current Engine subroutine packet bound to known ICE",
        );
      }
      if (quote.subroutines.some(hasTrace)) runSourceIds.push(ice.instanceId);
    }
    // Archives contents are discarded cards, not installed ability sources.
    if (server.id === "archives") continue;
    for (const card of server.root) {
      if (!card.known || !card.rezzed) continue;
      if (card.definitionId === undefined)
        throw invalidTraceFacts(
          input,
          card.instanceId,
          "Provide the definition of the known installed trace candidate",
        );
      if (corpDefinitionHasMainTraceSource(card.definitionId))
        corpTurnSourceIds.push(card.instanceId);
      else if (corpDefinitionHasTraceSource(card.definitionId))
        runSourceIds.push(card.instanceId);
    }
  }
  for (const card of input.playerView.opponent.scoreArea) {
    if (!card.known || card.type !== "agenda") continue;
    if (card.definitionId === undefined)
      throw invalidTraceFacts(
        input,
        card.instanceId,
        "Provide the definition of the known scored trace candidate",
      );
    if (corpDefinitionHasMainTraceSource(card.definitionId))
      corpTurnSourceIds.push(card.instanceId);
  }
  return { runSourceIds, corpTurnSourceIds };
}

function hasTrace(subroutine: VisibleEffectiveSubroutine): boolean {
  return (
    subroutine.type === "initiate_trace" ||
    subroutine.modes?.some((mode) => hasTrace(mode.subroutine)) === true
  );
}

function invalidTraceFacts(
  input: AiDecisionInput,
  sourceId: string,
  detail: string,
) {
  return new PlanResolutionFailure("invalid_player_view_card_projection", {
    side: input.side,
    stateVersion: input.playerView.stateVersion,
    timingPoint: input.playerView.timingPoint,
    legalActionTypes: input.legalActions.map((a) => a.type),
    owner: "rules_contract",
    removalCondition:
      detail + ": " + sourceId + " for resource lifecycle trace assessment.",
  });
}
