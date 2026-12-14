import type { PlayerView } from "../../lib/presented-player-view";
import { ActiveServerGrid } from "./ActiveServerGrid";
import { ScoredAgendaOverlay } from "./ScoredAgendaOverlay";
import {
  attachedSpareParts,
  groupRunnerRigCards,
} from "../../app/action-board-ui";
import { ActiveRunnerZoneBoard } from "./ActiveRunnerZoneBoard";
import { RunnerRigStrip } from "./RunnerBoardStrips";
import { SpecialZonesStrip } from "./SpecialZonesStrip";

const noop = () => {};
export function SparePartBoard({
  view,
  selected,
  compact = false,
}: {
  view: PlayerView;
  selected: string;
  compact?: boolean;
}) {
  return (
    <>
      <SpecialZonesStrip
        view={view}
        cardDetailsById={{}}
        displayMode="text-card"
        compact={compact}
        onAction={noop}
      />
      {view.side === "runner" ? (
        <ActiveRunnerZoneBoard
          view={view}
          actionDisabled={false}
          activeHighlight={null}
          selectedActionContext={{
            kind: "card",
            id: selected,
            label: "Source",
          }}
          selectedDiscardOptionIdSet={new Set()}
          handCardsStyle={{}}
          zoneCardsStyle={{}}
          cardDisplayMode="text-card"
          boardZoneCollapsedFor={() => false}
          toggleBoardZoneCollapsed={noop}
          cardActionsFor={(card) =>
            view.legalActions.filter((a) => a.source === card.instanceId)
          }
          enrichCard={(card) => card}
          discardOptionForCard={() => null}
          toggleDiscardOption={noop}
          fieldChoiceCardProps={() => ({})}
          onAction={noop}
          onFocus={noop}
          onActionContextSelect={noop}
          ownRigGroups={groupRunnerRigCards(view.own.rig ?? [])}
          ownRigCardsStyle={{}}
          paymentSupportPreselection={null}
          onTogglePaymentSupportAbility={noop}
        />
      ) : (
        <RunnerRigStrip
          view={view}
          cardDetailsById={{}}
          displayMode="text-card"
          selectedContext={null}
          contextualActions={[]}
          actionDisabled
          onFocus={noop}
          onActionContext={noop}
          onAction={noop}
        />
      )}
    </>
  );
}

export function CorpSparePartBoard({ view }: { view: PlayerView }) {
  const corp = view.side === "corp" ? view.own : view.opponent;
  return (
    <>
      <SpecialZonesStrip
        view={view}
        cardDetailsById={{}}
        displayMode="text-card"
        compact
      />
      <ActiveServerGrid
        view={view}
        actionDisabled
        activeHighlight={null}
        selectedActionContext={null}
        selectedDiscardOptionIdSet={new Set()}
        handCardsStyle={{}}
        zoneCardsStyle={{}}
        cardDisplayMode="text-card"
        boardZoneCollapsedFor={() => false}
        toggleBoardZoneCollapsed={noop}
        cardActionsFor={() => []}
        enrichCard={(card) => card}
        discardOptionForCard={() => null}
        toggleDiscardOption={noop}
        fieldChoiceCardProps={() => ({})}
        onAction={noop}
        onFocus={noop}
        onActionContextSelect={noop}
        boardLaneStyle={{}}
        activeRunTargetIds={[]}
        activeRunIceId={null}
        viewedApproachIceId={null}
        viewedInstalledExposeCardId={null}
        exposedCardHighlightIds={new Set()}
        scoreAreaCardsBySide={() => corp.scoreArea}
        onSelectActionContext={noop}
      />
      <ScoredAgendaOverlay
        side="corp"
        cards={corp.scoreArea}
        spareParts={attachedSpareParts(view)}
        agendaPoints={corp.agendaPoints}
        agendaPointsToWin={7}
        open
        position={{ kind: "default" }}
        cardDisplayMode="text-card"
        enrichCard={(card) => card}
        cardActionsFor={() => []}
        actionDisabled
        selectedContext={null}
        onAction={noop}
        onClose={noop}
        onPosition={noop}
      />
    </>
  );
}
