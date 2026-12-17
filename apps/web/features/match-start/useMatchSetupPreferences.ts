"use client";
import { DEFAULT_RULES_FORMAT } from "@netgrid/shared";
import { useMatchSetup } from "../match-start/useMatchSetup";

import { useEffect, useRef, useState } from "react";
import { useTranslations } from "use-intl/react";

import type { ApiMatchCardPool } from "@netgrid/shared";

import type { DeckSnapshot } from "../decks/deck-api-types";
import {
  DEFAULT_CORP_SNAPSHOT_ID,
  DEFAULT_RUNNER_SNAPSHOT_ID,
  editableDeckAllowedForMatchCardPool,
} from "../decks/deck-match-filters";
import { type EditableDeck } from "../decks/deck-table-model";

import { accountMatchStartPreferencesFromUi } from "../match-start/account-match-start-preferences";

import {
  loadAccountMatchStartPreferences,
  saveAccountMatchStartPreferences,
  type AccountMatchStartDeckSelection,
  type AccountMatchStartPreferences,
} from "../account/account-match-start-preferences-client";
import { useAccountSession } from "../account/useAccountSession";

import type { CardDefinitionId } from "@netgrid/shared";

type MatchCardPool = ApiMatchCardPool;

type MatchSetupPreferencesInput = {
  setup: ReturnType<typeof useMatchSetup>;
  accountSession: ReturnType<typeof useAccountSession>;
  deckSnapshots: DeckSnapshot[];
  localDecks: EditableDeck[];
  localDecksLoaded: boolean;
  standardDecksLoaded: boolean;
  presentationCardCount: number;
  cardSetsById: Readonly<Record<CardDefinitionId, { setId: string }>>;
  runnerSnapshots: DeckSnapshot[];
  corpSnapshots: DeckSnapshot[];
  setNotice: (text: string) => void;
};

