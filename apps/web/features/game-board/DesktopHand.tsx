import {
  Children,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";
import { useLocale, useTranslations } from "use-intl/react";
import type { Side } from "@netgrid/shared";

import { normalizeActionPresentationLocale } from "../../i18n/action-presentation";
import {
  localizedServerDisplayLabel,
  serverDisplayLabel,
} from "../../app/action-board-ui";
import type { PlayerView } from "../../lib/presented-player-view";
import { HandCardsRow } from "./ZoneFrame";
import {
  HAND_CARD_ROW_GAP_PX,
  handCardRowPreferredWidth,
} from "./hand-card-layout";

const DESKTOP_HAND_MEDIA = "(min-width: 1181px) and (min-height: 640px)";

export function useDesktopHandEnabled(enabled: boolean) {
  const [fits, setFits] = useState(false);

  useEffect(() => {
    if (!enabled) return;
    const media = window.matchMedia(DESKTOP_HAND_MEDIA);
    const update = () => setFits(media.matches);
    update();
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, [enabled]);

  return enabled && fits;
}

export function DesktopHand({
  status,
  statusOnly = false,
  side,
  count,
  limit,
  highlighted,
  children,
}: {
  status?: ReactNode;
  statusOnly?: boolean;
  side: Side;
  count: number;
  limit: number;
  highlighted: boolean;
  children: ReactNode;
}) {
  const runnerT = useTranslations("Board.runnerZones");
  const serverT = useTranslations("Board.servers");
  const panelRef = useRef<HTMLElement>(null);
  const [height, setHeight] = useState(0);
  const label = side === "corp" ? serverDisplayLabel("hq") : runnerT("grip");

  useLayoutEffect(() => {
    const panel = panelRef.current;
    if (!panel) return;
    const main = panel.closest<HTMLElement>(".main")!;
    const bar = panel.querySelector<HTMLElement>(".playerBar");
    const cards = panel.querySelector<HTMLElement>(".desktopHandCards");
    const rail = main.querySelector<HTMLElement>(".sidePanel");
    const board = main.querySelector<HTMLElement>(".boardPanel");
    const measure = () => {
      if (cards && board) {
        const rect = board.getBoundingClientRect();
        const offset = (rect.left + rect.right - document.documentElement.clientWidth) / 2;
        panel.style.setProperty("--hand-offset", offset + "px");
      }
      const height = Math.ceil(panel.getBoundingClientRect().height);
      setHeight(height);
      const overlapsRail =
        cards &&
        rail &&
        cards.getBoundingClientRect().left < rail.getBoundingClientRect().right;
      main.style.setProperty(
        "--hand-overlap-height",
        `${overlapsRail ? height - (bar?.offsetHeight ?? 0) : 0}px`,
      );
      main.style.setProperty(
        "--match-footer-height",
        `${bar?.offsetHeight ?? 0}px`,
      );
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(panel);
    if (bar) observer.observe(bar);
    if (cards) observer.observe(cards);
    if (rail) observer.observe(rail);
    if (cards && board) observer.observe(board);
    observer.observe(main);
    return () => {
      observer.disconnect();
      main.style.removeProperty("--match-footer-height");
      main.style.removeProperty("--hand-overlap-height");
    };
  }, [Boolean(status), !statusOnly && count > 0]);

  return (
    <div className="desktopHandSpace" style={{ height }}>
      <section
        ref={panelRef}
        className="desktopHandPanel"
        data-details={status ? true : undefined}
        aria-label={label}
      >
        {!statusOnly && count > 0 ? (
          <div className="desktopHandCards">{children}</div>
        ) : null}
        <div
          className={
            status ? `playerBar handValues side-${side}` : "handCountOnly"
          }
        >
          {status}
          {!statusOnly && (
            <span
              className="desktopHandCount"
              data-highlighted={highlighted || undefined}
            >
              {serverT("handCount", { count, limit })}
            </span>
          )}
        </div>
      </section>
    </div>
  );
}

export function HandContext({
  info,
  selectedCount,
}: {
  info: PlayerView;
  selectedCount: number;
}) {
  const locale = normalizeActionPresentationLocale(useLocale());
  const t = useTranslations("Board.layout");
  if (info.pendingChoice?.side === info.side)
    return (
      <span className="handContext">
        {t("choice")} · {selectedCount}/{info.pendingChoice.maxSelections}
      </span>
    );
  if (!info.run) return null;
  const { attackedServerId, position } = info.run;
  return (
    <span className="handContext">
      {t("run", {
        fort: localizedServerDisplayLabel(attackedServerId, locale),
      })}
      {position?.kind === "ice" ? " · ICE " + (position.iceIndex + 1) : ""}
    </span>
  );
}

const DESKTOP_HAND_CARD_STEP_PX = 38;
const DESKTOP_HAND_MAX_ANGLE_DEG = 6;
const DESKTOP_HAND_MAX_DROP_PX = 12;

export function DesktopHandFan({
  style,
  children,
}: {
  style: CSSProperties;
  children: ReactNode;
}) {
  const count = Children.count(children);
  const steps = Math.max(0, count - 1);
  const spread = Math.min(steps / 4, 1);
  const preferredWidthInCards = handCardRowPreferredWidth({
    cardWidth: 1,
    cardGap: 0,
    count,
  });
  const rowStyle = {
    ...style,
    "--desktop-hand-preferred-run": `calc(var(--cards-min-width, 108px) * ${preferredWidthInCards} + ${steps * HAND_CARD_ROW_GAP_PX}px)`,
    "--desktop-hand-minimum-run": `${steps * DESKTOP_HAND_CARD_STEP_PX}px`,
  } as CSSProperties;

  return (
    <HandCardsRow
      className="desktopHandFan"
      style={rowStyle}
      count={count}
      minimumVisibleStep={DESKTOP_HAND_CARD_STEP_PX}
    >
      {Children.map(children, (card, index) => {
        const position = steps > 0 ? (2 * index) / steps - 1 : 0;
        const cardStyle = {
          "--desktop-hand-angle": `${DESKTOP_HAND_MAX_ANGLE_DEG * spread * position}deg`,
          "--desktop-hand-drop": `${DESKTOP_HAND_MAX_DROP_PX * spread * position ** 2}px`,
        } as CSSProperties;
        return (
          <div className="desktopHandFanCard" style={cardStyle}>
            {card}
          </div>
        );
      })}
    </HandCardsRow>
  );
}
