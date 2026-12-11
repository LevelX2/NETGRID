import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useTranslations } from "use-intl/react";
import type { Side } from "@netgrid/shared";

import { serverDisplayLabel } from "../../app/action-board-ui";
import { zoneSideClass } from "./ZoneFrame";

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
  side,
  count,
  limit,
  highlighted,
  children,
}: {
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
    const measure = () =>
      setHeight(Math.ceil(panel.getBoundingClientRect().height));
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(panel);
    return () => observer.disconnect();
  }, []);

  return (
    <div className="desktopHandSpace" style={{ height }}>
      <section
        ref={panelRef}
        className={`desktopHandPanel${highlighted ? " cueHighlightSoft" : ""}`}
        aria-label={label}
      >
        <div className="desktopHandHeading">
          <strong className={zoneSideClass(side)}>{label}</strong>
          <span>{serverT("handCount", { count, limit })}</span>
        </div>
        {count > 0 ? <div className="desktopHandCards">{children}</div> : null}
      </section>
    </div>
  );
}
