"use client";

import { useLocale, useTranslations } from "use-intl/react";
import type {
  ApiAccountStatistics,
  ApiAccountStatisticsBucket,
  ApiAccountStatisticsPeriod,
} from "@netgrid/shared";
import { formatAppDateTime } from "../../i18n/format";
import type { AppLocale } from "../../i18n/locale";
import type { AccountStatisticsFilters } from "./account-statistics-client";
import { PreferenceStorageNotice } from "../settings/PreferenceStorageNotice";
import { usePersistentPreference } from "../settings/usePersistentPreference";

export function GameFilters({
  filters,
  onChange,
}: {
  filters: AccountStatisticsFilters;
  onChange(next: AccountStatisticsFilters): void;
}) {
  const t = useTranslations("Account.statistics");
  function update(
    key: Exclude<keyof AccountStatisticsFilters, "period">,
    value: string,
  ) {
    onChange({ ...filters, [key]: value === "all" ? undefined : value });
  }
  return (
    <div
      role="group"
      className="accountStatisticsFilters"
      aria-label={t("filterAriaLabel")}
    >
      <label>
        {t("period")}
        <select
          value={filters.period}
          onChange={(event) =>
            onChange({
              ...filters,
              period: event.target.value as ApiAccountStatisticsPeriod,
            })
          }
        >
          <option value="all">{t("allTime")}</option>
          <option value="30d">{t("last30Days")}</option>
          <option value="90d">{t("last90Days")}</option>
        </select>
      </label>
      <label>
        {t("side")}
        <select
          value={filters.side ?? "all"}
          onChange={(event) => update("side", event.target.value)}
        >
          <option value="all">{t("bothSides")}</option>
          <option value="runner">Runner</option>
          <option value="corp">{t("corp")}</option>
        </select>
      </label>
      <label>
        {t("opponent")}
        <select
          value={filters.opponentKind ?? "all"}
          onChange={(event) => update("opponentKind", event.target.value)}
        >
          <option value="all">{t("allOpponents")}</option>
          <option value="account">{t("opponentKind.account")}</option>
          <option value="guest">{t("guest")}</option>
          <option value="ai">{t("ai")}</option>
        </select>
      </label>
      <label>
        {t("mode")}
        <select
          value={filters.matchMode ?? "all"}
          onChange={(event) => update("matchMode", event.target.value)}
        >
          <option value="all">{t("allModes")}</option>
          <option value="human_vs_human">{t("humanVsHuman")}</option>
          <option value="human_runner_vs_corp_ai">{t("runnerVsCorpAi")}</option>
          <option value="human_corp_vs_runner_ai">{t("corpVsRunnerAi")}</option>
        </select>
      </label>
      <label>
        {t("result")}
        <select
          value={filters.outcome ?? "all"}
          onChange={(event) => update("outcome", event.target.value)}
        >
          <option value="all">{t("allResults")}</option>
          {(["win", "loss", "draw", "abandoned"] as const).map((value) => (
            <option key={value} value={value}>
              {t(`outcome.${value}`)}
            </option>
          ))}
        </select>
      </label>
    </div>
  );
}

