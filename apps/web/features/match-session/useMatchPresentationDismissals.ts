"use client";

import { useCallback, useMemo, useSyncExternalStore } from "react";
import type {
  MatchEventId,
  PublicEventIdentity,
  PublicGameEvent,
  Side,
} from "@netgrid/shared";
import type { AccessPresentationIdentity } from "../../app/access-reveal-ui";
import {
  EMPTY_PRESENTATION_DISMISSALS,
  MatchPresentationDismissals,
  presentationDismissalsForEvents,
} from "./match-presentation-dismissals";

const emptySnapshot = () => EMPTY_PRESENTATION_DISMISSALS;
const noSubscription = () => () => {};
const noEvents: PublicGameEvent[] = [];

export function useMatchPresentationDismissals(
  payload: {
    matchId: string;
    side: Side;
    playerView: { publicEvents: PublicGameEvent[] };
  } | null,
) {
  const matchId = payload?.matchId;
  const side = payload?.side;
  const events = payload?.playerView.publicEvents ?? noEvents;
  const store = useMemo(
    () =>
      matchId && side
        ? new MatchPresentationDismissals(
            { matchId, side },
            () => window.localStorage,
          )
        : null,
    [matchId, side],
  );
  const state = useSyncExternalStore(
    store?.subscribe ?? noSubscription,
    store?.getSnapshot ?? emptySnapshot,
    emptySnapshot,
  );
  const dismissed = useMemo(
    () => presentationDismissalsForEvents(state, events),
    [state, events],
  );
  const requireStore = useCallback(() => {
    if (!store) throw new Error("match_presentation_dismissal_binding_missing");
    return store;
  }, [store]);

  return {
    ...dismissed,
    dismissAccessEvent: useCallback(
      (identity: AccessPresentationIdentity) =>
        requireStore().dismissAccess(identity),
      [requireStore],
    ),
    dismissCardReveal: useCallback(
      (identity: PublicEventIdentity) =>
        requireStore().dismissCardReveal(identity),
      [requireStore],
    ),
    dismissExposeReview: (eventId: MatchEventId) =>
      requireStore().dismissExpose(eventId, events),
    dismissSuccessfulRunOutcome: (eventId: MatchEventId) =>
      requireStore().dismissSuccessfulRun(eventId, events),
  };
}
