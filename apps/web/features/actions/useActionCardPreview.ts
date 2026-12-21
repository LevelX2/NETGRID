import { useLayoutEffect, useRef, useState } from "react";
import type {
  ApiSidePayload,
  CardDefinitionId,
  MatchEventId,
} from "@netgrid/shared";
import { publicEventsAfter } from "./local-action-sounds";
import { latestActionCard } from "./action-card-preview";

export function useActionCardPreview(
  payload: ApiSidePayload | null,
  enabled: boolean,
  sessionRevision: number,
) {
  const events = payload?.playerView.publicEvents;
  const lastSeen = useRef<MatchEventId | null>(null);
  const [source, setSource] = useState<CardDefinitionId>();

  // Joining, reconnecting or enabling the option never replays old actions.
  useLayoutEffect(() => {
    lastSeen.current = events?.at(-1)?.eventId ?? null;
    setSource(undefined);
  }, [enabled, payload?.matchId, payload?.side, sessionRevision]);

  useLayoutEffect(() => {
    if (!enabled || !events) return;
    const previous = lastSeen.current;
    const latest = events.at(-1)?.eventId ?? null;
    if (previous === latest) return;
    lastSeen.current = latest;
    const added = publicEventsAfter(events, previous);
    if (!added.length) {
      // Undo removed the event that anchored the previous view.
      setSource(undefined);
      return;
    }
    const next = latestActionCard(added);
    if (next !== undefined) setSource(next);
  }, [events, enabled]);

  return {
    actionCardId: enabled ? source : undefined,
    clearActionCard: () => setSource(undefined),
  };
}
