"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { useTranslations } from "use-intl/react";
import type {
  ApiAccountStatistics,
  ApiPersonalRecentResults,
} from "@netgrid/shared";
import { fetchPersonalRecentGameResults } from "../../lib/client-api";
import {
  AccountStatisticsPanel,
  GameFilters,
} from "../account/AccountStatisticsPanel";
import {
  statisticsParams,
  type AccountStatisticsFilters,
} from "../account/account-statistics-client";
import { RecentGamesPanel } from "./RecentGamesPanel";

type Props = {
  accountId: string | undefined;
  activeGames: ReactNode;
  onRefresh(): void;
};

export function PersonalGamesPanel(props: Props) {
  return props.accountId ? (
    <AccountGames
      key={props.accountId}
      {...props}
      accountId={props.accountId}
    />
  ) : (
    <RecentGamesPanel
      accountMode={false}
      loading={false}
      results={[]}
      updatedAt={null}
      error=""
      onRefresh={props.onRefresh}
    />
  );
}

function AccountGames({
  accountId,
  activeGames,
  onRefresh,
}: Props & { accountId: string }) {
  const t = useTranslations("Account.statistics");
  const notices = useTranslations("Notices");
  const [filters, setFilters] = useState<AccountStatisticsFilters>({
    period: "all",
  });
  const [cursors, setCursors] = useState<string[]>([]);
  const [page, setPage] = useState<ApiPersonalRecentResults>();
  const [statistics, setStatistics] = useState<ApiAccountStatistics>();
  const [requestKind, setRequestKind] = useState<"refresh" | "filter" | "page">(
    "refresh",
  );
  const [failed, setFailed] = useState(false);
  const start = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const controller = new AbortController();
    const params = statisticsParams(filters);
    const cursor = cursors.at(-1);
    if (cursor) params.set("cursor", cursor);
    if (requestKind === "page") params.set("pageOnly", "1");
    const load = () =>
      void fetchPersonalRecentGameResults(params, controller.signal)
        .then((response) => {
          if (controller.signal.aborted) return;
          if (response.error) setFailed(true);
          else {
            if (response.statistics) setStatistics(response.statistics);
            setPage(response);
          }
        })
        .catch(() => {
          if (!controller.signal.aborted) setFailed(true);
        });
    // Coalesce rapid select changes before they reach the server.
    const timer =
      requestKind === "filter" ? window.setTimeout(load, 150) : undefined;
    if (timer === undefined) load();
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [filters, cursors, requestKind]);

  function navigate(next: string[], kind: typeof requestKind) {
    setRequestKind(kind);
    if (kind !== "page") setStatistics(undefined);
    setFailed(false);
    setPage(undefined);
    setCursors(next);
  }
  function changePage(next: string[]) {
    navigate(next, "page");
    start.current?.scrollIntoView({ block: "start" });
  }

  const next = page?.history.nextCursor;
  return (
    <RecentGamesPanel
      activeGames={activeGames}
      accountMode
      results={page?.results ?? []}
      history={page?.history.entries}
      loading={!page && !failed}
      error={failed ? notices("recentGameResultsLoadFailed") : ""}
      updatedAt={page?.generatedAt ?? null}
      onRefresh={() => {
        navigate([], "refresh");
        onRefresh();
      }}
      controls={
        <>
          <div ref={start} className="personalGamesFilters">
            <GameFilters
              filters={filters}
              onChange={(value) => {
                setFilters(value);
                navigate([], "filter");
              }}
            />
          </div>
          {statistics && (
            <AccountStatisticsPanel
              accountId={accountId}
              statistics={statistics}
            />
          )}
        </>
      }
      pagination={
        (next || cursors.length > 0) && (
          <nav className="personalGamesPages" aria-label={t("history")}>
            <button
              type="button"
              className="button"
              disabled={!cursors.length}
              onClick={() => changePage(cursors.slice(0, -1))}
            >
              {t("previous")}
            </button>
            <span aria-live="polite">
              {t("page", { number: cursors.length + 1 })}
            </span>
            <button
              type="button"
              className="button"
              disabled={!next}
              onClick={() => next && changePage([...cursors, next])}
            >
              {t("next")}
            </button>
          </nav>
        )
      }
    />
  );
}
