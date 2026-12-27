import type { AiDecisionInput, VisibleCard } from "@netgrid/shared";
import { decisionDerivedValue } from "../decision-derived-cache";

// The projected hand after a possible discard is its own decision input.
export function knownCorpHand(input: AiDecisionInput): {
  counts: ReadonlyMap<number, number>;
  byInstance: ReadonlyMap<string, VisibleCard>;
} {
  return decisionDerivedValue(input, knownCorpHand, () => {
    const counts = new Map<number, number>();
    const byInstance = new Map<string, VisibleCard>();
    for (const card of input.playerView.own.gripOrHq) {
      if (!card.known || card.definitionId === undefined) continue;
      byInstance.set(card.instanceId, card);
      counts.set(card.definitionId, (counts.get(card.definitionId) ?? 0) + 1);
    }
    return { counts, byInstance };
  });
}

export function corpHandDuplicateCount(
  input: AiDecisionInput,
  definitionId: number,
): number {
  if (input.side !== "corp") return 0;
  return knownCorpHand(input).counts.get(definitionId) ?? 0;
}
