"use client";
import { isPortraitId } from "@netgrid/shared";
import { PlayerIdentity } from "../account/PlayerPortrait";
import { LobbyBadges } from "../match-start/LobbyControls";
import { PinCheck } from "../match-start/PinCheck";
import { LockKeyhole } from "lucide-react";

import {
  Crown,
  Download,
  Eye,
  EyeOff,
  Gamepad2,
  History,
  LogIn,
  RotateCcw,
  Users,
} from "lucide-react";
import Link from "next/link";
import {
  matchCardPoolDisplayName,
  RULES_FORMAT_PRESENTATION,
} from "@netgrid/shared";
import { Fragment, useMemo, useState } from "react";
import { useLocale, useTranslations } from "use-intl/react";

import type { PublicMatchEntry } from "../../lib/client-api";
import { formatAppDateTime } from "../../i18n/format";
import type { AppLocale } from "../../i18n/locale";
import {
  publicGamebookTarget,
  publicMatchTarget,
} from "../match-start/public-match-navigation";
import {
  aiParticipantNames,
  canRejoinPublicMatch,
  type GameKind,
  filterAndSortPublicMatches,
  publicMatchConclusion,
  publicMatchParticipants,
  publicMatchResultScore,
  PUBLIC_GAMES_FILTERS,
  PUBLIC_GAMES_VIEW_MODES,
  type PublicGamesSettings,
  type PublicGamesViewMode,
} from "./public-games-model";

export function PublicGamesPanel({
  settings,
  onSettings,
  matches,
  loading,
  error,
  updatedAt,
  canJoinOpen,
  rejoinableMatchIds,
  rejoiningMatchId,
  onRefresh,
  onJoinOpen,
  onJoinLink,
  onRejoin,
}: {
  settings: PublicGamesSettings;
  onSettings(settings: PublicGamesSettings): void;
  matches: PublicMatchEntry[];
  loading: boolean;
  error: string;
  updatedAt: string | null;
  canJoinOpen: boolean;
  rejoinableMatchIds: readonly string[];
  rejoiningMatchId: string | null;
  onRefresh(): void;
  onJoinOpen(entry: PublicMatchEntry, pin?: string): void;
  onJoinLink?(): void;
  onRejoin(entry: PublicMatchEntry): void;
}) {
  const locale = useLocale();
  const t = useTranslations("Games.public");
  const joinT = useTranslations("MatchStart.join");
  const { kind, filter, viewMode } = settings;
  const [pinMatch, setPinMatch] = useState<string | null>(null);
  const visibleMatches = useMemo(
    () => filterAndSortPublicMatches(matches, filter, kind),
    [filter, matches, kind],
  );
  const rejoinableMatchIdSet = useMemo(
    () => new Set(rejoinableMatchIds),
    [rejoinableMatchIds],
  );

  return (
    <section
      className="publicGamesPanel"
      aria-label={t("title")}
      data-testid="public-games-panel"
    >
      <div className="publicGamesHeader">
        <div className="entryTitle">
          <Gamepad2 aria-hidden="true" size={22} />
          <p className="eyebrow">{t("title")}</p>
          <h2>{t("subtitle")}</h2>
        </div>
        <button
          className="button"
          onClick={onRefresh}
          type="button"
          disabled={loading}
          data-testid="refresh-public-games"
        >
          <RotateCcw size={14} />
          {t("refresh")}
        </button>
      </div>

      <div className="publicGamesToolbar">
        {canJoinOpen && onJoinLink && (
          <button
            type="button"
            className="button"
            data-testid="join-by-link"
            onClick={onJoinLink}
          >
            <LogIn size={15} />
            {joinT("byLink")}
          </button>
        )}
        <label>
          {t("kind")}{" "}
          <select
            className="button"
            value={kind}
            onChange={(event) =>
              onSettings({ ...settings, kind: event.target.value as GameKind })
            }
          >
            <option value="human_vs_human">
              {t("matchMode.human_vs_human")}
            </option>
            <option value="mixed">
              {t("matchMode.human_runner_vs_corp_ai")}
            </option>
            <option value="ai_vs_ai">{t("matchMode.ai_vs_ai")}</option>
            <option value="all">{t("filter.all")}</option>
          </select>
        </label>
        <div className="publicGamesFilters" aria-label={t("filterAriaLabel")}>
          {PUBLIC_GAMES_FILTERS.map((candidate) => (
            <button
              className={`button ${filter === candidate ? "active" : ""}`}
              key={candidate}
              onClick={() => onSettings({ ...settings, filter: candidate })}
              type="button"
              aria-pressed={filter === candidate}
            >
              {t(`filter.${candidate}`)}
            </button>
          ))}
        </div>
        <div
          className="publicGamesViewToggle"
          role="group"
          aria-label={t("viewAriaLabel")}
        >
          {PUBLIC_GAMES_VIEW_MODES.map((candidate) => (
            <button
              className={`button ${viewMode === candidate ? "active" : ""}`}
              key={candidate}
              onClick={() => onSettings({ ...settings, viewMode: candidate })}
              type="button"
              aria-pressed={viewMode === candidate}
            >
              {t(`view.${candidate}`)}
            </button>
          ))}
        </div>
      </div>

      {error ? (
        <p className="notice publicGamesNotice" role="status">
          {error}
        </p>
      ) : null}
      {visibleMatches.length === 0 ? !error && (
        <p className="publicGamesEmpty">
          {loading ? t("loading") : t(`empty.${filter}`)}
        </p>
      ) : (
        <ol className={`publicGamesList ${viewMode}`}>
          {visibleMatches.map((entry) => (
            <li key={entry.matchId}>
              <PublicGameCard
                entry={entry}
                canJoinOpen={canJoinOpen}
                canRejoin={canRejoinPublicMatch(entry, rejoinableMatchIdSet)}
                rejoining={rejoiningMatchId === entry.matchId}
                viewMode={viewMode}
                locale={locale}
                onJoinOpen={(match) => {
                  if (match.lobbyOptions?.access === "pin")
                    setPinMatch((current) =>
                      current === match.matchId ? null : match.matchId,
                    );
                  else onJoinOpen(match);
                }}
                onRejoin={onRejoin}
              />
              {canJoinOpen &&
                entry.status === "open" &&
                entry.lobbyOptions?.access === "pin" &&
                pinMatch === entry.matchId && (
                  <PinCheck
                    matchId={entry.matchId}
                    onVerified={(pin) => onJoinOpen(entry, pin)}
                  />
                )}
            </li>
          ))}
        </ol>
      )}
      {updatedAt && !error ? (
        <p className="publicGamesTimestamp">
          {t("lastUpdated", { date: formatTime(updatedAt, locale) })}
        </p>
      ) : null}
    </section>
  );
}

