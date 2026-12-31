"use client";

import {
  actionPresentationText,
  normalizeActionPresentationLocale,
} from "../../i18n/action-presentation";
import { boardIceLayout } from "./ice-redistribution";

import {
  visibleServerCards,
  type SelectionId,
} from "../../lib/presented-player-view";
import { FortColumns, FortContents } from "./FortColumns";
import { FortHeader } from "./FortHeader";
import { FortPile } from "./FortPile";
import { iceOverlapRatio } from "./ice-overlap";
import { useBoardLayout } from "./BoardLayout";
import { Route } from "lucide-react";
import {
  useLayoutEffect,
  useRef,
  type CSSProperties,
  type ReactNode,
} from "react";
import type { Side, VisibleCard } from "@netgrid/shared";
import type { LegalAction, PlayerView } from "../../lib/presented-player-view";
import { useLocale, useTranslations } from "use-intl/react";

import type { BoardHighlight } from "../../app/action-cues";
import {
  attachedSpareParts,
  actionButtonLabel,
  actionConsumesClick,
  advancementCounterDisplay,
  serverTargetIdForAction,
  iceModifierBadgesForServer,
  runPositionStatusLabel,
  serverBoardRows,
  splitArchiveCardsForDisplay,
  localizedServerDisplayLabel,
  type ActionContext,
} from "../../app/action-board-ui";
import { IcePositionBadge } from "../cards/CardBadges";
import { IceReserveGroup } from "./IceReserveGroup";
import { CardView } from "../cards/CardView";
import { useBoardCardActionLabel } from "../cards/use-board-card-action-label";
import {
  useFittedRows,
  useScaleBounds,
  useZoneCardStyle,
} from "./card-row-fit";
import { useCatalogCardPresentations } from "../catalog/catalog-card-presentations";
import type { DisplayVisibleCard } from "../cards/card-view-model";
import { scoreCardStateBadges } from "../cards/ScoredAgendaState";
import {
  CARD_SCALE_PERCENT_MIN,
  type CardDisplayMode,
} from "../settings/settings-model";
import { ArchivesDualStackLane } from "./ArchivesDualStackLane";
import { ArchiveServiceBadge } from "./ArchiveServiceBadge";
import { ActiveHandCards } from "./ActiveHandCards";
import type { FieldChoiceCardProps } from "./RunnerBoardStrips";
import { ServerCounterStrip, ServerStatusStrip } from "./CounterStrips";
import {
  ZoneCollapseButton,
  ZoneIdentityIcon,
  serverZoneIdentityIconKind,
  zoneSideClass,
} from "./ZoneFrame";
import {
  iceStackSlotClass,
  serverHighlighted,
  serverLanesForSide,
  zoneHighlighted,
} from "./board-view-helpers";
import {
  HAND_CARD_ROW_GAP_PX,
  handCardRowPreferredWidth,
} from "./hand-card-layout";

const CORP_OPPONENT_HQ_PREVIEW_LIMIT = 18;
const CARD_DISPLAY_BASE_MIN_WIDTH = 108;
const CORP_HQ_HAND_PANEL_INLINE_CHROME_PX = 14;
const RunIcon = Route;

type DiscardOption = {
  id: SelectionId;
};

// The last preview card is the only one fully visible. Keep the dialog in view order.
function fortPreviewCards(cards: VisibleCard[]) {
  const limit = cards.length > 4 ? 3 : 4;
  const front =
    cards.find((card) => card.known && card.type === "agenda") ??
    cards.find((card) => advancementCounterDisplay(card) !== null);
  if (!front) return cards.slice(0, limit);
  return [...cards.filter((card) => card !== front).slice(0, limit - 1), front];
}

