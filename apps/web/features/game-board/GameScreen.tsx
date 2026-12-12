"use client";
import type { ReactNode, Ref } from "react";
import type { ChronicleWidth } from "@netgrid/shared";
type GameScreenProps = {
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
  return (
    <div
      className={`main chronicle-${chronicleWidth}${rightRailCollapsed ? " rightRailCollapsed" : ""}`}
      data-testid="active-game"
    >
      <aside className="column panel sidePanel" ref={statusPanelsRef}>
        {!playerBars && opponentPanel}
        {pacing}
        {!phoneBoard && inlineRun && runWindow}
        {!phoneBoard && actions}
        {playerBars ? scoredActions : playerPanel}
        {specialZones}
      </aside>
      <section className="board boardPanel" data-testid="active-board">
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
}
