import { fullStorageQuote } from "./MatchInterruptionNotice";
import {
  sealedSoloReady,
  sealedPvpReady,
  sealedNextReady,
  sealedPvpStartPayload,
  sealedSoloStartPayload,
  type SealedSoloPreparation,
} from "../match-start/sealed-play-model";
import type { CorpAiVariant } from "@netgrid/shared";
import type { ApiAccountMatchCapacity } from "@netgrid/shared";
import type { AppLocale } from "../../i18n/locale";
import { matchDeckName } from "../../i18n/standard-deck-names";
import { WEB_AI_LEVELS } from "../match-start/match-setup-form";
import type { ReplayChoice } from "../match-start/ReplaySharingChoice";
import type { LobbySetup } from "../match-start/LobbyControls";
import { isAccountMatchStatus } from "@netgrid/shared";
import type {
  ApiAccountActiveMatch,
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
import {
  AccountClientError,
  rejoinAccountMatch,
  resumeAccountMatch,
} from "../account/account-client";
import {
  saveAccountMatchStartPreferences,
  type AccountMatchStartPreferences,
} from "../account/account-match-start-preferences-client";
import type { useAccountSession } from "../account/useAccountSession";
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
  onMatchStartNotice: (matchId: string, text: string) => void;
  getAccountResumeReadyId?: (matchId: string) => string | undefined;
  transitions: MatchTransitions;
  locale: AppLocale;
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
    seed: string | undefined,
  ) => ReturnType<typeof resolveMatchDeckPair>;
  host: Pick<
    MatchStartStorageSettings,
    | "countdownSeconds"
    | "seriesGamesPlanned"
    | "matchCardPool"
    | "rulesFormatId"
    | "traceRulesProfile"
    | "playerClockMode"
    | "playerClockMinutes"
    | "playerClockGraceSeconds"
    | "playerClockGraceReset"
    | "aiDeckPolicy"
    | "playMode"
    | "testSetupMode"
  > & {
    deckSelectionInvalid: boolean;
    storageCapacity?: ApiAccountMatchCapacity | undefined;
    refreshStorageQuote?: () => Promise<ApiAccountMatchCapacity | undefined>;
    standardDeckCatalogBlocksStart: boolean;
    accountMatchStartPreferencesLoadedFor: string | null;
    currentAccountMatchStartPreferences: AccountMatchStartPreferences;
    accountMatchStartPreferencesBaselineRef: { current: string | null };
    matchStart: DerivedMatchStart;
    aiTraceStartMode: AiTraceStartMode;
    isPublic: boolean;
    spectatorsAllowed: boolean;
    replayChoice: ReplayChoice;
    practice?: boolean;
    lobbySetup: LobbySetup;
    effectiveStartMatchFormat: MatchFormatSelection;
    effectiveAgendaTarget: number;
    gameMode: ApiClientGameMode;
    aiDeckPolicyUsesPrimaryDeckSlots: boolean;
    useSecondaryDeckSlots: boolean;
  };
  join: {
    closeSocket: () => void;
    setEntryTab: (tab: "play") => void;
    setActiveMatchWorkspace: (workspace: "game") => void;
    refreshOpenLanMatches: (silent: boolean) => Promise<void>;
    replayChoice: ReplayChoice;
    joinMatchIdTrimmed: string;
    joinTokenTrimmed: string;
    lobbyPin?: string;
    preselectedDecks?: boolean;
    clearPin?: () => void;
    canJoinViaOpenLan: boolean;
  };
};
export function matchEntry({
  requests,
  feedback,
  onMatchStartNotice,
  getAccountResumeReadyId,
  transitions,
  accountSession,
  gameT,
  locale,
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
    playerClockGraceReset,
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
    matchSeed: string | undefined,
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
      const matchSeed = isHumanVsHuman ? undefined : normalizeMatchSeed(seed);
      if (matchSeed !== undefined) setSeed(matchSeed);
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
      // Account storage is server-owned. If the count or grace changed to a new
      // full quote, refresh the visible warning before submitting another start.
      if (
        isHumanVsHuman &&
        accountSession.account &&
        !host.practice &&
        host.refreshStorageQuote
      ) {
        const capacity = await host.refreshStorageQuote();
        if (!request.isCurrent()) return;
        if (!capacity) {
          setNotice(noticeT("recentGamesLoadFailed"));
          return;
        }
        const current = fullStorageQuote(capacity);
        const shown = fullStorageQuote(host.storageCapacity);
        if (
          current &&
          (current.saved !== shown?.saved || current.graceMs !== shown.graceMs)
        )
          return;
      }
      let created: CreateMatchResponse;
      try {
        const body = {
          ...matchStart.createRequest,
          displayName,
          ...(matchSeed !== undefined ? { seed: matchSeed } : {}),
          ...WEB_AI_LEVELS,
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
          spectatorsAllowed: host.spectatorsAllowed,
          replaySharing: host.practice ? "private" : host.replayChoice.value,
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
                    graceReset: playerClockGraceReset,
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
      // Preference failures stay visible in their owner; the server entry is valid.
      if (displayName.trim()) rememberDisplayName(displayName.trim());
      if (!isHumanVsHuman) setSeed(createMatchSeed());
      if (isHumanVsHuman) host.lobbySetup.setPin("");
      const view = transitions.openHost(created, displayName);
      if (!("playerView" in view) || (host.practice && !traceRequested)) return;
      const aiTraceNotice = traceRequested ? noticeT("aiTraceActive") : "";
      let resolvedDeckNotice = "";
      if (created.playerView?.deckMetadata) {
        const own = matchDeckName(created.playerView, "own", locale)!;
        const opponent = matchDeckName(created.playerView, "opponent", locale);
        resolvedDeckNotice = opponent
          ? noticeT("deckInfo", { own, opponent })
          : noticeT("ownDeckInfo", { own });
      }
      onMatchStartNotice(
        created.matchId,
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

  /** Sealed uses the same admission request and host transition, never the
   * Constructed deck selector or preference-saving path. */
  const createSealedMatch = async (
    view: SealedSoloPreparation,
    corpBot: CorpAiVariant,
    onError: (code: string) => void,
  ): Promise<boolean> => {
    const request = requests.begin({ kind: "create" }, entryBinding);
    if (!request) return false;
    try {
      setNotice("");
      const between = view.build?.phase === "between";
      const targetSide = between ? view.build?.nextSide : view.initialSide;
      if (
        !accountSession.account ||
        !accountSession.csrfToken ||
        host.practice ||
        !(between
          ? sealedNextReady(view)
          : view.pvp
            ? sealedPvpReady(view)
            : sealedSoloReady(view))
      ) {
        onError("sealed_registration_invalid");
        return false;
      }
      let created: CreateMatchResponse | { awaitingPeer: true };
      const readyId = view.pvp
        ? getAccountResumeReadyId?.(
            between ? view.build!.previousMatchId! : view.sessionId,
          )
        : undefined;
      if (view.pvp && !readyId) {
        onError("sealed_start_offline");
        return false;
      }
      try {
        created = await postJson<CreateMatchResponse | { awaitingPeer: true }>(
          between
            ? `/api/account/sealed/${encodeURIComponent(view.sessionId)}/next`
            : "/api/matches",
          between
            ? readyId
              ? { readyId }
              : {}
            : view.pvp
              ? sealedPvpStartPayload(view, readyId!, displayName)
              : sealedSoloStartPayload(
                  view,
                  corpBot,
                  displayName,
                  traceRulesProfile,
                  {
                    playerClockMode,
                    playerClockMinutes,
                    playerClockGraceSeconds,
                    playerClockGraceReset,
                  },
                ),
          accountSession.csrfToken,
        );
      } catch {
        if (request.isCurrent()) onError("sealed_start_failed");
        return false;
      }
      if (!request.isCurrent()) return false;
      if ("awaitingPeer" in created) {
        onError("sealed_start_awaiting_peer");
        return false;
      }
      if (created.error) {
        onError(created.error.code);
        return false;
      }
      if (
        !created.matchId ||
        created.hostSide !== targetSide ||
        created.mode !==
          (view.pvp
            ? "human_vs_human"
            : targetSide === "runner"
              ? "human_runner_vs_corp_ai"
              : "human_corp_vs_runner_ai") ||
        !created.hostSessionToken
      ) {
        onError("sealed_start_failed");
        return false;
      }
      if (displayName.trim()) rememberDisplayName(displayName.trim());
      transitions.openHost(created, displayName);
      onMatchStartNotice(
        created.matchId,
        noticeT("matchCreated", {
          side: gameT(`side.${created.hostSide}`),
          deckInfo: "",
          traceInfo: "",
        }),
      );
      return true;
    } finally {
      request.finish();
    }
  };

  const rejoinAccountGame = async (
    entry: Pick<
      PublicMatchEntry | ApiAccountActiveMatch,
      "matchId" | "status"
    > &
      Partial<
        Pick<ApiAccountActiveMatch, "matchInterruption" | "matchVersion">
      >,
  ) => {
    const account = accountSession.account;
    if (
      !isAccountMatchStatus(entry.status) ||
      !account ||
      !accountSession.csrfToken
    )
      return;
    const request = requests.begin(
      { kind: "rejoin", matchId: entry.matchId },
      entryBinding,
    );
    if (!request) return;
    try {
      if (entry.matchInterruption && entry.matchVersion === undefined) {
        setNotice(noticeT("gameResumeFailed"));
        return;
      }
      const readyId = entry.matchInterruption
        ? getAccountResumeReadyId?.(entry.matchId)
        : undefined;
      if (entry.matchInterruption && !readyId) {
        setNotice(localizedUserError({ code: "match_resume_offline" }));
        return;
      }
      const rejoined = entry.matchInterruption
        ? await resumeAccountMatch({
            matchId: entry.matchId,
            csrfToken: accountSession.csrfToken,
            knownMatchVersion: entry.matchVersion!,
            readyId: readyId!,
          })
        : await rejoinAccountMatch({
            matchId: entry.matchId,
            csrfToken: accountSession.csrfToken,
          });
      if (!request.isCurrent()) return;
      if ("awaitingPeer" in rejoined) {
        setNotice(noticeT("resumeAwaitingPeer"));
        void host.refreshStorageQuote?.();
        return;
      }
      if (rejoined.error) {
        setNotice(localizedUserError(rejoined.error));
        if (entry.matchInterruption) void host.refreshStorageQuote?.();
        return;
      }
      const lobby =
        rejoined.matchStatus !== undefined &&
        isAccountMatchStatus(rejoined.matchStatus) &&
        rejoined.matchStatus !== "active";
      if (!rejoined.playerView && !lobby) {
        setNotice(noticeT("resumeNotActive"));
        return;
      }
      closeSocket();
      transitions.openJoined(rejoined, account.displayName);
      setEntryTab("play");
      setActiveMatchWorkspace("game");
      setNotice(lobby ? "" : noticeT("gameResumed"));
      void refreshOpenLanMatches(true);
    } catch (error) {
      if (!request.isCurrent()) return;
      if (entry.matchInterruption) void host.refreshStorageQuote?.();
      setNotice(
        error instanceof AccountClientError
          ? localizedUserError(error)
          : noticeT("gameResumeFailed"),
      );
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
        deckPayload = join.preselectedDecks
          ? {}
          : await deckPairPayload("participant_b", undefined);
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
            replaySharing: join.replayChoice.value,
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
      const view = transitions.openJoined(joined, displayName);
      if ("playerView" in view)
        setNotice(noticeT("joined", { side: gameT(`side.${joined.side}`) }));
    } finally {
      request.finish();
    }
  };

  return { createMatch, createSealedMatch, joinMatch, rejoinAccountGame };
}
