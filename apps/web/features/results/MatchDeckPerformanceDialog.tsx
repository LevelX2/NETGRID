"use client";

import { RotateCw } from "lucide-react";
import { useEffect, useState } from "react";
import { useTranslations } from "use-intl/react";
import type { MatchDeckPerformanceResponse, Side } from "@netgrid/shared";

import { DeckPerformanceFrame } from "../decks/DeckPerformance";
import { PerformanceBars } from "../decks/PerformanceBars";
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
