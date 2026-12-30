"use client";
import {
  useLayoutEffect,
  useRef,
  type FocusEvent,
  type ReactNode,
  type Ref,
} from "react";
import type { ChronicleWidth } from "@netgrid/shared";
import { observeMatchViewport } from "../app-shell/ActiveMatchChrome";
import { BoardCardTable, type BoardCardTableState } from "./board-card-order";

// In the page-scrolling layout Firefox can focus a button behind either
// fixed edge. Let native Tab navigation finish before adjusting the viewport.
function revealDockAction({
  currentTarget: dock,
  target,
}: FocusEvent<HTMLDivElement>) {
  if (
    !target.matches(":focus-visible") ||
    window.matchMedia("(min-width: 1181px)").matches
  )
    return;
  const header = dock.querySelector<HTMLElement>(
    ":scope > .turnDecisionHeader, .runTimelineHead:has(.runTimelineTurnStatus)",
  );
  if (!header || header.contains(target)) return;
  requestAnimationFrame(() => {
    if (document.activeElement !== target || !header.isConnected) return;
    const rect = target.getBoundingClientRect();
    const bar = dock
      .closest(".main")
      ?.querySelector(".desktopHandPanel .playerBar");
    const focusGap = 6; // 3px outline, 2px offset and 1px clearance
    const top = header.getBoundingClientRect().bottom + focusGap;
    const bottom =
      (bar?.getBoundingClientRect().top ?? window.innerHeight) - focusGap;
    if (rect.top < top) window.scrollBy(0, Math.floor(rect.top - top));
    else if (rect.bottom > bottom)
      window.scrollBy(0, Math.ceil(rect.bottom - bottom));
  });
}

function observeBoardTop(board: HTMLElement | null) {
  if (!board) return;
  const main = board.parentElement!;
  const update = () => {
    const top = `${Math.max(0, Math.ceil(board.getBoundingClientRect().top))}px`;
    if (main.style.getPropertyValue("--board-top") !== top)
      main.style.setProperty("--board-top", top);
  };
  // Notices above the grid can move it without resizing the board itself.
  const observer = new ResizeObserver(update);
  observer.observe(main.parentElement!);
  observer.observe(main);
  const stop = observeMatchViewport(update);
  return () => {
    stop();
    observer.disconnect();
    main.style.removeProperty("--board-top");
  };
}

type GameScreenProps = {
  cardTable?: BoardCardTableState;
  chronicleWidth: ChronicleWidth;
  rightRailCollapsed: boolean;
  statusPanelsRef: Ref<HTMLElement>;
  phoneBoard: boolean;
  playerBars: boolean;
  inlineRun: boolean;
  opponentPanel: ReactNode;
  playerPanel: ReactNode;
  scoredActions: ReactNode;
  matchClock: ReactNode;
  pacing: ReactNode;
  runWindow: ReactNode;
  actions: ReactNode;
  actionStatus?: ReactNode;
  offerKey?: string | undefined;
  specialZones: ReactNode;
  children: ReactNode;
  railRef: Ref<HTMLElement>;
  phoneBar: ReactNode;
  desktopHand: ReactNode;
};
export function GameScreen({
  cardTable,
  chronicleWidth,
  rightRailCollapsed,
  statusPanelsRef,
  phoneBoard,
  playerBars,
  inlineRun,
  opponentPanel,
  playerPanel,
  scoredActions,
  matchClock,
  pacing,
  runWindow,
  actions,
  actionStatus,
  offerKey,
  specialZones,
  children,
  railRef,
  phoneBar,
  desktopHand,
}: GameScreenProps) {
  const dockRef = useRef<HTMLDivElement>(null);
  // Start a new offer at its bottom edge, without following subsequent
  // manual scrolling, stealing keyboard focus or scrolling the page.
  useLayoutEffect(() => {
    const dock = dockRef.current;
    if (!dock || !offerKey || !window.matchMedia("(min-width: 1181px)").matches)
      return;
    if (
      dock.querySelector("[data-preferred-action], [data-reserve-action]") &&
      !dock.querySelector(":focus-visible")
    )
      dock.scrollTop = dock.scrollHeight;
  }, [offerKey, phoneBoard, inlineRun]);
  const screen = (
    <div
      className={`main chronicle-${chronicleWidth}${rightRailCollapsed ? " rightRailCollapsed" : ""}`}
      data-testid="active-game"
    >
      <aside className="column panel sidePanel" ref={statusPanelsRef}>
        <div className="panel sidePanelInfo">
          {!playerBars && opponentPanel}
          {pacing}
          {playerBars ? scoredActions : playerPanel}
          {specialZones}
        </div>
        {!phoneBoard && (
          <div
            ref={dockRef}
            className="panel actionDock"
            onFocus={revealDockAction}
          >
            {actionStatus}
            {inlineRun && runWindow}
            {actions}
          </div>
        )}
      </aside>
      <section
        ref={observeBoardTop}
        className="board boardPanel"
        data-testid="active-board"
      >
        {!playerBars && matchClock}
        {children}
      </section>
      {phoneBoard ? (
        phoneBar
      ) : !rightRailCollapsed ? (
        <aside className="log panel rightRail matchRail" ref={railRef} />
      ) : null}
      {desktopHand}
    </div>
  );
  return (
    <BoardCardTable.Provider value={cardTable ?? null}>
      {screen}
    </BoardCardTable.Provider>
  );
}
