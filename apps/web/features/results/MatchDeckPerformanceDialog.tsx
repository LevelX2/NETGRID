"use client";

import { ChevronDown, RotateCw } from "lucide-react";
import { useEffect, useState } from "react";
import { useLocale, useTranslations } from "use-intl/react";
import type {
  DeckPerformanceProfile,
  DeckPerformanceValues,
  MatchDeckPerformanceResponse,
  Side,
} from "@netgrid/shared";

import {
  DeckPerformanceFrame,
  deckPerformanceMeasures,
} from "../decks/DeckPerformance";
import {
  formatPerformanceDifference,
  formatPerformanceReading,
  performanceScale,
  type Measure,
} from "./deck-performance-presentation";
import {
  fetchMatchDeckPerformance,
  type MatchDeckPerformanceSession,
} from "./match-deck-performance-client";

export function MatchDeckPerformanceDialog({
  session,
  observerMode,
  onDismiss,
}: {
  session: MatchDeckPerformanceSession;
  observerMode: boolean;
  onDismiss(): void;
}) {
  const t = useTranslations("Decks.performance");
  const [deckSide, setDeckSide] = useState(session.side);
  const label = (side: Side) =>
    observerMode
      ? t(side)
      : t(side === session.side ? "result.ownSide" : "result.opponentSide", {
          side: t(side),
        });
  return (
    <DeckPerformanceFrame
      side={deckSide}
      name={t("result.title")}
      subtitle={label(deckSide)}
      onDismiss={onDismiss}
      result
    >
      <div
        className="performanceSwitch resultPerformanceSides"
        role="group"
        aria-label={t("result.side")}
      >
        {(["runner", "corp"] as const).map((side) => (
          <button
            key={side}
            type="button"
            aria-pressed={deckSide === side}
            onClick={() => setDeckSide(side)}
          >
            {label(side)}
          </button>
        ))}
      </div>
      <MatchDeckPerformanceLoad
        key={deckSide}
        session={session}
        deckSide={deckSide}
      />
    </DeckPerformanceFrame>
  );
}

function MatchDeckPerformanceLoad({
  session: { matchId, side, sessionToken },
  deckSide,
}: {
  session: MatchDeckPerformanceSession;
  deckSide: Side;
}) {
  const t = useTranslations("Decks.performance");
  const [attempt, retry] = useState(0);
  const [data, setData] = useState<
    MatchDeckPerformanceResponse | "error" | null
  >(null);
  useEffect(() => {
    const abort = new AbortController();
    void fetchMatchDeckPerformance(
      { matchId, side, sessionToken },
      deckSide,
      abort.signal,
    )
      .then((response) => {
        if (!abort.signal.aborted) setData(response);
      })
      .catch(() => {
        if (!abort.signal.aborted) setData("error");
      });
    return () => abort.abort();
  }, [matchId, side, sessionToken, deckSide, attempt]);
  if (data === null)
    return (
      <div className="performanceNotice" role="status">
        {t("loading")}
      </div>
    );
  if (data === "error")
    return (
      <div className="performanceNotice" role="alert">
        {t("error")}
        <button
          className="button"
          type="button"
          onClick={() => {
            setData(null);
            retry((n) => n + 1);
          }}
        >
          <RotateCw size={15} aria-hidden="true" />
          {t("retry")}
        </button>
      </div>
    );
  return <MatchDeckPerformanceReadings data={data} />;
}

export function MatchDeckPerformanceReadings({
  data,
}: {
  data: MatchDeckPerformanceResponse;
}) {
  const t = useTranslations("Decks.performance");
  const [controller, setController] = useState(data.controller);
  const [compare, setCompare] = useState(false);
  const profile = data.profiles.find((row) => row.controller === controller);
  const current = data.measurement === "ready" ? data.current : null;
  return (
    <>
      <div className="performanceStrip resultPerformanceContext">
        <div>
          <strong>
            {t("result.playedBy", { controller: t(data.controller) })}
          </strong>
          <small aria-live="polite">
            {t("games", { count: profile?.games ?? 0 })} ·{" "}
            {t("opponents", { count: profile?.opponents ?? 0 })}
          </small>
        </div>
        <div
          className="performanceSwitch"
          role="group"
          aria-label={t("result.group")}
        >
          {(["human", "ai"] as const).map((type) => (
            <button
              key={type}
              type="button"
              aria-pressed={controller === type}
              onClick={() => setController(type)}
            >
              {t(type)}
            </button>
          ))}
        </div>
      </div>
      {!current && (
        <div className="resultPerformanceNotice" role="status">
          {t("result.missingMeasurement")}
        </div>
      )}
      {!profile && (
        <div className="resultPerformanceNotice" role="status">
          {t("result.noHistory")}{" "}
          {t(controller === "human" ? "noHuman" : "noAi")}
        </div>
      )}
      {profile && current && (
        <div className="resultPerformanceMode">
          <h3>{t(compare ? "result.comparison" : "result.average")}</h3>
          <button
            type="button"
            className="button"
            onClick={() => setCompare(!compare)}
          >
            {t(compare ? "result.average" : "result.comparison")}
          </button>
        </div>
      )}
      {(profile || current) && (
        <PerformanceBars
          key={controller}
          profile={profile}
          current={current}
          compare={compare || !profile}
        />
      )}
    </>
  );
}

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
                    {t("result.before")} <b>{reading(key, previous)}</b>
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
