"use client";
import { useState } from "react";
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
  initialCorpBot,
  blocked,
  blockedReason,
  busy,
  onStart,
  compact = false,
}: {
  view: SealedSoloPreparation;
  initialCorpBot: CorpAiVariant;
  blocked?: boolean;
  blockedReason?: string | undefined;
  busy?: boolean;
  onStart(variant: CorpAiVariant): void;
  compact?: boolean;
}) {
  const t = useTranslations("Sealed");
  const [corpBot, setCorpBot] = useState(initialCorpBot);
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
                {(Object.keys(CORP_AI_VARIANTS) as CorpAiVariant[]).map((id) => (
                  <option key={id} value={id}>
                    {corpBotDisplayName(id)}
                    {id === "maestro" ? ` · ${t("experimentalBot")}` : ""}
                  </option>
                ))}
              </select>
            </label>
          ) : !between ? (
            <p>{t("runnerBot")}</p>
          ) : null}
          <p className={compact ? "meta sealedInlineHelp" : "meta"}>
            {t(
              between
                ? "nextStartHelp"
                : view.pvp
                  ? "pvpStartHelp"
                  : "botBuildHelp",
            )}
          </p>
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
