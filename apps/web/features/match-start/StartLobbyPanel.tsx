import { LobbyBadges } from "./LobbyControls";
import { ChatAuthor } from "../account/ChatAuthor";
import { PlayerPortrait } from "../account/PlayerPortrait";
import {
  Check,
  CheckCheck,
  CircleCheck,
  Clock3,
  Undo2,
  UserRound,
  UserRoundPlus,
  WifiOff,
  ChevronUp,
  ChevronDown,
  Clipboard,
  Link2,
  CopyPlus,
  RotateCcw,
  Trash2,
  X,
} from "lucide-react";
import { RULES_FORMAT_PRESENTATION } from "@netgrid/shared";
import { useEffect, useMemo, useRef, useState } from "react";
import { useLocale, useTranslations } from "use-intl/react";
import type {
  ApiLobbyParticipantPayload,
  ApiLobbyPayload,
} from "@netgrid/shared";

import {
  formatLobbyTime,
  isInvalidatingTerminalStatus,
  playerSlotForSide,
} from "./lobby-format";

type LobbyClientPayload = ApiLobbyPayload;
type LobbyParticipant = ApiLobbyParticipantPayload;

export function WaitTime({ createdAt }: { createdAt: string }) {
  const t = useTranslations("MatchStart.access");
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    setNow(Date.now());
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);
  if (now === null) return null;
  const seconds = Math.max(0, Math.floor((now - Date.parse(createdAt)) / 1000));
  return (
    <span className="lobbyElapsed" title={t("elapsed")}>
      {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, "0")}
    </span>
  );
}

