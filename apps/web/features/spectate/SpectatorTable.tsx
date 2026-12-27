"use client";

import type { ApiSpectatorView, Side, VisibleCard } from "@netgrid/shared";
import { useMemo, useRef, useState, type ReactNode } from "react";
import { useTranslations } from "use-intl/react";

import {
  attachedSpareParts,
  groupRunnerRigCards,
} from "../../app/action-board-ui";
import type { PublicCardPresentationsById } from "../cards/public-card-presentation";
import type { LegalAction } from "../../lib/presented-player-view";
import type { OverlayPositionPreference } from "../../lib/overlay-position";
import {
  ReadOnlyTurnActionPanel,
  TurnActionSummary,
} from "../actions/LegalActionsPanel";
import { ActiveMatchChrome } from "../app-shell/ActiveMatchChrome";
import {
  useCardImagePreference,
  useCardScaleSettings,
} from "../cards/card-display-settings";
import {
  enrichVisibleCard,
  type DisplayVisibleCard,
} from "../cards/card-view-model";
import type {
  CatalogCardDetail,
  CatalogLoadStatus,
} from "../catalog/catalog-types";
import type { ChronicleCardDetailRequests } from "../chronicle/chronicle-card-detail-context";
import type { useChronicleWidthPreference } from "../chronicle/useChronicleWidthPreference";
import { ActiveHandCards } from "../game-board/ActiveHandCards";
import { BoardField } from "../game-board/BoardField";
import { DesktopHand, useDesktopHandEnabled } from "../game-board/DesktopHand";
import { GameScreen } from "../game-board/GameScreen";
import { ActiveMatchResourceStrip } from "../game-board/ResourceStrip";
import type { FieldChoiceCardProps } from "../game-board/RunnerBoardStrips";
import { RunTimelineOverlay } from "../game-board/RunTimelineOverlay";
import { ScoredAgendaOverlay } from "../game-board/ScoredAgendaOverlay";
import { OpponentPanel, PlayerPanel } from "../game-board/SideStatusPanels";
import { SpecialZonesStrip } from "../game-board/SpecialZonesStrip";
import {
  actionSlotSideForView,
  opponentSide,
} from "../game-board/board-view-helpers";
import { useBoardCardStyles } from "../game-board/useBoardCardStyles";
import { MatchPanels } from "../match-rail/MatchPanels";
import type { MatchWindows } from "../match-rail/useMatchWindows";
import { boardActionCapacities } from "../replay/replay-player-model";
import type { ReplayBoardSettings } from "../replay/replay-board-settings";
import type { useGameplayPreferences } from "../settings/useGameplayPreferences";

const NO_ACTIONS: LegalAction[] = [];
import { computerParticipantName } from "../games/public-games-model";

const NO_IDS = new Set<string>();
const SIDES = ["corp", "runner"] as const satisfies readonly Side[];
const noAction = () => undefined;
const noChoice = (): FieldChoiceCardProps => ({});

