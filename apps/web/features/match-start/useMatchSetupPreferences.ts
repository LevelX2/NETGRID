"use client";
import {
  DEFAULT_MATCH_VISIBILITY,
  DEFAULT_RULES_FORMAT,
  DEFAULT_PLAYER_CLOCK_GRACE_RESET,
} from "@netgrid/shared";
import { WEB_AI_LEVELS } from "./match-setup-form";
import { useMatchSetup } from "../match-start/useMatchSetup";

import { useEffect, useRef, useState } from "react";
import { useTranslations } from "use-intl/react";

import type { DeckSnapshot } from "../decks/deck-api-types";
import {
  DEFAULT_CORP_SNAPSHOT_ID,
  DEFAULT_RUNNER_SNAPSHOT_ID,
} from "../decks/deck-match-filters";
import { accountMatchStartPreferencesFromUi } from "../match-start/account-match-start-preferences";

import {
  loadAccountMatchStartPreferences,
  saveAccountMatchStartPreferences,
  type AccountMatchStartDeckSelection,
  type AccountMatchStartPreferences,
} from "../account/account-match-start-preferences-client";
import { useAccountSession } from "../account/useAccountSession";

type MatchSetupPreferencesInput = {
  setup: ReturnType<typeof useMatchSetup>;
  accountSession: ReturnType<typeof useAccountSession>;
  deckSnapshots: DeckSnapshot[];
  localDecksLoaded: boolean;
  standardDecksLoaded: boolean;
  presentationCardCount: number;
  runnerSnapshots: DeckSnapshot[];
  corpSnapshots: DeckSnapshot[];
  setNotice: (text: string) => void;
};

