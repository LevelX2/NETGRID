"use client";
import {
  RULES_FORMAT_IDS,
  RULES_FORMAT_PRESENTATION,
  type RulesFormatId,
} from "@netgrid/shared";

import { Activity, Bot, Link2 } from "lucide-react";
import { useId, type ReactNode } from "react";
import { useTranslations } from "use-intl/react";

import {
  MATCH_FORMAT_OPTIONS,
  MATCH_SERIES_GAMES_OPTIONS,
  matchCardPoolFromSelection,
  matchCardPoolSetIds,
  type MatchCardPoolSelection,
  type MatchFormatSelection,
  type MatchStartSeriesGames,
  type PlayMode,
} from "../../app/match-start";
import { CardSetPicker } from "../cards/CardSetPicker";

export function MatchStartChoiceSections({
  rulesFormatId,
  onRulesFormat,
  playMode,
  matchFormat,
  seriesGamesPlanned,
  matchCardPool,
  onPlayMode,
  onMatchFormat,
  onSeriesGamesPlanned,
  onMatchCardPool,
  children,
}: {
  rulesFormatId: RulesFormatId;
  onRulesFormat(format: RulesFormatId): void;
  playMode: PlayMode;
  matchFormat: MatchFormatSelection;
  seriesGamesPlanned: MatchStartSeriesGames;
  matchCardPool: MatchCardPoolSelection;
  onPlayMode(mode: PlayMode): void;
  onMatchFormat(format: MatchFormatSelection): void;
  onSeriesGamesPlanned(games: MatchStartSeriesGames): void;
  onMatchCardPool(cardPool: MatchCardPoolSelection): void;
  children: ReactNode;
}) {
  const t = useTranslations("MatchStart.choices");
  const seriesHelpId = useId();
  return (
    <>
      <section className="matchStartSection" aria-label={t("playModeTitle")}>
        <p className="eyebrow">{t("playModeTitle")}</p>
        <div className="matchStartChoices">
          {(["human_vs_human", "human_vs_ai", "ai_vs_ai"] as PlayMode[]).map(
            (option) => {
              const Icon =
                option === "human_vs_human"
                  ? Link2
                  : option === "human_vs_ai"
                    ? Bot
                    : Activity;
              return (
                <button
                  key={option}
                  className="matchStartChoice"
                  onClick={() => onPlayMode(option)}
                  type="button"
                  aria-pressed={playMode === option}
                  title={t(`playMode.${option}.description`)}
                  data-testid={`play-mode-${option.replaceAll("_", "-")}`}
                >
                  <Icon size={16} aria-hidden="true" />
                  <span>{t(`playMode.${option}.title`)}</span>
                </button>
              );
            },
          )}
        </div>
      </section>
      <section className="matchStartSection" aria-label={t("formatTitle")}>
        <p className="eyebrow">{t("formatTitle")}</p>
        <div className="matchStartFormatRow">
          <div className="matchStartChoices">
            {MATCH_FORMAT_OPTIONS.map((option) => (
              <button
                key={option}
                className="matchStartChoice"
                onClick={() => onMatchFormat(option)}
                type="button"
                aria-pressed={matchFormat === option}
                title={t(`format.${option}.description`)}
                data-testid={`match-format-${option.replaceAll("_", "-")}`}
              >
                <span>{t(`format.${option}.title`)}</span>
              </button>
            ))}
          </div>
          {matchFormat !== "rules_match" ? (
            <select
              className="matchStartSeriesLength"
              aria-label={t("seriesAriaLabel")}
              aria-describedby={seriesHelpId}
              value={seriesGamesPlanned}
              onChange={(event) =>
                onSeriesGamesPlanned(
                  Number(event.target.value) as MatchStartSeriesGames,
                )
              }
              data-testid="match-series-games"
            >
              {MATCH_SERIES_GAMES_OPTIONS.map((games) => (
                <option key={games} value={games}>
                  {t("gameCount", { count: games })}
                </option>
              ))}
            </select>
          ) : null}
        </div>
        {matchFormat !== "rules_match" ? (
          <p className="matchStartNote matchStartSeriesHelp" id={seriesHelpId}>
            {matchFormat === "two_game_side_swap"
              ? t("seriesHelp")
              : t("repeatHelp")}
          </p>
        ) : null}
      </section>
      <div className="formGrid matchStartSettings">
        {children}
        <label className="matchStartRulesFormat">
          {t("rulesFormat")}
          <select
            value={rulesFormatId}
            onChange={(event) =>
              onRulesFormat(event.target.value as RulesFormatId)
            }
            data-testid="rules-format-select"
          >
            {RULES_FORMAT_IDS.map((id) => (
              <option key={id} value={id}>
                {RULES_FORMAT_PRESENTATION[id].symbol ===
                RULES_FORMAT_PRESENTATION[id].name
                  ? RULES_FORMAT_PRESENTATION[id].name
                  : `${RULES_FORMAT_PRESENTATION[id].symbol} ${RULES_FORMAT_PRESENTATION[id].name}`}
              </option>
            ))}
          </select>
        </label>
        <section className="matchStartCardPool" aria-label={t("cardPool")}>
          <p>{t("cardPool")}</p>
          <CardSetPicker
            variant="compact"
            selection={Object.fromEntries(
              matchCardPoolSetIds(matchCardPool).map((id) => [id, true]),
            )}
            testIdPrefix="match-card-pool"
            onSelectionChange={(selection) =>
              onMatchCardPool(matchCardPoolFromSelection(selection))
            }
          />
        </section>
      </div>
    </>
  );
}
