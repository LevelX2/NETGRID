import type { Dispatch, SetStateAction } from "react";
import { useCallback, useEffect, useRef, useState } from "react";
import type {
  ApiSidePayload,
  PublicEventIdentity,
  PublicGameEvent,
} from "@netgrid/shared";
import { appendPendingAccessPresentationEvents } from "../../app/access-presentation-queue";
import { type PendingAccessContinuation } from "../../app/access-reveal-ui";
import { exposedCardInstanceIdsForEvent } from "../../app/action-board-ui";
import { actionCueWindow, pendingInHistory } from "./action-cue-window";

export function useAccessEvents({
  payload,
  exposedCardHighlightEnabled,
  pendingAccessContinuationRef,
  setPendingAccessPresentationEvents,
  dismissedAccessEventIds,
}: {
  payload: ApiSidePayload | null;
  exposedCardHighlightEnabled: boolean;
  pendingAccessContinuationRef: { current: PendingAccessContinuation | null };
  setPendingAccessPresentationEvents: Dispatch<
    SetStateAction<PublicGameEvent[]>
  >;
  dismissedAccessEventIds: Parameters<
    typeof appendPendingAccessPresentationEvents
  >[2];
}) {
  const [exposedCardHighlightIds, setExposedCardHighlightIds] = useState<
    string[]
  >([]);
  const lastSeenAccess = useRef<PublicEventIdentity | null | undefined>(
    undefined,
  );
  const exposedCardHighlightTimerRef = useRef<ReturnType<
    typeof setTimeout
  > | null>(null);
  const clearExposedCardHighlights = useCallback(() => {
    if (exposedCardHighlightTimerRef.current !== null) {
      clearTimeout(exposedCardHighlightTimerRef.current);
      exposedCardHighlightTimerRef.current = null;
    }
    setExposedCardHighlightIds([]);
  }, []);
  useEffect(() => {
    lastSeenAccess.current = payload
      ? actionCueWindow(payload.playerView.publicEvents, undefined).latest
      : undefined;
    setPendingAccessPresentationEvents([]);
    pendingAccessContinuationRef.current = null;
    clearExposedCardHighlights();
  }, [payload?.matchId, payload?.side, clearExposedCardHighlights]);
  useEffect(() => {
    if (exposedCardHighlightEnabled) return;
    clearExposedCardHighlights();
  }, [clearExposedCardHighlights, exposedCardHighlightEnabled]);

  useEffect(
    () => () => {
      if (exposedCardHighlightTimerRef.current !== null)
        clearTimeout(exposedCardHighlightTimerRef.current);
    },
    [],
  );

  useEffect(() => {
    if (!payload) return;
    const batch = actionCueWindow(
      payload.playerView.publicEvents,
      lastSeenAccess.current,
    );
    if (batch.diagnostic) return;
    lastSeenAccess.current = batch.latest;
    const { events, newEvents } = batch;
    if (batch.replaced) clearExposedCardHighlights();
    if (!batch.replaced && !newEvents.length) return;
    setPendingAccessPresentationEvents((current) =>
      appendPendingAccessPresentationEvents(
        pendingInHistory(current, events),
        newEvents,
        dismissedAccessEventIds,
      ),
    );
    const exposedCardIds = newEvents.flatMap(exposedCardInstanceIdsForEvent);
    if (!exposedCardHighlightEnabled || exposedCardIds.length === 0) return;
    if (exposedCardHighlightTimerRef.current !== null)
      clearTimeout(exposedCardHighlightTimerRef.current);
    setExposedCardHighlightIds((current) => [
      ...new Set([...current, ...exposedCardIds]),
    ]);
    exposedCardHighlightTimerRef.current = setTimeout(() => {
      exposedCardHighlightTimerRef.current = null;
      setExposedCardHighlightIds([]);
    }, 10_000);
  }, [
    payload?.matchId,
    payload?.side,
    payload?.playerView.publicEvents,
    dismissedAccessEventIds,
    clearExposedCardHighlights,
    exposedCardHighlightEnabled,
  ]);
  return exposedCardHighlightIds;
}
