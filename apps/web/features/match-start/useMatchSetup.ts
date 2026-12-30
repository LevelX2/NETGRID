"use client";
import {
  DEFAULT_RULES_FORMAT,
  DEFAULT_PLAYER_CLOCK_GRACE_RESET,
  type PlayerClockGraceReset,
  type RulesFormatId,
  DEFAULT_MATCH_VISIBILITY,
  type MatchVisibilityPreferences,
  type ReplaySharing,
  type LobbyOptions,
  type CorpAiVariant,
} from "@netgrid/shared";
import { availablePlayMode, guestMatchSetupSettings } from "./match-setup-form";

import { useEffect, useRef, useState } from "react";
import { useTranslations } from "use-intl/react";

import type { ApiMatchCardPool, TraceRulesProfile } from "@netgrid/shared";

import { createMatchSeed } from "./match-seed";
import {
  parseJoinLinkInput,
  type HumanAiSideSelection,
  type HumanSideSelection,
  type MatchFormatSelection,
  type MatchStartSeriesGames,
  type PlayMode,
} from "./match-start";
import {
  parseMatchStartSettingsFromStorage,
  serializeMatchStartSettingsForStorage,
  type MatchStartPlayerClockGraceSeconds,
  type MatchStartPlayerClockMinutes,
  type MatchStartPlayerClockMode,
} from "./match-start-storage";

import { MATCH_START_SETTINGS_STORAGE_KEY } from "../../lib/storage-keys";

import {
  beginJoinCardPoolPolling,
  type JoinCardPoolState,
} from "../match-start/join-card-pool";

import {
  DEFAULT_CORP_SNAPSHOT_ID,
  DEFAULT_RUNNER_SNAPSHOT_ID,
} from "../decks/deck-match-filters";
import { type DeckSlotSource } from "../decks/deck-slot-selection";
import { type EditableDeck } from "../decks/deck-table-model";
import {
  matchAiDeckPolicy,
  type AiDeckPair,
} from "../match-start/ai-deck-selection";

import { useAccountSession } from "../account/useAccountSession";

import { usePersistentPreference } from "../settings/usePersistentPreference";
import type { MatchStartStorageSettings } from "./match-start-storage";

type MatchFormat = MatchFormatSelection;
type MatchCardPool = ApiMatchCardPool;
type AiDeckPolicy =
  | "fixed"
  | "selected"
  | "seeded_random"
  | "same_as_participant_a";
type AiTraceStartMode = "off" | "detailed";

