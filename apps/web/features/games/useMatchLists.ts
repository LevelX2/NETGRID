"use client";
import { useTranslations } from "use-intl/react";
import { useEffect, useRef, useState } from "react";
import type {
  ApiAccountActiveMatch,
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
import { loadAccountActiveMatches } from "../account/account-client";
import { usePersistentPreference } from "../settings/usePersistentPreference";

const defaultSettings: PublicGamesSettings = {
  kind: "human_vs_human",
  filter: "all",
  viewMode: "detailed",
};

export function useMatchLists({
  disconnected,
  accountId,
  sessionId,
  matchId,
  hasActivePlayerView,
  entryTab,
  activeMatchWorkspace,
}: {
  disconnected: boolean;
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
    error?: string;
  }>();
  const accountActiveMatches =
    owned?.accountId === accountId ? (owned?.matches ?? []) : [];
  const activeGamesError =
    owned?.accountId === accountId ? owned?.error : undefined;
  const requestId = useRef(0);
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
    const id = ++requestId.current;
    if (!silent) setOpenLanLoading(true);
    setOpenLanError("");
    try {
      const [publicList, personal] = await Promise.allSettled([
        fetchPublicMatches(),
        accountId ? loadAccountActiveMatches() : undefined,
      ]);
      if (id !== requestId.current) return;
      if (accountId) {
        setOwned(
          personal.status === "fulfilled" && personal.value
            ? { accountId, matches: personal.value.matches }
            : {
                accountId,
                matches: [],
                error: noticeT("recentGamesLoadFailed"),
              },
        );
      }
      if (publicList.status === "rejected") throw publicList.reason;
      const response = publicList.value;
      setServerUnavailable(false);
      if (response.error) {
        setOpenLanMatches([]);
        setOpenLanError(noticeT("publicGamesLoadFailed"));
        setOpenLanUpdatedAt(new Date().toISOString());
        return;
      }
      setOpenLanMatches(response.matches ?? []);
      setOpenLanUpdatedAt(new Date().toISOString());
    } catch (error) {
      if (id !== requestId.current) return;
      setServerUnavailable(error instanceof ServerConnectionError);
      setOpenLanMatches([]);
      setOpenLanError(noticeT("publicGamesLoadFailed"));
      setOpenLanUpdatedAt(new Date().toISOString());
    } finally {
      if (id === requestId.current) setOpenLanLoading(false);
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
    requestId.current++;
  }, [accountId]);
  useEffect(() => {
    const visible = shouldRefreshPublicGames({
      hasActivePlayerView,
      entryTab,
      activeMatchWorkspace,
    });
    const tab = hasActivePlayerView ? activeMatchWorkspace : entryTab;
    const checkConnection = disconnected || serverUnavailable;
    if (
      !visible &&
      !checkConnection &&
      !(
        accountId &&
        (tab === "recent" || (!hasActivePlayerView && tab === "play"))
      )
    )
      return;
    void refreshOpenLanMatches();
    if (!visible && !checkConnection && tab === "play") {
      const refresh = () => void refreshOpenLanMatches(true);
      window.addEventListener("focus", refresh);
      return () => window.removeEventListener("focus", refresh);
    }
    const timer = window.setInterval(() => {
      void refreshOpenLanMatches(true);
    }, 7000);
    return () => {
      window.clearInterval(timer);
    };
  }, [
    activeMatchWorkspace,
    hasActivePlayerView,
    entryTab,
    matchId,
    accountId,
    disconnected,
    serverUnavailable,
  ]);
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
    openLanMatches,
    refreshOpenLanMatches,
    openLanLoading,
    openLanError,
    openLanUpdatedAt,
    serverUnavailable,
    activeGamesError,
    accountActiveMatches,
    recentGameResults,
    recentGameResultsLoading,
    recentGameResultsError,
    recentGameResultsUpdatedAt,
    refreshRecentGameResults,
  };
}
