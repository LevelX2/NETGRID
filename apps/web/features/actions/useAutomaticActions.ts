import { isCurrentPlay } from "./current-play";
import { useEffect, useRef } from "react";
import type { ApiSidePayload } from "@netgrid/shared";
import type { SessionInfo } from "../../app/session-recovery";
import type {
  LegalAction,
  PlayerView,
  SelectionId,
} from "../../lib/presented-player-view";
import {
  automaticCorpRunPassAction,
  automaticCorpMandatoryDrawAction,
  automaticEndTurnAction,
} from "../../app/action-board/automatic-actions";
import type { useBoardChoices } from "../game-board/useBoardChoices";
import type { ConnectionState } from "../app-shell/AppShell";

type AutomaticActions = {
  session: Pick<SessionInfo, "matchId" | "side"> | null;
  payload:
    | (Pick<ApiSidePayload, "matchId" | "side" | "pendingUndo" | "matchVersion" | "aiTurnPresentation"> & {
        playerView: PlayerView;
      })
    | null;
  connection: ConnectionState;
  corpRunAutoPassKey: string | null;
  gameplaySettingsLoaded: boolean;
  reinforcedWindowHoldEnabled?: boolean;
  autoCorpMandatoryDrawEnabled: boolean;
  autoEndTurnEnabled: boolean;
  autoDiscardEnabled: boolean;
  overlays: NonNullable<Parameters<typeof automaticEndTurnAction>[3]>;
  activeDiscardChoice: ReturnType<
    typeof useBoardChoices
  >["activeDiscardChoice"];
  selectedDiscardOptionIds: SelectionId[];
  submitAction: (
    action: LegalAction,
    options: { confirmationAudio: false },
  ) => boolean;
  submitChoiceOptions: (
    action: LegalAction,
    id: SelectionId,
    ids: SelectionId[],
    options: { confirmationAudio: false },
  ) => boolean;
};

export function submitAutomaticAction(
  input: AutomaticActions,
  last: { current: string | null },
) {
  const { session, payload, activeDiscardChoice, selectedDiscardOptionIds } =
    input;
  if (
    !session ||
    !payload ||
    input.connection !== "online" ||
    !isCurrentPlay(session, payload)
  )
    return;
  const view = payload.playerView;
  const { legalActions, run } = view;
  if (view.winner || view.side !== session.side) return;
  const pass =
    !input.reinforcedWindowHoldEnabled &&
    run && input.corpRunAutoPassKey === session.matchId + ":" + run.runId
      ? automaticCorpRunPassAction(view, legalActions, session.side)
      : undefined;
  if (!pass && !input.gameplaySettingsLoaded) return;
  const action =
    pass ??
    (input.autoCorpMandatoryDrawEnabled
      ? automaticCorpMandatoryDrawAction(view, legalActions, session.side)
      : undefined) ??
    (input.autoEndTurnEnabled &&
      !payload.aiTurnPresentation?.optionalRunnerWindow &&
      !(session.side === "runner" && input.reinforcedWindowHoldEnabled)
      ? automaticEndTurnAction(view, legalActions, session.side, input.overlays)
      : undefined);
  const key = [session.matchId, session.side, payload.matchVersion, view.stateVersion];
  if (action) {
    const submission = JSON.stringify([...key, action.actionId]);
    if (
      last.current !== submission &&
      input.submitAction(action, { confirmationAudio: false })
    )
      last.current = submission;
    return;
  }
  if (
    !input.autoDiscardEnabled ||
    !activeDiscardChoice ||
    activeDiscardChoice.choiceId !== view.pendingChoice?.choiceId ||
    activeDiscardChoice.maxSelections <= 0 ||
    selectedDiscardOptionIds.length !== activeDiscardChoice.maxSelections
  )
    return;
  const discard = legalActions.find(
    (a) =>
      a.side === session.side &&
      a.type === "resolve_choice" &&
      a.payload?.choiceId === activeDiscardChoice.choiceId,
  );
  if (!discard) return;
  const submission = JSON.stringify([
    ...key,
    discard.actionId,
    selectedDiscardOptionIds,
  ]);
  if (
    last.current !== submission &&
    input.submitChoiceOptions(
      discard,
      activeDiscardChoice.choiceId,
      selectedDiscardOptionIds,
      { confirmationAudio: false },
    )
  )
    last.current = submission;
}

export function useAutomaticActions(input: AutomaticActions) {
  const last = useRef<string | null>(null);
  useEffect(() => {
    submitAutomaticAction(input, last);
  }, [input]);
}
