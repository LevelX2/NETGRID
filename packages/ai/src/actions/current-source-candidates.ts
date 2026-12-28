import type { AiDecisionInput } from "@netgrid/shared";
import type { ActionSemanticCandidate } from "../action-semantic-candidate-types";
import { currentLegalActionsById } from "./current-legal-action";
import { semanticCandidatesByAction } from "./semantic-candidate-index";

/** Join the exact native source with all current interpretations of each offer. */
export function currentSourceCandidates(
  input: AiDecisionInput,
  candidates: readonly ActionSemanticCandidate[],
  actionIds: readonly string[],
  source: string,
): ActionSemanticCandidate[] {
  const actions = currentLegalActionsById(input);
  const byAction = semanticCandidatesByAction(input, candidates);
  const result: ActionSemanticCandidate[] = [];
  for (const id of new Set(actionIds)) {
    const action = actions.get(id);
    if (!action || action.source !== source) continue;
    for (const candidate of byAction.get(id) ?? []) {
      if (
        candidate.actorSide === input.side &&
        candidate.stateVersion === input.playerView.stateVersion &&
        candidate.sourceCardInstanceId === source &&
        candidate.actionType === action.type
      )
        result.push(candidate);
    }
  }
  return result;
}
