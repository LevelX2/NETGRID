import type { AiDecisionInput } from "@netgrid/shared";
import type { AiDecisionInputWithDeckCapabilities } from "../../runtime/ai-decision-input-types";
import {
  runnerSourceSupportsBreaker,
  runnerConsumersMissingHandSupply,
} from "../../runtime/runner-breaker-supply";

/** A possible copy in the stack, never a prediction of the next draw. */
export function runnerUnrepresentedStackDefinitions(
  input: AiDecisionInput,
): number[] | undefined {
  const deckSnapshot = (input as AiDecisionInputWithDeckCapabilities)
    .ownDeckSnapshot;
  if (!deckSnapshot) return undefined;
  const representedDefinitions = new Set(
    [
      ...input.playerView.own.gripOrHq,
      ...(input.playerView.own.rig ?? []),
    ].flatMap((card) => (card.definitionId ? [card.definitionId] : [])),
  );
  const outsideStackByDefinition = new Map<number, Set<string>>();
  const ownUnavailable = [
    ...(input.playerView.specialZones?.setAside ?? []),
    ...(input.playerView.specialZones?.removedFromGame ?? []),
  ].filter((card) => card.owner === "runner");
  for (const card of [
    ...input.playerView.own.gripOrHq,
    ...(input.playerView.own.rig ?? []),
    ...input.playerView.own.heapOrArchives,
    ...input.playerView.own.scoreArea,
    ...ownUnavailable,
  ]) {
    if (!card.known || !card.definitionId) continue;
    const instances =
      outsideStackByDefinition.get(card.definitionId) ?? new Set<string>();
    instances.add(card.instanceId);
    outsideStackByDefinition.set(card.definitionId, instances);
  }
  return deckSnapshot.cards.flatMap((entry) => {
    const plausibleStackCopies =
      entry.quantity - (outsideStackByDefinition.get(entry.cardId)?.size ?? 0);
    return plausibleStackCopies > 0 && !representedDefinitions.has(entry.cardId)
      ? [entry.cardId]
      : [];
  });
}

export function runnerMissingSupplyDrawTargets(
  input: AiDecisionInput,
): number[] {
  if (input.playerView.own.stackOrRdCount <= 0) return [];
  const needs = runnerConsumersMissingHandSupply(input, false);
  if (!needs.length) return [];
  return (runnerUnrepresentedStackDefinitions(input) ?? []).filter((id) =>
    needs.some((consumer) => runnerSourceSupportsBreaker(id, consumer)),
  );
}
