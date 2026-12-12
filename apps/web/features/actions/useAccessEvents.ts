import type { Dispatch, SetStateAction } from "react";
import { useCallback, useEffect, useRef, useState } from "react";
import type {
  ApiSidePayload,
  MatchEventId,
  PublicGameEvent,
} from "@netgrid/shared";
import { appendPendingAccessPresentationEvents } from "../../app/access-presentation-queue";
import { type PendingAccessContinuation } from "../../app/access-reveal-ui";
import { exposedCardInstanceIdsForEvent } from "../../app/action-board-ui";
import { publicEventsAfter } from "./local-action-sounds";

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
  const lastSeenAccessPresentationEventIdRef = useRef<MatchEventId | null>(
    null,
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
    lastSeenAccessPresentationEventIdRef.current =
      payload?.playerView.publicEvents.at(-1)?.eventId ?? null;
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
    const events = payload.playerView.publicEvents;
    const lastSeen = lastSeenAccessPresentationEventIdRef.current;
    const newEvents = publicEventsAfter(events, lastSeen);
    lastSeenAccessPresentationEventIdRef.current =
      events.at(-1)?.eventId ?? null;
    if (!newEvents.length) return;
    setPendingAccessPresentationEvents((current) =>
      appendPendingAccessPresentationEvents(
        current,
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
    exposedCardHighlightEnabled,
  ]);
  return exposedCardHighlightIds;
}