export function StartLobbyPanel({
  practiceAction,
  entryTab = "play",
  lobby,
  joinUrl,
  chatText,
  connection,
  onReady,
  onCancel,
  onCancelMatch,
  onLeaveMatch,
  onRecreate,
  onDiscardLocal,
  onChatText,
  onSendChat,
  onCopyJoinLink,
  onRenewJoinLink,
  renewingLink,
  onReconnect,
}: {
  practiceAction?: import("react").ReactNode;
  entryTab?: string;
  lobby: LobbyClientPayload;
  joinUrl?: string | undefined;
  chatText: string;
  connection: "offline" | "connecting" | "online";
  onReady: (ready: boolean) => void;
  onCancel: () => void;
  onCancelMatch: () => void;
  onLeaveMatch: () => void;
  onRecreate: () => void;
  onDiscardLocal: () => void;
  onChatText: (value: string) => void;
  onSendChat: () => void;
  onCopyJoinLink: (url: string) => void;
  onRenewJoinLink: () => void;
  renewingLink: boolean;
  onReconnect?: () => void;
}) {
  const locale = useLocale();
  const sharingT = useTranslations("ReplaySharing");
  const t = useTranslations("MatchStart.lobby");
  const noticeT = useTranslations("Notices");
  const terminalTitle = (
    status: string,
    winner: "runner" | "corp" | "draw" | undefined,
  ): string => {
    if (status === "cancelled") return t("terminal.cancelled");
    if (status === "forfeited")
      return winner === "runner" || winner === "corp"
        ? t("terminal.forfeitWinner", { side: t(`side.${winner}`) })
        : t("terminal.forfeited");
    if (status === "finished")
      return winner === "runner" || winner === "corp"
        ? t("terminal.winner", { side: t(`side.${winner}`) })
        : t("terminal.finished");
    if (status === "expired") return t("terminal.expired");
    if (status === "abandoned") return t("terminal.abandoned");
    return t("terminal.inactive");
  };
  const terminalMessage = (
    status: string,
    result: typeof lobby.lifecycleResult,
  ): string => {
    if (result?.reason === "host_timeout") return noticeT("lobbyHostTimedOut");
    if (result?.reason === "ai_failure") return t("terminal.aiFailureMessage");
    if (result?.reason) {
      return result.reason === "cancel"
        ? t("terminal.cancelledMessage")
        : result.reason === "leave"
          ? t("terminal.abandonedMessage")
          : result.reason === "forfeit"
            ? t("terminal.forfeitMessage")
            : t("terminal.timeExpiredMessage");
    }
    if (status === "cancelled") return t("terminal.cancelledMessage");
    if (status === "expired") return t("terminal.expiredMessage");
    if (status === "abandoned") return t("terminal.abandonedMessage");
    return t("terminal.inactiveMessage");
  };
  const playerClockLabel = (): string => {
    const clock = lobby.playerClock;
    if (!clock || clock.mode === "none") return t("noPlayerTime");
    const minutes = clock.startingTimeMs
      ? Math.round(clock.startingTimeMs / 60_000)
      : null;
    const grace =
      clock.gracePeriodMs !== undefined
        ? Math.round(clock.gracePeriodMs / 1000)
        : null;
    if (minutes && grace !== null)
      return t("playerTimeWithGrace", { minutes, seconds: grace });
    if (minutes) return t("playerTimeMinutes", { minutes });
    return t("playerTimeActive");
  };
  const start = lobby.startLobby;
  const selfPlayer = start ? playerSlotForSide(start, lobby.side) : "player_a";
  const self = start?.participants[selfPlayer];
  const opponentPlayer = selfPlayer === "player_a" ? "player_b" : "player_a";
  const opponent = start?.participants[opponentPlayer];
  const selfReady = self?.ready ?? false;
  const countdownActive =
    lobby.matchStatus === "countdown" && Boolean(start?.countdownEndsAt);
  const terminal =
    isInvalidatingTerminalStatus(lobby.matchStatus) ||
    lobby.matchStatus === "forfeited" ||
    lobby.matchStatus === "finished";
  const isHost = selfPlayer === "player_a";
  const seriesWait = lobby.seriesJoinDeadline || lobby.seriesWaitPaused;
  const exitLabel = seriesWait
    ? t("forfeitSeries")
    : isHost
      ? t("cancelMatch")
      : t("leaveLobby");
  const canUseReadiness = Boolean(
    start &&
    (lobby.matchStatus === "ready_check" || lobby.matchStatus === "countdown"),
  );
  const canInvite =
    !seriesWait &&
    isHost &&
    !lobby.isPublic &&
    lobby.matchStatus === "pending";
  const opponentName =
    lobby.opponentStatus.displayName ??
    (opponent?.connected ? opponent.displayName : t("waitingForOpponent"));
  const [collapsed, setCollapsed] = useState(entryTab !== "play");
  const accessT = useTranslations("MatchStart.access");
  const gameT = useTranslations("Board.page");
  const reconnectButton =
    !terminal && connection === "offline" && onReconnect ? (
      <button
        className="button primary"
        type="button"
        onClick={onReconnect}
        data-manual-reconnect
        data-testid="lobby-reconnect"
      >
        <RotateCcw size={15} />
        {gameT("reconnect")}
      </button>
    ) : null;
  const formatLabel = start
    ? start.matchFormat === "two_game_side_swap"
      ? t("matchSeries", { count: start.seriesGamesPlanned ?? 0 })
      : start.matchFormat === "fixed_pairing_repeat"
        ? t("fixedPairingRepeat", {
            count: start.seriesGamesPlanned ?? 0,
          })
        : t(`matchFormat.${start.matchFormat}`)
    : null;
  const chatMessagesRef = useRef<HTMLDivElement | null>(null);
  const [countdownNowMs, setCountdownNowMs] = useState(() => Date.now());
  const countdownValue = useMemo(() => {
    if (!countdownActive || !start?.countdownEndsAt) return null;
    const remainingMs =
      new Date(start.countdownEndsAt).getTime() - countdownNowMs;
    if (remainingMs <= 0) return null;
    return Math.ceil(remainingMs / 1000);
  }, [countdownActive, start?.countdownEndsAt, countdownNowMs]);
  useEffect(() => {
    const element = chatMessagesRef.current;
    if (element) element.scrollTop = element.scrollHeight;
  }, [start?.chatMessages.at(-1)?.id, collapsed]);
  useEffect(() => {
    if (!countdownActive || !start?.countdownEndsAt) return;
    setCountdownNowMs(Date.now());
    const handle = window.setInterval(() => setCountdownNowMs(Date.now()), 120);
    return () => window.clearInterval(handle);
  }, [countdownActive, start?.countdownEndsAt]);
  const hostNotice = lobby.seriesJoinDeadline
    ? t("seriesWaiting", {
        time: formatLobbyTime(lobby.seriesJoinDeadline, locale),
      })
    : !isHost && lobby.hostReturnDeadline
      ? t("hostReturn", {
          time: formatLobbyTime(lobby.hostReturnDeadline, locale),
        })
      : null;
  if (collapsed && !terminal && !countdownActive) {
    return (
      <section
        className={`startLobbyPanel lobbyCompact${canUseReadiness ? " lobbyJoined" : ""}`}
        data-testid="start-lobby"
      >
        <button
          type="button"
          className="button subtle"
          aria-expanded={false}
          onClick={() => setCollapsed(false)}
        >
          <ChevronDown size={16} aria-hidden="true" />
          {accessT("expand")}
        </button>
        <strong role="status">
          {hostNotice ??
            (canUseReadiness
              ? accessT("joined", { name: opponent?.displayName ?? opponentName })
              : t("waitingForOpponent"))}
        </strong>
        {formatLabel && <span>{formatLabel}</span>}
        {reconnectButton}
        {practiceAction}
        {!canUseReadiness && start?.createdAt && (
          <WaitTime createdAt={start.createdAt} />
        )}
        {connection !== "online" && (
          <span className={`statusPill ${connection}`}>
            {connection === "connecting" ? t("youConnecting") : t("youOffline")}
          </span>
        )}
        <button
          type="button"
          className="button dangerButton"
          disabled={connection !== "online"}
          onClick={isHost ? onCancelMatch : onLeaveMatch}
          data-testid={isHost ? "cancel-match" : "leave-lobby"}
        >
          <X size={15} aria-hidden="true" />
          {exitLabel}
        </button>
      </section>
    );
  }
  return (
    <section className="startLobbyPanel" data-testid="start-lobby">
      {countdownValue ? (
        <div
          className="lobbyCountdownOverlay"
          aria-live="polite"
          aria-atomic="true"
        >
          <span className="lobbyCountdownDigit" key={countdownValue}>
            {countdownValue}
          </span>
        </div>
      ) : null}
      <div className="startLobbyHeader">
        <div>
          <div className="lobbyHeading">
            <p className="eyebrow">
              {terminal ? t("terminalStatus") : t("readyLobby")}
            </p>
            {!terminal && start?.lobbyOptions && (
              <LobbyBadges
                showAccessLabel
                options={start.lobbyOptions}
                spectatorsAllowed={start.spectatorsAllowed}
              />
            )}
          </div>
          <h2>
            {terminal
              ? terminalTitle(
                  lobby.matchStatus,
                  lobby.lifecycleResult?.winnerSide,
                )
              : start
                ? start.sideAssignmentMode === "random_pending"
                  ? t("sideRandomized")
                  : t("startsAs", { side: t(`side.${lobby.side}`) })
                : t("matchCreated")}
          </h2>
          <p className="meta">
            {opponentName ? t("opponentName", { name: opponentName }) : ""}
          </p>
          {canUseReadiness && start?.replayAccess && (
            <p className="lobbyReplayAccess">
              {sharingT(`result.${start.replayAccess}`)}
            </p>
          )}
        </div>
        <div className="startLobbyHeaderActions">
          {reconnectButton}
          {!terminal && !countdownActive && (
            <button
              className="button subtle"
              type="button"
              aria-expanded={true}
              onClick={() => setCollapsed(true)}
            >
              <ChevronUp size={16} aria-hidden="true" />
              {accessT("collapse")}
            </button>
          )}
          <span className={`statusPill ${connection}`}>
            {connection === "online"
              ? t("youOnline")
              : connection === "connecting"
                ? t("youConnecting")
                : t("youOffline")}
          </span>
          {terminal && (
            <>
              <button
                className="button primary"
                onClick={onRecreate}
                type="button"
                data-testid="recreate-match"
              >
                <CopyPlus size={15} />
                {t("recreate")}
              </button>
              <button
                className="button subtle"
                onClick={onDiscardLocal}
                type="button"
                data-testid="discard-local-session"
              >
                <Trash2 size={15} />
                {t("discard")}
              </button>
            </>
          )}
        </div>
      </div>
      {hostNotice && <p role="status">{hostNotice}</p>}
      {canInvite && joinUrl ? (
        <div className="joinLinkRow">
          <input
            value={joinUrl}
            readOnly
            aria-label={t("joinLink")}
            data-testid="join-link"
          />
          <button
            className="button"
            onClick={() => onCopyJoinLink(joinUrl)}
            type="button"
          >
            <Clipboard size={15} />
            {t("copyJoinLink")}
          </button>
        </div>
      ) : canInvite ? (
        <div className="lobbyActions">
          <button
            className="button primary"
            type="button"
            onClick={onRenewJoinLink}
            disabled={connection !== "online" || renewingLink}
            aria-describedby="renew-invitation-hint"
            data-testid="renew-invitation"
          >
            <Link2 size={16} aria-hidden="true" />
            {t(renewingLink ? "renewingJoinLink" : "renewJoinLink")}
          </button>
          <span id="renew-invitation-hint" className="muted">
            {t("renewJoinLinkHint")}
          </span>
        </div>
      ) : null}
      {terminal ? (
        <p className="muted">
          {terminalMessage(lobby.matchStatus, lobby.lifecycleResult)}
        </p>
      ) : start ? (
        <>
          <div className="lobbyFacts">
            <span>
              {t("rulesFormat")} ·{" "}
              {RULES_FORMAT_PRESENTATION[start.rulesFormatId].name}
            </span>
            <span>{formatLabel}</span>
            <span title={t("agendaTargetHelp")}>
              {t("agendaTarget", { count: start.agendaPointsToWin })}
            </span>
            <span title={t("playerTimeHelp")}>{playerClockLabel()}</span>
            <span title={t("traceHelp")}>
              {start.traceRulesProfile === "modern_open"
                ? t("trace.modern")
                : start.traceRulesProfile === "classic_blind"
                  ? t("trace.classic")
                  : t("trace.classicCorpTies")}
            </span>
            <span>
              {t("countdownSeconds", { count: start.countdownSeconds })}
            </span>
          </div>
          <div className="lobbyParticipants">
            <LobbyParticipantCard
              title={t("you")}
              participant={start.participants[selfPlayer]}
              showReadiness={canUseReadiness}
            />
            <LobbyParticipantCard
              title={t("opponent")}
              participant={start.participants[opponentPlayer]}
              showReadiness={canUseReadiness}
              vacant={lobby.matchStatus === "pending"}
              disconnected={
                canUseReadiness &&
                connection === "online" &&
                !lobby.opponentStatus.connected
              }
            />
          </div>
          {canUseReadiness ? (
            <>
              <div className="lobbyActions">
                <button
                  className={`button lobbyReadyToggle${selfReady ? " is-ready" : ""}`}
                  onClick={() => onReady(!selfReady)}
                  type="button"
                  disabled={
                    connection !== "online" ||
                    (!selfReady &&
                      (!self?.runnerDeckReady || !self?.corpDeckReady))
                  }
                  title={
                    !self?.runnerDeckReady || !self?.corpDeckReady
                      ? t("deckFormatInvalid")
                      : undefined
                  }
                  data-testid="ready-toggle"
                >
                  {selfReady ? (
                    <Undo2 size={18} aria-hidden="true" />
                  ) : (
                    <Check size={20} strokeWidth={3} aria-hidden="true" />
                  )}
                  {selfReady ? t("withdrawReady") : t("ready")}
                </button>
                {countdownActive ? (
                  <button className="button" onClick={onCancel} type="button">
                    <X size={15} />
                    {t("cancelCountdown")}
                  </button>
                ) : null}
                <button
                  className="button dangerButton"
                  onClick={isHost ? onCancelMatch : onLeaveMatch}
                  type="button"
                  disabled={connection !== "online"}
                  data-testid={isHost ? "cancel-match" : "leave-lobby"}
                >
                  <X size={15} />
                  {exitLabel}
                </button>
                <span className="countdownText">
                  {countdownActive
                    ? t("countdownUntil", {
                        time: formatLobbyTime(start.countdownEndsAt, locale),
                      })
                    : t("startsWhenReady")}
                </span>
              </div>
              <div className="lobbyChat">
                <div
                  className="lobbyChatMessages"
                  role="log"
                  ref={chatMessagesRef}
                >
                  {start.chatMessages.length === 0 ? (
                    <p className="muted">{t("noMessages")}</p>
                  ) : null}
                  {start.chatMessages.map((message) => (
                    <p
                      key={message.id}
                      className={message.side === lobby.side ? "mine" : "theirs"}
                    >
                      <ChatAuthor
                        displayName={message.displayName}
                        identityKind={message.identityKind}
                      />
                      <time dateTime={message.sentAt}>
                        {formatLobbyTime(message.sentAt, locale)}
                      </time>
                      <bdi>{message.text}</bdi>
                    </p>
                  ))}
                </div>
                <div className="lobbyChatInput">
                  <input
                    value={chatText}
                    maxLength={300}
                    onChange={(event) => onChatText(event.target.value)}
                    onKeyDown={(event) => {
                      if (event.key === "Enter") onSendChat();
                    }}
                    aria-label={t("shortMessage")}
                    placeholder={t("shortMessage")}
                  />
                  <button className="button" onClick={onSendChat} type="button">
                    {t("send")}
                  </button>
                </div>
              </div>
            </>
          ) : (
            <div className="lobbyActions">
              <span className="countdownText">
                {lobby.pendingDeckHandshake?.presentation.code ===
                "lobby_waiting_for_participant_deck"
                  ? t("waitingForParticipantDeck")
                  : t("opponentCanJoin")}
              </span>
              {practiceAction}
              <button
                className="button dangerButton"
                onClick={isHost ? onCancelMatch : onLeaveMatch}
                type="button"
                disabled={connection !== "online"}
                data-testid={isHost ? "cancel-match" : "leave-lobby"}
              >
                <X size={15} />
                {exitLabel}
              </button>
            </div>
          )}
        </>
      ) : (
        <>
          {!seriesWait && (
            <p className="muted">
              {lobby.pendingDeckHandshake?.presentation.code ===
              "lobby_waiting_for_participant_deck"
                ? t("waitingForParticipantDeck")
                : t("preparing")}
            </p>
          )}
          <div className="lobbyActions">
            <button
              className="button dangerButton"
              onClick={isHost ? onCancelMatch : onLeaveMatch}
              type="button"
              data-testid={isHost ? "cancel-match" : "leave-lobby"}
            >
              <X size={15} />
              {exitLabel}
            </button>
          </div>
        </>
      )}
    </section>
  );
}

