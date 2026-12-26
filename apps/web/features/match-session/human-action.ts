import {
  isMatchOfferId,
  type MatchActionSubmission,
  type MatchChoiceSelection,
} from "@netgrid/shared";
import type { LegalAction } from "../../lib/presented-player-view";
import type { MatchSessionState } from "./match-session-state";

type Snapshot = ReturnType<MatchSessionState["getSnapshot"]>;

/** Drafts are local to one offer, even when Undo reuses the StateVersion. */
export function humanOfferKey({ session, view, revision }: Snapshot) {
  if (
    !session ||
    session.mode === "ai_vs_ai" ||
    !view ||
    !("playerView" in view) ||
    view.matchStatus !== "active" ||
    view.matchResumePending ||
    view.matchInterruption
  )
    return undefined;
  return JSON.stringify([
    revision,
    view.matchId,
    view.side,
    view.matchVersion,
    view.playerView.stateVersion,
  ]);
}

/** A rendered offer grants no input rights after a session or board change.
 * The transport owns delivery. The Engine checks the actual rules. */
export function bindHumanAction(
  rendered: Snapshot,
  current: Snapshot,
  action: LegalAction,
  selectedChoices?: MatchChoiceSelection,
): Omit<MatchActionSubmission, "idempotencyKey"> | undefined {
  const { session, view } = current;
  if (
    !session ||
    session.mode === "ai_vs_ai" ||
    !view ||
    !("playerView" in view) ||
    session !== rendered.session ||
    current.revision !== rendered.revision ||
    !rendered.view ||
    !("playerView" in rendered.view) ||
    view.matchVersion !== rendered.view.matchVersion ||
    view.playerView !== rendered.view.playerView ||
    view.matchStatus !== "active" ||
    view.matchResumePending ||
    view.matchInterruption
  )
    return;
  const { playerView, matchId, side, matchVersion } = view;
  const { actionId } = action;
  if (
    action.side !== side ||
    !isMatchOfferId(actionId) ||
    playerView.legalActions[actionId - 1] !== action
  )
    return;
  if (selectedChoices || action.choiceRequirements?.length) {
    const choice = playerView.pendingChoice;
    if (
      !choice ||
      choice.side !== side ||
      !selectedChoices ||
      selectedChoices.choiceId !== choice.choiceId ||
      !action.choiceRequirements?.some(
        (requirement) =>
          requirement.choiceId === choice.choiceId &&
          selectedChoices.selectedOptionIds.every((id) => {
            const option = choice.options[id - 1];
            return (
              isMatchOfferId(id) &&
              option?.id === id &&
              option.selectable !== false &&
              requirement.optionIds.includes(id)
            );
          }),
      )
    )
      return;
  }
  return {
    matchId,
    side,
    actionId,
    clientKnownStateVersion: playerView.stateVersion,
    clientKnownMatchVersion: matchVersion,
    ...(selectedChoices ? { selectedChoices } : {}),
  };
}