/** Loads and persists setup preferences; drafts and deck validation have separate owners. */
export function useMatchSetupPreferences({
  setup,
  accountSession,
  deckSnapshots,
  localDecksLoaded,
  standardDecksLoaded,
  presentationCardCount,
  runnerSnapshots,
  corpSnapshots,
  setNotice,
}: MatchSetupPreferencesInput) {
  const noticeT = useTranslations("Notices");
  const {
    mode,
    visibility,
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
    testSetupMode,
    matchStartSettingsLoaded,
    countdownSeconds,
    setCountdownSeconds,
    runnerDeckSource,
    setRunnerDeckSource,
    corpDeckSource,
    setCorpDeckSource,
    participantBRunnerDeckSource,
    participantBCorpDeckSource,
    selectedRunnerSnapshotId,
    setSelectedRunnerSnapshotId,
    selectedCorpSnapshotId,
    setSelectedCorpSnapshotId,
    selectedRunnerLocalDeckId,
    setSelectedRunnerLocalDeckId,
    selectedCorpLocalDeckId,
    setSelectedCorpLocalDeckId,
    aiDeckPolicy,
    guestSettingsActive,
    persistGuestSettings,
    selectedParticipantBRunnerSnapshotId,
    selectedParticipantBCorpSnapshotId,
    selectedParticipantBRunnerLocalDeckId,
    selectedParticipantBCorpLocalDeckId,
  } = setup;
  const contextRef = useRef({
    accountId: accountSession.account?.accountId,
    sessionId: accountSession.session?.sessionId,
  });
  if (
    contextRef.current.accountId !== accountSession.account?.accountId ||
    contextRef.current.sessionId !== accountSession.session?.sessionId
  ) {
    contextRef.current = {
      accountId: accountSession.account?.accountId,
      sessionId: accountSession.session?.sessionId,
    };
  }
  const context = contextRef.current;
  const accountMatchStartPreferencesBaselineRef = useRef<string | null>(null);
  const accountMatchStartPreferencesRef =
    useRef<AccountMatchStartPreferences | null>(null);
  const [
    accountMatchStartPreferencesLoadedFor,
    setAccountMatchStartPreferencesLoadedFor,
  ] = useState<string | null>(null);
  const [preferencesFailedFor, setPreferencesFailedFor] = useState<
    string | null
  >(null);
  useEffect(() => {
    if (
      setup.practice ||
      !matchStartSettingsLoaded ||
      !localDecksLoaded ||
      accountSession.status !== "guest" ||
      !guestSettingsActive
    )
      return;
    persistGuestSettings({
      visibility,
      mode,
      playMode,
      humanSideSelection,
      humanAiSideSelection,
      matchFormat,
      rulesFormatId,
      seriesGamesPlanned,
      matchCardPool,
      traceRulesProfile,
      playerClockMode,
      playerClockMinutes,
      playerClockGraceSeconds,
      playerClockGraceReset,
      ...WEB_AI_LEVELS,
      aiDeckPolicy,
      ...(aiDecks ? { aiDecks } : {}),
      testSetupMode,
      countdownSeconds,
      runnerDeckSource,
      corpDeckSource,
      participantBRunnerDeckSource,
      participantBCorpDeckSource,
      selectedRunnerSnapshotId,
      selectedCorpSnapshotId,
      selectedParticipantBRunnerSnapshotId,
      selectedParticipantBCorpSnapshotId,
      selectedRunnerLocalDeckId,
      selectedCorpLocalDeckId,
      selectedParticipantBRunnerLocalDeckId,
      selectedParticipantBCorpLocalDeckId,
    });
  }, [
    matchStartSettingsLoaded,
    setup.practice,
    mode,
    visibility,
    playMode,
    humanSideSelection,
    humanAiSideSelection,
    matchFormat,
    rulesFormatId,
    seriesGamesPlanned,
    matchCardPool,
    traceRulesProfile,
    playerClockMode,
    playerClockMinutes,
    playerClockGraceSeconds,
    playerClockGraceReset,
    aiDeckPolicy,
    aiDecks,
    testSetupMode,
    countdownSeconds,
    runnerDeckSource,
    corpDeckSource,
    participantBRunnerDeckSource,
    participantBCorpDeckSource,
    selectedRunnerSnapshotId,
    selectedCorpSnapshotId,
    selectedParticipantBRunnerSnapshotId,
    selectedParticipantBCorpSnapshotId,
    selectedRunnerLocalDeckId,
    selectedCorpLocalDeckId,
    selectedParticipantBRunnerLocalDeckId,
    selectedParticipantBCorpLocalDeckId,
    localDecksLoaded,
    accountSession.status,
    guestSettingsActive,
    persistGuestSettings,
  ]);

  const currentAccountMatchStartPreferences =
    accountMatchStartPreferencesFromUi({
      visibility,
      playMode,
      humanSideSelection,
      humanAiSideSelection,
      matchFormat,
      rulesFormatId,
      seriesGamesPlanned,
      matchCardPool,
      traceRulesProfile,
      ...WEB_AI_LEVELS,
      aiDeckPolicy,
      ...(aiDecks ? { aiDecks } : {}),
      countdownSeconds,
      playerClockMode,
      playerClockMinutes,
      playerClockGraceSeconds,
      playerClockGraceReset,
      runnerDeckSource,
      corpDeckSource,
      selectedRunnerSnapshotId,
      selectedCorpSnapshotId,
      selectedRunnerLocalDeckId,
      selectedCorpLocalDeckId,
      runnerSnapshots,
      corpSnapshots,
    });
  const currentAccountMatchStartPreferencesSignature = JSON.stringify(
    currentAccountMatchStartPreferences,
  );
  accountMatchStartPreferencesRef.current = currentAccountMatchStartPreferences;

  function resetAccountMatchStartPreferencesToDefaults() {
    setup.applyVisibility(DEFAULT_MATCH_VISIBILITY);
    setPlayMode("human_vs_human");
    setHumanSideSelection("random");
    setHumanAiSideSelection("random");
    setMatchFormat("rules_match");
    setRulesFormatId(DEFAULT_RULES_FORMAT);
    setSeriesGamesPlanned(2);
    setMatchCardPool("originalset");
    setTraceRulesProfile("modern_open");
    setAiDeckPolicy("selected");
    setAiDecks(undefined);
    setCountdownSeconds(3);
    setPlayerClockMode("none");
    setPlayerClockMinutes(10);
    setPlayerClockGraceSeconds(10);
    setPlayerClockGraceReset(DEFAULT_PLAYER_CLOCK_GRACE_RESET);
    setRunnerDeckSource("snapshot");
    setCorpDeckSource("snapshot");
    setSelectedRunnerSnapshotId(DEFAULT_RUNNER_SNAPSHOT_ID);
    setSelectedCorpSnapshotId(DEFAULT_CORP_SNAPSHOT_ID);
  }

  // Keep an unusable selection as it is. The deck slot derives its problem
  // from the current selection, so no notice is stored for it here.
  function applyAccountMatchStartDeckSelection(
    side: "runner" | "corp",
    selection: AccountMatchStartDeckSelection | undefined,
  ) {
    const setSource =
      side === "runner" ? setRunnerDeckSource : setCorpDeckSource;
    if (selection?.kind === "random_standard") {
      setSource("random_standard");
      return;
    }
    if (selection?.kind === "account") {
      setSource("local");
      if (side === "runner")
        setSelectedRunnerLocalDeckId(selection.cloudDeckId);
      else setSelectedCorpLocalDeckId(selection.cloudDeckId);
      return;
    }
    const standard =
      selection &&
      deckSnapshots.find(
        (snapshot) =>
          snapshot.sourceDeckId === selection.standardDeckId &&
          snapshot.side === side,
      );
    setSource("snapshot");
    if (side === "runner")
      setSelectedRunnerSnapshotId(standard?.deckSnapshotId ?? "");
    else setSelectedCorpSnapshotId(standard?.deckSnapshotId ?? "");
  }

  function applyAccountMatchStartPreferences(
    preferences: AccountMatchStartPreferences,
  ) {
    setup.applyVisibility(preferences.visibility ?? DEFAULT_MATCH_VISIBILITY);
    setPlayMode(preferences.playMode);
    setHumanSideSelection(preferences.humanSideSelection);
    setHumanAiSideSelection(preferences.humanAiSideSelection);
    setMatchFormat(preferences.matchFormat);
    setRulesFormatId(preferences.rulesFormatId);
    setSeriesGamesPlanned(preferences.seriesGamesPlanned);
    setMatchCardPool(preferences.matchCardPool);
    setTraceRulesProfile(preferences.traceRulesProfile ?? "modern_open");
    setAiDeckPolicy(preferences.aiDeckPolicy);
    setAiDecks(preferences.aiDecks);
    setCountdownSeconds(preferences.countdownSeconds);
    setPlayerClockMode(preferences.playerClockMode);
    setPlayerClockMinutes(preferences.playerClockMinutes);
    setPlayerClockGraceSeconds(preferences.playerClockGraceSeconds);
    setPlayerClockGraceReset(preferences.playerClockGraceReset);
    applyAccountMatchStartDeckSelection("runner", preferences.runnerDeck);
    applyAccountMatchStartDeckSelection("corp", preferences.corpDeck);
  }

  useEffect(() => {
    if (accountSession.status === "loading") return;
    const accountId = accountSession.account?.accountId;
    if (!accountId) {
      accountMatchStartPreferencesBaselineRef.current = null;
      setAccountMatchStartPreferencesLoadedFor(null);
      setPreferencesFailedFor(null);
      return;
    }
    if (
      !matchStartSettingsLoaded ||
      !localDecksLoaded ||
      !standardDecksLoaded ||
      presentationCardCount === 0 ||
      preferencesFailedFor === accountId ||
      accountMatchStartPreferencesLoadedFor === accountId
    )
      return;
    let cancelled = false;
    void loadAccountMatchStartPreferences()
      .then((response) => {
        if (cancelled || contextRef.current !== context) return;
        accountMatchStartPreferencesBaselineRef.current = null;
        if (response.preferences)
          applyAccountMatchStartPreferences(response.preferences);
        else resetAccountMatchStartPreferencesToDefaults();
        setAccountMatchStartPreferencesLoadedFor(accountId);
      })
      .catch(() => {
        if (!cancelled && contextRef.current === context)
          setPreferencesFailedFor(accountId);
      });
    return () => {
      cancelled = true;
    };
  }, [
    accountMatchStartPreferencesLoadedFor,
    preferencesFailedFor,
    accountSession.account?.accountId,
    accountSession.session?.sessionId,
    accountSession.status,
    presentationCardCount,
    localDecksLoaded,
    matchStartSettingsLoaded,
    standardDecksLoaded,
  ]);

  useEffect(() => {
    const accountId = accountSession.account?.accountId;
    if (
      setup.practice ||
      accountSession.status !== "authenticated" ||
      !accountId ||
      accountMatchStartPreferencesLoadedFor !== accountId
    )
      return;
    if (accountMatchStartPreferencesBaselineRef.current === null) {
      accountMatchStartPreferencesBaselineRef.current =
        currentAccountMatchStartPreferencesSignature;
      return;
    }
    if (
      accountMatchStartPreferencesBaselineRef.current ===
      currentAccountMatchStartPreferencesSignature
    )
      return;
    const timeout = window.setTimeout(() => {
      const preferences = accountMatchStartPreferencesRef.current;
      if (!preferences) return;
      void saveAccountMatchStartPreferences(
        preferences,
        accountSession.csrfToken,
      )
        .then((response) => {
          if (contextRef.current !== context) return;
          accountMatchStartPreferencesBaselineRef.current = JSON.stringify(
            response.preferences ?? preferences,
          );
        })
        .catch(() => {
          if (contextRef.current === context)
            setNotice(noticeT("preferencesSaveFailed"));
        });
    }, 350);
    return () => window.clearTimeout(timeout);
  }, [
    accountMatchStartPreferencesLoadedFor,
    accountSession.account?.accountId,
    accountSession.session?.sessionId,
    setup.practice,
    accountSession.csrfToken,
    accountSession.status,
    currentAccountMatchStartPreferencesSignature,
  ]);

  const guest = accountSession.status === "guest";
  const preferencesLoadFailed = guest
    ? setup.storageIssues.some((issue) => issue.operation !== "write")
    : preferencesFailedFor === accountSession.account?.accountId &&
      preferencesFailedFor !== null;
  const preferencesLoading =
    accountSession.status === "loading" ||
    (!preferencesLoadFailed &&
      (guest
        ? !setup.guestSettingsActive
        : Boolean(
            accountSession.account &&
            accountMatchStartPreferencesLoadedFor !==
              accountSession.account.accountId,
          )));
  return {
    accountMatchStartPreferencesBaselineRef,
    accountMatchStartPreferencesLoadedFor,
    currentAccountMatchStartPreferences,
    preferencesLoadFailed,
    preferencesLoading,
    retryPreferences: () =>
      guest ? setup.retryGuestSettings() : setPreferencesFailedFor(null),
  };
}
