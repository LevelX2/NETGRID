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

// The server chosen on scoring is the effect target, independent of
// the fort containing the agenda. A normal score has no such target.
export function boundActionServer(action: LegalAction) {
  return action.type === "score_agenda" &&
    action.payload?.selectedServerId !== undefined
    ? action.payload.selectedServerId
    : action.payload?.serverId;
}

const legalActionIndex = Symbol("current legal actions");

type CurrentActionIndex = {
  legalActions: AiDecisionInput["legalActions"];
  side: AiDecisionInput["side"];
  stateVersion: number;
  timingPoint: AiDecisionInput["playerView"]["timingPoint"];
  byId: ReadonlyMap<string, LegalAction>;
};

export function currentLegalActionsById(
  input: AiDecisionInput,
): ReadonlyMap<string, LegalAction> {
  const cache = decisionDerivedValue<{ current?: CurrentActionIndex }>(
    input,
    legalActionIndex,
    () => ({}),
  );
  const {
    side,
    legalActions,
    playerView: { stateVersion, timingPoint },
  } = input;
  const prior = cache.current;
  if (
    prior?.legalActions === legalActions &&
    prior.side === side &&
    prior.stateVersion === stateVersion &&
    prior.timingPoint === timingPoint
  )
    return prior.byId;

  const byId = new Map<string, LegalAction>();
  for (const action of legalActions) {
    if (actionMatchesCurrentDecision(input, action))
      byId.set(action.actionId, action);
  }
  cache.current = { legalActions, side, stateVersion, timingPoint, byId };
  return byId;
}