/** Loads and persists setup preferences; drafts and deck validation have separate owners. */
export function useMatchSetupPreferences({
  setup,
  accountSession,
  deckSnapshots,
  localDecks,
  localDecksLoaded,
  standardDecksLoaded,
  presentationCardCount,
  cardSetsById,
  runnerSnapshots,
  corpSnapshots,
  setNotice,
}: MatchSetupPreferencesInput) {
  const noticeT = useTranslations("Notices");
  const {
    mode,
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
    setPlayerClockGraceSeconds,
    runnerDifficulty,
    setRunnerDifficulty,
    corpDifficulty,
    setCorpDifficulty,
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
      runnerDifficulty,
      corpDifficulty,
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
    runnerDifficulty,
    corpDifficulty,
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
      playMode,
      humanSideSelection,
      humanAiSideSelection,
      matchFormat,
      rulesFormatId,
      seriesGamesPlanned,
      matchCardPool,
      traceRulesProfile,
      runnerDifficulty,
      corpDifficulty,
      aiDeckPolicy,
      ...(aiDecks ? { aiDecks } : {}),
      countdownSeconds,
      playerClockMode,
      playerClockMinutes,
      playerClockGraceSeconds,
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
    setPlayMode("human_vs_human");
    setHumanSideSelection("random");
    setHumanAiSideSelection("random");
    setMatchFormat("rules_match");
    setRulesFormatId(DEFAULT_RULES_FORMAT);
    setSeriesGamesPlanned(2);
    setMatchCardPool("originalset");
    setTraceRulesProfile("modern_open");
    setRunnerDifficulty("normal");
    setCorpDifficulty("normal");
    setAiDeckPolicy("selected");
    setAiDecks(undefined);
    setCountdownSeconds(3);
    setPlayerClockMode("none");
    setPlayerClockMinutes(10);
    setPlayerClockGraceSeconds(10);
    setRunnerDeckSource("snapshot");
    setCorpDeckSource("snapshot");
    setSelectedRunnerSnapshotId(DEFAULT_RUNNER_SNAPSHOT_ID);
    setSelectedCorpSnapshotId(DEFAULT_CORP_SNAPSHOT_ID);
  }

  function applyAccountMatchStartDeckSelection(
    side: "runner" | "corp",
    cardPool: MatchCardPool,
    selection: AccountMatchStartDeckSelection | undefined,
  ): boolean {
    if (!selection) {
      if (side === "runner") {
        setRunnerDeckSource("snapshot");
        setSelectedRunnerSnapshotId("");
      } else {
        setCorpDeckSource("snapshot");
        setSelectedCorpSnapshotId("");
      }
      return false;
    }
    if (selection.kind === "random_standard") {
      if (side === "runner") setRunnerDeckSource("random_standard");
      else setCorpDeckSource("random_standard");
      return true;
    }
    if (selection.kind === "account") {
      const accountDeck = localDecks.find(
        (deck) =>
          deck.deckId === selection.cloudDeckId &&
          deck.side === side &&
          editableDeckAllowedForMatchCardPool(deck, cardPool, cardSetsById),
      );
      if (side === "runner") {
        setRunnerDeckSource("local");
        setSelectedRunnerLocalDeckId(selection.cloudDeckId);
      } else {
        setCorpDeckSource("local");
        setSelectedCorpLocalDeckId(selection.cloudDeckId);
      }
      return accountDeck !== undefined;
    }
    const standard = deckSnapshots.find(
      (snapshot) =>
        snapshot.sourceDeckId === selection.standardDeckId &&
        snapshot.side === side,
    );
    if (side === "runner") {
      setRunnerDeckSource("snapshot");
      setSelectedRunnerSnapshotId(standard?.deckSnapshotId ?? "");
    } else {
      setCorpDeckSource("snapshot");
      setSelectedCorpSnapshotId(standard?.deckSnapshotId ?? "");
    }
    return standard !== undefined;
  }

  function applyAccountMatchStartPreferences(
    preferences: AccountMatchStartPreferences,
  ) {
    setPlayMode(preferences.playMode);
    setHumanSideSelection(preferences.humanSideSelection);
    setHumanAiSideSelection(preferences.humanAiSideSelection);
    setMatchFormat(preferences.matchFormat);
    setRulesFormatId(preferences.rulesFormatId);
    setSeriesGamesPlanned(preferences.seriesGamesPlanned);
    setMatchCardPool(preferences.matchCardPool);
    setTraceRulesProfile(preferences.traceRulesProfile ?? "modern_open");
    setRunnerDifficulty(preferences.runnerDifficulty);
    setCorpDifficulty(preferences.corpDifficulty);
    setAiDeckPolicy(preferences.aiDeckPolicy);
    setAiDecks(preferences.aiDecks);
    setCountdownSeconds(preferences.countdownSeconds);
    setPlayerClockMode(preferences.playerClockMode);
    setPlayerClockMinutes(preferences.playerClockMinutes);
    setPlayerClockGraceSeconds(preferences.playerClockGraceSeconds);
    const runnerDeckUsable = applyAccountMatchStartDeckSelection(
      "runner",
      preferences.matchCardPool,
      preferences.runnerDeck,
    );
    const corpDeckUsable = applyAccountMatchStartDeckSelection(
      "corp",
      preferences.matchCardPool,
      preferences.corpDeck,
    );
    return { runnerDeckUsable, corpDeckUsable };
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
        if (!response.preferences) {
          resetAccountMatchStartPreferencesToDefaults();
        } else {
          const applied = applyAccountMatchStartPreferences(
            response.preferences,
          );
          const invalidSlots = new Set(response.invalidDeckSlots);
          if (!applied.runnerDeckUsable) invalidSlots.add("runner");
          if (!applied.corpDeckUsable) invalidSlots.add("corp");
          if (invalidSlots.size > 0)
            setNotice(noticeT("savedDeckSelectionInvalid"));
        }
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
          if (response.invalidDeckSlots.length > 0)
            setNotice(noticeT("savedDeckSelectionInvalid"));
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
