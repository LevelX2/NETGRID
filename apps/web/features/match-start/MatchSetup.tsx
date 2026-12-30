"use client";
import { Link2 } from "lucide-react";
import type { ReactNode } from "react";
import { useTranslations } from "use-intl/react";
type StartTab = "host" | "join" | "resume";
export function MatchSetup({
  practice = false,
  mode,
  recoverySelected,
  selectStartTab,
  onJoinLink,
  hasRecentSession,
  showingSessionRecovery,
  formatError,
  preferencesLoadFailed,
  preferencesLoading,
  retry,
  waitingLobby,
  host,
  join,
  resume,
}: {
  mode: "host" | "join";
  practice?: boolean;
  recoverySelected: boolean;
  selectStartTab: (tab: StartTab) => void;
  onJoinLink: (() => void) | null;
  hasRecentSession: boolean;
  showingSessionRecovery: boolean;
  formatError: ReactNode;
  preferencesLoadFailed: boolean;
  preferencesLoading: boolean;
  retry: () => void;
  waitingLobby?: ReactNode;
  host: ReactNode;
  join: ReactNode;
  resume: ReactNode;
}) {
  const hasRecoveryStartTab = showingSessionRecovery || hasRecentSession;
  const activeStartTab =
    recoverySelected && hasRecoveryStartTab ? "resume" : mode;
  const gameT = useTranslations("Board.page"),
    joinT = useTranslations("MatchStart.join"),
    noticeT = useTranslations("Notices"),
    deckFormatsT = useTranslations("Decks.formats");
  return (
    <section className="setupPanel">
      {waitingLobby}
      <div
        className={`tabs ${hasRecoveryStartTab && mode === "join" ? "threeTabs" : ""}`}
      >
        <button
          className={`tab ${activeStartTab === "host" ? "active" : ""}`}
          onClick={() => selectStartTab("host")}
        >
          {gameT("createMatch")}
        </button>
        {!practice && mode === "join" && (
          <button
            className={`tab ${activeStartTab === "join" ? "active" : ""}`}
            onClick={() => selectStartTab("join")}
          >
            {gameT("join")}
          </button>
        )}
        {hasRecoveryStartTab ? (
          <button
            className={`tab ${activeStartTab === "resume" ? "active" : ""}`}
            onClick={() => selectStartTab("resume")}
          >
            {showingSessionRecovery ? gameT("reconnect") : gameT("resume")}
          </button>
        ) : null}
      </div>

      {formatError ? (
        <p className="error" role="alert">
          {deckFormatsT("error")} <code>{formatError}</code>
        </p>
      ) : null}
      {activeStartTab === "resume" ? (
        resume
      ) : activeStartTab === "host" ? (
        <>
          {host}
          {preferencesLoadFailed ? (
            <div role="alert" className="matchStartLoading">
              {noticeT("preferencesLoadFailed")}{" "}
              <button type="button" className="button subtle" onClick={retry}>
                {gameT("retryPreferences")}
              </button>
            </div>
          ) : preferencesLoading ? (
            <p role="status" className="matchStartLoading">
              {gameT("preferencesLoading")}
            </p>
          ) : null}
          {onJoinLink && (
            <button
              type="button"
              className="matchInviteLink"
              data-testid="join-by-link"
              onClick={onJoinLink}
            >
              <Link2 size={15} aria-hidden="true" />
              {joinT("byLink")}
            </button>
          )}
        </>
      ) : (
        join
      )}
    </section>
  );
}
