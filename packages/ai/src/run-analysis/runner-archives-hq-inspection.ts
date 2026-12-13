import { planningCardByDefinitionId } from "@netgrid/cards/planning";
import type { AiDecisionInput } from "@netgrid/shared";
import { reconstructBeliefState, type BeliefState } from "../belief-state";
import { archivesIsKnownWithoutAgenda } from "../runtime/visible-server-agenda-facts";

/** Access replacement is useful only while an ordinary Archives breach offers no better target. */
export function runnerArchivesHqInspection(
  input: AiDecisionInput,
  belief: BeliefState = reconstructBeliefState(input),
): { sourceCardInstanceId: string; unknownHqCards: number } | undefined {
  const unknownHqCards = archivesInspectionOpportunity(input, belief);
  if (!unknownHqCards) return undefined;
  const view = input.playerView;
  const source = view.own.rig?.find(
    (card) =>
      card.known &&
      card.rezzed === true &&
      card.maintenance !== true &&
      card.definitionId !== undefined &&
      isArchivesHqInspection(card.definitionId),
  );
  return source
    ? { sourceCardInstanceId: source.instanceId, unknownHqCards }
    : undefined;
}

export function isArchivesHqInspection(definitionId: number) {
  return (
    planningCardByDefinitionId(definitionId)?.engine.abilities?.some(
      (ability) =>
        ability.kind === "activated" &&
        ability.timing === "access_start" &&
        ability.addressability?.includes("plan") &&
        ability.costs?.length === 0 &&
        ability.condition?.kind === "current_run_server" &&
        ability.condition.server === "archives" &&
        ability.condition.serverBasis === "successful_run" &&
        ability.effects.some(
          (effect) =>
            effect.kind === "private_look" &&
            effect.zone === "hq" &&
            effect.count === "all" &&
            effect.insteadOfAccess === true,
        ),
    ) === true
  );
}

export function archivesInspectionOpportunity(
  input: AiDecisionInput,
  belief: BeliefState = reconstructBeliefState(input),
) {
  const view = input.playerView;
  const archives = view.servers.find((server) => server.id === "archives");
  if (
    input.side !== "runner" ||
    view.opponent.handCount === 0 ||
    archives?.root.length !== view.opponent.discardCount ||
    !archivesIsKnownWithoutAgenda(input)
  )
    return undefined;

  const memory = belief.runnerOpponentModel?.hqHandMemory;
  const unknownHqCards = view.opponent.handCount - (memory?.knownCount ?? 0);
  if (unknownHqCards <= 0 || memory?.allCardsKnown) return undefined;

  return unknownHqCards;
}
