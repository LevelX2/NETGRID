import { decisionDerivedValue } from "../decision-derived-cache";
import type { AiDecisionInput, LegalAction } from "@netgrid/shared";

export function actionMatchesCurrentDecision(
  input: Pick<AiDecisionInput, "side" | "playerView">,
  action: LegalAction | undefined,
): action is LegalAction {
  return (
    action !== undefined &&
    action.side === input.side &&
    action.timingPoint === input.playerView.timingPoint &&
    action.expiresAtStateVersion === input.playerView.stateVersion
  );
}

const legalActionIndex = Symbol("current legal actions");

export function currentLegalActionsById(
  input: AiDecisionInput,
): ReadonlyMap<string, LegalAction> {
  return decisionDerivedValue(input, legalActionIndex, () => {
    const current = new Map<string, LegalAction>();
    for (const action of input.legalActions) {
      if (actionMatchesCurrentDecision(input, action))
        current.set(action.actionId, action);
    }
    return current;
  });
}
