import type { Dispatch, SetStateAction } from "react";
import type { SessionInfo } from "../../app/session-recovery";
import { useCardPreferences } from "../settings/useCardPreferences";
import { useActionCuePreferences } from "../settings/useActionCuePreferences";
import { useEffect, useRef } from "react";
import type { ApiSidePayload, PublicEventIdentity } from "@netgrid/shared";
import type { ChronicleTranslate } from "../../app/chronicle";
import {
  coalesceActionCues,
  deriveEventPresentation,
  type ActionCuePresentation,
  type DamageImpactCue,
} from "../../app/action-cues";
import {
  playActionCueSound,
  playMatchStartJingle,
  playResultSound,
  resetMatchAudioTimeline,
  seriesAudioOutcome,
} from "../../lib/audio";
import { useCatalogWorkspace } from "../catalog/useCatalogWorkspace";
import {
  takeConfirmedActionSounds,
  confirmedEventSounds,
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
    matchStartLogoMatchId: string | null;
    resultKey: string | null;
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
  matchStartLogoMatchId,
  resultKey,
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
  const lastStartAudioMatchIdRef = useRef<string | null>(null);
  const liveAudioMatchIdRef = useRef<string | null>(null);
  const lastAudioResultKeyRef = useRef<string | null>(null);
  const resultSummary = payload?.resultSummary;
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

  // Schedule after the previous session's audio cleanup, once the logo has
  // a matching board. Re-enabling sound must not replay a missed opening.
  useEffect(() => {
    if (
      !matchStartLogoMatchId ||
      matchStartLogoMatchId !== payload?.matchId ||
      lastStartAudioMatchIdRef.current === matchStartLogoMatchId
    ) return;
    lastStartAudioMatchIdRef.current = matchStartLogoMatchId;
    if (audioEnabled && !matchEnded) playMatchStartJingle(audioVolume);
  }, [matchStartLogoMatchId, payload?.matchId, matchEnded, audioEnabled, audioVolume]);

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
      for (const { sound, soundCount } of confirmedEventSounds(event, actionSound(event))) {
        playActionCueSound(sound, audioVolume, soundCount);
      }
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

  // Schedule the deciding event before its result, even in a single update.
  useEffect(() => {
    if (!resultKey || !resultSummary) {
      liveAudioMatchIdRef.current = payload?.matchId ?? null;
      lastAudioResultKeyRef.current = null;
      return;
    }
    // A re-opened final board is history. Only a live match can finish here.
    if (
      liveAudioMatchIdRef.current !== payload?.matchId ||
      (audioEnabled && audioVolume > 0 && presentationIndexStatus === "loading") ||
      lastAudioResultKeyRef.current === resultKey
    ) return;
    lastAudioResultKeyRef.current = resultKey;
    if (audioEnabled) playResultSound(seriesAudioOutcome(resultSummary), audioVolume);
  }, [
    audioEnabled,
    audioVolume,
    payload?.matchId,
    presentationIndexStatus,
    resultKey,
    resultSummary,
  ]);
}
