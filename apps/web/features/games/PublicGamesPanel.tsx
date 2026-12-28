"use client";
import { isPortraitId } from "@netgrid/shared";
import { PlayerIdentity } from "../account/PlayerPortrait";
import { matchStartPlayerClockLabel } from "../match-start/match-start";
import { PinCheck } from "../match-start/PinCheck";
import { LockKeyhole } from "lucide-react";

import {
  ChevronDown,
  Crown,
  Download,
  Eye,
  Gamepad2,
  History,
  LogIn,
  RotateCcw,
} from "lucide-react";
import Link from "next/link";
import {
  matchCardPoolDisplayName,
  RULES_FORMAT_PRESENTATION,
} from "@netgrid/shared";
import { Fragment, useId, useMemo, useState } from "react";
import { useLocale, useTranslations } from "use-intl/react";

import type { PublicMatchEntry } from "../../lib/client-api";
import { GameDeckModeBadge, GameDeckModeDetails, GameDeckModeName } from "./GameDeckMode";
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
  PUBLIC_GAMES_STATUSES,
  type PublicGamesStatus,
  type PublicGamesSettings,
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
  const { kind, filter, collapsedStatuses } = settings;
  const groupId = useId();
  const [pinMatch, setPinMatch] = useState<string | null>(null);
  const groups = useMemo(() => {
    const sorted = filterAndSortPublicMatches(matches, "all", kind);
    return PUBLIC_GAMES_STATUSES.map((status) => ({
      status, entries: sorted.filter((entry) => entry.status === status),
    }));
  }, [matches, kind]);
  const total = groups.reduce((count, group) => count + group.entries.length, 0);
  const visibleGroups = groups.filter((group) => filter === "all" || group.status === filter);
  const visibleCount = visibleGroups.reduce((count, group) => count + group.entries.length, 0);
  function chooseFilter(candidate: PublicGamesSettings["filter"]) {
    onSettings({
      ...settings, filter: candidate,
      collapsedStatuses: collapsedStatuses.filter((status) => status !== candidate),
    });
  }
  function toggleGroup(status: PublicGamesStatus) {
    onSettings({
      ...settings,
      collapsedStatuses: collapsedStatuses.includes(status)
        ? collapsedStatuses.filter((value) => value !== status)
        : [...collapsedStatuses, status],
    });
  }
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
          <h2>{t("title")}</h2>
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
              onClick={() => chooseFilter(candidate)}
              type="button"
              data-testid={`public-games-filter-${candidate}`}
              aria-pressed={filter === candidate}
            >
              {t(`filter.${candidate}`)}{" "}
              <span className="publicGamesCount">{candidate === "all" ? total : groups.find((group) => group.status === candidate)?.entries.length ?? 0}</span>
            </button>
          ))}
        </div>
      </div>

      {error ? (
        <p className="notice publicGamesNotice" role="status">
          {error}
        </p>
      ) : null}
      {!error && visibleCount === 0 && (
        <p className="publicGamesEmpty">
          {loading ? t("loading") : t(`empty.${filter}`)}
        </p>
      )}
      {(!error || visibleCount > 0) && visibleGroups.map(({ status, entries }) => {
        const expanded = !collapsedStatuses.includes(status);
        const id = `${groupId}-${status}`;
        return (
          <section className={`publicGamesGroup ${status}`} key={status} aria-labelledby={`${id}-heading`}>
            <h3 id={`${id}-heading`}>
              <button
                type="button"
                className="button publicGamesGroupToggle"
                data-testid={`public-games-group-${status}`}
                aria-expanded={expanded}
                aria-controls={id}
                onClick={() => toggleGroup(status)}
              >
                <span className="publicGamesGroupMarker" aria-hidden="true" />
                {t(`group.${status}`)} <span className="publicGamesCount">{entries.length}</span>
                <ChevronDown size={16} aria-hidden="true" />
              </button>
            </h3>
            <ol className="publicGamesList" id={id} hidden={!expanded}>
              {entries.map((entry) => (
                <li key={entry.matchId}>
                  <PublicGameCard
                    entry={entry}
                    canJoinOpen={canJoinOpen}
                    canRejoin={canRejoinPublicMatch(entry, rejoinableMatchIdSet)}
                    rejoining={rejoiningMatchId === entry.matchId}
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
                  {canJoinOpen && entry.status === "open" &&
                    entry.lobbyOptions?.access === "pin" && pinMatch === entry.matchId && (
                      <PinCheck matchId={entry.matchId}
                        onVerified={(pin) => onJoinOpen(entry, pin)} />
                    )}
                </li>
              ))}
            </ol>
          </section>
        );
      })}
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
  locale,
  onJoinOpen,
  onRejoin,
}: {
  entry: PublicMatchEntry;
  canJoinOpen: boolean;
  canRejoin: boolean;
  rejoining: boolean;
  locale: AppLocale;
  onJoinOpen(entry: PublicMatchEntry): void;
  onRejoin(entry: PublicMatchEntry): void;
}) {
  const t = useTranslations("Games.public");
  const [expanded, setExpanded] = useState(false);
  const detailsId = useId();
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
          matchStartPlayerClockLabel(clock, lobbyT),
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
  const ActionIcon = needsPin ? LockKeyhole : LogIn;
  const cardPool = matchCardPoolDisplayName(entry.cardPool, locale as AppLocale);
  const matchFormat = t(`matchFormat.${entry.matchFormat}`);
  const gameCount = entry.seriesGamesPlanned
    ? t("gameCount", { count: entry.seriesGamesPlanned }) : undefined;
  const formatLabel = rules ? RULES_FORMAT_PRESENTATION[rules.rulesFormatId].name : undefined;
  const hostName = entry.hostDisplayName ?? (entry.hostSide ? names[entry.hostSide] : undefined) ?? t("participantA");
  const availableSide = entry.availableSide
    ? `${t(`side.${entry.availableSide}`)} ${t("available")}`
    : lobbyT("sideRandomized");
  const lobbyLabels = entry.lobbyOptions
    ? [accessT(entry.lobbyOptions.access), ...entry.lobbyOptions.tags.map((tag) => accessT(tag))]
    : [];
  const score = resultScore?.matchPoints ?? resultScore?.agendaPoints;
  const scoreLabel = resultScore?.matchPoints ? t("matchPoints") : t("agendaPoints");
  const timestamp = formatTime(entry.updatedAt, locale);
  const participantNames = [names.runner, names.corp].filter(Boolean).join(" vs ") || t("participantsPreparing");
  if (entry.recoveryError) return (
    <article className={`publicGameCard ${entry.status}`}>
      <div className="publicGameDetails">
        <strong>{participantNames}</strong>
        <p role="status">{t("recoveryUnavailable")}</p>
        <code title={entry.matchId}>{entry.matchId}</code>
      </div>
    </article>
  );
  return (
    <article className={`publicGameCard ${entry.status}`}>
      <div className="publicGameRow">
        <div className="publicGameTitle">
          {entry.status !== "open" && <GameDeckModeBadge mode={entry.deckMode} />}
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
          ) : entry.status === "open" ? (
            <>
              <strong>
                <PlayerIdentity name={hostName}
                  portraitId={isPortraitId(entry.hostPortraitId) ? entry.hostPortraitId : undefined} />
              </strong>
              <span className="publicGameAvailable">{availableSide}</span>
            </>
          ) : (
            <>
              <strong>{participantNames}</strong>
              {canRejoin && <span className="publicGameOwn">{t("ownMatch")}</span>}
            </>
          )}
        </div>
        {entry.status === "open" ? (
          <div className="publicGameOpenSummary">
            <span className="publicGameAcquisition"><GameDeckModeName mode={entry.deckMode} /></span>
            {formatLabel && <span>{formatLabel}</span>}
            <span>{matchFormat}{gameCount ? ` · ${gameCount}` : ""}</span>
            {lobbyLabels.map((label, index) => <span key={index}>{label}</span>)}
            {clock && <span>{matchStartPlayerClockLabel(clock, lobbyT)}</span>}
            <span className="publicGamePoolLabel" title={cardPool}>{cardPool}</span>
          </div>
        ) : entry.status === "finished" ? (
          <span className="publicGameScore" aria-label={score ? `${scoreLabel} ${score}` : undefined}
            title={score ? `${scoreLabel} ${score}` : undefined}>{score ?? ""}</span>
        ) : null}
        {entry.status !== "open" && (
          <span className="publicGameDate">{timestamp}</span>
        )}
        {entry.status !== "finished" && (
          <div className="publicGameActions">
            {entry.status === "open" ? (
              <button className="button primary" onClick={() => onJoinOpen(entry)}
                type="button" disabled={!canJoinOpen} aria-label={joinLabel}
                title={canJoinOpen ? joinLabel : t("finishCurrentFirst")}>
                <ActionIcon size={15} aria-hidden="true" />{joinLabel}
              </button>
            ) : canRejoin ? (
              <button className="button primary" onClick={() => onRejoin(entry)}
                type="button" disabled={rejoining}
                aria-label={rejoining ? t("rejoining") : t("rejoin")}>
                <LogIn size={15} aria-hidden="true" />
                {rejoining ? t("rejoining") : t("rejoin")}
              </button>
            ) : target ? (
              <Link className="button" href={target} aria-label={t("action.active")}>
                <Eye size={15} aria-hidden="true" />{t("action.active")}
              </Link>
            ) : entry.spectatorsAllowed === false ? (
              <span className="publicGameNoSpectators">{accessT("noSpectators")}</span>
            ) : null}
          </div>
        )}
        <button type="button" className="button publicGameDetailsToggle"
          aria-label={t("details")} title={t("details")} aria-expanded={expanded}
          aria-controls={detailsId} onClick={() => setExpanded((value) => !value)}>
          <ChevronDown size={16} aria-hidden="true" />
        </button>
      </div>
      <div className="publicGameDetails" id={detailsId} hidden={!expanded}>
        <p className="publicGameMeta">
          {entry.status !== "open" && <>{t(`matchMode.${entry.matchMode}`)} · </>}
          {matchFormat}{gameCount ? ` · ${gameCount}` : ""} · <GameDeckModeDetails mode={entry.deckMode} /> · {cardPool}
        </p>
        {entry.status === "open" && (
          <p className="publicGameMeta">
            {t("host")}: {hostName}
            {entry.hostSide ? ` · ${t("occupied")}: ${t(`side.${entry.hostSide}`)}` : ""}
            {" · "}{availableSide}
            {lobbyLabels.length > 0 ? ` · ${lobbyLabels.join(" · ")}` : ""}
            {entry.spectatorsAllowed === false ? ` · ${accessT("noSpectators")}` : ""}
          </p>
        )}
        {rules && <p className="publicGameRules">{ruleLabels.join(" · ")}</p>}
        {resultScore && (
          <p className="publicGameResult">
            <span className="publicGameResultScores">
              {resultScore.matchPoints && <strong>{t("matchPoints")} {resultScore.matchPoints}</strong>}
              <span>{t("agendaPoints")} {resultScore.agendaPoints}</span>
            </span>{" · "}
            <span className="publicGameWinner">{t(winnerMessageKey(entry))}</span>
            {conclusion && <>{" · "}<span className={`publicGameConclusion ${conclusion.kind}`}>{t(`conclusion.${conclusion.kind}`)}</span></>}
          </p>
        )}
        <div className="publicGameDetailsFooter">
          <span>{t("updated", { date: timestamp })}</span>
          <code title={entry.matchId}>{entry.matchId}</code>
          {entry.status === "finished" && target && (
            <Link className="button primary" href={target} aria-label={t("action.finished")}>
              <History size={15} aria-hidden="true" />{t("action.finished")}
            </Link>
          )}
          {gamebookTarget && (
            <a className="button" href={gamebookTarget} aria-label={t("downloadGamebook")}>
              <Download size={15} aria-hidden="true" />{t("downloadGamebook")}
            </a>
          )}
        </div>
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