/** Owns setup form values and restores the correct guest form after sign-out. */
export function useMatchSetup({
  practice = false,
  aiVsAiOpen = true,
  accountSession,
  hasActiveSession,
}: {
  accountSession: ReturnType<typeof useAccountSession>;
  hasActiveSession: boolean;
  practice?: boolean;
  aiVsAiOpen?: boolean;
}) {
  const noticeT = useTranslations("Notices");
  const [selectedMode, setMode] = useState<"host" | "join">("host");
  const mode = practice ? "host" : selectedMode;
  const [recoveryTabSelected, setRecoveryTabSelected] = useState(false);
  const [selectedPlayMode, setPlayMode] = useState<PlayMode>("human_vs_human");
  const playMode = practice
    ? "human_vs_ai"
    : availablePlayMode(selectedPlayMode, aiVsAiOpen);
  const [humanSideSelection, setHumanSideSelection] =
    useState<HumanSideSelection>("random");
  const [humanAiSideSelection, setHumanAiSideSelection] =
    useState<HumanAiSideSelection>("random");
  const [rulesFormatId, setRulesFormatId] =
    useState<RulesFormatId>(DEFAULT_RULES_FORMAT);
  const [matchFormat, setMatchFormat] = useState<MatchFormat>("rules_match");
  const [seriesGamesPlanned, setSeriesGamesPlanned] =
    useState<MatchStartSeriesGames>(2);
  const [matchCardPool, setMatchCardPool] =
    useState<MatchCardPool>("originalset");
  const [traceRulesProfile, setTraceRulesProfile] =
    useState<TraceRulesProfile>("modern_open");
  const [playerClockMode, setPlayerClockMode] =
    useState<MatchStartPlayerClockMode>("none");
  const [playerClockMinutes, setPlayerClockMinutes] =
    useState<MatchStartPlayerClockMinutes>(10);
  const [playerClockGraceSeconds, setPlayerClockGraceSeconds] =
    useState<MatchStartPlayerClockGraceSeconds>(10);
  const [playerClockGraceReset, setPlayerClockGraceReset] =
    useState<PlayerClockGraceReset>(DEFAULT_PLAYER_CLOCK_GRACE_RESET);
  const [storedAiPolicy, setAiDeckPolicy] = useState<AiDeckPolicy>("selected");
  const [aiDecks, setAiDecks] = useState<AiDeckPair>();
  const aiDeckPolicy = matchAiDeckPolicy(playMode, storedAiPolicy, aiDecks);
  const [corpAiVariant, setCorpAiVariant] = useState<CorpAiVariant>("oldboy");
  const [hideAiDeck, setHideAiDeck] = useState(false);
  const [aiTraceStartMode, setAiTraceStartMode] =
    useState<AiTraceStartMode>("off");
  useEffect(() => {
    setAiTraceStartMode("off");
  }, [
    accountSession.account?.accountId,
    accountSession.account?.role,
    playMode,
    hasActiveSession,
  ]);
  const [testSetupMode, setTestSetupMode] = useState(false);
  const [displayName, setDisplayName] = useState(() => noticeT("participantA"));
  const defaultDisplayNameRef = useRef(displayName);
  useEffect(() => {
    const nextDefault = noticeT("participantA");
    setDisplayName((current) =>
      current === defaultDisplayNameRef.current ? nextDefault : current,
    );
    defaultDisplayNameRef.current = nextDefault;
  }, [noticeT]);
  const [matchStartSettingsLoaded, setMatchStartSettingsLoaded] =
    useState(false);
  const [countdownSeconds, setCountdownSeconds] = useState<3 | 5 | 10>(3);
  const [seed, setSeed] = useState("");
  const [joinLinkInput, setJoinLinkInput] = useState("");
  const [joinMatchId, setJoinMatchId] = useState("");
  const [joinToken, setJoinToken] = useState("");
  const [joinCardPoolState, setJoinCardPoolState] =
    useState<JoinCardPoolState | null>(null);
  const joinCardPool =
    joinCardPoolState &&
    "cardPool" in joinCardPoolState &&
    joinCardPoolState.matchId === joinMatchId.trim() &&
    joinCardPoolState.token === joinToken.trim()
      ? joinCardPoolState.cardPool
      : undefined;
  const joinRulesFormat =
    joinCardPool !== undefined &&
    joinCardPoolState &&
    "rulesFormatId" in joinCardPoolState
      ? joinCardPoolState.rulesFormatId
      : undefined;
  const [visibility, setVisibility] = useState(DEFAULT_MATCH_VISIBILITY);
  const [tags, setTags] = useState<LobbyOptions["tags"]>([]);
  function updateVisibility(change: Partial<MatchVisibilityPreferences>) {
    setVisibility((current) => ({ ...current, ...change }));
  }
  function applyVisibility(saved: MatchVisibilityPreferences) {
    setVisibility(saved);
    setTags([]);
    setPin("");
  }
  const options = { access: visibility.lobbyAccess, tags };
  function setOptions(next: LobbyOptions) {
    setTags(next.tags);
    updateVisibility({ lobbyAccess: next.access });
  }
  const [pin, setPin] = useState("");
  const [verifiedPin, setVerifiedPin] = useState<{
    matchId: string;
    pin: string;
  }>();
  const joinPin =
    verifiedPin?.matchId === joinMatchId.trim() ? verifiedPin.pin : "";
  const setJoinPin = (pin: string, matchId = joinMatchId.trim()) =>
    setVerifiedPin(pin ? { matchId, pin } : undefined);
  const joinLobbyOptions =
    joinCardPool !== undefined &&
    joinCardPoolState &&
    "cardPool" in joinCardPoolState
      ? joinCardPoolState.lobbyOptions
      : undefined;
  useEffect(() => {
    setVerifiedPin((current) =>
      mode === "join" && current?.matchId === joinMatchId.trim()
        ? current
        : undefined,
    );
  }, [mode, joinMatchId]);
  useEffect(() => {
    setVerifiedPin(undefined);
  }, [accountSession.account?.accountId]);
  useEffect(() => {
    setPin("");
  }, [mode, playMode, accountSession.account?.accountId]);

  const [runnerDeckSource, setRunnerDeckSource] =
    useState<DeckSlotSource>("snapshot");
  const [corpDeckSource, setCorpDeckSource] =
    useState<DeckSlotSource>("snapshot");
  const [participantBRunnerDeckSource, setParticipantBRunnerDeckSource] =
    useState<DeckSlotSource>("snapshot");
  const [participantBCorpDeckSource, setParticipantBCorpDeckSource] =
    useState<DeckSlotSource>("snapshot");
  const [selectedRunnerSnapshotId, setSelectedRunnerSnapshotId] = useState(
    DEFAULT_RUNNER_SNAPSHOT_ID,
  );
  const [selectedCorpSnapshotId, setSelectedCorpSnapshotId] = useState(
    DEFAULT_CORP_SNAPSHOT_ID,
  );
  const [
    selectedParticipantBRunnerSnapshotId,
    setSelectedParticipantBRunnerSnapshotId,
  ] = useState(DEFAULT_RUNNER_SNAPSHOT_ID);
  const [
    selectedParticipantBCorpSnapshotId,
    setSelectedParticipantBCorpSnapshotId,
  ] = useState(DEFAULT_CORP_SNAPSHOT_ID);
  const [selectedRunnerLocalDeckId, setSelectedRunnerLocalDeckId] =
    useState("");
  const [selectedCorpLocalDeckId, setSelectedCorpLocalDeckId] = useState("");
  const [
    selectedParticipantBRunnerLocalDeckId,
    setSelectedParticipantBRunnerLocalDeckId,
  ] = useState("");
  const [
    selectedParticipantBCorpLocalDeckId,
    setSelectedParticipantBCorpLocalDeckId,
  ] = useState("");
  const hasStoredMatchStartSettingsRef = useRef(false);
  const guestPreferences =
    usePersistentPreference<Partial<MatchStartStorageSettings> | null>({
      key: MATCH_START_SETTINGS_STORAGE_KEY,
      defaultValue: null,
      parse(raw) {
        const parsed = parseMatchStartSettingsFromStorage(raw);
        if (!parsed) throw new TypeError("match_start_preferences_invalid");
        return parsed;
      },
      serialize(value) {
        return serializeMatchStartSettingsForStorage(
          guestMatchSetupSettings(value),
        );
      },
    });
  const [formOwner, setFormOwner] = useState<"guest" | "authenticated" | null>(
    null,
  );
  const guestSettingsActive =
    accountSession.status === "guest" && formOwner === "guest";
  useEffect(() => {
    if (accountSession.status === "loading") return;
    if (accountSession.status === "authenticated") {
      setFormOwner("authenticated");
      setMatchStartSettingsLoaded(true);
      setSeed((current) => current || createMatchSeed());
      return;
    }
    if (!guestPreferences.loaded) return;
    applyStoredSettings(guestPreferences.value);
    setFormOwner("guest");
    setMatchStartSettingsLoaded(true);
  }, [accountSession.status, guestPreferences.loaded]);
  const persistGuestSettings = guestPreferences.setValue;
  const storageIssues = guestPreferences.storageIssues;
  function applyStoredSettings(
    stored: Partial<MatchStartStorageSettings> | null,
  ) {
    const settings = guestMatchSetupSettings(stored);
    hasStoredMatchStartSettingsRef.current = Boolean(stored);
    setSeed(createMatchSeed());
    applyVisibility(settings.visibility);
    setPlayMode(settings.playMode);
    setHumanSideSelection(settings.humanSideSelection);
    setHumanAiSideSelection(settings.humanAiSideSelection);
    setMatchFormat(settings.matchFormat);
    setRulesFormatId(settings.rulesFormatId);
    setSeriesGamesPlanned(settings.seriesGamesPlanned);
    setMatchCardPool(settings.matchCardPool);
    setTraceRulesProfile(settings.traceRulesProfile);
    setAiDeckPolicy(settings.aiDeckPolicy);
    setAiDecks(settings.aiDecks);
    setTestSetupMode(settings.testSetupMode);
    setCountdownSeconds(settings.countdownSeconds);
    setPlayerClockMode(settings.playerClockMode);
    setPlayerClockMinutes(settings.playerClockMinutes);
    setPlayerClockGraceSeconds(settings.playerClockGraceSeconds);
    setPlayerClockGraceReset(settings.playerClockGraceReset);
    setRunnerDeckSource(settings.runnerDeckSource);
    setCorpDeckSource(settings.corpDeckSource);
    setParticipantBRunnerDeckSource(settings.participantBRunnerDeckSource);
    setParticipantBCorpDeckSource(settings.participantBCorpDeckSource);
    setSelectedRunnerSnapshotId(settings.selectedRunnerSnapshotId);
    setSelectedCorpSnapshotId(settings.selectedCorpSnapshotId);
    setSelectedParticipantBRunnerSnapshotId(
      settings.selectedParticipantBRunnerSnapshotId,
    );
    setSelectedParticipantBCorpSnapshotId(
      settings.selectedParticipantBCorpSnapshotId,
    );
    setSelectedRunnerLocalDeckId(settings.selectedRunnerLocalDeckId);
    setSelectedCorpLocalDeckId(settings.selectedCorpLocalDeckId);
    setSelectedParticipantBRunnerLocalDeckId(
      settings.selectedParticipantBRunnerLocalDeckId,
    );
    setSelectedParticipantBCorpLocalDeckId(
      settings.selectedParticipantBCorpLocalDeckId,
    );
  }

  const selectStartTab = (nextMode: "host" | "join" | "resume") => {
    if (nextMode === "resume") {
      setRecoveryTabSelected(true);
      return;
    }
    setRecoveryTabSelected(false);
    setMode(nextMode);
  };

  const updatePlayMode = (nextPlayMode: PlayMode) => {
    setPlayMode(nextPlayMode);
  };

  useEffect(() => {
    if (mode !== "join" || hasActiveSession) return;
    const matchId = joinMatchId.trim(),
      token = joinToken.trim();
    setJoinCardPoolState(null);
    if (!matchId) return;
    return beginJoinCardPoolPolling(matchId, token, setJoinCardPoolState);
  }, [mode, hasActiveSession, joinMatchId, joinToken]);

  function initializeDeckSlots(decks: EditableDeck[]) {
    const firstRunnerDeckId =
      decks.find((deck) => deck.side === "runner")?.deckId ?? "";
    const firstCorpDeckId =
      decks.find((deck) => deck.side === "corp")?.deckId ?? "";
    const hasRunnerDeck = firstRunnerDeckId.length > 0;
    const hasCorpDeck = firstCorpDeckId.length > 0;
    setSelectedRunnerLocalDeckId((current) => current || firstRunnerDeckId);
    setSelectedCorpLocalDeckId((current) => current || firstCorpDeckId);
    setSelectedParticipantBRunnerLocalDeckId(
      (current) => current || firstRunnerDeckId,
    );
    setSelectedParticipantBCorpLocalDeckId(
      (current) => current || firstCorpDeckId,
    );
    if (!hasStoredMatchStartSettingsRef.current) {
      if (hasRunnerDeck) setRunnerDeckSource("local");
      if (hasCorpDeck) setCorpDeckSource("local");
    }
  }

  function selectDeckForSide(deck: EditableDeck) {
    if (deck.side === "runner") {
      setSelectedRunnerLocalDeckId(deck.deckId);
      setRunnerDeckSource("local");
      setSelectedParticipantBRunnerLocalDeckId(deck.deckId);
      setParticipantBRunnerDeckSource("local");
    } else {
      setSelectedCorpLocalDeckId(deck.deckId);
      setCorpDeckSource("local");
      setSelectedParticipantBCorpLocalDeckId(deck.deckId);
      setParticipantBCorpDeckSource("local");
    }
  }

  const updateJoinLinkInput = (value: string) => {
    setJoinLinkInput(value);
    const parsed = parseJoinLinkInput(value);
    if (!parsed) {
      setJoinMatchId("");
      setJoinToken("");
      return;
    }
    setJoinMatchId(parsed.matchId);
    setJoinToken(parsed.joinToken);
  };

  return {
    selectedParticipantBRunnerSnapshotId,
    setSelectedParticipantBRunnerSnapshotId,
    selectedParticipantBCorpSnapshotId,
    setSelectedParticipantBCorpSnapshotId,
    selectedParticipantBRunnerLocalDeckId,
    setSelectedParticipantBRunnerLocalDeckId,
    selectedParticipantBCorpLocalDeckId,
    setSelectedParticipantBCorpLocalDeckId,
    retryGuestSettings: () => guestPreferences.storageIssues[0]?.retry(),
    practice,
    mode,
    setMode,
    recoveryTabSelected,
    setRecoveryTabSelected,
    playMode,
    setPlayMode,
    humanSideSelection,
    setHumanSideSelection,
    humanAiSideSelection,
    setHumanAiSideSelection,
    rulesFormatId,
    setRulesFormatId,
    matchFormat,
    setMatchFormat,
    seriesGamesPlanned,
    setSeriesGamesPlanned,
    matchCardPool,
    setMatchCardPool,
    traceRulesProfile,
    setTraceRulesProfile,
    playerClockMode,
    setPlayerClockMode,
    playerClockMinutes,
    setPlayerClockMinutes,
    playerClockGraceSeconds,
    playerClockGraceReset,
    setPlayerClockGraceSeconds,
    setPlayerClockGraceReset,
    setAiDeckPolicy,
    aiDecks,
    setAiDecks,
    corpAiVariant,
    setCorpAiVariant,
    hideAiDeck,
    setHideAiDeck,
    aiTraceStartMode,
    setAiTraceStartMode,
    testSetupMode,
    setTestSetupMode,
    displayName,
    setDisplayName,
    matchStartSettingsLoaded,
    countdownSeconds,
    setCountdownSeconds,
    seed,
    setSeed,
    joinLinkInput,
    setJoinLinkInput,
    joinMatchId,
    setJoinMatchId,
    joinToken,
    setJoinToken,
    visibility,
    applyVisibility,
    isPublic: !practice && visibility.aiGamePublic,
    setIsPublic: (aiGamePublic: boolean) => updateVisibility({ aiGamePublic }),
    spectatorsAllowed: visibility.spectatorsAllowed,
    setSpectatorsAllowed: (spectatorsAllowed: boolean) =>
      updateVisibility({ spectatorsAllowed }),
    replayChoice: {
      value: visibility.replaySharing,
      change: (replaySharing: ReplaySharing) =>
        updateVisibility({ replaySharing }),
    },
    hostLimit:
      joinCardPool && joinCardPoolState && "cardPool" in joinCardPoolState
        ? joinCardPoolState.hostReplaySharing
        : undefined,
    lobbySetup: { options, setOptions, pin, setPin },
    joinLobbyOptions,
    joinPin,
    setJoinPin,
    runnerDeckSource,
    setRunnerDeckSource,
    corpDeckSource,
    setCorpDeckSource,
    participantBRunnerDeckSource,
    setParticipantBRunnerDeckSource,
    participantBCorpDeckSource,
    setParticipantBCorpDeckSource,
    selectedRunnerSnapshotId,
    setSelectedRunnerSnapshotId,
    selectedCorpSnapshotId,
    setSelectedCorpSnapshotId,
    selectedRunnerLocalDeckId,
    setSelectedRunnerLocalDeckId,
    selectedCorpLocalDeckId,
    setSelectedCorpLocalDeckId,
    aiDeckPolicy,
    joinCardPool,
    joinRulesFormat,
    joinPreselectedDecks: Boolean(
      joinCardPool &&
      joinCardPoolState &&
      "preselectedDecks" in joinCardPoolState &&
      joinCardPoolState.preselectedDecks,
    ),
    joinInfoError:
      joinCardPoolState &&
      "error" in joinCardPoolState &&
      joinCardPoolState.matchId === joinMatchId.trim() &&
      joinCardPoolState.token === joinToken.trim()
        ? joinCardPoolState.error.code
        : undefined,
    selectStartTab,
    openJoinLink:
      hasActiveSession || practice
        ? null
        : () => {
            updateJoinLinkInput("");
            selectStartTab("join");
          },
    updatePlayMode,
    updateJoinLinkInput,
    initializeDeckSlots,
    selectDeckForSide,
    guestSettingsActive,
    persistGuestSettings,
    storageIssues,
  };
}
