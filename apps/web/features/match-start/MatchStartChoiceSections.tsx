"use client";
import {
  RULES_FORMAT_IDS,
  RULES_FORMAT_PRESENTATION,
  type RulesFormatId,
} from "@netgrid/shared";

import { Activity, Bot, Link2 } from "lucide-react";
import { useId, useRef, useState, type ReactNode } from "react";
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

function MatchStartChoice({
  selected,
  onSelect,
  testId,
  description,
  children,
}: {
  selected: boolean;
  onSelect(): void;
  testId: string;
  description: ReactNode;
  children: ReactNode;
}) {
  const tooltipId = useId();
  const touch = useRef(false);
  const [help, setHelp] = useState<"hover" | "focus" | "touch" | null>(null);
  return (
    <div
      className="matchStartChoiceItem"
      onPointerEnter={(event) => {
        if (event.pointerType === "mouse") setHelp("hover");
      }}
      onPointerLeave={() => setHelp((open) => (open === "hover" ? null : open))}
    >
      <button
        type="button"
        className="matchStartChoice"
        aria-pressed={selected}
        aria-describedby={tooltipId}
        data-testid={testId}
        onPointerDown={(event) => {
          touch.current = event.pointerType === "touch";
        }}
        onFocus={(event) => {
          if (event.currentTarget.matches(":focus-visible")) setHelp("focus");
        }}
        onBlur={() => setHelp(null)}
        onKeyDown={(event) => {
          if (event.key === "Escape") setHelp(null);
        }}
        onClick={(event) => {
          const tap = touch.current && event.detail > 0;
          touch.current = false;
          if (tap && selected && help !== "touch") {
            event.currentTarget.focus({ preventScroll: true });
            setHelp("touch");
          } else {
            setHelp(null);
            onSelect();
          }
        }}
      >
        {children}
      </button>
      <span
        className="matchStartChoiceTooltip"
        id={tooltipId}
        role="tooltip"
        data-open={help}
      >
        {description}
      </span>
    </div>
  );
}

const PLAY_MODES: readonly PlayMode[] = [
  "human_vs_human",
  "human_vs_ai",
  "ai_vs_ai",
];

export function MatchStartChoiceSections({
  practice = false,
  sealed = false,
  aiVsAiOpen = true,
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
  practice?: boolean;
  sealed?: boolean;
  aiVsAiOpen?: boolean;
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
  const sealedT = useTranslations("Sealed");
  const seriesHelpId = useId();
  const sideMode =
    matchFormat === "rules_match" ? "fixed_pairing_repeat" : matchFormat;
  const swap = sideMode === "two_game_side_swap";
  const games = matchFormat === "rules_match" ? 1 : seriesGamesPlanned;
  const counts = swap
    ? MATCH_SERIES_GAMES_OPTIONS
    : ([1, ...MATCH_SERIES_GAMES_OPTIONS] as const);

  function selectFormat(
    mode: typeof sideMode,
    count: 1 | MatchStartSeriesGames,
  ) {
    if (mode === "fixed_pairing_repeat" && count === 1) {
      onMatchFormat("rules_match");
      return;
    }
    onSeriesGamesPlanned(count === 1 ? 2 : count);
    onMatchFormat(mode);
  }
  return (
    <>
      {sealed ? (
        <section className="matchStartSection" aria-label={t("playModeTitle")}>
          <p className="eyebrow">{sealedT("preparationModeTitle")}</p>
        </section>
      ) : practice ? (
        <p className="eyebrow">{t("playMode.human_vs_ai.title")}</p>
      ) : (
        <section className="matchStartSection" aria-label={t("playModeTitle")}>
          <p className="eyebrow">{t("playModeTitle")}</p>
          <div className="matchStartChoices">
            {PLAY_MODES.filter((mode) => aiVsAiOpen || mode !== "ai_vs_ai").map(
              (option) => {
                const Icon =
                  option === "human_vs_human"
                    ? Link2
                    : option === "human_vs_ai"
                      ? Bot
                      : Activity;
                return (
                  <MatchStartChoice
                    key={option}
                    onSelect={() => onPlayMode(option)}
                    selected={playMode === option}
                    description={t(`playMode.${option}.description`)}
                    testId={`play-mode-${option.replaceAll("_", "-")}`}
                  >
                    <Icon size={16} aria-hidden="true" />
                    <span>{t(`playMode.${option}.title`)}</span>
                  </MatchStartChoice>
                );
              },
            )}
          </div>
        </section>
      )}
      {sealed ? (
        <section className="matchStartSection" aria-label={t("formatTitle")}>
          <p>{sealedT("soloSingleAvailable")}</p>
        </section>
      ) : (
        <section className="matchStartSection" aria-label={t("formatTitle")}>
          <p className="eyebrow">{t("formatTitle")}</p>
          <div className="matchStartFormatRow">
            <div className="matchStartChoices">
              {MATCH_FORMAT_OPTIONS.map((option) => (
                <MatchStartChoice
                  key={option}
                  onSelect={() => selectFormat(option, games)}
                  selected={sideMode === option}
                  description={
                    <>
                      <span>{t(`format.${option}.description`)}</span>
                      <span>{t("seriesScoring")}</span>
                    </>
                  }
                  testId={`match-format-${option.replaceAll("_", "-")}`}
                >
                  <span>{t(`format.${option}.title`)}</span>
                </MatchStartChoice>
              ))}
            </div>
            <select
              className="matchStartSeriesLength"
              aria-label={t("seriesAriaLabel")}
              aria-describedby={seriesHelpId}
              value={games}
              onChange={(event) =>
                selectFormat(
                  sideMode,
                  Number(event.currentTarget.value) as
                    | 1
                    | MatchStartSeriesGames,
                )
              }
              data-testid="match-series-games"
            >
              {counts.map((count) => (
                <option key={count} value={count}>
                  {t("gameCount", { count })}
                </option>
              ))}
            </select>
          </div>
          <p
            className="matchStartNote matchStartSeriesHelp"
            id={seriesHelpId}
            aria-live="polite"
          >
            {games === 1
              ? t("singleHelp")
              : !swap
                ? t("repeatHelp")
                : games === 2
                  ? t("pairHelp")
                  : games % 2 === 0
                    ? t("seriesHelp", { count: games / 2 })
                    : t("oddSeriesHelp")}
          </p>
        </section>
      )}
      <div className="formGrid matchStartSettings">
        {children}
        <label className="matchStartRulesFormat">
          {t("rulesFormat")}
          <select
            value={sealed ? "unlimited" : rulesFormatId}
            disabled={sealed}
            onChange={(event) =>
              onRulesFormat(event.target.value as RulesFormatId)
            }
            data-testid="rules-format-select"
          >
            {(sealed
              ? RULES_FORMAT_IDS.filter((id) => id === "unlimited")
              : RULES_FORMAT_IDS
            ).map((id) => (
              <option key={id} value={id}>
                {RULES_FORMAT_PRESENTATION[id].symbol ===
                RULES_FORMAT_PRESENTATION[id].name
                  ? RULES_FORMAT_PRESENTATION[id].name
                  : `${RULES_FORMAT_PRESENTATION[id].symbol} ${RULES_FORMAT_PRESENTATION[id].name}`}
              </option>
            ))}
          </select>
        </label>
        {!sealed ? (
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
        ) : null}
      </div>
    </>
  );
}
