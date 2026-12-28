import type { ApiSidePayload } from "@netgrid/shared";

export function effectiveAiTurnPresentation(
  payload: ApiSidePayload | null,
): ApiSidePayload["aiTurnPresentation"] | undefined {
  const presentation = payload?.aiTurnPresentation;
  if (!payload || !presentation?.activeAiSide) return presentation;
  const aiHasCurrentControl =
    (presentation.optionalRunnerWindow === true &&
      presentation.activeAiSide === "corp" &&
      payload.side === "runner" &&
      payload.playerView.activeSide === "runner" &&
      payload.playerView.timingPoint === "runner_action.main" &&
      payload.playerView.own.clicks === 0 &&
      !payload.playerView.run &&
      !payload.playerView.pendingChoice) ||
    payload.playerView.activeSide === presentation.activeAiSide ||
    payload.playerView.pendingChoice?.side === presentation.activeAiSide ||
    payload.playerClock?.decisionOwnerSide === presentation.activeAiSide;
  if (aiHasCurrentControl) return presentation;
  return { ...presentation, canAdvanceAi: false };
}
