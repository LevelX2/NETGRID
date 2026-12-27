"use client";
import { useState } from "react";
import { useTranslations } from "use-intl/react";
import {
  CORP_AI_VARIANTS,
  isCorpAiVariant,
  type CorpAiVariant,
} from "@netgrid/shared";
import {
  sealedSoloReady,
  sealedPvpReady,
  type SealedSoloPreparation,
} from "./sealed-play-model";

export function SealedPlayControls({
  view,
  initialCorpBot,
  blocked,
  busy,
  onStart,
}: {
  view: SealedSoloPreparation;
  initialCorpBot: CorpAiVariant;
  blocked?: boolean;
  busy?: boolean;
  onStart(variant: CorpAiVariant): void;
}) {
  const t = useTranslations("Sealed");
  const [corpBot, setCorpBot] = useState(initialCorpBot);
  const ready = view.pvp ? sealedPvpReady(view) : sealedSoloReady(view);
  return (
    <section className="matchStartSection" aria-label={t("playTitle")}>
      <h3>{t("playTitle")}</h3>
      {view.matchId ? (
        <p role="status">{t("startAlreadyCreated")}</p>
      ) : view.recipe.sides !== "fixed" ? (
        <p role="status">{t("soloSingleOnly")}</p>
      ) : (
        <>
          <p>{t("soloSingle")}</p>
          {view.pvp ? (
            <p>{t(view.opponentReady ? "peerReady" : "peerBuilding")}</p>
          ) : view.initialSide === "runner" ? (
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
                {Object.entries(CORP_AI_VARIANTS).map(([id, bot]) => (
                  <option key={id} value={id}>
                    {bot.name} {bot.version}
                    {id === "maestro" ? ` · ${t("experimentalBot")}` : ""}
                  </option>
                ))}
              </select>
            </label>
          ) : (
            <p>{t("runnerBot")}</p>
          )}
          <p className="meta">
            {t(view.pvp ? "pvpStartHelp" : "botBuildHelp")}
          </p>
          {view.pvp ? <p>{t("pvpCommonSettings")}</p> : null}
          {!ready ? (
            <p role="status">
              {t(view.pvp ? "bothRegisterFirst" : "registerBeforeStart")}
            </p>
          ) : null}
          {blocked ? <p role="status">{t("startUnavailable")}</p> : null}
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
              : t(view.pvp ? "confirmPvpStart" : "startMatch")}
          </button>
        </>
      )}
    </section>
  );
}
