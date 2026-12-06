import type { CardDefinitionId, CardInstanceId } from "@netgrid/shared";

export type StartOrderingCandidate = {
  sourceId: CardInstanceId;
  sourceDefinitionId: CardDefinitionId;
  lifecycleOnly: boolean;
  orderIndependentBetweenCopies: boolean;
};

/** Only an entire set of explicitly independent copies can skip the ordering choice. */
export function automaticStartSourceId(
  candidates: readonly StartOrderingCandidate[],
): CardInstanceId | undefined {
  if (candidates.length < 2) return undefined;
  const definitionId = candidates[0]!.sourceDefinitionId;
  if (
    candidates.some(
      (candidate) =>
        candidate.sourceDefinitionId !== definitionId ||
        !candidate.lifecycleOnly ||
        !candidate.orderIndependentBetweenCopies,
    )
  )
    return undefined;
  return candidates.map((candidate) => candidate.sourceId).sort()[0];
}
