import type { AiDecisionInput } from "@netgrid/shared";
import type { ActionSemanticCandidate } from "../action-semantic-candidate-types";
import { decisionDerivedValue } from "../decision-derived-cache";

const byAction = Symbol("semantic candidates by action");

/** Keep every interpretation of an action, scoped to this decision and list. */
export function semanticCandidatesByAction(
  input: AiDecisionInput,
  candidates: readonly ActionSemanticCandidate[],
): ReadonlyMap<string, readonly ActionSemanticCandidate[]> {
  const indices = decisionDerivedValue(
    input,
    byAction,
    () =>
      new WeakMap<typeof candidates, Map<string, ActionSemanticCandidate[]>>(),
  );
  const prior = indices.get(candidates);
  if (prior) return prior;
  const index = indexSemanticCandidates(candidates);
  indices.set(candidates, index);
  return index;
}

function indexSemanticCandidates(
  candidates: readonly ActionSemanticCandidate[],
) {
  const index = new Map<string, ActionSemanticCandidate[]>();
  for (const candidate of candidates) {
    const group = index.get(candidate.actionId);
    if (group) group.push(candidate);
    else index.set(candidate.actionId, [candidate]);
  }
  return index;
}
