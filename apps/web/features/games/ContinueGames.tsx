"use client";
import { useLocale, useTranslations } from "use-intl/react";
import { DoorOpen, Play } from "lucide-react";
import type {
  ApiAccountActiveMatch,
  ApiAccountActiveMatches,
} from "@netgrid/shared";
import { formatAppDateTime } from "../../i18n/format";
import { InterruptionDetails } from "../match-session/MatchInterruptionNotice";
import { aiParticipantNames } from "./public-games-model";
import { normalizeAppLocale } from "../../i18n/locale";

export function ContinueGames({
  matches,
  capacity,
  pending,
  onResume,
  onAll,
  error,
  loading,
}: {
  matches: ApiAccountActiveMatch[];
  capacity?: ApiAccountActiveMatches["capacity"];
  pending: string | null;
  onResume(entry: ApiAccountActiveMatch): void;
  onAll?: (() => void) | undefined;
  error?: string | undefined;
  loading: boolean;
}) {
  const interruptionT = useTranslations("MatchInterruption");
  const access = useTranslations("MatchStart.access");
  const t = useTranslations("Games.public");
  const recent = useTranslations("Games.recent");
  const board = useTranslations("Board.page");
  const status = useTranslations("MatchStart.resume.status");
  const locale = normalizeAppLocale(useLocale());
  const visibleMatches = onAll
    ? matches.filter(
        (entry) =>
          !entry.matchInterruption &&
          !entry.humanAiInterruption &&
          !entry.matchResumePending,
      )
    : matches;
  if (onAll && !matches.length && !error) return null;
  return (
    <section className="continueGames">
      <h3>
        {recent(
          !onAll
            ? "running"
            : visibleMatches[0]?.status === "active"
              ? "latest"
              : "latestLobby",
        )}
      </h3>
      {capacity && !onAll && (
        <p className="muted">
          {capacity.storedEncounters
            ? interruptionT("sharedCapacity", {
                active: capacity.active.used,
                activeLimit: capacity.active.limit,
                saved: capacity.storedEncounters.used,
                savedLimit: capacity.storedEncounters.limit,
                ai: capacity.storedAi.used,
                aiLimit: capacity.storedAi.limit,
              })
            : interruptionT("capacity", {
                active: capacity.active.used,
                activeLimit: capacity.active.limit,
                human: capacity.storedHuman.used,
                humanLimit: capacity.storedHuman.limit,
                ai: capacity.storedAi.used,
                aiLimit: capacity.storedAi.limit,
              })}
        </p>
      )}
      {error ? (
        <p role="status">{error}</p>
      ) : !visibleMatches.length ? (
        <p>{recent(loading ? "loading" : "noneActive")}</p>
      ) : (
        (onAll ? visibleMatches.slice(0, 1) : visibleMatches).map((entry) => (
          <div key={entry.matchId} className="continueGame">
            <div>
              {entry.recoveryError && (
                <p role="status">{t("recoveryUnavailable")}</p>
              )}
              {entry.matchResumePending && (
                <div role="status">{interruptionT("resumePending")}</div>
              )}
              {entry.matchInterruption ? (
                <div className="continueLobbyStatus">
                  <InterruptionDetails interruption={entry.matchInterruption} />
                  {entry.matchInterruption.reason === "agreed_pause" &&
                  entry.matchMode === "human_vs_human" ? (
                    <p>{interruptionT("bothResumeConfirm")}</p>
                  ) : null}
                </div>
              ) : entry.humanAiInterruption ? (
                <div className="continueLobbyStatus">
                  {recent("interrupted")} ·{" "}
                  {recent("resumeUntil", {
                    date: formatAppDateTime(
                      entry.humanAiInterruption.resumeDeadline,
                      locale,
                      {
                        day: "2-digit",
                        month: "2-digit",
                        year: "numeric",
                        hour: "2-digit",
                        minute: "2-digit",
                      },
                    ),
                  })}
                </div>
              ) : entry.status !== "active" ? (
                <div className="continueLobbyStatus">
                  {entry.status === "pending"
                    ? recent("waitingForPlayer")
                    : status(entry.status)}
                </div>
              ) : null}
              <strong>
                {(["runner", "corp"] as const)
                  .map((side) => {
                    const recordedName = entry.participantNames[side]?.trim();
                    if (entry.status !== "active" && !recordedName) return recordedName;
                    const computerNames = aiParticipantNames(entry.matchMode, { runner: board("runnerAi"), corp: board("corpAi") }, entry.participantNames);
                    const name = computerNames[side] ?? recordedName;
                    if (entry.status !== "active") return name;
                    const label = t(`side.${side}`);
                    return name ? `${name} (${label})` : label;
                  })
                  .filter(Boolean)
                  .join(" · ")}
              </strong>
              <div>
                {!entry.isPublic && `${access("private")} · `}
                {t(`matchMode.${entry.matchMode}`)} ·{" "}
                {t("updated", {
                  date: formatAppDateTime(entry.updatedAt, locale, {
                    day: "2-digit",
                    month: "2-digit",
                    year: "numeric",
                    hour: "2-digit",
                    minute: "2-digit",
                  }),
                })}
              </div>
            </div>
            <button
              type="button"
              className="button primary"
              disabled={
                pending !== null ||
                entry.matchResumePending === true ||
                !!entry.recoveryError
              }
              onClick={() => onResume(entry)}
            >
              {entry.status === "active" ? (
                <>
                  <Play size={16} aria-hidden="true" />
                  {entry.matchInterruption
                    ? interruptionT(
                        pending === entry.matchId ? "resuming" : "resume",
                      )
                    : t(pending === entry.matchId ? "rejoining" : "rejoin")}
                </>
              ) : (
                <>
                  <DoorOpen size={16} aria-hidden="true" />
                  {recent(
                    pending === entry.matchId ? "openingLobby" : "openLobby",
                  )}
                </>
              )}
            </button>
          </div>
        ))
      )}
      {onAll && (
        <button className="button subtle" type="button" onClick={onAll}>
          {recent("allMine")}
        </button>
      )}
    </section>
  );
}