function PublicGameCard({
  entry,
  canJoinOpen,
  canRejoin,
  rejoining,
  viewMode,
  locale,
  onJoinOpen,
  onRejoin,
}: {
  entry: PublicMatchEntry;
  canJoinOpen: boolean;
  canRejoin: boolean;
  rejoining: boolean;
  viewMode: PublicGamesViewMode;
  locale: AppLocale;
  onJoinOpen(entry: PublicMatchEntry): void;
  onRejoin(entry: PublicMatchEntry): void;
}) {
  const t = useTranslations("Games.public");
  const target = publicMatchTarget(entry);
  const gamebookTarget = publicGamebookTarget(entry, locale);
  const resultScore = publicMatchResultScore(entry);
  const conclusion = publicMatchConclusion(entry);
  const boardT = useTranslations("Board.page");
  const aiNames = aiParticipantNames(entry.matchMode, {
    runner: boardT("runnerAi"),
    corp: boardT("corpAi"),
  }, {
    ...entry.participantNames,
    ...(entry.result ? { corp: entry.result.corp.displayName, runner: entry.result.runner.displayName } : {}),
  });
  const participants = publicMatchParticipants(entry).map((player) => ({
    ...player,
    displayName: aiNames[player.side] ?? player.displayName,
  }));
  const names = { ...entry.participantNames, ...aiNames };
  const accessT = useTranslations("MatchStart.access");
  const lobbyT = useTranslations("MatchStart.lobby");
  const joinT = useTranslations("MatchStart.join");
  const rules = entry.lobbyRules;
  const clock = rules?.playerClock;
  const ruleLabels =
    rules && clock
      ? [
          RULES_FORMAT_PRESENTATION[rules.rulesFormatId].name,
          clock.mode === "none"
            ? lobbyT("noPlayerTime")
            : lobbyT("playerTimeWithGrace", {
                minutes: clock.startingTimeMs! / 60000,
                seconds: clock.gracePeriodMs! / 1000,
              }),
          lobbyT(
            `trace.${rules.traceRulesProfile === "modern_open" ? "modern" : rules.traceRulesProfile === "classic_blind" ? "classic" : "classicCorpTies"}`,
          ),
          lobbyT("agendaTarget", { count: rules.agendaPointsToWin }),
          ...(rules.countdownSeconds
            ? [lobbyT("countdownSeconds", { count: rules.countdownSeconds })]
            : []),
          ...(rules.preselectedDecks ? [joinT("preselected")] : []),
        ]
      : [];
  const needsPin =
    entry.status === "open" && entry.lobbyOptions?.access === "pin";
  const joinLabel = needsPin ? accessT("joinPin") : t("action.open");
  const ActionIcon =
    entry.status === "open"
      ? needsPin
        ? LockKeyhole
        : LogIn
      : entry.status === "active"
        ? Eye
        : History;
  if (entry.recoveryError) return (
    <article className={`publicGameCard ${viewMode}`}>
      <div className="publicGameMain">
        <strong>{[names.runner, names.corp].filter(Boolean).join(` ${t("versus")} `)}</strong>
        <p role="status">{t("recoveryUnavailable")}</p>
        <code>{entry.matchId}</code>
      </div>
    </article>
  );
  return (
    <article
      className={`publicGameCard ${entry.status} ${viewMode}`}
      title={
        rules && viewMode === "compact"
          ? [
              matchCardPoolDisplayName(entry.cardPool, locale as AppLocale),
              ...ruleLabels,
            ].join(" · ")
          : undefined
      }
    >
      <div className="publicGameMain">
        <div>
          <div className="publicGameTitle">
            <span className={`publicGameStatus ${entry.status}`}>
              {t(`status.${entry.status}`)}
            </span>
            {entry.status === "finished" ? (
              <strong
                className="publicGameParticipants"
                aria-label={participants
                  .map(
                    (participant) =>
                      `${participant.displayName}, ${t(`side.${participant.side}`)}${
                        participant.isWinner ? `, ${t("winner")}` : ""
                      }`,
                  )
                  .join(` ${t("versus")} `)}
              >
                {participants.map((participant, index) => (
                  <Fragment key={participant.side}>
                    {index > 0 ? (
                      <span className="publicGameVersus" aria-hidden="true">
                        vs
                      </span>
                    ) : null}
                    <span
                      className={`publicGameParticipant ${participant.side}${
                        participant.isWinner ? " winner" : ""
                      }`}
                    >
                      {participant.isWinner ? (
                        <Crown
                          className="publicGameWinnerCrown"
                          size={14}
                          aria-hidden="true"
                        />
                      ) : null}
                      <span className="srOnly">
                        {participant.isWinner ? `${t("winner")}: ` : ""}
                      </span>
                      <span className="publicGameParticipantName">
                        {participant.displayName}
                      </span>
                      <small aria-hidden="true">
                        ({t(`side.${participant.side}`)})
                      </small>
                    </span>
                  </Fragment>
                ))}
              </strong>
            ) : (
              <strong>
                {[names.runner, names.corp]
                  .filter(Boolean)
                  .join(" vs ") || t("participantsPreparing")}
              </strong>
            )}
          </div>
          <p className="publicGameMeta">
            {t(`matchMode.${entry.matchMode}`)} ·{" "}
            {t(`matchFormat.${entry.matchFormat}`)}
            {entry.seriesGamesPlanned
              ? ` · ${t("gameCount", { count: entry.seriesGamesPlanned })}`
              : ""}
            {` · ${matchCardPoolDisplayName(entry.cardPool, locale as AppLocale)}`}
          </p>
          {rules && (
            <p className="publicGameRules">
              {viewMode === "compact"
                ? RULES_FORMAT_PRESENTATION[rules.rulesFormatId].symbol
                : ruleLabels.join(" · ")}
            </p>
          )}
          {entry.status === "open" ? (
            <p className="publicGameJoinInfo">
              <Users size={14} />
              <span className="publicGameJoinDetails">
                {t("host")}:{" "}
                <PlayerIdentity
                  name={entry.hostDisplayName ?? t("participantA")}
                  portraitId={isPortraitId(entry.hostPortraitId) ? entry.hostPortraitId : undefined}
                />{" "}·{" "}
                {entry.hostSide && (
                  <>{t("occupied")}: {t(`side.${entry.hostSide}`)} ·{" "}</>
                )}
              </span>
              <span>
                {entry.availableSide
                  ? `${t("available")}: ${t(`side.${entry.availableSide}`)}`
                  : lobbyT("sideRandomized")}
              </span>
            </p>
          ) : null}
          {entry.status === "open" && entry.lobbyOptions && (
            <LobbyBadges
              options={entry.lobbyOptions}
              hideAccess={!needsPin}
              spectatorsAllowed={entry.spectatorsAllowed}
            />
          )}
          {resultScore ? (
            <p className="publicGameResult">
              <span className="publicGameResultScores">
                {resultScore.matchPoints ? (
                  <strong>
                    {t("matchPoints")} {resultScore.matchPoints}
                  </strong>
                ) : null}
                <span>
                  {t("agendaPoints")} {resultScore.agendaPoints}
                </span>
              </span>
              <span className="publicGameResultSeparator" aria-hidden="true">
                {" "}
                ·{" "}
              </span>
              <span className="publicGameWinner">
                {t(winnerMessageKey(entry))}
              </span>
              {conclusion ? (
                <>
                  <span
                    className="publicGameConclusionSeparator"
                    aria-hidden="true"
                  >
                    {" "}
                    ·{" "}
                  </span>
                  <span
                    className={`publicGameConclusion ${conclusion.kind}`}
                    title={t(`conclusion.${conclusion.kind}`)}
                  >
                    {viewMode === "compact"
                      ? t(`conclusionCompact.${conclusion.kind}`)
                      : t(`conclusion.${conclusion.kind}`)}
                  </span>
                </>
              ) : null}
            </p>
          ) : null}
        </div>
        <code title={entry.matchId}>{entry.matchId}</code>
      </div>
      <div className="publicGameFooter">
        <span>
          {t("updated", { date: formatTime(entry.updatedAt, locale) })}
        </span>
        {entry.status === "active" && entry.spectatorsAllowed === false ? (
          <button
            className="button"
            type="button"
            disabled
            aria-label={accessT("noSpectators")}
            title={accessT("noSpectators")}
          >
            <EyeOff size={15} />
            <span className="publicGameActionLabel">
              {accessT("noSpectators")}
            </span>
          </button>
        ) : null}
        {entry.status === "open" ? (
          <button
            className="button primary"
            onClick={() => onJoinOpen(entry)}
            type="button"
            disabled={!canJoinOpen}
            aria-label={joinLabel}
            title={canJoinOpen ? joinLabel : t("finishCurrentFirst")}
          >
            <ActionIcon size={15} />
            <span className="publicGameActionLabel">{joinLabel}</span>
          </button>
        ) : canRejoin ? (
          <>
            <button
              className="button primary"
              onClick={() => onRejoin(entry)}
              type="button"
              disabled={rejoining}
              aria-label={rejoining ? t("rejoining") : t("rejoin")}
              title={rejoining ? t("rejoining") : t("rejoin")}
            >
              <LogIn size={15} />
              <span className="publicGameActionLabel">
                {rejoining ? t("rejoining") : t("rejoin")}
              </span>
            </button>
            {target ? (
              <Link
                className="button"
                href={target}
                aria-label={t("action.active")}
                title={t("action.active")}
              >
                <Eye size={15} />
                <span className="publicGameActionLabel">
                  {t("action.active")}
                </span>
              </Link>
            ) : null}
          </>
        ) : target ? (
          <Link
            className="button primary"
            href={target}
            aria-label={t(`action.${entry.status}`)}
            title={t(`action.${entry.status}`)}
          >
            <ActionIcon size={15} />
            <span className="publicGameActionLabel">
              {t(`action.${entry.status}`)}
            </span>
          </Link>
        ) : null}
        {gamebookTarget ? (
          <a
            className="button"
            href={gamebookTarget}
            aria-label={t("downloadGamebook")}
            title={t("downloadGamebook")}
          >
            <Download size={15} />
            <span className="publicGameActionLabel">
              {t("downloadGamebook")}
            </span>
          </a>
        ) : null}
      </div>
    </article>
  );
}

function winnerMessageKey(
  entry: PublicMatchEntry,
): "runnerWins" | "corpWins" | "draw" | "ended" {
  const winner =
    entry.result?.winnerSide ?? entry.result?.winner ?? entry.winner;
  if (winner === "runner") return "runnerWins";
  if (winner === "corp") return "corpWins";
  if (winner === "draw" || entry.result?.reason === "draw") {
    return "draw";
  }
  return "ended";
}

function formatTime(value: string, locale: AppLocale): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return formatAppDateTime(date, locale, {
    dateStyle: "short",
    timeStyle: "short",
  });
}
