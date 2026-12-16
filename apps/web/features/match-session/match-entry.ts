import type { LobbySetup } from "../match-start/LobbyControls";
import type {
  ApiCreateMatchResponse as CreateMatchResponse,
  ApiJoinMatchResponse as JoinMatchResponse,
  ApiClientGameMode,
} from "@netgrid/shared";
import type { useTranslations } from "use-intl/react";
import type {
  DerivedMatchStart,
  MatchFormatSelection,
} from "../../app/match-start";
import { createMatchSeed, normalizeMatchSeed } from "../../app/match-seed";
import { postJson, type PublicMatchEntry } from "../../lib/client-api";
import { rejoinAccountPublicMatch } from "../account/account-client";
import {
  saveAccountMatchStartPreferences,
  type AccountMatchStartPreferences,
} from "../account/account-match-start-preferences-client";
import type { useAccountSession } from "../account/useAccountSession";
import { sideLabel } from "../game-board/board-view-helpers";
import type { resolveMatchDeckPair } from "../match-start/resolve-match-deck-pair";
import { buildMatchStartDeckPayload } from "../match-start/deck-selection-payload";
import type { MatchFeedback, MatchTransitions } from "./match-transitions";
import type { MatchStartStorageSettings } from "../../app/match-start-storage";
import type {
  MatchEntryRequest,
  MatchEntryRequests,
} from "./match-entry-request";
type AiTraceStartMode = "off" | "detailed";
type EntryOptions = {
  requests: MatchEntryRequests;
  feedback: MatchFeedback;
  transitions: MatchTransitions;
  gameT: ReturnType<typeof useTranslations<"Board.page">>;
  accountSession: Pick<
    ReturnType<typeof useAccountSession>,
    "account" | "csrfToken"
  >;
  displayName: string;
  rememberDisplayName: (name: string) => boolean;
  setupPreferencesStatus: "loading" | "failed" | "ready";
  seed: string;
  setSeed: (seed: string) => void;
  deckPairPayload: (
    participant: "participant_a" | "participant_b",
    seed: string,
  ) => ReturnType<typeof resolveMatchDeckPair>;
  host: Pick<
    MatchStartStorageSettings,
    | "runnerDifficulty"
    | "corpDifficulty"
    | "countdownSeconds"
    | "seriesGamesPlanned"
    | "matchCardPool"
    | "rulesFormatId"
    | "traceRulesProfile"
    | "playerClockMode"
    | "playerClockMinutes"
    | "playerClockGraceSeconds"
    | "aiDeckPolicy"
    | "playMode"
    | "testSetupMode"
  > & {
    deckSelectionInvalid: boolean;
    standardDeckCatalogBlocksStart: boolean;
    accountMatchStartPreferencesLoadedFor: string | null;
    currentAccountMatchStartPreferences: AccountMatchStartPreferences;
    accountMatchStartPreferencesBaselineRef: { current: string | null };
    matchStart: DerivedMatchStart;
    aiTraceStartMode: AiTraceStartMode;
    isPublic: boolean;
    practice?: boolean;
    lobbySetup: LobbySetup;
    effectiveStartMatchFormat: MatchFormatSelection;
    effectiveAgendaTarget: number;
    gameMode: ApiClientGameMode;
    updateLocalAiPacingMode: (mode: "paced") => void;
    aiDeckPolicyUsesPrimaryDeckSlots: boolean;
    useSecondaryDeckSlots: boolean;
  };
  join: {
    closeSocket: () => void;
    setEntryTab: (tab: "play") => void;
    setActiveMatchWorkspace: (workspace: "game") => void;
    refreshOpenLanMatches: (silent: boolean) => Promise<void>;
    joinMatchIdTrimmed: string;
    joinTokenTrimmed: string;
    lobbyPin?: string;
    clearPin?: () => void;
    canJoinViaOpenLan: boolean;
  };
};
export function matchEntry({
  requests,
  feedback,
  transitions,
  accountSession,
  gameT,
  displayName,
  rememberDisplayName,
  setupPreferencesStatus,
  seed,
  setSeed,
  deckPairPayload,
  host,
  join,
}: EntryOptions) {
  const entryBinding = requests.capture();
  const { noticeT, setNotice, localizedUserError } = feedback;
  const {
    deckSelectionInvalid,
    standardDeckCatalogBlocksStart,
    accountMatchStartPreferencesLoadedFor,
    currentAccountMatchStartPreferences,
    accountMatchStartPreferencesBaselineRef,
    matchStart,
    runnerDifficulty,
    corpDifficulty,
    aiTraceStartMode,
    countdownSeconds,
    isPublic,
    effectiveStartMatchFormat,
    seriesGamesPlanned,
    matchCardPool,
    rulesFormatId,
    traceRulesProfile,
    effectiveAgendaTarget,
    gameMode,
    playerClockMode,
    playerClockMinutes,
    playerClockGraceSeconds,
    updateLocalAiPacingMode,
    aiDeckPolicyUsesPrimaryDeckSlots,
    aiDeckPolicy,
    playMode,
    testSetupMode,
    useSecondaryDeckSlots,
  } = host;
  const hasAiOpponent = matchStart.hasAiOpponent,
    isHumanVsHuman = playMode === "human_vs_human";
  const {
    closeSocket,
    setEntryTab,
    setActiveMatchWorkspace,
    refreshOpenLanMatches,
    joinMatchIdTrimmed,
    joinTokenTrimmed,
    canJoinViaOpenLan,
  } = join;
  function setupPreferencesReady(): boolean {
    if (setupPreferencesStatus === "failed") {
      setNotice(noticeT("preferencesLoadFailed"));
      return false;
    }
    if (
      setupPreferencesStatus !== "ready" ||
      (accountSession.account &&
        accountMatchStartPreferencesLoadedFor !==
          accountSession.account.accountId)
    ) {
      setNotice(noticeT("preferencesStillLoading"));
      return false;
    }
    return true;
  }
  async function matchDeckPayload(
    matchSeed: string,
    request: MatchEntryRequest,
  ) {
    if (gameMode === "ai_vs_ai" && !aiDeckPolicyUsesPrimaryDeckSlots)
      return { aiDeckPolicy };
    const primaryDecks = await deckPairPayload("participant_a", matchSeed);
    if (!request.isCurrent()) return null;
    const secondaryDecks = useSecondaryDeckSlots
      ? await deckPairPayload("participant_b", matchSeed)
      : undefined;
    if (!request.isCurrent()) return null;
    return buildMatchStartDeckPayload({
      playMode,
      matchFormat: effectiveStartMatchFormat,
      aiDeckPolicy,
      testSetupMode,
      primaryDecks,
      ...(secondaryDecks ? { secondaryDecks } : {}),
    });
  }

  const createMatch = async () => {
    const request = requests.begin({ kind: "create" }, entryBinding);
    if (!request) return;
    try {
      setNotice("");
      if (!setupPreferencesReady()) return;
      if (deckSelectionInvalid) {
        setNotice(noticeT("deckNotReady"));
        return;
      }
      if (standardDeckCatalogBlocksStart) {
        setNotice(noticeT("standardDecksUnavailable"));
        return;
      }
      if (accountSession.account && !host.practice) {
        try {
          const saved = await saveAccountMatchStartPreferences(
            currentAccountMatchStartPreferences,
            accountSession.csrfToken,
          );
          if (!request.isCurrent()) return;
          accountMatchStartPreferencesBaselineRef.current = JSON.stringify(
            saved.preferences ?? currentAccountMatchStartPreferences,
          );
          if (saved.invalidDeckSlots.length > 0) {
            setNotice(noticeT("savedDeckSelectionInvalid"));
            return;
          }
        } catch {
          if (!request.isCurrent()) return;
          setNotice(noticeT("preferencesSaveBeforeStartFailed"));
        }
      }
      const matchSeed = normalizeMatchSeed(seed);
      setSeed(matchSeed);
      let deckPayload: Record<string, unknown>;
      try {
        const preparedDecks = await matchDeckPayload(matchSeed, request);
        if (!request.isCurrent() || !preparedDecks) return;
        deckPayload = preparedDecks;
      } catch {
        if (!request.isCurrent()) return;
        setNotice(noticeT("deckNotReady"));
        return;
      }
      const traceRequested =
        hasAiOpponent &&
        accountSession.account?.role === "admin" &&
        aiTraceStartMode !== "off";
      let created: CreateMatchResponse;
      try {
        const body = {
          ...matchStart.createRequest,
          displayName,
          seed: matchSeed,
          runnerDifficulty,
          corpDifficulty,
          ...(hasAiOpponent ? { aiPacingMode: "paced" } : {}),
          ...(traceRequested ? { aiTraceMode: aiTraceStartMode } : {}),
          ...(isHumanVsHuman ? { countdownSeconds } : {}),
          ...(isHumanVsHuman
            ? {
                isPublic: host.lobbySetup.options.access !== "private",
                lobbyOptions: host.lobbySetup.options,
                ...(host.lobbySetup.options.access === "pin"
                  ? { lobbyPin: host.lobbySetup.pin }
                  : {}),
              }
            : { isPublic }),
          settings: {
            matchFormat: effectiveStartMatchFormat,
            ...(effectiveStartMatchFormat !== "rules_match"
              ? { seriesGamesPlanned }
              : {}),
            cardPool: matchCardPool,
            rulesFormatId,
            traceRulesProfile,
            agendaPointsToWin: effectiveAgendaTarget,
            playerClock:
              gameMode !== "ai_vs_ai" && playerClockMode === "player_clock"
                ? {
                    mode: "player_clock",
                    startingTimeMs: playerClockMinutes * 60_000,
                    gracePeriodMs: playerClockGraceSeconds * 1000,
                  }
                : { mode: "none" },
          },
          ...deckPayload,
        };
        created = traceRequested
          ? await postJson<CreateMatchResponse>(
              "/api/matches",
              body,
              accountSession.csrfToken,
            )
          : await postJson<CreateMatchResponse>("/api/matches", body);
      } catch {
        if (!request.isCurrent()) return;
        setNotice(noticeT("matchCreateFailed"));
        return;
      }
      if (!request.isCurrent()) return;
      if (created.error) {
        setNotice(localizedUserError(created.error));
        return;
      }
      if (created.mode === "ai_vs_ai") updateLocalAiPacingMode("paced");
      // Preference failures stay visible in their owner; the server entry is valid.
      if (displayName.trim()) rememberDisplayName(displayName.trim());
      setSeed(createMatchSeed());
      if (isHumanVsHuman) host.lobbySetup.setPin("");
      const view = transitions.openHost(created, displayName);
      const aiTraceNotice = traceRequested ? noticeT("aiTraceActive") : "";
      const resolvedDeckNotice = created.playerView?.deckMetadata
        ? noticeT("deckInfo", {
            own: created.playerView.deckMetadata.own.deckName,
            opponent: created.playerView.deckMetadata.opponent.deckName,
          })
        : "";
      if (!("playerView" in view)) {
        setNotice(
          created.lobby?.sideAssignmentMode === "random_pending"
            ? noticeT("lobbyCreatedRandom")
            : noticeT("lobbyCreatedSide", {
                side: sideLabel(created.hostSide),
              }),
        );
        return;
      }
      setNotice(
        created.mode === "ai_vs_ai"
          ? noticeT("simulationReady", {
              deckInfo: resolvedDeckNotice,
              traceInfo: aiTraceNotice,
            })
          : noticeT("matchCreated", {
              side: gameT(`side.${created.hostSide}`),
              deckInfo: resolvedDeckNotice,
              traceInfo: aiTraceNotice,
            }),
      );
    } finally {
      request.finish();
    }
  };

  const rejoinAccountPublicGame = async (entry: PublicMatchEntry) => {
    const account = accountSession.account;
    if (entry.status !== "active" || !account || !accountSession.csrfToken)
      return;
    const request = requests.begin(
      { kind: "rejoin", matchId: entry.matchId },
      entryBinding,
    );
    if (!request) return;
    try {
      const rejoined = await rejoinAccountPublicMatch({
        matchId: entry.matchId,
        csrfToken: accountSession.csrfToken,
      });
      if (!request.isCurrent()) return;
      if (rejoined.error) {
        setNotice(localizedUserError(rejoined.error));
        return;
      }
      if (!rejoined.playerView) {
        setNotice(noticeT("resumeNotActive"));
        return;
      }
      closeSocket();
      transitions.openJoined(rejoined, account.displayName);
      setEntryTab("play");
      setActiveMatchWorkspace("game");
      setNotice(noticeT("gameResumed"));
      void refreshOpenLanMatches(true);
    } catch {
      if (!request.isCurrent()) return;
      setNotice(noticeT("gameResumeFailed"));
    } finally {
      request.finish();
    }
  };

  const joinMatch = async () => {
    const request = requests.begin({ kind: "join" }, entryBinding);
    if (!request) return;
    try {
      setNotice("");
      if (!setupPreferencesReady()) return;
      let deckPayload: Record<string, unknown>;
      try {
        deckPayload = await deckPairPayload(
          "participant_b",
          normalizeMatchSeed(seed),
        );
      } catch {
        if (!request.isCurrent()) return;
        setNotice(noticeT("deckNotReady"));
        return;
      }
      if (!request.isCurrent()) return;
      let joined: JoinMatchResponse;
      try {
        joined = await postJson<JoinMatchResponse>(
          `/api/matches/${encodeURIComponent(joinMatchIdTrimmed)}/join`,
          {
            token: joinTokenTrimmed,
            ...(join.lobbyPin !== undefined ? { lobbyPin: join.lobbyPin } : {}),
            displayName,
            ...deckPayload,
          },
        );
      } catch {
        if (!request.isCurrent()) return;
        setNotice(noticeT("joinStartFailed"));
        return;
      }
      if (!request.isCurrent()) return;
      if (joined.error) {
        if (
          canJoinViaOpenLan &&
          [
            "invalid_token",
            "not_found",
            "side_taken",
            "match_terminal",
          ].includes(joined.error.code)
        ) {
          setNotice(noticeT("lanMatchClosed"));
          void refreshOpenLanMatches(true);
        } else {
          setNotice(localizedUserError(joined.error));
        }
        return;
      }
      if (displayName.trim()) rememberDisplayName(displayName.trim());
      join.clearPin?.();
      transitions.openJoined(joined, displayName);
      setNotice(noticeT("joined", { side: gameT(`side.${joined.side}`) }));
    } finally {
      request.finish();
    }
  };

  return { createMatch, joinMatch, rejoinAccountPublicGame };
}
