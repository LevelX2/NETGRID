"use client";
import { useTranslations } from "use-intl/react";
import { useEffect, useRef, useState } from "react";
import type { ApiRecentResultEntry } from "@netgrid/shared";
import {
  fetchPublicMatches,
  fetchPersonalRecentGameResults,
  type PublicMatchEntry,
} from "../../lib/client-api";
import { shouldRefreshPublicGames } from "./public-games-model";
import { loadAccountActivePublicMatchIds } from "../account/account-client";

export function useMatchLists({
  accountId,
  matchId,
  hasActivePlayerView,
  entryTab,
  activeMatchWorkspace,
}: {
  accountId: string | undefined;
  matchId: string | undefined;
  hasActivePlayerView: boolean;
  entryTab: string;
  activeMatchWorkspace: string;
}) {
  const noticeT = useTranslations("Notices");
  const accountIdRef = useRef<string | null>(null);
  const [openLanMatches, setOpenLanMatches] = useState<PublicMatchEntry[]>([]);
  const [openLanLoading, setOpenLanLoading] = useState(false);
  const [openLanError, setOpenLanError] = useState("");
  const [openLanUpdatedAt, setOpenLanUpdatedAt] = useState<string | null>(null);
  const [accountRejoinableMatchIds, setAccountRejoinableMatchIds] = useState<
    string[]
  >([]);
  const [recentGameResults, setRecentGameResults] = useState<
    ApiRecentResultEntry[]
  >([]);
  const [recentGameResultsLoading, setRecentGameResultsLoading] =
    useState(false);
  const [recentGameResultsError, setRecentGameResultsError] = useState("");
  const [recentGameResultsUpdatedAt, setRecentGameResultsUpdatedAt] = useState<
    string | null
  >(null);
  const refreshAccountRejoinablePublicMatchIds = async () => {
    if (!accountId) {
      setAccountRejoinableMatchIds([]);
      return;
    }
    try {
      const response = await loadAccountActivePublicMatchIds();
      if (accountIdRef.current !== accountId) return;
      setAccountRejoinableMatchIds(response.matchIds);
    } catch {
      if (accountIdRef.current === accountId) setAccountRejoinableMatchIds([]);
    }
  };
  const refreshOpenLanMatches = async (silent = false) => {
    if (!silent) setOpenLanLoading(true);
    setOpenLanError("");
    try {
      const response = await fetchPublicMatches();
      if (response.error) {
        setOpenLanMatches([]);
        setOpenLanError(noticeT("publicGamesLoadFailed"));
        setOpenLanUpdatedAt(new Date().toISOString());
        return;
      }
      setOpenLanMatches(response.matches ?? []);
      setOpenLanUpdatedAt(new Date().toISOString());
      void refreshAccountRejoinablePublicMatchIds();
    } catch {
      setOpenLanMatches([]);
      setOpenLanError(noticeT("publicGamesLoadFailed"));
      setOpenLanUpdatedAt(new Date().toISOString());
    } finally {
      if (!silent) setOpenLanLoading(false);
    }
  };
  const refreshRecentGameResults = async () => {
    if (!accountId) {
      setRecentGameResults([]);
      setRecentGameResultsError("");
      setRecentGameResultsUpdatedAt(null);
      return;
    }
    setRecentGameResultsLoading(true);
    setRecentGameResultsError("");
    try {
      const response = await fetchPersonalRecentGameResults();
      if (response.error) {
        setRecentGameResults([]);
        setRecentGameResultsError(noticeT("recentGamesLoadFailed"));
        setRecentGameResultsUpdatedAt(new Date().toISOString());
        return;
      }
      setRecentGameResults(response.results ?? []);
      setRecentGameResultsUpdatedAt(new Date().toISOString());
    } catch {
      setRecentGameResults([]);
      setRecentGameResultsError(noticeT("recentGamesLoadFailed"));
      setRecentGameResultsUpdatedAt(new Date().toISOString());
    } finally {
      setRecentGameResultsLoading(false);
    }
  };
  useEffect(() => {
    accountIdRef.current = accountId ?? null;
    if (!accountIdRef.current) setAccountRejoinableMatchIds([]);
  }, [accountId]);
  useEffect(() => {
    const visible = shouldRefreshPublicGames({
      hasActivePlayerView,
      entryTab,
      activeMatchWorkspace,
    });
    if (!visible) return;
    void refreshOpenLanMatches();
    const timer = window.setInterval(() => {
      void refreshOpenLanMatches(true);
    }, 7000);
    return () => {
      window.clearInterval(timer);
    };
  }, [activeMatchWorkspace, hasActivePlayerView, entryTab, matchId, accountId]);
  useEffect(() => {
    if (entryTab !== "recent" || matchId || !accountId) return;
    void refreshRecentGameResults();
  }, [entryTab, matchId, accountId]);
  useEffect(() => {
    if (activeMatchWorkspace !== "recent" || !matchId || !accountId) return;
    void refreshRecentGameResults();
  }, [activeMatchWorkspace, matchId, accountId]);
  return {
    openLanMatches,
    refreshOpenLanMatches,
    openLanLoading,
    openLanError,
    openLanUpdatedAt,
    accountRejoinableMatchIds,
    recentGameResults,
    recentGameResultsLoading,
    recentGameResultsError,
    recentGameResultsUpdatedAt,
    refreshRecentGameResults,
  };
}