export function ActiveServerGrid({
  view,
  actionDisabled,
  playableHandHighlightEnabled = false,
  desktopHandEnabled = false,
  activeHighlight,
  activeRunTargetIds,
  activeRunIceId,
  viewedApproachIceId,
  viewedInstalledExposeCardId,
  exposedBoardIce,
  exposedCardHighlightIds,
  selectedActionContext,
  selectedDiscardOptionIdSet,
  boardLaneStyle,
  handCardsStyle,
  zoneCardsStyle,
  cardDisplayMode,
  boardZoneCollapsedFor,
  toggleBoardZoneCollapsed,
  showRunActions = false,
  cardActionsFor,
  enrichCard,
  scoreAreaCardsBySide,
  discardOptionForCard,
  toggleDiscardOption,
  fieldChoiceCardProps,
  onAction,
  onFocus,
  onActionContextSelect,
  onSelectActionContext,
}: {
  view: PlayerView;
  actionDisabled: boolean;
  playableHandHighlightEnabled?: boolean;
  desktopHandEnabled?: boolean;
  activeHighlight: BoardHighlight | null;
  activeRunTargetIds: string[];
  activeRunIceId: string | null;
  viewedApproachIceId: string | null;
  viewedInstalledExposeCardId: string | null;
  exposedBoardIce?: ReadonlyMap<string, DisplayVisibleCard>;
  exposedCardHighlightIds: ReadonlySet<string>;
  selectedActionContext: ActionContext | null;
  selectedDiscardOptionIdSet: ReadonlySet<SelectionId>;
  boardLaneStyle: CSSProperties;
  handCardsStyle: CSSProperties;
  zoneCardsStyle: CSSProperties;
  cardDisplayMode: CardDisplayMode;
  boardZoneCollapsedFor(key: string): boolean;
  toggleBoardZoneCollapsed(key: string): void;
  showRunActions?: boolean;
  cardActionsFor(card: VisibleCard): LegalAction[];
  enrichCard(card: VisibleCard): DisplayVisibleCard;
  scoreAreaCardsBySide(side: Side): VisibleCard[];
  discardOptionForCard(card: VisibleCard): DiscardOption | null;
  toggleDiscardOption(optionId: SelectionId): void;
  fieldChoiceCardProps(card: VisibleCard): FieldChoiceCardProps;
  onAction(action: LegalAction): void;
  onFocus(card: DisplayVisibleCard, hiddenSide?: Side): void;
  onActionContextSelect(card: DisplayVisibleCard, hiddenSide?: Side): void;
  onSelectActionContext(context: ActionContext): void;
}) {
  const t = useTranslations("Board.servers");
  const cardPresentationsById = useCatalogCardPresentations();
  const locale = normalizeActionPresentationLocale(useLocale());
  const cardActionLabel = useBoardCardActionLabel(view);
  const spareParts = attachedSpareParts(view);
  const fitServers = useFittedRows("board");
  const fitOpponentHand = useFittedRows("zone");
  const opponentHandStyle = useZoneCardStyle(zoneCardsStyle);
  const board = useScaleBounds("boardPercent");
  const archive = useScaleBounds("archivePercent");
  const fortLaneStyle = board.adaptive
    ? ({
        ...boardLaneStyle,
        "--lane-card-scale": `var(--fitted-board-scale, ${board.max / 100})`,
      } as CSSProperties)
    : boardLaneStyle;
  const archiveLaneStyle = {
    ...boardLaneStyle,
    "--lane-card-scale": archive.adaptive
      ? `var(--fitted-archive-scale, ${archive.max / 100})`
      : String(Math.max(CARD_SCALE_PERCENT_MIN / 100, archive.max / 100)),
  } as CSSProperties;
  const handCardWidth =
    Number.parseFloat(
      String(
        (handCardsStyle as Record<string, unknown>)["--cards-min-width"] ??
          CARD_DISPLAY_BASE_MIN_WIDTH,
      ),
    ) || CARD_DISPLAY_BASE_MIN_WIDTH;
  const ownCorpHqHandStyle = {
    ...handCardsStyle,
    "--corp-hq-hand-preferred-width": `${Math.ceil(
      handCardRowPreferredWidth({
        cardWidth: handCardWidth,
        cardGap: HAND_CARD_ROW_GAP_PX,
        count: view.own.gripOrHq.length,
      }) + CORP_HQ_HAND_PANEL_INLINE_CHROME_PX,
    )}px`,
  } as CSSProperties;
  const laneClassName = (lane: {
    kind: "ice" | "root";
    cards: VisibleCard[];
  }) =>
    `lane ${lane.kind === "ice" ? "iceLane" : "rootLane"}${lane.kind === "ice" && lane.cards.length >= 7 ? " scrollableIceLane" : ""}`;

  const { columns, runFortRef, iceOverlap = "auto" } = useBoardLayout();
  const liveRunner =
    showRunActions &&
    view.side === "runner" &&
    !view.run &&
    view.phase !== "setup";
  const runs = liveRunner
    ? view.legalActions.filter(
        (action) =>
          action.type === "start_run" &&
          action.side === "runner" &&
          action.payload?.runnerCostPenaltySupportContinuation !== true,
      )
    : [];
  const layout = boardIceLayout(view);
  const rows = serverBoardRows(layout.servers, columns ? "runner" : view.side);
  const servers = rows.flatMap((row) => row.servers);
  const longestIceStack = Math.max(
    0,
    ...servers.map((server) => server.ice.length),
  );
  const choice = view.pendingChoice;
  const isCandidate = (card: VisibleCard) => {
    const props = fieldChoiceCardProps(card);
    return Boolean(props.onSelect || props.choiceShortcut);
  };
  const choiceForts =
    columns && choice?.side === view.side && choice.minSelections > 0
      ? servers.filter((s) => visibleServerCards(s).some(isCandidate))
      : [];
  const grid = (
    <div className="serverGrid" ref={fitServers}>
      {(columns ? [{ kind: "columns", servers }] : rows).map((row) =>
        row.servers.length > 0 ? (
          <div
            className={`serverRow ${row.kind}`}
            key={row.kind}
            data-testid={`server-row-${row.kind}`}
            style={columns ? fortLaneStyle : undefined}
          >
            {row.servers.map((server) => {
              const zoneLabel = localizedServerDisplayLabel(server.id, locale);
              const zoneIcon = (
                <ZoneIdentityIcon
                  side="corp"
                  kind={serverZoneIdentityIconKind(server.id)}
                  label={zoneLabel}
                />
              );
              const isCentral = ["hq", "rd", "archives"].includes(server.id);
              const storedCount =
                server.id === "hq"
                  ? view.side === "corp"
                    ? view.own.gripOrHq.length
                    : view.opponent.handCount
                  : view.side === "corp"
                    ? view.own.stackOrRdCount
                    : view.opponent.deckCount;
              const countLabel =
                server.id === "hq"
                  ? t("handCount", {
                      count: storedCount,
                      limit:
                        view.side === "corp"
                          ? view.own.maxHandSize
                          : view.opponent.maxHandSize,
                    })
                  : server.id === "rd"
                    ? t("cardCount", {
                        count: storedCount,
                      })
                    : server.id === "archives"
                      ? t("cardCount", {
                          count:
                            view.side === "corp"
                              ? view.own.heapOrArchives.length
                              : (view.opponent.discardCount ?? 0),
                        })
                      : null;
              const offers = runs.filter(
                (action) => serverTargetIdForAction(action) === server.id,
              );
              const direct = offers.length === 1 ? offers[0] : undefined;
              const runLabel = direct
                ? t("startAction", {
                    action: actionButtonLabel(
                      direct,
                      cardPresentationsById,
                      locale,
                    ),
                  })
                : t(offers.length ? "chooseRun" : "runUnavailable", {
                    server: zoneLabel,
                  });
              const selectServer = () =>
                onSelectActionContext({
                  kind: "server",
                  id: server.id,
                  label: zoneLabel,
                });
              const lanes = serverLanesForSide(view.side, server);
              const overlap = iceOverlapRatio(
                iceOverlap,
                server.ice.length,
                columns ? longestIceStack : server.ice.length,
              );
              const serverLaneStyle = {
                ...(server.id === "archives"
                  ? archiveLaneStyle
                  : fortLaneStyle),
                "--ice-overlap": overlap,
                "--ice-gap": overlap === 0 ? "9px" : "0px",
              } as CSSProperties;
              const isOwnCorpHq = view.side === "corp" && server.id === "hq";
              const isOpponentCorpHq =
                view.side === "runner" && server.id === "hq";
              const showOwnHqHand = isOwnCorpHq && !desktopHandEnabled;
              const isCorpHqComposite =
                !columns && (showOwnHqHand || isOpponentCorpHq);
              const opponentCorpHqCount = isOpponentCorpHq
                ? Math.max(0, Math.floor(view.opponent.handCount))
                : 0;
              const opponentCorpHqPreviewCount = Math.min(
                opponentCorpHqCount,
                CORP_OPPONENT_HQ_PREVIEW_LIMIT,
              );
              const opponentCorpHqPreviewCards = Array.from(
                { length: opponentCorpHqPreviewCount },
                (_, index): DisplayVisibleCard => ({
                  instanceId: `corp-opponent-hq-hidden-${index}`,
                  known: false,
                  rezzed: false,
                  owner: "corp",
                }),
              );
              const serverCollapsed =
                !(
                  columns &&
                  (view.run?.attackedServerId === server.id ||
                    choiceForts.includes(server))
                ) && boardZoneCollapsedFor(`corp:${server.id}`);
              const renderCards = (lane: {
                kind: "ice" | "root";
                label: "ICE" | "Root";
                cards: VisibleCard[];
              }) => {
                if (lane.cards.length === 0) {
                  const label = t(`lane.${lane.kind}`);
                  return (
                    <span
                      className="laneEmptyPlaceholder"
                      aria-label={t("laneEmpty", { lane: label })}
                    >
                      {label}
                    </span>
                  );
                }
                return lane.cards.map((card, index) => {
                  const isCurrentIce =
                    lane.kind === "ice" && activeRunIceId === card.instanceId;
                  const exposedIce = exposedBoardIce?.get(card.instanceId);
                  const displayCard = exposedIce ?? enrichCard(card);
                  const cardView = (
                    <CardView
                      key={card.instanceId}
                      card={displayCard}
                      compact
                      displayMode={cardDisplayMode}
                      hiddenSide="corp"
                      installedCorpCard
                      selected={
                        selectedActionContext?.kind === "card" &&
                        selectedActionContext.id === card.instanceId
                      }
                      actions={cardActionsFor(card)}
                      actionLabelForAction={cardActionLabel}
                      actionDisabled={actionDisabled}
                      slotClassName={
                        exposedCardHighlightIds.has(card.instanceId)
                          ? "exposedCardHighlightSlot"
                          : ""
                      }
                      {...(lane.kind === "ice"
                        ? {
                            modifierBadges: iceModifierBadgesForServer(
                              server,
                              locale,
                            ),
                          }
                        : {})}
                      scoreStateBadges={scoreCardStateBadges(
                        displayCard,
                        scoreAreaCardsBySide("corp"),
                      )}
                      runPositionActive={isCurrentIce}
                      {...(isCurrentIce
                        ? {
                            runPositionLabel:
                              runPositionStatusLabel(view, locale) ??
                              t("currentIce"),
                          }
                        : {})}
                      viewMarkerActive={
                        (lane.kind === "ice" &&
                          viewedApproachIceId === card.instanceId) ||
                        viewedInstalledExposeCardId === card.instanceId ||
                        Boolean(exposedIce)
                      }
                      {...fieldChoiceCardProps(card)}
                      onAction={onAction}
                      {...(!exposedIce
                        ? { onFocus, onActionContextSelect }
                        : {})}
                    />
                  );
                  if (lane.kind !== "ice")
                    return (
                      <IceReserveGroup
                        key={card.instanceId}
                        source={card}
                        parts={spareParts}
                        enrichCard={enrichCard}
                        displayMode={cardDisplayMode}
                        onFocus={onFocus}
                      >
                        {cardView}
                      </IceReserveGroup>
                    );
                  return (
                    <div
                      key={card.instanceId}
                      className={iceStackSlotClass(card)}
                      style={{ "--ice-index": index } as CSSProperties}
                    >
                      {cardView}
                      {isCurrentIce && (
                        <span className="runPositionFrame" aria-hidden="true" />
                      )}
                      <IcePositionBadge position={String(index + 1)} />
                    </div>
                  );
                });
              };
              const archivePreview = () => {
                const { faceupCards, facedownCount } =
                  splitArchiveCardsForDisplay(
                    view.side,
                    server.root,
                    view.side === "runner"
                      ? (view.opponent.discardCount ?? server.root.length)
                      : server.root.length,
                  );
                const top = faceupCards.at(-1);
                return (
                  <>
                    {top && (
                      <CardView
                        card={enrichCard(top)}
                        compact
                        displayMode={cardDisplayMode}
                        hiddenSide="corp"
                      />
                    )}
                    {facedownCount > 0 && (
                      <CardView
                        card={{
                          instanceId: "fort-archives-facedown",
                          known: false,
                          rezzed: false,
                          owner: "corp",
                        }}
                        compact
                        displayMode={cardDisplayMode}
                        hiddenSide="corp"
                        slotClassName="fortPreviewFacedown"
                      />
                    )}
                  </>
                );
              };
              const renderLaneCards = (
                lane: Parameters<typeof renderCards>[0],
              ) => {
                if (lane.kind === "ice") return renderCards(lane);
                const isArchive = server.id === "archives";
                const archive = isArchive ? (
                  <>
                    <ArchiveServiceBadge
                      view={view}
                      onAction={onAction}
                      disabled={actionDisabled}
                    />
                    <ArchivesDualStackLane
                      viewerSide={view.side}
                      visibleCards={lane.cards}
                      totalArchivesCount={
                        view.side === "runner"
                          ? (view.opponent.discardCount ?? lane.cards.length)
                          : lane.cards.length
                      }
                      {...(columns ? {} : { emptyLabel: t("lane.root") })}
                      collapsed={false}
                      displayMode={cardDisplayMode}
                      selectedContext={selectedActionContext}
                      actionDisabled={actionDisabled}
                      cardActionsFor={cardActionsFor}
                      actionLabelForAction={cardActionLabel}
                      fieldChoiceCardProps={fieldChoiceCardProps}
                      onAction={onAction}
                      onFocus={onFocus}
                      onActionContextSelect={onActionContextSelect}
                      enrichCard={enrichCard}
                    />
                  </>
                ) : null;
                const installed = isArchive
                  ? (server.archivesInstalledRoot ?? [])
                  : lane.cards;
                const installedCards = renderCards({
                  ...lane,
                  cards: installed,
                });
                const onlyChoiceHere =
                  choiceForts.length === 1 &&
                  choiceForts[0] === server &&
                  !server.ice.some(isCandidate);
                const installedChoice =
                  onlyChoiceHere && installed.some(isCandidate);
                const discardChoice =
                  onlyChoiceHere && isArchive && lane.cards.some(isCandidate);
                const discardCount =
                  view.side === "runner"
                    ? view.opponent.discardCount
                    : view.own.heapOrArchives.length;
                const pile =
                  isArchive &&
                  (columns && discardCount > 0 ? (
                    <FortContents
                      label={zoneLabel}
                      count={discardCount}
                      archive
                      preview={archivePreview()}
                      style={serverLaneStyle}
                      autoChoice={
                        discardChoice && !installedChoice
                          ? choice?.choiceId
                          : undefined
                      }
                    >
                      {archive}
                    </FortContents>
                  ) : (
                    archive
                  ));
                const root = (
                  <>
                    {columns && installed.length > 2 ? (
                      <FortContents
                        label={zoneLabel}
                        count={installed.length}
                        style={serverLaneStyle}
                        autoChoice={
                          installedChoice && !discardChoice
                            ? choice?.choiceId
                            : undefined
                        }
                        preview={fortPreviewCards(installed).map((card) => (
                          <CardView
                            key={card.instanceId}
                            card={enrichCard(card)}
                            countAdvancementGems
                            compact
                            displayMode={cardDisplayMode}
                            hiddenSide="corp"
                            installedCorpCard
                          />
                        ))}
                      >
                        {installedCards}
                      </FortContents>
                    ) : (
                      (!isArchive || installed.length > 0) && installedCards
                    )}
                  </>
                );
                if (!columns)
                  return (
                    <>
                      {pile}
                      {root}
                    </>
                  );
                return (
                  <>
                    {(!isCentral || installed.length > 0) && (
                      <div className="lane rootLane">{root}</div>
                    )}
                    {isCentral && (
                      <div className="lane fortPileLane">
                        {server.id === "hq" || server.id === "rd" ? (
                          <FortPile
                            kind={server.id}
                            count={storedCount}
                            displayMode={cardDisplayMode}
                          />
                        ) : (
                          pile
                        )}
                      </div>
                    )}
                  </>
                );
              };
              const strips = (
                <>
                  <ServerCounterStrip
                    displays={server.counterDisplays}
                    serverLabel={zoneLabel}
                  />
                  <ServerStatusStrip
                    statuses={server.statuses}
                    serverLabel={zoneLabel}
                  />
                </>
              );
              const collapseButton = (
                <ZoneCollapseButton
                  side="corp"
                  label={zoneLabel}
                  collapsed={serverCollapsed}
                  onToggle={() => toggleBoardZoneCollapsed(`corp:${server.id}`)}
                />
              );
              return (
                <article
                  className={`server ${isCorpHqComposite ? "corpHqServer" : ""} ${serverCollapsed ? "serverCollapsed" : ""} ${serverHighlighted(activeHighlight, server.id) ? "cueHighlight" : ""} ${activeRunTargetIds.includes(server.id) ? "activeRunTarget" : ""} ${selectedActionContext?.kind === "server" && selectedActionContext.id === server.id ? "selectedActionSource" : ""}`}
                  key={server.id}
                  ref={
                    view.run?.attackedServerId === server.id
                      ? runFortRef
                      : undefined
                  }
                  data-testid="server"
                  data-server-id={server.id}
                  style={columns ? serverLaneStyle : undefined}
                >
                  {columns ? (
                    <>
                      <div className="fortBox">
                        <span className="fortShape" aria-hidden="true" />
                        <div className="serverLead">
                          <FortHeader
                            serverId={server.id}
                            label={zoneLabel}
                            countLabel={countLabel}
                            offers={offers}
                            runLabel={runLabel}
                            disabled={actionDisabled}
                            onSelect={selectServer}
                            onAction={onAction}
                          />
                          {collapseButton}
                        </div>
                        {!serverCollapsed && (
                          <div className="serverBody">
                            {strips}
                            {renderLaneCards(lanes[0]!)}
                          </div>
                        )}
                      </div>
                      {!serverCollapsed && (
                        <ServerLanes
                          lanes={lanes.filter((lane) => lane.kind === "ice")}
                          laneClassName={laneClassName}
                          boardLaneStyle={serverLaneStyle}
                          renderLaneCards={renderLaneCards}
                        />
                      )}
                    </>
                  ) : (
                    <div className="serverLayout">
                      <div className="serverLead">
                        <div className="serverLeadTop">
                          <button
                            className={`serverContextButton serverContextSideButton rigGroupSideLabel ${zoneSideClass("corp")}`}
                            aria-label={zoneLabel}
                            type="button"
                            onClick={selectServer}
                          >
                            {zoneLabel}
                          </button>
                          {countLabel !== null ? (
                            <span
                              className={`serverCount serverCountSideLabel ${zoneSideClass("corp")}`}
                            >
                              {countLabel}
                            </span>
                          ) : null}
                        </div>
                        {offers.length > 0 ? (
                          <button
                            className="serverRunButton serverRunButtonSide serverRunButtonCorner"
                            type="button"
                            onClick={
                              direct ? () => onAction(direct) : selectServer
                            }
                            disabled={actionDisabled || !offers.length}
                            aria-label={runLabel}
                            data-tooltip={runLabel}
                            data-testid="server-run-action"
                            data-server-id={server.id}
                          >
                            <span className="serverRunGlyph" aria-hidden="true">
                              <RunIcon size={14} />
                            </span>
                            <span
                              className="serverRunActionIcon"
                              aria-hidden="true"
                            >
                              {direct && actionConsumesClick(direct) && (
                                <span className="costActionIcon" />
                              )}
                              {!direct && t("runShort")}
                            </span>
                          </button>
                        ) : null}
                        <div className="serverLeadBottom">
                          {zoneIcon}
                          {collapseButton}
                        </div>
                      </div>
                      {!serverCollapsed ? (
                        <div className="serverBody">
                          {strips}
                          <div
                            className={
                              isCorpHqComposite
                                ? "corpHqComposite"
                                : "pairedServerLanes"
                            }
                          >
                            {showOwnHqHand ? (
                              <>
                                <div
                                  className={`corpHqHandPanel ${zoneHighlighted(activeHighlight, view.side, "hq") ? "cueHighlightSoft" : ""}`}
                                  style={ownCorpHqHandStyle}
                                >
                                  <ActiveHandCards
                                    view={view}
                                    actionDisabled={actionDisabled}
                                    playableHandHighlightEnabled={
                                      playableHandHighlightEnabled
                                    }
                                    selectedActionContext={
                                      selectedActionContext
                                    }
                                    selectedDiscardOptionIdSet={
                                      selectedDiscardOptionIdSet
                                    }
                                    handCardsStyle={handCardsStyle}
                                    cardDisplayMode={cardDisplayMode}
                                    cardActionsFor={cardActionsFor}
                                    enrichCard={enrichCard}
                                    discardOptionForCard={discardOptionForCard}
                                    toggleDiscardOption={toggleDiscardOption}
                                    fieldChoiceCardProps={fieldChoiceCardProps}
                                    onAction={onAction}
                                    onFocus={onFocus}
                                    onActionContextSelect={
                                      onActionContextSelect
                                    }
                                    corpScoreAreaCards={scoreAreaCardsBySide(
                                      "corp",
                                    )}
                                  />
                                </div>
                                <ServerLanes
                                  lanes={lanes}
                                  laneClassName={laneClassName}
                                  boardLaneStyle={serverLaneStyle}
                                  renderLaneCards={renderLaneCards}
                                  wrapForCorpHq
                                />
                              </>
                            ) : isOpponentCorpHq ? (
                              <>
                                <div
                                  className={`corpHqHandPanel corpOpponentHqHandPanel ${zoneHighlighted(activeHighlight, view.side, "hq") ? "cueHighlightSoft" : ""}`}
                                >
                                  {opponentCorpHqPreviewCards.length > 0 ? (
                                    <div
                                      className="corpOpponentHqPreview"
                                      ref={fitOpponentHand}
                                      style={
                                        {
                                          ...opponentHandStyle,
                                          "--corp-hq-visible-steps": String(
                                            Math.max(
                                              0,
                                              opponentCorpHqPreviewCards.length -
                                                1,
                                            ),
                                          ),
                                        } as CSSProperties
                                      }
                                      aria-label={t("hiddenCorpHq", {
                                        count: t("handCount", {
                                          count: view.opponent.handCount,
                                          limit: view.opponent.maxHandSize,
                                        }),
                                      })}
                                    >
                                      {opponentCorpHqPreviewCards.map(
                                        (card) => (
                                          <CardView
                                            key={card.instanceId}
                                            card={card}
                                            compact
                                            displayMode={cardDisplayMode}
                                            hiddenSide="corp"
                                            onFocus={onFocus}
                                          />
                                        ),
                                      )}
                                      {opponentCorpHqCount >
                                      CORP_OPPONENT_HQ_PREVIEW_LIMIT ? (
                                        <span className="archivesOverflowBadge">
                                          +
                                          {opponentCorpHqCount -
                                            CORP_OPPONENT_HQ_PREVIEW_LIMIT}
                                        </span>
                                      ) : null}
                                    </div>
                                  ) : (
                                    <p className="archivesPileEmpty">
                                      {t("emptyHq")}
                                    </p>
                                  )}
                                </div>
                                <ServerLanes
                                  lanes={lanes}
                                  laneClassName={laneClassName}
                                  boardLaneStyle={serverLaneStyle}
                                  renderLaneCards={renderLaneCards}
                                  wrapForCorpHq
                                />
                              </>
                            ) : (
                              <ServerLanes
                                lanes={lanes}
                                laneClassName={laneClassName}
                                boardLaneStyle={serverLaneStyle}
                                renderLaneCards={renderLaneCards}
                              />
                            )}
                          </div>
                        </div>
                      ) : null}
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        ) : null,
      )}
    </div>
  );
  const waiting = layout.waiting.length > 0 && (
    <section className="redistributionQueue" style={boardLaneStyle}>
      <strong>
        {actionPresentationText(locale, "iceRedistributionWaiting")}
      </strong>
      <div className="lane redistributionCards">
        {layout.waiting.map((ice) => (
          <CardView
            key={ice.instanceId}
            card={enrichCard(ice)}
            compact
            displayMode={cardDisplayMode}
            hiddenSide="corp"
            installedCorpCard
            onFocus={onFocus}
          />
        ))}
      </div>
    </section>
  );
  if (!columns)
    return (
      <>
        {waiting}
        {grid}
      </>
    );
  return (
    <>
      {waiting}
      <FortColumns view={view} servers={servers} style={boardLaneStyle}>
        {grid}
      </FortColumns>
      {view.side === "corp" && !desktopHandEnabled && (
        <div
          className={
            zoneHighlighted(activeHighlight, view.side, "hq")
              ? "fortBoardHand cueHighlightSoft"
              : "fortBoardHand"
          }
        >
          <strong>
            {localizedServerDisplayLabel("hq", locale)} ·{" "}
            {t("handCount", {
              count: view.own.gripOrHq.length,
              limit: view.own.maxHandSize,
            })}
          </strong>
          <ActiveHandCards
            view={view}
            actionDisabled={actionDisabled}
            playableHandHighlightEnabled={playableHandHighlightEnabled}
            selectedActionContext={selectedActionContext}
            selectedDiscardOptionIdSet={selectedDiscardOptionIdSet}
            handCardsStyle={handCardsStyle}
            cardDisplayMode={cardDisplayMode}
            cardActionsFor={cardActionsFor}
            enrichCard={enrichCard}
            discardOptionForCard={discardOptionForCard}
            toggleDiscardOption={toggleDiscardOption}
            fieldChoiceCardProps={fieldChoiceCardProps}
            onAction={onAction}
            onFocus={onFocus}
            onActionContextSelect={onActionContextSelect}
            corpScoreAreaCards={scoreAreaCardsBySide("corp")}
          />
        </div>
      )}
    </>
  );
}

function ServerLanes({
  lanes,
  laneClassName,
  boardLaneStyle,
  renderLaneCards,
  wrapForCorpHq = false,
}: {
  lanes: Array<{
    kind: "ice" | "root";
    label: "ICE" | "Root";
    cards: VisibleCard[];
  }>;
  laneClassName(lane: { kind: "ice" | "root"; cards: VisibleCard[] }): string;
  boardLaneStyle: CSSProperties;
  renderLaneCards(lane: {
    kind: "ice" | "root";
    label: "ICE" | "Root";
    cards: VisibleCard[];
  }): ReactNode;
  wrapForCorpHq?: boolean;
}) {
  const iceStackRef = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const stack = iceStackRef.current;
    const lane = stack?.parentElement;
    if (!stack || !lane) return;

    // Let marker tooltips extend outside stacks that fit without scrolling.
    const syncOverflow = () => {
      const { paddingLeft, paddingRight } = getComputedStyle(lane);
      const availableWidth =
        lane.clientWidth - parseFloat(paddingLeft) - parseFloat(paddingRight);
      lane.toggleAttribute(
        "data-overflow",
        stack.offsetWidth > Math.round(availableWidth),
      );
    };
    syncOverflow();
    const observer = new ResizeObserver(syncOverflow);
    observer.observe(lane);
    observer.observe(stack);
    return () => observer.disconnect();
  }, []);

  const laneGroups = (
    <>
      {lanes.map((lane) => (
        <div
          className="serverLaneGroup pairedServerLane"
          key={lane.label}
          style={boardLaneStyle}
        >
          <div className={laneClassName(lane)}>
            {lane.kind === "ice" ? (
              <div className="iceStack" ref={iceStackRef}>
                {renderLaneCards(lane)}
              </div>
            ) : (
              renderLaneCards(lane)
            )}
          </div>
        </div>
      ))}
    </>
  );

  if (!wrapForCorpHq) return laneGroups;

  return (
    <div className="pairedServerLanes corpHqServerLanes">{laneGroups}</div>
  );
}
