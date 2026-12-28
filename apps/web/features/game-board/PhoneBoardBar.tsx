"use client";

import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { useTranslations } from "use-intl/react";
import type { PlayerView } from "../../lib/presented-player-view";

type Panel = "hand" | "decision" | "log" | null;

export function PhoneBoardBar({
  view,
  hand,
  decision,
  handRequired,
  status,
  turnStatus,
  log,
  logBadge,
  restoreLog,
  logOpen,
  onLog,
  serverContext,
  repairActive,
}: {
  view: PlayerView;
  hand: ReactNode;
  decision: ReactNode;
  handRequired: boolean;
  status?: ReactNode;
  turnStatus?: ReactNode;
  log: ReactNode;
  logBadge?: ReactNode;
  restoreLog?: (() => void) | undefined;
  logOpen: boolean;
  onLog: (open: boolean) => void;
  serverContext: string | null;
  repairActive: boolean;
}) {
  const t = useTranslations("Board.layout");
  const choice =
    view.pendingChoice?.side === view.side ? view.pendingChoice : null;
  const request = choice
    ? "choice-" + choice.choiceId
    : repairActive
      ? "repair"
      : serverContext
        ? "server-" + serverContext
        : null;
  const [manual, setManual] = useState<Panel>(null);
  const [override, setOverride] = useState<{
    request: string;
    panel: Panel;
  } | null>(null);
  const [height, setHeight] = useState(0);
  const ref = useRef<HTMLElement>(null);
  const automatic = handRequired ? "hand" : "decision";
  const panel = logOpen
    ? "log"
    : request
      ? override?.request === request
        ? override.panel
        : automatic
      : manual;
  const toggle = (next: Panel) => {
    const desired = panel === next ? null : next;
    onLog(desired === "log");
    if (request) setOverride({ request, panel: desired });
    else setManual(desired);
  };
  useLayoutEffect(() => {
    setOverride(null);
    if (request) onLog(false);
  }, [request, onLog]);
  useLayoutEffect(() => {
    const bar = ref.current!;
    const update = () => {
      const height = Math.ceil(bar.getBoundingClientRect().height);
      const log = bar.querySelector<HTMLElement>(".phoneLog");
      if (log)
        bar.style.setProperty(
          "--phone-controls",
          height - log.offsetHeight + "px",
        );
      setHeight(height);
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(bar);
    const viewport = window.visualViewport;
    const align = () => {
      if (!viewport) return;
      bar.style.bottom =
        Math.max(0, window.innerHeight - viewport.height - viewport.offsetTop) +
        "px";
      bar.style.setProperty("--phone-visible-height", viewport.height + "px");
    };
    align();
    viewport?.addEventListener("resize", align);
    viewport?.addEventListener("scroll", align);
    return () => {
      observer.disconnect();
      viewport?.removeEventListener("resize", align);
      viewport?.removeEventListener("scroll", align);
    };
  }, []);
  const rig = () => {
    toggle(null);
    const target = ref.current
      ?.closest(".main")
      ?.querySelector<HTMLElement>(".runnerRigZone");
    target?.scrollIntoView({ block: "center" });
  };
  return (
    <div className="phoneBarSpace" style={{ height }}>
      <section
        ref={ref}
        className="phoneBoardBar"
        onKeyDown={(e) => {
          if (e.key === "Escape" && panel) toggle(null);
        }}
      >
        <div className="phoneHand" hidden={panel !== "hand"}>
          {hand}
        </div>
        <div className="phoneDecision" hidden={panel !== "decision"}>
          {decision}
        </div>
        {logOpen && <div className="phoneLog">{log}</div>}
        {status && (
          <div className={`playerBar handValues side-${view.side}`}>
            {status}
          </div>
        )}
        {turnStatus}
        <nav aria-label={t("layout")}>
          <button
            type="button"
            className="button"
            aria-expanded={panel === "hand"}
            data-choice-inspection=""
            onClick={() => toggle("hand")}
          >
            {t("hand")} {view.own.gripOrHq.length}/{view.own.maxHandSize}
          </button>
          <button
            type="button"
            className="button"
            data-choice-inspection=""
            onClick={rig}
          >
            {t("rig")}
          </button>
          <button
            type="button"
            className="button"
            aria-expanded={panel === "log"}
            onClick={() => (restoreLog ? restoreLog() : toggle("log"))}
          >
            {t("log")}
            {logBadge}
          </button>
          <button
            type="button"
            className="button"
            data-required={Boolean(choice || repairActive) || undefined}
            aria-expanded={panel === "decision"}
            onClick={() => toggle("decision")}
          >
            {t(
              choice || repairActive
                ? "choice"
                : view.run
                  ? "timeline"
                  : "actions",
            )}
          </button>
        </nav>
      </section>
    </div>
  );
}
