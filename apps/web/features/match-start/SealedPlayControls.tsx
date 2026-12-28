"use client";
import { useState } from "react";
import {
  DEFAULT_SEALED_PLAY_SETTINGS,
  type SealedPlaySettings,
} from "@netgrid/decks";
import { useTranslations } from "use-intl/react";
import {
  CORP_AI_VARIANTS,
  corpBotDisplayName,
  isCorpAiVariant,
  type CorpAiVariant,
} from "@netgrid/shared";
import {
  sealedSoloReady,
  sealedPvpReady,
  sealedNextReady,
  type SealedSoloPreparation,
} from "./sealed-play-model";

export function SealedPlayControls({
  view,
  blocked,
  blockedReason,
  busy,
  onStart,
  compact = false,
}: {
  view: SealedSoloPreparation;
  /** Legacy caller field is deliberately ignored; never inherit Constructed selection. */
  initialCorpBot?: CorpAiVariant;
  blocked?: boolean;
  blockedReason?: string | undefined;
  busy?: boolean;
  onStart(variant: CorpAiVariant): void;
  compact?: boolean;
}) {
  const t = useTranslations("Sealed");
  const [legacyCorpBot, setCorpBot] = useState<CorpAiVariant>("oldboy");
  const play = view.build?.settings.play;
  const corpBot = play?.corpAiVariant ?? legacyCorpBot;
  const between = view.build?.phase === "between";
  const ready = between
    ? sealedNextReady(view)
    : view.pvp
      ? sealedPvpReady(view)
      : sealedSoloReady(view);
  return (
    <section
      className="matchStartSection sealedMatchSection sealedPlaySection"
      aria-label={t("playTitle")}
    >
      <h3>{t("playTitle")}</h3>
      {view.matchId && !between ? (
        <p role="status">{t("startAlreadyCreated")}</p>
      ) : !view.build && view.recipe.sides !== "fixed" ? (
        <p role="status">{t("soloSingleOnly")}</p>
      ) : (
        <>
          {!compact ? (
            <p>
              {view.build?.settings.gamesPlanned
                ? t("seriesGameSummary", {
                    count: view.build.settings.gamesPlanned,
                  })
                : t("soloSingle")}
            </p>
          ) : null}
          {view.pvp ? (
            <p>{t(view.opponentReady ? "peerReady" : "peerBuilding")}</p>
          ) : play ? (
            (between ? view.build?.nextSide : view.initialSide) === "runner" ? (
              <p>
                {t("corpBot")}: {corpBotDisplayName(corpBot)}
                {corpBot === "maestro" ? ` · ${t("experimentalBot")}` : ""}
              </p>
            ) : (
              <p>{t("runnerBot")}</p>
            )
          ) : !between &&
            (view.initialSide === "runner" ||
              view.recipe.sides === "side-swap") ? (
            <label>
              {t("corpBot")}
              <select
                value={corpBot}
                data-testid="sealed-corp-bot"
                disabled={busy}
                onChange={(event) => {
                  const value = event.currentTarget.value;
                  if (isCorpAiVariant(value)) setCorpBot(value);
                }}
              >
                {(Object.keys(CORP_AI_VARIANTS) as CorpAiVariant[]).map(
                  (id) => (
                    <option key={id} value={id}>
                      {corpBotDisplayName(id)}
                      {id === "maestro" ? ` · ${t("experimentalBot")}` : ""}
                    </option>
                  ),
                )}
              </select>
            </label>
          ) : !between ? (
            <p>{t("runnerBot")}</p>
          ) : null}
          <p className={compact ? "meta sealedInlineHelp" : "meta"}>
            {t(
              between
                ? view.pvp
                  ? "nextStartHelp"
                  : "soloNextStartHelp"
                : view.pvp
                  ? "pvpStartHelp"
                  : "botBuildHelp",
            )}
          </p>
          <SealedPlaySettingsSummary
            play={play ?? DEFAULT_SEALED_PLAY_SETTINGS}
          />
          {view.pvp ? <p>{t("pvpCommonSettings")}</p> : null}
          {!ready ? (
            <p role="status">
              {t(view.pvp ? "bothRegisterFirst" : "registerBeforeStart")}
            </p>
          ) : null}
          {blocked ? (
            <p role="status">{blockedReason ?? t("startUnavailable")}</p>
          ) : null}
          <button
            type="button"
            className="button primary wide"
            data-testid="sealed-start-match"
            disabled={!ready || blocked || busy}
            aria-busy={busy}
            onClick={() => onStart(corpBot)}
          >
            {busy
              ? t(view.pvp ? "startingPvp" : "starting")
              : t(
                  between
                    ? "confirmNextGame"
                    : view.pvp
                      ? "confirmPvpStart"
                      : "startMatch",
                )}
          </button>
        </>
      )}
    </section>
  );
}

/** The same public, agreed settings are shown on the invitation and final start. */
export function SealedPlaySettingsSummary({
  play,
}: {
  play: SealedPlaySettings;
}) {
  const t = useTranslations("MatchStart.advanced");
  const clock = play.playerClock;
  return (
    <div className="meta">
      <p>
        {t("traceRule")}:{" "}
        {t(
          play.traceRulesProfile === "modern_open"
            ? "trace.modern"
            : play.traceRulesProfile === "classic_blind"
              ? "trace.classic"
              : "trace.classicCorpTies",
        )}
      </p>
      <p>
        {t("playerTime")}:{" "}
        {clock.mode === "none" ? (
          t("noTimeLimit")
        ) : (
          <>
            {t("minutes", { count: clock.startingTimeMs / 60_000 })} ·{" "}
            {t("gracePeriod")}:{" "}
            {t("seconds", { count: clock.gracePeriodMs / 1000 })}
            {clock.gracePeriodMs
              ? ` · ${t(clock.graceReset === "action" ? "afterAction" : "onPlayerChange")}`
              : ""}
          </>
        )}
      </p>
      {play.aiTraceMode === "detailed" ? <p>{t("saveAiTrace")}</p> : null}
    </div>
  );
}
