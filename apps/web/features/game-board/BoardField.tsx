"use client";
import type { Winner } from "@netgrid/shared";
import type { ComponentProps } from "react";
import { Sparkles } from "lucide-react";
import { useTranslations } from "use-intl/react";
import { RunnerOpponentZonesStrip, RunnerRigStrip } from "./RunnerBoardStrips";
import { useBoardLayout } from "./BoardLayout";
import { CyberDeck } from "./CyberDeck";
import { ActiveServerGrid } from "./ActiveServerGrid";
import { ActiveRunnerZoneBoard } from "./ActiveRunnerZoneBoard";
type Server = ComponentProps<typeof ActiveServerGrid>;
type Runner = ComponentProps<typeof ActiveRunnerZoneBoard>;
type Shared = Pick<
  Server,
  | "view"
  | "desktopHandEnabled"
  | "actionDisabled"
  | "playableHandHighlightEnabled"
  | "activeHighlight"
  | "selectedActionContext"
  | "selectedDiscardOptionIdSet"
  | "handCardsStyle"
  | "zoneCardsStyle"
  | "cardDisplayMode"
  | "boardZoneCollapsedFor"
  | "toggleBoardZoneCollapsed"
  | "cardActionsFor"
  | "enrichCard"
  | "discardOptionForCard"
  | "toggleDiscardOption"
  | "fieldChoiceCardProps"
  | "onAction"
  | "onFocus"
  | "onActionContextSelect"
>;
export function BoardField({
  shared,
  servers,
  runner,
  winner,
  cardDetailsById,
  contextualActions,
}: {
  shared: Shared;
  servers: Omit<Server, keyof Shared>;
  runner: Omit<Runner, keyof Shared>;
  winner: Winner | undefined | null;
  cardDetailsById: ComponentProps<typeof RunnerRigStrip>["cardDetailsById"];
  contextualActions: ComponentProps<typeof RunnerRigStrip>["contextualActions"];
}) {
  const gameT = useTranslations("Board.page");
  const rigProps = {
    view: shared.view,
    cardDetailsById,
    displayMode: shared.cardDisplayMode,
    selectedContext: shared.selectedActionContext,
    contextualActions,
    actionDisabled: shared.actionDisabled,
    onFocus: shared.onFocus,
    onActionContext: shared.onActionContextSelect,
    onAction: shared.onAction,
  };
  const { columns } = useBoardLayout();
  const zones = (
    <>
      <RunnerOpponentZonesStrip
        {...rigProps}
        highlightedZone={shared.activeHighlight}
      />
      <RunnerRigStrip
        {...rigProps}
        highlightedZone={shared.activeHighlight}
        fieldChoiceCardProps={shared.fieldChoiceCardProps}
      />
    </>
  );
  return (
    <>
      {shared.view.side === "corp" ? (
        <section
          className="opponentRunnerBoardStrip"
          aria-label={gameT("runnerArea")}
        >
          {columns ? <CyberDeck viewer="corp">{zones}</CyberDeck> : zones}
        </section>
      ) : (
        <RunnerRigStrip
          {...rigProps}
          fieldChoiceCardProps={shared.fieldChoiceCardProps}
        />
      )}
      {winner ? (
        <div className="runBar">
          <Sparkles size={18} />
          <span className="winner">
            {gameT("winner", {
              winner: gameT(`winnerSide.${winner}`),
            })}
          </span>
        </div>
      ) : null}
      <ActiveServerGrid {...shared} {...servers} />
      <section className="section panel boardSection zoneBoardSection">
        <ActiveRunnerZoneBoard {...shared} {...runner} />
      </section>
    </>
  );
}
