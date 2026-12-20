import type { AiDecisionInputWithDeckCapabilities } from "../../runtime/ai-decision-input-types";

import type { RunnerRunTargetEvaluation } from "../../runner-run-target-evaluation";

/**
 * Protect a proven current R&D route against an optional single HQ peek.
 * This reserves a currently irreplaceable answer, not the identity of the
 * next R&D card or any future action. Work only with complete path quotes.
 */
export function lastCentralBreakerConservationEvidence(
  input: AiDecisionInputWithDeckCapabilities,
  candidate: RunnerRunTargetEvaluation,
  targets: readonly RunnerRunTargetEvaluation[],
): string | undefined {
  const sources = candidate.guaranteedRunEndTrashSourceIds;
  if (
    input.side !== "runner" ||
    input.playerView.run ||
    candidate.targetServerId !== "hq" ||
    candidate.accessServerId !== "hq" ||
    candidate.runActionProjection.sourceKind !== "basic_action" ||
    candidate.accessPayoff !== "unknown" ||
    candidate.multiaccessAvailable ||
    sources?.length !== 1 ||
    input.playerView.opponent.deckCount <= 0
  ) {
    return;
  }
  const own = input.playerView.own;
  const source = own.rig?.find((card) => card.instanceId === sources[0]);
  const capabilities = input.ownDeckCapabilities;
  const inventory = capabilities?.runner?.breakerInventory;
  const breaker = inventory?.[0];
  const snapshot = input.ownDeckSnapshot;
  if (
    !source?.known ||
    source.type !== "program" ||
    snapshot?.side !== "runner" ||
    capabilities?.side !== "runner" ||
    inventory?.length !== 1 ||
    !breaker ||
    breaker.confidence !== "high" ||
    breaker.cardId !== source.definitionId ||
    breaker.quantityKnownInDeck !== 0 ||
    capabilities.runner?.searchAccess.tools.some(
      (tool) => tool.canSearchPrograms || tool.canSearchBreakers,
    ) ||
    own.gripOrHq.some((card) => card.definitionId === breaker.cardId) ||
    own.rig?.some(
      (card) =>
        card.instanceId !== source.instanceId &&
        card.definitionId === breaker.cardId,
    )
  ) {
    return;
  }
  const discardedCopies = own.heapOrArchives.filter(
    (card) => card.known && card.definitionId === breaker.cardId,
  ).length;
  const deckCopies = snapshot.cards.find(
    (card) => card.cardId === breaker.cardId,
  )?.quantity;
  if (deckCopies !== 1 + discardedCopies) return;

  // Reserve only another presently proved, defended central path that needs
  // this very answer. A stale R&D top can make waiting preferable, but does
  // not erase the current path or grant access after the Corp's next turn.
  return targets.some(
    (target) =>
      target.targetServerId === "rd" &&
      target.accessServerId === "rd" &&
      target.runActionProjection.sourceKind === "basic_action" &&
      target.routeQuote?.reachability === "guaranteed_access" &&
      target.guaranteedRunEndTrashSourceIds?.length === 1 &&
      target.guaranteedRunEndTrashSourceIds[0] === source.instanceId,
  )
    ? "runner_central_information_preserves_last_breaker_for_rd"
    : undefined;
}
