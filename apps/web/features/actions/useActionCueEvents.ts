import type { Dispatch, SetStateAction } from "react";
import type { SessionInfo } from "../../app/session-recovery";
import { useCardPreferences } from "../settings/useCardPreferences";
import { useActionCuePreferences } from "../settings/useActionCuePreferences";
import { useEffect, useRef } from "react";
import type { ApiSidePayload, MatchEventId } from "@netgrid/shared";
import {
  formatChronicleEvent,
  type ChronicleTranslate,
} from "../../app/chronicle";
import {
  actionSoundCountForAction,
  actionSoundForActionType,
  coalesceActionCues,
  damageAudioCueFromPublicPayload,
  deriveEventPresentation,
  filterActionCues,
  turnStartAudioCue,
  type ActionCuePresentation,
  type DamageImpactCue,
  type TurnStartAudioState,
} from "../../app/action-cues";
import { playActionCueSound } from "../../lib/audio";
import { useCatalogWorkspace } from "../catalog/useCatalogWorkspace";
import {
  eventActionType,
  localActionSoundKey,
  publicEventsAfter,
  resourceEffectSounds,
} from "./local-action-sounds";
import { chronicleContextByEventId } from "../chronicle/ChroniclePanel";

type CueInput = Pick<
  ReturnType<typeof useCatalogWorkspace>,
  | "catalogDetailsById"
  | "catalogCardPresentationsById"
  | "presentationIndexStatus"
> &
  Pick<ReturnType<typeof useCardPreferences>, "cardLanguage"> &
  Pick<
    ReturnType<typeof useActionCuePreferences>,
    "actionCuesEnabled" | "automaticEffectCuesEnabled" | "actionCueDisplayMode"
  > & {
    payload: ApiSidePayload | null;
    session: SessionInfo | null;
    setActionCuePresentation: Dispatch<SetStateAction<ActionCuePresentation>>;
    setDamageImpactQueue: Dispatch<SetStateAction<DamageImpactCue[]>>;
    lastCueSoundIdRef: { current: string | null };
    locallyPlayedActionSoundKeysRef: { current: Set<string> };
    pendingAiAdvanceKeyRef: { current: string | null };
    setFocusedCard: (card: null) => void;
    audioEnabled: boolean;
    audioVolume: number;
    matchEnded: boolean;
    chronicleTranslate: ChronicleTranslate;
  };
