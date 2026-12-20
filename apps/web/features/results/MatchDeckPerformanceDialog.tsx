"use client";

import { RotateCw } from "lucide-react";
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
  DeckPerformanceProfileReadings,
  deckPerformanceMeasures,
} from "../decks/DeckPerformance";
import {
  formatPerformanceDifference,
  formatPerformanceReading,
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
      {profile && (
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
      {profile && !compare ? (
        <DeckPerformanceProfileReadings
          key={controller}
          profile={profile}
          explainMissing
        />
      ) : profile || current ? (
        <ComparisonTable profile={profile} current={current} />
      ) : null}
    </>
  );
}

function ComparisonTable({
  profile,
  current,
}: {
  profile: DeckPerformanceProfile | undefined;
  current: DeckPerformanceValues | null;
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
      <table className="resultPerformanceTable">
        <caption className="srOnly">
          {t(profile ? "result.comparison" : "result.thisGame")}
        </caption>
        <thead>
          <tr>
            <th scope="col">{t("result.measure")}</th>
            {profile && <th scope="col">{t("result.before")}</th>}
            <th scope="col">{t("result.thisGame")}</th>
            {profile && <th scope="col">{t("result.delta")}</th>}
          </tr>
        </thead>
        <tbody>
          {deckPerformanceMeasures.map(([key, Icon]) => {
            const previous = profile?.[key] ?? null;
            const played = current?.[key] ?? null;
            const delta = formatPerformanceDifference(
              locale,
              key,
              previous,
              played,
            );
            const missing =
              key === "economy"
                ? profile?.missingEconomy
                : key === "flow"
                  ? profile?.missingFlow
                  : 0;
            return (
              <tr key={key}>
                <th scope="row">
                  <Icon aria-hidden="true" size={16} />
                  <b>{t(`${key}.name`)}</b>
                  <small>
                    {key === "tempo" ? t("result.tempoUnit") : t(`${key}.unit`)}
                  </small>
                </th>
                {profile && (
                  <td>
                    {previous === null ? (
                      <MissingReading
                        reason={
                          key === "tempo"
                            ? t("result.noMedian")
                            : t("result.noComparableValue")
                        }
                      />
                    ) : (
                      reading(key, previous)
                    )}
                    {missing ? (
                      <small>
                        {t("coverage", {
                          valid: profile.games - missing,
                          total: profile.games,
                        })}
                      </small>
                    ) : key === "tempo" && profile.neverStarted ? (
                      <small>
                        {t("never", { count: profile.neverStarted })}
                      </small>
                    ) : null}
                  </td>
                )}
                <td>
                  {played === null ? (
                    <MissingReading
                      reason={
                        !current
                          ? t("result.missingMeasurementShort")
                          : t(
                              key === "tempo"
                                ? "result.noStart"
                                : key === "economy"
                                  ? "result.noEconomy"
                                  : key === "flow"
                                    ? "result.noCompleteTurns"
                                    : key === "effectiveness"
                                      ? "result.noEffectiveness"
                                      : "result.noOwnTurns",
                            )
                      }
                    />
                  ) : (
                    reading(key, played)
                  )}
                </td>
                {profile && (
                  <td>
                    {delta.kind === "unavailable" ? (
                      <MissingReading reason={t("result.noComparableValue")} />
                    ) : delta.kind === "equal" ? (
                      t("result.equal")
                    ) : delta.kind === "earlier" || delta.kind === "later" ? (
                      t(`result.${delta.kind}`, {
                        count: delta.count,
                        value: delta.value,
                      })
                    ) : delta.kind === "number" ? (
                      key === "flow" ? (
                        t("result.percentagePoints", { value: delta.value })
                      ) : (
                        delta.value
                      )
                    ) : null}
                  </td>
                )}
              </tr>
            );
          })}
        </tbody>
      </table>
      {profile && profile.games < 5 && (
        <small className="performanceSampleHint">{t("smallSample")}</small>
      )}
    </>
  );
}

function MissingReading({ reason }: { reason: string }) {
  return (
    <>
      <span aria-hidden="true">—</span>
      <small>{reason}</small>
    </>
  );
}
