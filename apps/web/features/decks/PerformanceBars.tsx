"use client";

import {
  Activity,
  ChevronDown,
  ChevronsRight,
  Coins,
  Target,
  Timer,
} from "lucide-react";
import { useLocale, useTranslations } from "use-intl/react";
import type {
  DeckPerformanceProfile,
  DeckPerformanceValues,
} from "@netgrid/shared";
import {
  formatPerformanceDifference,
  formatPerformanceReading,
  performanceScale,
  type Measure,
} from "../results/deck-performance-presentation";

const deckPerformanceMeasures = [
  ["economy", Coins],
  ["throughput", ChevronsRight],
  ["tempo", Timer],
  ["flow", Activity],
  ["effectiveness", Target],
] as const;

export function PerformanceBars({
  profile,
  current,
  compare,
}: {
  profile: DeckPerformanceProfile | undefined;
  current: DeckPerformanceValues | null;
  compare: boolean;
}) {
  const t = useTranslations("Decks.performance");
  const locale = useLocale();
  const reading = (key: Measure, value: number) => {
    const number = formatPerformanceReading(locale, key, value);
    return key === "tempo"
      ? t("turn", { value: number })
      : key === "flow"
        ? t("result.percent", { value: number })
        : number;
  };
  return (
    <>
      <div className="performanceReadings resultBars">
        <div className="resultBarLegend">
          {profile && (
            <span>
              <i className="resultBarHistory" />
              {t("result.average")}
            </span>
          )}
          {compare && current && (
            <span>
              <i className="resultBarGame" />
              {t("result.thisGame")}
            </span>
          )}
        </div>
        {deckPerformanceMeasures.map(([key, Icon]) => {
          const previous = profile?.[key] ?? null;
          const played = current?.[key] ?? null;
          const scale = performanceScale(key, previous, played);
          const missing =
            key === "economy"
              ? profile?.missingEconomy
              : key === "flow"
                ? profile?.missingFlow
                : 0;
          const note =
            profile && missing
              ? t("coverage", {
                  valid: profile.games - missing,
                  total: profile.games,
                })
              : key === "tempo" && profile?.neverStarted
                ? t("never", { count: profile.neverStarted })
                : null;
          const delta = formatPerformanceDifference(
            locale,
            key,
            previous,
            played,
          );
          const difference =
            delta.kind === "number"
              ? key === "flow"
                ? t("result.percentagePoints", { value: delta.value })
                : delta.value
              : delta.kind === "earlier" || delta.kind === "later"
                ? t(`result.${delta.kind}`, {
                    count: delta.count,
                    value: delta.value,
                  })
                : delta.kind === "equal"
                  ? t("result.equal")
                  : t("result.noComparableValue");

          function bar(history: boolean, value: number | null) {
            const label = t(history ? "result.average" : "result.thisGame");
            if (value === null) {
              const reason = history
                ? key === "tempo"
                  ? "noMedian"
                  : "noComparableValue"
                : (
                    {
                      tempo: "noStart",
                      economy: "noEconomy",
                      flow: "noCompleteTurns",
                      effectiveness: "noEffectiveness",
                      throughput: "noOwnTurns",
                    } as const
                  )[key];
              return (
                <small className="resultBarMissing">
                  {label} · {t(`result.${reason}`)}
                </small>
              );
            }
            return (
              <span
                className="resultBarTrack"
                role="img"
                aria-label={label + " · " + reading(key, value)}
              >
                <span
                  className={history ? "resultBarHistory" : "resultBarGame"}
                  style={scale.position(value)}
                  data-negative={value < 0 || undefined}
                />
                {(scale.zero > 0 || value === 0) && (
                  <i
                    className="resultBarZero"
                    style={{ left: scale.zero + "%" }}
                  />
                )}
              </span>
            );
          }

          return (
            <details className="resultBarRow" key={key}>
              <summary>
                <Icon size={17} aria-hidden="true" />
                <b>{t(`${key}.name`)}</b>
                {(note || key === "tempo") && (
                  <small>
                    {note}
                    {note && key === "tempo" && " · "}
                    {key === "tempo" && t("result.shorterEarlier")}
                  </small>
                )}
                <ChevronDown size={15} aria-hidden="true" />
                <span className="resultBarPair">
                  {profile && bar(true, previous)}
                  {compare && current && bar(false, played)}
                </span>
              </summary>
              <div className="resultBarDetail">
                {previous !== null && (
                  <span>
                    {t(compare ? "result.before" : "result.average")}{" "}
                    <b>{reading(key, previous)}</b>
                  </span>
                )}
                {compare && played !== null && (
                  <span>
                    {t("result.thisGame")} <b>{reading(key, played)}</b>
                  </span>
                )}
                {compare && profile && current && (
                  <span>
                    {t("result.delta")} <b>{difference}</b>
                  </span>
                )}
                <small>
                  {key === "tempo" ? t("result.tempoUnit") : t(`${key}.unit`)} ·{" "}
                  {t(`${key}.help`)}
                </small>
              </div>
            </details>
          );
        })}
      </div>
      {profile && profile.games < 5 && (
        <small className="performanceSampleHint">{t("smallSample")}</small>
      )}
    </>
  );
}