/** The current game table with the viewer's own layout and no way to act. */
export function SpectatorTable({
  match,
  chronicleSide = "observer",
  statePanel,
  perspective,
  settings,
  gameplay,
  playerBars,
  inlineRun,
  rail,
  chronicleWidth,
  topbarHeight,
  topbar,
  notices,
  cardDetailsById,
  cardDetailRequests,
  cardPresentationsById,
  cardPresentationStatus,
}: {
  match: Pick<
    ApiSpectatorView,
    | "matchId"
    | "publicEvents"
    | "openHands"
    | "participantNames"
    | "aiSides"
    | "playerViews"
  >;
  chronicleSide?: Side | "observer";
  statePanel?: ReactNode;
  perspective: Side;
  settings: ReplayBoardSettings;
  gameplay: Pick<
    ReturnType<typeof useGameplayPreferences>,
    "handPlacement" | "resourceStripMode"
  >;
  playerBars: boolean;
  inlineRun: boolean;
  rail: MatchWindows;
  chronicleWidth: ReturnType<typeof useChronicleWidthPreference>["width"];
  topbarHeight: number;
  topbar: ReactNode;
  notices: ReactNode;
  cardDetailsById: Record<string, CatalogCardDetail>;
  cardDetailRequests?: ChronicleCardDetailRequests;
  cardPresentationsById: PublicCardPresentationsById;
  cardPresentationStatus: CatalogLoadStatus;
}) {
  const t = useTranslations("Replay");
  const handT = useTranslations("Spectate");
  const boardT = useTranslations("Board.page");
  const { publicEvents, openHands } = match;
  const view = match.playerViews[perspective];
  const otherSide = opponentSide(view.side);
  const cardDisplayMode = settings.cardDisplayMode;
  const [collapsedZones, setCollapsedZones] = useState<Record<string, boolean>>(
    {},
  );
  const [scoreAreaOpen, setScoreAreaOpen] = useState<Record<Side, boolean>>({
    runner: false,
    corp: false,
  });
  const [scoreAreaPositions, setScoreAreaPositions] = useState<
    Record<Side, OverlayPositionPreference>
  >({ runner: { kind: "default" }, corp: { kind: "default" } });
  const [focused, setFocused] = useState<{
    card: DisplayVisibleCard;
    hiddenSide?: Side;
  } | null>(null);
  const statusPanelsRef = useRef<HTMLElement>(null);
  const cardScale = useCardScaleSettings();
  const { cardLanguage } = useCardImagePreference();
  const { handCardsStyle, ownRigCardsStyle, zoneCardsStyle, boardLaneStyle } =
    useBoardCardStyles({
      cardHandScalePercent: cardScale.handPercent,
      cardRigScalePercent: cardScale.rigPercent,
      cardZoneScalePercent: cardScale.zonePercent,
      cardBoardScalePercent: cardScale.boardPercent,
    });
  const actionCapacities = useMemo(
    () => boardActionCapacities(view, publicEvents),
    [view, publicEvents],
  );
  const ownRigGroups = useMemo(
    () =>
      groupRunnerRigCards(view.own.rig ?? [], {
        includeEmptyProgramGroup:
          view.side === "runner" && typeof view.own.memoryLimit === "number",
      }),
    [view],
  );
  const desktopHand = useDesktopHandEnabled(
    openHands && gameplay.handPlacement === "desktop",
  );

  const enrichCard = (card: VisibleCard): DisplayVisibleCard =>
    enrichVisibleCard(card, cardDetailsById, view);
  const focusCard = (card: DisplayVisibleCard, hiddenSide?: Side) =>
    setFocused({ card, ...(hiddenSide ? { hiddenSide } : {}) });
  const seatFor = (side: Side) =>
    side === view.side ? view.own : view.opponent;
  const scoreAreaCardsBySide = (side: Side) => seatFor(side).scoreArea;
  const toggleScoreArea = (side: Side) =>
    setScoreAreaOpen((current) => ({ ...current, [side]: !current[side] }));
  const names: Record<Side, string> = {
    runner: match.aiSides.includes("runner")
      ? computerParticipantName("runner", boardT("runnerAi"), match.participantNames.runner)
      : match.participantNames.runner ?? t("side.runner"),
    corp: match.aiSides.includes("corp")
      ? computerParticipantName("corp", boardT("corpAi"), match.participantNames.corp)
      : match.participantNames.corp ?? t("side.corp"),
  };

  // A closed hand is a number, not a row of identical card backs.
  const closedHandCount = handT("handCount", {
    count: view.own.gripOrHq.length,
    limit: view.own.maxHandSize,
  });
  const statusPanel = (side: Side) => {
    const shared = {
      view,
      aiControlled: match.aiSides.includes(side),
      showResourceStats: playerBars || gameplay.resourceStripMode !== "on",
      scoreAreaCards: scoreAreaCardsBySide(side),
      scoreAreaOpen: scoreAreaOpen[side],
      agendaPointsToWin: view.agendaPointsToWin,
      scoreAreaHighlighted: false,
      onToggleScoreArea: () => toggleScoreArea(side),
    };
    return side === view.side ? (
      <PlayerPanel {...shared} title={`${names[side]} · ${t(`side.${side}`)}`}>
        {!playerBars && !openHands && <p className="meta">{closedHandCount}</p>}
      </PlayerPanel>
    ) : (
      <OpponentPanel {...shared} displayName={names[side]} />
    );
  };
  const barFor = (side: Side) => (
    <>
      {statusPanel(side)}
      <div className="barDetails">
        {!view.winner &&
          view.phase !== "setup" &&
          actionSlotSideForView(view) === side && (
            <TurnActionSummary
              view={view}
              actionCapacities={actionCapacities}
            />
          )}
      </div>
      {side === view.side && !openHands && (
        <span className="desktopHandCount">{closedHandCount}</span>
      )}
    </>
  );

  const zoneProps = {
    view,
    // A closed hand is not laid out on the table either.
    desktopHandEnabled: desktopHand || !openHands,
    actionDisabled: true,
    playableHandHighlightEnabled: false,
    activeHighlight: null,
    selectedActionContext: null,
    selectedDiscardOptionIdSet: NO_IDS,
    handCardsStyle,
    zoneCardsStyle,
    cardDisplayMode,
    boardZoneCollapsedFor: (key: string) => Boolean(collapsedZones[key]),
    toggleBoardZoneCollapsed: (key: string) =>
      setCollapsedZones((current) => ({ ...current, [key]: !current[key] })),
    cardActionsFor: () => NO_ACTIONS,
    enrichCard,
    discardOptionForCard: () => null,
    toggleDiscardOption: noAction,
    fieldChoiceCardProps: noChoice,
    onAction: noAction,
    onFocus: focusCard,
    onActionContextSelect: noAction,
  };
  const runWindow = view.run ? (
    <RunTimelineOverlay
      inline={inlineRun}
      portal={false}
      view={view}
      legalActions={NO_ACTIONS}
      runActions={NO_ACTIONS}
      cardDetailsById={cardDetailsById}
      actionDisabled
      corpRunAutoPassActive={false}
      onAction={noAction}
      onChoiceOption={noAction}
      onCorpRunAutoPassEnabled={noAction}
    />
  ) : null;
  const resourceStripVisible =
    !playerBars && gameplay.resourceStripMode === "on";
  const railCollapsed = rail.inline.length === 0 || chronicleWidth === "off";

  return (
    <>
      <MatchPanels
        key={`${match.matchId}:${view.side}`}
        rail={rail}
        chat={null}
        preview={{
          card: focused?.card ?? null,
          displayMode: cardDisplayMode,
          ...(focused?.hiddenSide ? { hiddenSide: focused.hiddenSide } : {}),
        }}
        chronicle={{
          events: publicEvents,
          side: chronicleSide,
          turnContextEvents: publicEvents,
          cardDetailsById,
          ...(cardDetailRequests ? { cardDetailRequests } : {}),
          cardPresentationsById,
          cardPresentationStatus,
          displayMode: cardDisplayMode,
          detailMode: settings.chronicleDetailMode,
          cardLanguage,
          onFocusCard: focusCard,
        }}
      />
      <ActiveMatchChrome topbarHeight={topbarHeight}>
        {topbar}
        <div className="matchStatusRow">
          {playerBars ? (
            <div className={`playerBar opponentBar side-${otherSide}`}>
              {barFor(otherSide)}
            </div>
          ) : (
            <ActiveMatchResourceStrip
              view={view}
              agendaPointsToWin={view.agendaPointsToWin}
              actionCapacities={actionCapacities}
              ariaHidden={!resourceStripVisible}
              sideLabels={names}
            />
          )}
        </div>
      </ActiveMatchChrome>
      {notices}
      {!inlineRun && runWindow}
      {SIDES.map((side) => (
        <ScoredAgendaOverlay
          key={side}
          side={side}
          cards={scoreAreaCardsBySide(side)}
          spareParts={attachedSpareParts(view)}
          agendaPoints={seatFor(side).agendaPoints}
          agendaPointsToWin={view.agendaPointsToWin}
          open={scoreAreaOpen[side]}
          position={scoreAreaPositions[side]}
          cardDisplayMode={cardDisplayMode}
          enrichCard={enrichCard}
          cardActionsFor={() => NO_ACTIONS}
          actionDisabled
          selectedContext={null}
          onAction={noAction}
          onFocus={focusCard}
          onActionContextSelect={noAction}
          onClose={() => toggleScoreArea(side)}
          onPosition={(position) =>
            setScoreAreaPositions((current) => ({
              ...current,
              [side]: position,
            }))
          }
        />
      ))}
      <GameScreen
        chronicleWidth={railCollapsed ? "off" : chronicleWidth}
        rightRailCollapsed={railCollapsed}
        statusPanelsRef={statusPanelsRef}
        phoneBoard={false}
        playerBars={playerBars}
        inlineRun={inlineRun}
        opponentPanel={statusPanel(otherSide)}
        playerPanel={statusPanel(view.side)}
        scoredActions={null}
        matchClock={null}
        pacing={statePanel}
        runWindow={runWindow}
        actions={
          playerBars ? null : (
            <ReadOnlyTurnActionPanel
              view={view}
              actionCapacities={actionCapacities}
            />
          )
        }
        specialZones={
          <SpecialZonesStrip
            view={view}
            cardDetailsById={cardDetailsById}
            displayMode={cardDisplayMode}
            compact
            onFocus={focusCard}
          />
        }
        railRef={rail.setHost}
        phoneBar={null}
        desktopHand={
          desktopHand || playerBars ? (
            <DesktopHand
              statusOnly={!desktopHand}
              status={playerBars && barFor(view.side)}
              side={view.side}
              count={view.own.gripOrHq.length}
              limit={view.own.maxHandSize}
              highlighted={false}
            >
              <ActiveHandCards {...zoneProps} desktop />
            </DesktopHand>
          ) : null
        }
      >
        <BoardField
          shared={zoneProps}
          contextualActions={NO_ACTIONS}
          cardDetailsById={cardDetailsById}
          winner={view.winner}
          servers={{
            activeRunTargetIds: view.run ? [view.run.attackedServerId] : [],
            activeRunIceId:
              view.run?.encounteredIce?.instanceId ??
              view.run?.approachedIce?.instanceId ??
              null,
            viewedApproachIceId: view.run?.approachedIce?.instanceId ?? null,
            viewedInstalledExposeCardId: null,
            exposedCardHighlightIds: NO_IDS,
            boardLaneStyle,
            showRunActions: false,
            scoreAreaCardsBySide,
            onSelectActionContext: noAction,
          }}
          runner={{
            ownRigGroups,
            ownRigCardsStyle,
            paymentSupportPreselection: null,
            onTogglePaymentSupportAbility: noAction,
          }}
        />
      </GameScreen>
    </>
  );
}
