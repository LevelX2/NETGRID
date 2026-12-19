"use client";
import type { ReactNode, Ref } from "react";
import type { ChronicleWidth } from "@netgrid/shared";
import { observeMatchViewport } from "../app-shell/ActiveMatchChrome";
import { BoardCardTable, type BoardCardTableState } from "./board-card-order";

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
  specialZones: ReactNode;
  children: ReactNode;
  logContent: ReactNode;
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
  specialZones,
  children,
  logContent,
  phoneBar,
  desktopHand,
}: GameScreenProps) {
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
          <div className="panel actionDock">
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
      ) : (
        <aside className="log panel rightRail">
          {!rightRailCollapsed && logContent}
        </aside>
      )}
      {desktopHand}
    </div>
  );
  return (
    <BoardCardTable.Provider value={cardTable ?? null}>
      {screen}
    </BoardCardTable.Provider>
  );
}
