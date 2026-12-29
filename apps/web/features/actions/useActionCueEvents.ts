import type { Dispatch, SetStateAction } from "react";
import type { SessionInfo } from "../../app/session-recovery";
import { useCardPreferences } from "../settings/useCardPreferences";
import { useActionCuePreferences } from "../settings/useActionCuePreferences";
import { useEffect, useRef } from "react";
import type { ApiSidePayload, PublicEventIdentity } from "@netgrid/shared";
import type { ChronicleTranslate } from "../../app/chronicle";
import {
  coalesceActionCues,
  damageAudioCuesForEvent,
  deriveEventPresentation,
  turnStartAudioCue,
  type ActionCuePresentation,
  type DamageImpactCue,
  type TurnStartAudioState,
} from "../../app/action-cues";
import { playActionCueSound, resetMatchAudioTimeline } from "../../lib/audio";
import { useCatalogWorkspace } from "../catalog/useCatalogWorkspace";
import {
  eventActionType,
  takeConfirmedActionSounds,
  resourceEffectSounds,
} from "./local-action-sounds";
import { actionCueWindow, pendingInHistory } from "./action-cue-window";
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
  const lastSeenCue = useRef<PublicEventIdentity | null | undefined>(undefined);
  const confirmedWhileLoading = useRef<PublicEventIdentity[]>([]);
  const lastTurnStartAudioStateRef = useRef<TurnStartAudioState | null>(null);
  const lastTurnStartAudioCueKeyRef = useRef<string | null>(null);
  useEffect(() => {
    if (audioEnabled && audioVolume > 0) return resetMatchAudioTimeline;
  }, [
    session?.matchId,
    session?.sessionToken,
    session?.side,
    payload?.matchId,
    payload?.side,
    audioEnabled,
    audioVolume,
  ]);
  useEffect(() => {
    lastSeenCue.current = payload
      ? actionCueWindow(payload.playerView.publicEvents, undefined).latest
      : undefined;
    lastTurnStartAudioStateRef.current = null;
    lastTurnStartAudioCueKeyRef.current = null;
    setActionCuePresentation({ current: null, queue: [] });
    lastCueSoundIdRef.current = null;
    locallyPlayedActionSoundKeysRef.current.clear();
    setDamageImpactQueue([]);
    confirmedWhileLoading.current = [];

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
    if (!payload) return;
    const batch = actionCueWindow(
      payload.playerView.publicEvents,
      lastSeenCue.current,
    );
    // Keep the last accepted cursor and outstanding confirmations until a
    // consistent update arrives. ChroniclePanel owns the visible diagnostic.
    if (batch.diagnostic) return;
    const { events, newEvents, lastPresentedEventId } = batch;
    const confirmed = takeConfirmedActionSounds(
      newEvents,
      payload.side,
      locallyPlayedActionSoundKeysRef.current,
      confirmedWhileLoading.current,
    );
    if (presentationIndexStatus !== "ready") {
      confirmedWhileLoading.current = confirmed;
      return;
    }
    confirmedWhileLoading.current = [];
    if (batch.replaced) {
      resetMatchAudioTimeline();
      lastCueSoundIdRef.current = null;
      setActionCuePresentation({ current: null, queue: [] });
      setDamageImpactQueue((queue) => pendingInHistory(queue, events));
    }
    lastSeenCue.current = batch.latest;
    if (!newEvents.length) return;
    const locallySoundedEventIds = new Set(
      confirmed.map((event) => event.eventId),
    );
    const contextByEventId = chronicleContextByEventId(
      events,
      catalogDetailsById,
      {
        cardLanguage,
        cardPresentationsById: catalogCardPresentationsById,
      },
    );
    const { cues, damageImpacts, actionSound, acceptsEvent } =
      deriveEventPresentation(
        {
          viewerSide: payload.side,
          playerView: payload.playerView,
          events,
          lastPresentedEventId,
          includeOwnCreditChanges: actionCueDisplayMode === "floating",
          locallySoundedEventIds,
          includeAutomaticEffectCues: automaticEffectCuesEnabled,
          translate: chronicleTranslate,
          contextByEventId,
        },
        { matchEnded, actionCuesEnabled },
      );
    if (cues.length > 0) {
      setActionCuePresentation(({ current, queue }) =>
        coalesceActionCues(current, queue, cues),
      );
    }
    if (damageImpacts.length > 0)
      setDamageImpactQueue((current) => [...current, ...damageImpacts]);
    if (!audioEnabled) return;
    for (const event of newEvents) {
      if (!acceptsEvent(event)) continue;
      let delay = ["play_event", "play_operation"].includes(
        eventActionType(event),
      )
        ? 0.14
        : 0;
      for (const cue of resourceEffectSounds(event)) {
        playActionCueSound(cue.sound, audioVolume, cue.soundCount, { delay });
        delay += 0.14 + (cue.soundCount - 1) * 0.084;
      }
      const damageSounds = damageAudioCuesForEvent(event.publicPayload);
      if (damageSounds.length) {
        // All damage packets share the asset engine's 140 ms hit interval.
        for (const { sound, soundCount } of damageSounds) {
          playActionCueSound(sound, audioVolume, soundCount);
        }
        continue;
      }
      const primary = actionSound(event);
      if (primary) playActionCueSound(primary.sound, audioVolume, primary.soundCount);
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
