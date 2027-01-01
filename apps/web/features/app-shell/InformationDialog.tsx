"use client";

import { Copy, Info } from "lucide-react";
import { useId, useRef, useState, type ReactNode } from "react";
import { useTranslations } from "use-intl/react";
import type { MatchInformation } from "./match-information-model";
export type { MatchInformation } from "./match-information-model";
import { copyTextToClipboard } from "../../lib/clipboard";
import { DialogCloseButton } from "./DialogCloseButton";
import { useModalFocus } from "./useModalFocus";

export type InformationTab = "match" | "messages";

export type InformationAccess = {
  open: boolean;
  inMatch: boolean;
  unread: number;
  onOpen(): void;
};

export function InformationButton({
  text,
  state,
  access,
  compact = false,
}: {
  text: string;
  state: string;
  access: InformationAccess;
  compact?: boolean;
}) {
  const t = useTranslations("AppShell.information");
  const label = t(access.inMatch ? "openMatch" : "openMessages");
  const accessibleName = [text, label, access.unread > 0 ? t("unread", { count: access.unread }) : ""].filter(Boolean).join(" · ");
  return (
    <button
      type="button"
      className={`connection informationAccess ${state}${compact || !text ? " iconOnly" : ""}`}
      title={label}
      aria-label={accessibleName}
      aria-haspopup="dialog"
      aria-expanded={access.open}
      onClick={access.onOpen}
    >
      {text && !compact && <span>{text}</span>}
      <Info size={15} aria-hidden="true" />
      {access.unread > 0 && (
        <span className="informationUnread" aria-label={t("unread", { count: access.unread })}>
          {access.unread}
        </span>
      )}
    </button>
  );
}

export function InformationDialog({
  details,
  tab,
  onTab,
  onDismiss,
  messages,
}: {
  details?: MatchInformation | undefined;
  tab: InformationTab;
  onTab(tab: InformationTab): void;
  onDismiss(): void;
  messages: ReactNode;
}) {
  const t = useTranslations("AppShell.information");
  const gameT = useTranslations("Board.page");
  const modes = useTranslations("Games.public.matchMode");
  const titleId = useId();
  const dialogRef = useRef<HTMLElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  useModalFocus({ dialogRef, initialFocusRef: closeRef, onDismiss });
  const [copyResult, setCopyResult] = useState<"copied" | "copyFailed" | null>(null);
  const selected = details ? tab : "messages";
  return (
    <div className="optionsDialogOverlay informationDialogOverlay" role="dialog" aria-modal="true" aria-labelledby={titleId}>
      <div className="optionsDialogBackdrop" aria-hidden="true" onClick={onDismiss} />
      <section ref={dialogRef} tabIndex={-1} className="optionsDialogPanel informationDialogPanel">
        <h2 className="srOnly" id={titleId}>{t("title")}</h2>
        <div className="informationDialogHeader">
          {details && (
            <button type="button" className="button informationTab" aria-pressed={selected === "match"} onClick={() => onTab("match")}>{t("match")}</button>
          )}
          <button type="button" className="button informationTab" aria-pressed={selected === "messages"} onClick={() => onTab("messages")}>{t("messages")}</button>
          <DialogCloseButton className="informationDialogClose" buttonRef={closeRef} label={t("close")} onDismiss={onDismiss} />
        </div>
        {selected === "match" && details ? (
          <section className="informationDialogBody" aria-label={t("match")}>
            <div className="informationSummary">
              <strong>{t(`status.${details.status}`)}</strong>
              <span>{details.mode ? modes(details.mode) : t("unknown")} · {details.format}</span>
            </div>
            <div className="informationPlayers">
              {details.players.map((player) => (
                <div key={player.side} className={`informationPlayer side-${player.side}`}>
                  <small>{gameT(`side.${player.side}`)}</small>
                  <strong>{player.name}</strong>
                  {player.deck && <span>{player.deck}</span>}
                </div>
              ))}
            </div>
            <div className="informationMatchId">
              <span>{t("matchId")}</span>
              <code>{details.matchId}</code>
              <button type="button" className="button iconOnly" title={t("copy")} aria-label={t("copy")} onClick={async () => {
                setCopyResult(await copyTextToClipboard(details.matchId) ? "copied" : "copyFailed");
              }}><Copy size={16} aria-hidden="true" /></button>
              {copyResult && <span role="status">{t(copyResult)}</span>}
            </div>
            <details>
              <summary>{t("technical")}</summary>
              <dl className="informationTechnical">
                <div><dt>{gameT("version")}</dt><dd>{details.matchVersion}</dd></div>
                <div><dt>{gameT("state")}</dt><dd>{details.stateVersion}</dd></div>
              </dl>
            </details>
            {details.leave && (
              <div className="matchDetailsLeave">
                <button className="button" type="button" onClick={details.leave.perform} disabled={details.leave.disabled}>{gameT("leaveGame")}</button>
                <span>{gameT("leaveGameHint")}</span>
              </div>
            )}
          </section>
        ) : <section className="informationDialogBody" aria-label={t("messages")}>{messages}</section>}
      </section>
    </div>
  );
}
