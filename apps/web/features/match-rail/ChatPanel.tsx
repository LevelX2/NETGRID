import {
  useLayoutEffect,
  useMemo,
  useRef,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { useLocale, useTranslations } from "use-intl/react";
import { SendHorizontal } from "lucide-react";
import { MATCH_CHAT_TEXT_LIMIT } from "@netgrid/shared";
import { ChatAuthor } from "../account/ChatAuthor";
import type { MatchChatClient } from "../match-session/match-chat-client";
import type { ReadingPosition } from "./reading-position";

export function ChatPanel({
  chat,
  collapsed,
  header,
  reading,
}: {
  chat: MatchChatClient;
  collapsed: boolean;
  header: ReactNode;
  reading: ReadingPosition;
}) {
  const { draft, ready, error, messages, awaiting } = useSyncExternalStore(
    chat.subscribe,
    chat.snapshot,
    chat.snapshot,
  );
  const t = useTranslations("MatchRail");
  const locale = useLocale();
  const clock = useMemo(
    () =>
      new Intl.DateTimeFormat(locale, { hour: "2-digit", minute: "2-digit" }),
    [locale],
  );
  const end = useRef<HTMLSpanElement>(null);
  const input = useRef<HTMLInputElement>(null);

  useLayoutEffect(() => {
    const marker = end.current;
    if (collapsed || !marker || !ready) return;
    const doc = marker.ownerDocument;
    const view = doc.defaultView!;
    let visible = false;
    const read = () => {
      if (
        visible &&
        doc.visibilityState === "visible" &&
        doc.hasFocus() &&
        reading.atEnd()
      )
        chat.markRead();
    };
    reading.restore();
    // The entire lower panel can be clipped by a small phone's outer scroll area.
    const observer = new view.IntersectionObserver(([entry]) => {
      visible = Boolean(entry?.isIntersecting);
      read();
    });
    observer.observe(marker);
    view.addEventListener("focus", read);
    doc.addEventListener("visibilitychange", read);
    return () => {
      view.removeEventListener("focus", read);
      doc.removeEventListener("visibilitychange", read);
      observer.disconnect();
    };
  }, [chat, collapsed, reading, messages, ready]);

  const status = error
    ? error === "send_match_chat"
      ? "failed"
      : "syncFailed"
    : !ready
      ? "disconnected"
      : null;
  return (
    <section
      className={"section matchChatPanel" + (collapsed ? " collapsed" : "")}
      data-testid="match-chat"
    >
      {header}
      {!collapsed && (
        <>
          <div
            className="matchChatList"
            role="log"
            aria-label={t("chat")}
            ref={reading.attach}
          >
            {!messages.length && ready && <p className="meta">{t("empty")}</p>}
            {messages.map((m, index) => (
              <article
                key={m.id}
                data-read-key={m.id}
                className={
                  m.kind === "system"
                    ? "system"
                    : m.side === chat.side
                      ? "mine"
                      : "theirs"
                }
              >
                {m.kind === "system" ? (
                  <p>
                    <time dateTime={m.sentAt}>
                      {clock.format(new Date(m.sentAt))}
                    </time>
                    {" · "}
                    {m.event === "undoUnavailable"
                      ? t("system.undoUnavailable")
                      : t(`system.${m.event}`, {
                          name: `\u2068${m.displayName}\u2069`,
                        })}
                  </p>
                ) : (
                  <>
                    <div>
                      <ChatAuthor
                        displayName={m.displayName}
                        identityKind={m.identityKind}
                      />
                      <time dateTime={m.sentAt}>
                        {clock.format(new Date(m.sentAt))}
                      </time>
                    </div>
                    <p dir="auto">{m.text}</p>
                  </>
                )}
                {index === messages.length - 1 && (
                  <span aria-hidden ref={end} className="matchChatEnd" />
                )}
              </article>
            ))}
          </div>
          {status && (
            <div role="status" className="matchChatStatus">
              {t(status)}
              {status === "syncFailed" && (
                <button type="button" onClick={chat.sync}>
                  {t("retry")}
                </button>
              )}
            </div>
          )}
          <form
            className="matchChatForm"
            onSubmit={(event) => {
              event.preventDefault();
              chat.submit();
              input.current?.focus();
            }}
          >
            <input
              ref={input}
              type="text"
              value={draft}
              maxLength={MATCH_CHAT_TEXT_LIMIT}
              autoComplete="off"
              placeholder={t("placeholder")}
              aria-label={t("placeholder")}
              readOnly={Boolean(awaiting)}
              onChange={(event) => chat.edit(event.target.value)}
            />
            <button
              type="submit"
              className="button iconOnly"
              aria-label={t("send")}
              title={t("send")}
              disabled={!ready || Boolean(awaiting) || !draft.trim()}
            >
              <SendHorizontal size={16} />
            </button>
          </form>
        </>
      )}
    </section>
  );
}
