"use client";

import {
  Fragment,
  useRef,
  useState,
  useSyncExternalStore,
  type ComponentProps,
} from "react";
import { createPortal } from "react-dom";
import {
  ChevronDown,
  ChevronUp,
  ExternalLink,
  History,
  Image,
  MessageSquare,
  PanelRightOpen,
  RotateCcw,
  PanelsTopLeft,
  X,
} from "lucide-react";
import { useTranslations } from "use-intl/react";
import { CardPreviewPanel } from "../cards/CardPreviewPanel";
import { ChroniclePanel } from "../chronicle/ChroniclePanel";
import type { MatchChatClient } from "../match-session/match-chat-client";
import { ChatPanel } from "./ChatPanel";
import type { Panel } from "./layout";
import { ReadingPosition } from "./reading-position";
import { Divider, useRailSizes } from "./Divider";
import type { MatchWindows } from "./useMatchWindows";

const icons = { preview: Image, chronicle: History, chat: MessageSquare };

export function ChatUnread({ chat }: { chat: MatchChatClient }) {
  const count = useSyncExternalStore(chat.subscribe, chat.unread, chat.unread);
  const t = useTranslations("MatchRail");
  return count ? (
    <span
      role="status"
      className="chatUnread"
      aria-label={t("unread", { count })}
      title={t("unread", { count })}
    >
      {count}
    </span>
  ) : null;
}

type Controls = { rail: MatchWindows; chat: MatchChatClient | null };

export function RailMenu({
  rail,
  chat,
  resetWidth,
}: Controls & { resetWidth(): void }) {
  const t = useTranslations("MatchRail");
  const menu = useRef<HTMLDivElement>(null);
  return (
    <>
      <button
        className="button iconOnly railMenuToggle"
        type="button"
        aria-label={t("layout")}
        title={t("layout")}
        popoverTarget="match-rail-menu"
      >
        <PanelsTopLeft size={16} />
        {chat && <ChatUnread chat={chat} />}
      </button>
      <div
        popover="auto"
        ref={menu}
        className="panel railMenu"
        id="match-rail-menu"
      >
        <strong>{t("layout")}</strong>
        {rail.available.map((id) => {
          const out = rail.popups.has(id);
          const Icon = out ? PanelRightOpen : ExternalLink;
          return (
            <button
              key={id}
              type="button"
              data-preferred={
                (!out && rail.layout.preferred.includes(id)) || undefined
              }
              onClick={() => {
                menu.current?.hidePopover();
                if (out) rail.dock(id);
                else rail.open(id);
              }}
            >
              <Icon size={15} />
              {t(out ? "dock" : "detach", { panel: t(id) })}
              {id === "chat" && chat && <ChatUnread chat={chat} />}
              {!out && rail.layout.preferred.includes(id) && (
                <small>{t("preferred")}</small>
              )}
            </button>
          );
        })}
        <button
          type="button"
          onClick={() => {
            menu.current?.hidePopover();
            rail.reset();
            resetWidth();
          }}
        >
          <RotateCcw size={15} />
          {t("reset")}
        </button>
      </div>
    </>
  );
}

function PanelHeader({
  id,
  rail,
  chat,
  description,
}: Controls & { id: Panel; description?: string | undefined }) {
  const t = useTranslations("MatchRail");
  const out = rail.popups.has(id);
  const collapsed = !out && rail.layout.collapsed[id];
  const Icon = icons[id];
  const Chevron = collapsed ? ChevronDown : ChevronUp;
  const WindowIcon = out ? PanelRightOpen : ExternalLink;
  const title = t(id);
  const flip = t(collapsed ? "expand" : "collapse", { panel: title });
  const move = t(out ? "dock" : "detach", { panel: title });
  const caption = (
    <>
      <Icon size={14} />
      <span>{title}</span>
      {id === "chat" && chat && <ChatUnread chat={chat} />}
    </>
  );
  return (
    <header className="railTitle" data-rail-title={id}>
      {out ? (
        <strong>{caption}</strong>
      ) : (
        <button
          type="button"
          className={id + "Toggle"}
          aria-label={flip}
          aria-description={description}
          title={description ? flip + " · " + description : flip}
          aria-expanded={!collapsed}
          onClick={() => rail.toggle(id)}
        >
          {caption}
          <Chevron className="railChevron" size={15} />
        </button>
      )}
      <button
        className="railMove"
        type="button"
        onClick={() => (out ? rail.dock(id) : rail.open(id))}
        title={move}
        aria-label={move}
      >
        <WindowIcon size={14} />
      </button>
    </header>
  );
}

export function MatchPanels({
  rail,
  chat,
  preview,
  chronicle,
}: Controls & {
  preview: Omit<
    ComponentProps<typeof CardPreviewPanel>,
    "onCollapsed" | "collapsed"
  >;
  chronicle: ComponentProps<typeof ChroniclePanel>;
}) {
  const t = useTranslations("MatchRail");
  const groups = useState(() => new Set<string>());
  const [history] = useState(() => new ReadingPosition("top"));
  const [messages] = useState(() => new ReadingPosition("bottom"));
  useRailSizes(rail);
  const { host, layout } = rail;
  const contents = (id: Panel) => {
    const collapsed = !rail.popups.has(id) && layout.collapsed[id];
    const header = (description?: string) => (
      <PanelHeader id={id} rail={rail} chat={chat} description={description} />
    );
    switch (id) {
      case "preview":
        return (
          <CardPreviewPanel
            {...preview}
            header={header()}
            collapsed={collapsed}
            onCollapsed={() => rail.toggle(id)}
          />
        );
      case "chronicle":
        return (
          <ChroniclePanel
            {...chronicle}
            rail={{ header, collapsed, groups, reading: history }}
          />
        );
      case "chat":
        return (
          chat && (
            <ChatPanel
              chat={chat}
              collapsed={collapsed}
              header={header()}
              reading={messages}
            />
          )
        );
    }
  };
  return (
    <>
      {rail.blocked && (
        <div role="alert" className="notice railBlocked">
          {t("blocked", { panel: t(rail.blocked) })}
          <button
            type="button"
            className="button iconOnly"
            aria-label={t("close")}
            onClick={rail.clearBlocked}
          >
            <X size={14} />
          </button>
        </div>
      )}
      {host &&
        rail.inline.length > 0 &&
        createPortal(
          <>
            <Divider rail={rail} />
            {rail.inline.map((id, index) => {
              const before =
                !layout.collapsed[id] &&
                rail.inline
                  .slice(0, index)
                  .filter((p) => !layout.collapsed[p])
                  .at(-1);
              return (
                <Fragment key={id}>
                  {before && <Divider rail={rail} pair={[before, id]} />}
                  {contents(id)}
                </Fragment>
              );
            })}
          </>,
          host,
          "inline",
        )}
      {rail.available.map((id) => {
        const popup = rail.popups.get(id);
        return popup ? createPortal(contents(id), popup.host, id) : null;
      })}
    </>
  );
}