function LobbyParticipantCard({
  title,
  participant,
  showReadiness,
  vacant,
  disconnected,
}: {
  title: string;
  participant: LobbyParticipant;
  showReadiness: boolean;
  vacant?: boolean;
  disconnected?: boolean;
}) {
  const t = useTranslations("MatchStart.lobby");
  const checked = participant.runnerDeckReady && participant.corpDeckReady;
  const ready = participant.ready;
  const BadgeIcon = ready ? CircleCheck : Clock3;
  const GuestIcon = vacant ? UserRoundPlus : UserRound;
  return (
    <div
      className="lobbyParticipantCard"
      data-ready={showReadiness ? ready : undefined}
    >
      {participant.portraitId && !vacant ? (
        <PlayerPortrait id={participant.portraitId} />
      ) : (
        <span className="playerPortrait lobbyGuest" aria-hidden="true">
          <GuestIcon size={25} />
        </span>
      )}
      <div className="lobbyParticipantInfo">
        <span className="lobbySeat">
          {title}
          {!vacant && participant.side
            ? ` · ${t(`side.${participant.side}`)}`
            : null}
        </span>
        <strong>
          <bdi>
            {vacant ? t("waitingForOpponent") : participant.displayName}
          </bdi>
        </strong>
        {!vacant && (
          <span className="lobbyDeckStatus">
            {checked && <CheckCheck size={15} aria-hidden="true" />}
            {checked ? t("decksChecked") : t("decksOpen")}
          </span>
        )}
        {disconnected && (
          <span className="lobbyDisconnected" role="status">
            <WifiOff size={15} aria-hidden="true" />
            {t("connection.offline")}
          </span>
        )}
      </div>
      {showReadiness && (
        <span className="lobbyReadyBadge" role="status" aria-atomic="true">
          <BadgeIcon size={18} aria-hidden="true" />
          <span className="srOnly">{title} · </span>
          {ready ? t("statusReady") : t("statusNotReady")}
        </span>
      )}
    </div>
  );
}
