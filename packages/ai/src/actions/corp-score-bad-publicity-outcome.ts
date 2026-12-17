import type { AiDecisionInput } from "@netgrid/shared";

/** Read only the current Corp-owned Engine offer, never the text of an agenda. */
export function currentScoreWouldLoseOnBadPublicity(
  input: AiDecisionInput,
  cardId: string,
): boolean {
  return (
    input.side === "corp" &&
    input.legalActions.some(
      (action) =>
        action.type === "score_agenda" &&
        action.side === "corp" &&
        action.expiresAtStateVersion === input.playerView.stateVersion &&
        action.source === cardId &&
        action.payload?.corpScoreLosesOnBadPublicity === true,
    )
  );
}