export function AccountStatisticsPanel({
  accountId,
  statistics,
}: {
  accountId: string;
  statistics: ApiAccountStatistics;
}) {
  const locale = useLocale();
  const t = useTranslations("Account.statistics");
  const { totals, filters } = statistics;
  const winRate = totals.gamesPlayed
    ? Math.round((totals.wins / totals.gamesPlayed) * 100)
    : undefined;
  const expanded = usePersistentPreference({
    key: "netgrid.myGames.statistics.v1." + accountId,
    defaultValue: false,
    parse: (raw) => raw === "true",
    serialize: JSON.stringify,
  });
  return (
    <details
      className="personalStatistics"
      open={expanded.value}
      onToggle={(event) => {
        if (event.currentTarget.open !== expanded.value)
          expanded.setValue(event.currentTarget.open);
      }}
    >
      <summary>
        <strong>{t("title")}</strong>
        <span>
          {t("ratedGames", { count: totals.gamesPlayed })}
          {winRate !== undefined && ` · ${t("winRate")} ${winRate} %`}
        </span>
      </summary>
      <PreferenceStorageNotice issues={expanded.storageIssues} />
      <section className="accountStatisticsPanel" aria-label={t("title")}>
        <div className="accountStatisticsHeader">
          <small>
            {t("recordedSince", {
              date: formatDate(statistics.statisticsSince, locale),
            })}
          </small>
          {totals.selfPlay > 0 && (
            <span className="accountStatisticsSelfPlay">
              {t("selfPlayExcluded", { count: totals.selfPlay })}
            </span>
          )}
        </div>
        <div className="accountStatisticsKpis">
          <StatCard label={t("games")} value={totals.gamesPlayed} />
          <StatCard label={t("wins")} value={totals.wins} tone="positive" />
          <StatCard label={t("losses")} value={totals.losses} tone="negative" />
          <StatCard label={t("draws")} value={totals.draws} />
          <StatCard
            label={t("winRate")}
            value={winRate === undefined ? "–" : `${winRate} %`}
            hint={t("ratedGames", { count: totals.gamesPlayed })}
          />
          <StatCard label={t("abandoned")} value={totals.abandoned} />
        </div>

        <div className="accountStatisticsBreakdowns">
          <Breakdown title={t("asRunner")} bucket={statistics.bySide.runner} />
          <Breakdown title={t("asCorp")} bucket={statistics.bySide.corp} />
          <div className="accountStatisticsBreakdown">
            <h4>{t("series")}</h4>
            <strong>{statistics.series.seriesPlayed}</strong>
            <span>
              {t("seriesRecord", {
                won: statistics.series.seriesWon,
                lost: statistics.series.seriesLost,
                drawn: statistics.series.seriesDrawn,
              })}
            </span>
            {filters.side || filters.matchMode || filters.outcome ? (
              <small>{t("seriesFilterHelp")}</small>
            ) : null}
          </div>
        </div>

        <div className="accountStatisticsSection">
          <h4>{t("byOpponent")}</h4>
          <div className="accountStatisticsBreakdowns">
            <Breakdown
              title={t("againstAccount")}
              bucket={statistics.byOpponentKind.account}
            />
            <Breakdown
              title={t("againstGuest")}
              bucket={statistics.byOpponentKind.guest}
            />
            <Breakdown
              title={t("againstAi")}
              bucket={statistics.byOpponentKind.ai}
            />
          </div>
        </div>
      </section>
    </details>
  );
}

function StatCard({
  label,
  value,
  hint,
  tone,
}: {
  label: string;
  value: number | string;
  hint?: string;
  tone?: "positive" | "negative";
}) {
  return (
    <div className={`accountStatisticsKpi${tone ? ` ${tone}` : ""}`}>
      <span>{label}</span>
      <strong>{value}</strong>
      {hint ? <small>{hint}</small> : null}
    </div>
  );
}

function Breakdown({
  title,
  bucket,
}: {
  title: string;
  bucket: ApiAccountStatisticsBucket;
}) {
  const t = useTranslations("Account.statistics");
  return (
    <div className="accountStatisticsBreakdown">
      <h4>{title}</h4>
      <strong>{bucket.gamesPlayed}</strong>
      <span>
        {t("record", {
          wins: bucket.wins,
          losses: bucket.losses,
          draws: bucket.draws,
        })}
      </span>
      <small>
        {t("agendaPoints", {
          for: bucket.agendaPointsFor,
          against: bucket.agendaPointsAgainst,
        })}
      </small>
    </div>
  );
}

function formatDate(value: string, locale: AppLocale): string {
  return formatAppDateTime(value, locale, { dateStyle: "medium" });
}
