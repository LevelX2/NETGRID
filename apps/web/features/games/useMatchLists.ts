"use client";
import { useTranslations } from "use-intl/react";
import { useEffect, useRef, useState } from "react";
import type {
  ApiAccountActiveMatch,
  ApiAccountActiveMatches,
  ApiRecentResultEntry,
} from "@netgrid/shared";
import {
  fetchPublicMatches,
  ServerConnectionError,
  fetchPersonalRecentGameResults,
  type PublicMatchEntry,
} from "../../lib/client-api";
import {
  parsePublicGamesSettings,
  shouldRefreshPublicGames,
  type PublicGamesSettings,
} from "./public-games-model";
import { loadVersionedAccountActiveMatches } from "../account/account-client";
import { usePersistentPreference } from "../settings/usePersistentPreference";

const defaultSettings: PublicGamesSettings = {
  kind: "human_vs_human",
  filter: "all",
  viewMode: "detailed",
};

export function useMatchLists({
  disconnected,
  accessBlocked = false,
  accountId,
  sessionId,
  matchId,
  hasActivePlayerView,
  entryTab,
  activeMatchWorkspace,
}: {
  disconnected: boolean;
  accessBlocked?: boolean;
  accountId: string | undefined;
  sessionId: string | undefined;
  matchId: string | undefined;
  hasActivePlayerView: boolean;
  entryTab: string;
  activeMatchWorkspace: string;
}) {
  const noticeT = useTranslations("Notices");
  const selection = usePersistentPreference(
    {
      key: `netgrid.publicGames.v1.${sessionId ?? "guest"}`,
      defaultValue: defaultSettings,
      parse: parsePublicGamesSettings,
      serialize: JSON.stringify,
    },
    "sessionStorage",
  );
  const resultsRequest = useRef(0);
  const [openLanMatches, setOpenLanMatches] = useState<PublicMatchEntry[]>([]);
  const [openLanLoading, setOpenLanLoading] = useState(false);
  const [serverUnavailable, setServerUnavailable] = useState(false);
  const [openLanError, setOpenLanError] = useState("");
  const [openLanUpdatedAt, setOpenLanUpdatedAt] = useState<string | null>(null);
  const [owned, setOwned] = useState<{
    accountId: string;
    matches: ApiAccountActiveMatch[];
    capacity?: ApiAccountActiveMatches["capacity"];
    error?: string;
  }>();
  const accountActiveMatches =
    owned?.accountId === accountId ? (owned?.matches ?? []) : [];
  const activeGamesError =
    owned?.accountId === accountId ? owned?.error : undefined;
  const requestId = useRef(0);
  const ownRequestId = useRef(0);
  const publicVersion = useRef<string>(undefined);
  const ownVersion = useRef<string>(undefined);
  const [recentGameResults, setRecentGameResults] = useState<
    ApiRecentResultEntry[]
  >([]);
  const [recentGameResultsLoading, setRecentGameResultsLoading] =
    useState(false);
  const [recentGameResultsError, setRecentGameResultsError] = useState("");
  const [recentGameResultsUpdatedAt, setRecentGameResultsUpdatedAt] = useState<
    string | null
  >(null);
  const refreshOpenLanMatches = async (silent = false) => {
    if (accessBlocked) return;
    const id = ++requestId.current;
    if (!silent) setOpenLanLoading(true);
    setOpenLanError("");
    try {
      const response = await fetchPublicMatches(publicVersion.current);
      if (id !== requestId.current) return;
      setServerUnavailable(false);
      if (response.error) {
        publicVersion.current = undefined;
        setOpenLanMatches([]);
        setOpenLanError(noticeT("publicGamesLoadFailed"));
        setOpenLanUpdatedAt(new Date().toISOString());
        return;
      }
      if (!response.unchanged) {
        publicVersion.current = response.version;
        setOpenLanMatches(response.matches ?? []);
      }
      setOpenLanUpdatedAt(new Date().toISOString());
    } catch (error) {
      if (id !== requestId.current) return;
      publicVersion.current = undefined;
      setServerUnavailable(error instanceof ServerConnectionError);
      setOpenLanMatches([]);
      setOpenLanError(noticeT("publicGamesLoadFailed"));
      setOpenLanUpdatedAt(new Date().toISOString());
    } finally {
      if (id === requestId.current) setOpenLanLoading(false);
    }
  };
  const refreshOwnActiveMatches = async (forceFull = false) => {
    if (!accountId || accessBlocked) return;
    const id = ++ownRequestId.current;
    try {
      const result = await loadVersionedAccountActiveMatches(
        forceFull ? undefined : ownVersion.current,
      );
      if (id !== ownRequestId.current) return;
      if (!result.unchanged) {
        ownVersion.current = result.version;
        setOwned({
          accountId,
          matches: result.matches ?? [],
          ...(result.capacity ? { capacity: result.capacity } : {}),
        });
        return result.capacity;
      }
      return owned?.accountId === accountId ? owned.capacity : undefined;
    } catch {
      if (id !== ownRequestId.current) return;
      ownVersion.current = undefined;
      setOwned({
        accountId,
        matches: [],
        error: noticeT("recentGamesLoadFailed"),
      });
    }
  };

  const refreshRecentGameResults = async () => {
    if (!accountId) {
      setRecentGameResults([]);
      setRecentGameResultsError("");
      setRecentGameResultsUpdatedAt(null);
      return;
    }
    const id = ++resultsRequest.current;
    setRecentGameResultsLoading(true);
    setRecentGameResultsError("");
    try {
      const response = await fetchPersonalRecentGameResults();
      if (id !== resultsRequest.current) return;
      if (response.error) {
        setRecentGameResults([]);
        setRecentGameResultsError(noticeT("recentGamesLoadFailed"));
        setRecentGameResultsUpdatedAt(new Date().toISOString());
        return;
      }
      setRecentGameResults(response.results ?? []);
      setRecentGameResultsUpdatedAt(new Date().toISOString());
    } catch {
      if (id !== resultsRequest.current) return;
      setRecentGameResults([]);
      setRecentGameResultsError(noticeT("recentGamesLoadFailed"));
      setRecentGameResultsUpdatedAt(new Date().toISOString());
    } finally {
      if (id === resultsRequest.current) setRecentGameResultsLoading(false);
    }
  };
  useEffect(() => {
    resultsRequest.current++;
    setRecentGameResults([]);
    setRecentGameResultsError("");
    setRecentGameResultsUpdatedAt(null);
    setServerUnavailable(false);
    setOwned(undefined);
    setOpenLanMatches([]);
    publicVersion.current = undefined;
    ownVersion.current = undefined;
    requestId.current++;
    ownRequestId.current++;
  }, [accountId, sessionId, accessBlocked]);
  const publicVisible = shouldRefreshPublicGames({
    hasActivePlayerView,
    entryTab,
    activeMatchWorkspace,
  });
  const tab = hasActivePlayerView ? activeMatchWorkspace : entryTab;
  const ownVisible =
    publicVisible ||
    tab === "recent" ||
    (!hasActivePlayerView && tab === "play");
  useEffect(() => {
    if (
      accessBlocked ||
      (!publicVisible && !disconnected && !serverUnavailable)
    )
      return;
    const refresh = (silent: boolean) => {
      if (document.visibilityState === "visible")
        void refreshOpenLanMatches(silent);
    };
    const sync = () => refresh(true);
    refresh(false);
    const timer = window.setInterval(sync, 15_000);
    window.addEventListener("online", sync);
    document.addEventListener("visibilitychange", sync);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("online", sync);
      document.removeEventListener("visibilitychange", sync);
      requestId.current++;
    };
  }, [
    publicVisible,
    matchId,
    accountId,
    sessionId,
    accessBlocked,
    disconnected,
    serverUnavailable,
  ]);
  useEffect(() => {
    if (!accountId || accessBlocked || !ownVisible) return;
    const sync = () => {
      if (document.visibilityState === "visible")
        void refreshOwnActiveMatches();
    };
    sync();
    const timer = window.setInterval(sync, 30_000);
    window.addEventListener("online", sync);
    document.addEventListener("visibilitychange", sync);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("online", sync);
      document.removeEventListener("visibilitychange", sync);
      ownRequestId.current++;
    };
  }, [ownVisible, matchId, accountId, sessionId, accessBlocked]);
  useEffect(() => {
    if (entryTab !== "recent" || hasActivePlayerView || !accountId) return;
    void refreshRecentGameResults();
  }, [entryTab, hasActivePlayerView, matchId, accountId]);
  useEffect(() => {
    if (
      activeMatchWorkspace !== "recent" ||
      !hasActivePlayerView ||
      !matchId ||
      !accountId
    )
      return;
    void refreshRecentGameResults();
  }, [activeMatchWorkspace, hasActivePlayerView, matchId, accountId]);
  return {
    publicGamesSettings: selection.value,
    setPublicGamesSettings: selection.setValue,
    publicGamesStorageIssues: selection.storageIssues,
    openLanMatches: accessBlocked ? [] : openLanMatches,
    refreshOpenLanMatches,
    refreshOwnActiveMatches,
    openLanLoading,
    openLanError,
    openLanUpdatedAt,
    serverUnavailable,
    activeGamesError,
    accountActiveMatches: accessBlocked ? [] : accountActiveMatches,
    accountMatchCapacity:
      !accessBlocked && owned?.accountId === accountId
        ? owned?.capacity
        : undefined,
    recentGameResults,
    recentGameResultsLoading,
    recentGameResultsError,
    recentGameResultsUpdatedAt,
    refreshRecentGameResults,
  };
}