export function useActionCueEvents({
  payload,
  session,
  setActionCuePresentation,
  lastCueSoundIdRef,
  locallyPlayedActionSoundKeysRef,
  setDamageImpactQueue,
  pendingAiAdvanceKeyRef,
  setFocusedCard,
  audioEnabled,
  audioVolume,
  presentationIndexStatus,
  catalogDetailsById,
  cardLanguage,
  catalogCardPresentationsById,
  matchEnded,
  actionCuesEnabled,
  actionCueDisplayMode,
  automaticEffectCuesEnabled,
  chronicleTranslate,
}: CueInput) {
  const lastSeenCueEventIdRef = useRef<MatchEventId | null>(null);
  const lastTurnStartAudioStateRef = useRef<TurnStartAudioState | null>(null);
  const lastTurnStartAudioCueKeyRef = useRef<string | null>(null);
  useEffect(() => {
    lastSeenCueEventIdRef.current =
      payload?.playerView.publicEvents.at(-1)?.eventId ?? null;
    lastTurnStartAudioStateRef.current = null;
    lastTurnStartAudioCueKeyRef.current = null;
    setActionCuePresentation({ current: null, queue: [] });
    lastCueSoundIdRef.current = null;
    locallyPlayedActionSoundKeysRef.current.clear();
    setDamageImpactQueue([]);

    pendingAiAdvanceKeyRef.current = null;
    setFocusedCard(null);
  }, [
    session?.matchId,
    session?.sessionToken,
    session?.side,
    payload?.matchId,
    payload?.side,
  ]);
  useEffect(() => {
    if (!payload) {
      lastTurnStartAudioStateRef.current = null;
      lastTurnStartAudioCueKeyRef.current = null;
      return;
    }
    const current: TurnStartAudioState = {
      matchId: payload.matchId,
      stateVersion: payload.playerView.stateVersion,
      activeSide: payload.playerView.activeSide,
      phase: payload.playerView.phase,
    };
    const cue = turnStartAudioCue(current, lastTurnStartAudioStateRef.current);
    lastTurnStartAudioStateRef.current = current;
    if (
      !audioEnabled ||
      !cue ||
      lastTurnStartAudioCueKeyRef.current === cue.key
    )
      return;
    lastTurnStartAudioCueKeyRef.current = cue.key;
    playActionCueSound(cue.sound, audioVolume);
  }, [
    audioEnabled,
    audioVolume,
    payload?.matchId,
    payload?.playerView.activeSide,
    payload?.playerView.phase,
    payload?.playerView.stateVersion,
  ]);

  useEffect(() => {
    if (!payload || presentationIndexStatus !== "ready") return;
    const latestId = payload.playerView.publicEvents.at(-1)?.eventId ?? null;
    const lastSeen = lastSeenCueEventIdRef.current;
    if (lastSeen === latestId) return;
    if (
      lastSeen !== null &&
      !payload.playerView.publicEvents.some(
        (event) => event.eventId === lastSeen,
      )
    ) {
      // Undo removes the previous end of the event history. Replayed choices
      // must derive their display from the new history.
      lastSeenCueEventIdRef.current = latestId;
      lastCueSoundIdRef.current = null;
      setActionCuePresentation((presentation) =>
        filterActionCues(
          presentation,
          (cue) => !cue.traceTagOutcome && !cue.creditChanges?.length,
        ),
      );
      return;
    }
    const newEvents = publicEventsAfter(
      payload.playerView.publicEvents,
      lastSeen,
    );
    const locallySoundedEventIds = new Set<MatchEventId>();
    for (const event of newEvents) {
      if (
        event.publicPayload.actor === payload.side &&
        locallyPlayedActionSoundKeysRef.current.delete(
          localActionSoundKey(
            payload.side,
            event.stateVersionBefore,
            eventActionType(event),
          ),
        )
      )
        locallySoundedEventIds.add(event.eventId);
    }
    const contextByEventId = chronicleContextByEventId(
      payload.playerView.publicEvents,
      catalogDetailsById,
      {
        cardLanguage,
        cardPresentationsById: catalogCardPresentationsById,
      },
    );
    const { cues, damageImpacts } = deriveEventPresentation(
      {
        viewerSide: payload.side,
        playerView: payload.playerView,
        events: payload.playerView.publicEvents,
        lastPresentedEventId: lastSeen,
        includeOwnCreditChanges: actionCueDisplayMode === "floating",
        locallySoundedEventIds,
        includeAutomaticEffectCues: automaticEffectCuesEnabled,
        translate: chronicleTranslate,
        contextByEventId,
      },
      { matchEnded, actionCuesEnabled },
    );
    lastSeenCueEventIdRef.current = latestId;
    if (cues.length > 0) {
      setActionCuePresentation(({ current, queue }) =>
        coalesceActionCues(current, queue, cues),
      );
    }
    if (damageImpacts.length > 0)
      setDamageImpactQueue((current) => [...current, ...damageImpacts]);
    if (!audioEnabled || newEvents.length === 0) return;
    const overlayEventIds = new Set(cues.map((cue) => cue.eventId));
    for (const event of newEvents) {
      let delay = ["play_event", "play_operation"].includes(
        eventActionType(event),
      )
        ? 0.14
        : 0;
      for (const cue of resourceEffectSounds(event)) {
        playActionCueSound(cue.sound, audioVolume, cue.soundCount, { delay });
        delay += 0.14 + (cue.soundCount - 1) * 0.084;
      }
      const damageAudioCue = damageAudioCueFromPublicPayload(
        event.publicPayload,
      );
      if (damageAudioCue) {
        playActionCueSound(
          damageAudioCue.sound,
          audioVolume,
          damageAudioCue.soundCount,
        );
        continue;
      }
      if (overlayEventIds.has(event.eventId)) continue;
      const item = formatChronicleEvent(
        event,
        payload.side,
        contextByEventId[event.eventId] ?? {},
      );
      const actionType = eventActionType(event);
      const sound = actionSoundForActionType(
        actionType,
        item.visibility,
        event.publicPayload,
      );
      if (
        sound &&
        !(
          locallySoundedEventIds.has(event.eventId) &&
          sound === actionSoundForActionType(actionType, item.visibility)
        )
      )
        playActionCueSound(
          sound,
          audioVolume,
          actionSoundCountForAction(actionType, event.publicPayload),
        );
    }
  }, [
    actionCuesEnabled,
    automaticEffectCuesEnabled,
    audioEnabled,
    actionCueDisplayMode,
    audioVolume,
    matchEnded,
    payload?.playerView.publicEvents,
    payload?.playerView.stateVersion,
    payload?.side,
    catalogDetailsById,
    catalogCardPresentationsById,
    presentationIndexStatus,
    chronicleTranslate,
    cardLanguage,
  ]);
}
