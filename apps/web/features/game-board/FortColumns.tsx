"use client";
import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";
import { Maximize2 } from "lucide-react";
import { useTranslations, useLocale } from "use-intl/react";
import { normalizeActionPresentationLocale } from "../../i18n/action-presentation";
import { localizedServerDisplayLabel } from "../../app/action-board-ui";
import type { PlayerView } from "../../lib/presented-player-view";
import { fortColumnsOverflow } from "./card-row-fit";
import { useBoardLayout, useWideBoard } from "./BoardLayout";

export function scrollToFort(fort: HTMLElement, focus: boolean) {
  const target =
    fort.querySelector<HTMLElement>(".iceCardSlot:has(.runPositionFrame)") ??
    fort.querySelector<HTMLElement>(".fortPileLane") ??
    fort.querySelector<HTMLElement>(".rootLane") ??
    fort;
  if (focus)
    fort
      .querySelector<HTMLButtonElement>(".serverContextButton")
      ?.focus({ preventScroll: true });
  target.scrollIntoView({ block: "center", inline: "center" });
  const app = fort.closest(".activeMatch");
  if (!app) return;
  const bottom =
    app
      .querySelector(".phoneBoardBar, .desktopHandPanel")
      ?.getBoundingClientRect().top ?? window.innerHeight;
  const top = Math.max(
    app.querySelector(".activeMatchChrome")?.getBoundingClientRect().bottom ??
      0,
    app.querySelector(".fortNav")?.getBoundingClientRect().bottom ?? 0,
  );
  const rect = target.getBoundingClientRect();
  if (rect.bottom > bottom - 8 || rect.top < top + 8)
    window.scrollBy(0, rect.top + rect.height / 2 - (top + bottom) / 2);
}

export function FortColumns({
  view,
  servers,
  children,
  style,
}: {
  view: PlayerView;
  servers: PlayerView["servers"];
  children: ReactNode;
  style: CSSProperties;
}) {
  const row = useRef<HTMLDivElement>(null);
  const [overflow, setOverflow] = useState(false);
  useLayoutEffect(() => {
    const scroller = row.current!;
    const measure = () => {
      const columns = scroller.querySelector(".serverRow.columns");
      setOverflow(columns !== null && fortColumnsOverflow(columns));
    };
    const observer = new ResizeObserver(measure);
    observer.observe(scroller);
    for (const fort of scroller.querySelectorAll("article[data-server-id]"))
      observer.observe(fort);
    measure();
    return () => observer.disconnect();
  }, [servers]);
  const { phone } = useBoardLayout();
  const wide = useWideBoard();
  const t = useTranslations("Board.layout");
  const locale = normalizeActionPresentationLocale(useLocale());
  const label = (id: string) => localizedServerDisplayLabel(id, locale);
  const run = view.run?.attackedServerId;
  function go(id: string, focus = false) {
    const fort = Array.from(
      row.current!.querySelectorAll<HTMLElement>("article[data-server-id]"),
    ).find((el) => el.dataset.serverId === id);
    if (fort) scrollToFort(fort, focus);
  }
  useLayoutEffect(() => {
    const section = row.current!.parentElement!;
    const strip = section.closest(".phoneBoard")?.querySelector(".opponentBar");
    if (!strip) return;
    const update = () =>
      section.style.setProperty(
        "--fort-nav-top",
        strip.getBoundingClientRect().height + "px",
      );
    const observer = new ResizeObserver(update);
    observer.observe(strip);
    update();
    return () => observer.disconnect();
  }, [phone]);
  const ice = view.run?.position;
  const position = ice?.kind === "ice" ? ice.iceIndex : null;
  useEffect(() => {
    if (!run) return;
    const frame = requestAnimationFrame(() => go(run));
    return () => cancelAnimationFrame(frame);
  }, [run, position]);
  return (
    <section
      className="fortColumns"
      data-viewer={view.side}
      data-wide={wide || undefined}
      style={style}
    >
      {overflow && (
        <div className="fortNav">
          <select
            aria-label={t("fort")}
            value=""
            onChange={(event) => go(event.target.value, true)}
          >
            <option value="" disabled>
              {t("fort")}
            </option>
            {servers.map((server) => (
              <option key={server.id} value={server.id}>
                {label(server.id)} · {server.ice.length} ICE
              </option>
            ))}
          </select>
        </div>
      )}
      <div
        ref={row}
        className="fortScroller"
        tabIndex={overflow ? 0 : undefined}
        role="region"
        aria-label={t("columns")}
      >
        {children}
      </div>
    </section>
  );
}

export function FortContents({
  label,
  count,
  children,
  preview,
  autoChoice,
  archive = false,
  style,
}: {
  label: string;
  count: number;
  children: ReactNode;
  preview?: ReactNode | ((open: () => void) => ReactNode);
  autoChoice: string | number | undefined;
  archive?: boolean;
  style: CSSProperties;
}) {
  const t = useTranslations("Board.layout");
  const dialog = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const [opened, setOpened] = useState(false);
  const title = t("title", { fort: label });
  const open = () => setOpened(true);
  useEffect(() => {
    setOpened(autoChoice !== undefined);
  }, [autoChoice]);
  useLayoutEffect(() => {
    if (!opened) return;
    const panel = dialog.current!;
    panel.showModal();
    return () => panel.close();
  }, [opened]);
  const close = () => {
    setOpened(false);
    trigger.current?.focus({ preventScroll: true });
  };
  return (
    <>
      <div className="fortStack">
        {preview && (
          <div inert={!archive} className="fortPreview" aria-hidden="true">
            {typeof preview === "function" ? preview(open) : preview}
          </div>
        )}
        <button
          type="button"
          ref={trigger}
          className="button fortExpand"
          aria-haspopup="dialog"
          aria-label={title + " · " + count}
          title={archive ? title : undefined}
          onClick={open}
        >
          {archive ? (
            <Maximize2 size={16} aria-hidden="true" />
          ) : (
            t("installed", { count })
          )}
        </button>
      </div>
      {opened && (
        <dialog
          className="fortContents"
          aria-label={title}
          ref={dialog}
          onCancel={(e) => {
            e.preventDefault();
            close();
          }}
          onClick={(e) => {
            if (e.target === e.currentTarget) close();
          }}
        >
          <section>
            <header>
              <strong>{title}</strong>
              <button className="button" type="button" onClick={close}>
                {t("close")}
              </button>
            </header>
            <div
              className={
                "lane fortDetails" + (archive ? " archiveDetails" : "")
              }
              style={style}
            >
              {children}
            </div>
          </section>
        </dialog>
      )}
    </>
  );
}
