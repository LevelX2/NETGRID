"use client";

import { type SelectionId } from "../../lib/presented-player-view";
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
  actionButtonLabel,
  iceModifierBadgesForServer,
  runPositionStatusLabel,
  serverBoardRows,
  serverDisplayLabel,
  showInstalledCorpState,
  type ActionContext,
} from "../../app/action-board-ui";
import { IcePositionBadge } from "../cards/CardBadges";
import { CardView } from "../cards/CardView";
import { useBoardCardActionLabel } from "../cards/use-board-card-action-label";
import { useCardScaleSettings } from "../cards/card-display-settings";
import { useCatalogCardPresentations } from "../catalog/catalog-card-presentations";
import type { DisplayVisibleCard } from "../cards/card-view-model";
import { scoreCardStateBadges } from "../cards/ScoredAgendaState";
import {
  CARD_SCALE_PERCENT_MIN,
  type CardDisplayMode,
} from "../settings/settings-model";
import { ArchivesDualStackLane } from "./ArchivesDualStackLane";
import type { FieldChoiceCardProps } from "./RunnerBoardStrips";
import { ServerCounterStrip, ServerStatusStrip } from "./CounterStrips";
import {
  HandCardsRow,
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

export function ActiveServerGrid({
  view,
  actionDisabled,
  playableHandHighlightEnabled = false,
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
  runActionForServer,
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
  runActionForServer(serverId: string): LegalAction | null;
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
  const locale = useLocale();
  const cardActionLabel = useBoardCardActionLabel(view);
  const { archivePercent } = useCardScaleSettings();
  const archiveLaneStyle = {
    ...boardLaneStyle,
    "--lane-card-scale": String(
      Math.max(CARD_SCALE_PERCENT_MIN / 100, archivePercent / 100),
    ),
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

  return (
    <div className="serverGrid">
      {serverBoardRows(view.servers, view.side).map((row) =>
        row.servers.length > 0 ? (
          <div
            className={`serverRow ${row.kind}`}
            key={row.kind}
            data-testid={`server-row-${row.kind}`}
          >
            {row.servers.map((server) => {
              const countLabel =
                server.id === "hq"
                  ? t("handCount", {
                      count:
                        view.side === "corp"
                          ? view.own.gripOrHq.length
                          : view.opponent.handCount,
                      limit:
                        view.side === "corp"
                          ? view.own.maxHandSize
                          : view.opponent.maxHandSize,
                    })
                  : server.id === "rd"
                    ? t("cardCount", {
                        count:
                          view.side === "corp"
                            ? view.own.stackOrRdCount
                            : view.opponent.deckCount,
                      })
                    : server.id === "archives"
                      ? t("cardCount", {
                          count:
                            view.side === "corp"
                              ? view.own.heapOrArchives.length
                              : (view.opponent.discardCount ?? 0),
                        })
                      : null;
              const runAction = runActionForServer(server.id);
              const lanes = serverLanesForSide(view.side, server);
              const serverLaneStyle =
                server.id === "archives" ? archiveLaneStyle : boardLaneStyle;
              const isOwnCorpHq = view.side === "corp" && server.id === "hq";
              const isOpponentCorpHq =
                view.side === "runner" && server.id === "hq";
              const isCorpHqComposite = isOwnCorpHq || isOpponentCorpHq;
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
              const serverCollapsed = boardZoneCollapsedFor(
                `corp:${server.id}`,
              );
              const renderLaneCards = (lane: {
                kind: "ice" | "root";
                label: "ICE" | "Root";
                cards: VisibleCard[];
              }) => {
                if (server.id === "archives" && lane.kind === "root") {
                  return (
                    <ArchivesDualStackLane
                      viewerSide={view.side}
                      visibleCards={lane.cards}
                      totalArchivesCount={
                        view.side === "runner"
                          ? (view.opponent.discardCount ?? lane.cards.length)
                          : lane.cards.length
                      }
                      emptyLabel={lane.label}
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
                  );
                }
                if (lane.cards.length === 0) {
                  return (
                    <span
                      className="laneEmptyPlaceholder"
                      aria-label={t("laneEmpty", { lane: lane.label })}
                    >
                      {lane.label}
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
                      installedCorpCard={showInstalledCorpState(
                        server.id,
                        lane.kind,
                      )}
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
                  if (lane.kind !== "ice") return cardView;
                  return (
                    <div
                      key={card.instanceId}
                      className={iceStackSlotClass(card)}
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
              return (
                <article
                  className={`server ${isCorpHqComposite ? "corpHqServer" : ""} ${serverCollapsed ? "serverCollapsed" : ""} ${serverHighlighted(activeHighlight, server.id) ? "cueHighlight" : ""} ${activeRunTargetIds.includes(server.id) ? "activeRunTarget" : ""} ${selectedActionContext?.kind === "server" && selectedActionContext.id === server.id ? "selectedActionSource" : ""}`}
                  key={server.id}
                  data-testid="server"
                  data-server-id={server.id}
                >
                  <div className="serverLayout">
                    <div className="serverLead">
                      <div className="serverLeadTop">
                        <button
                          className={`serverContextButton serverContextSideButton rigGroupSideLabel ${zoneSideClass("corp")}`}
                          type="button"
                          onClick={() =>
                            onSelectActionContext({
                              kind: "server",
                              id: server.id,
                              label: serverDisplayLabel(server.id),
                            })
                          }
                        >
                          {serverDisplayLabel(server.id)}
                        </button>
                        {countLabel !== null ? (
                          <span
                            className={`serverCount serverCountSideLabel ${zoneSideClass("corp")}`}
                          >
                            {countLabel}
                          </span>
                        ) : null}
                      </div>
                      {runAction ? (
                        <button
                          className="serverRunButton serverRunButtonSide serverRunButtonCorner"
                          type="button"
                          onClick={() => onAction(runAction)}
                          disabled={actionDisabled}
                          aria-label={t("startAction", {
                            action: actionButtonLabel(
                              runAction,
                              cardPresentationsById,
                              locale,
                            ),
                          })}
                          data-tooltip={actionButtonLabel(
                            runAction,
                            cardPresentationsById,
                            locale,
                          )}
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
                            <span className="costActionIcon" />
                          </span>
                        </button>
                      ) : null}
                      <div className="serverLeadBottom">
                        <ZoneIdentityIcon
                          side="corp"
                          kind={serverZoneIdentityIconKind(server.id)}
                          label={serverDisplayLabel(server.id)}
                        />
                        <ZoneCollapseButton
                          side="corp"
                          label={serverDisplayLabel(server.id)}
                          collapsed={serverCollapsed}
                          onToggle={() =>
                            toggleBoardZoneCollapsed(`corp:${server.id}`)
                          }
                        />
                      </div>
                    </div>
                    {!serverCollapsed ? (
                      <div className="serverBody">
                        <ServerCounterStrip
                          displays={server.counterDisplays}
                          serverLabel={serverDisplayLabel(server.id)}
                        />
                        <ServerStatusStrip
                          statuses={server.statuses}
                          serverLabel={serverDisplayLabel(server.id)}
                        />
                        <div
                          className={
                            isCorpHqComposite
                              ? "corpHqComposite"
                              : "pairedServerLanes"
                          }
                        >
                          {isOwnCorpHq ? (
                            <>
                              <div
                                className={`corpHqHandPanel ${zoneHighlighted(activeHighlight, view.side, "hq") ? "cueHighlightSoft" : ""}`}
                                style={ownCorpHqHandStyle}
                              >
                                <HandCardsRow
                                  className="corpHqHandCards"
                                  style={handCardsStyle}
                                  count={view.own.gripOrHq.length}
                                  maxRows={2}
                                >
                                  {view.own.gripOrHq.map((card) => {
                                    const displayCard = enrichCard(card);
                                    const discardOption =
                                      discardOptionForCard(card);
                                    return (
                                      <CardView
                                        key={card.instanceId}
                                        card={displayCard}
                                        displayMode={cardDisplayMode}
                                        hiddenSide={view.side}
                                        highlightPlayableHandCard={
                                          playableHandHighlightEnabled
                                        }
                                        selected={
                                          selectedActionContext?.kind ===
                                            "card" &&
                                          selectedActionContext.id ===
                                            card.instanceId
                                        }
                                        actions={cardActionsFor(card)}
                                        actionLabelForAction={cardActionLabel}
                                        actionDisabled={actionDisabled}
                                        scoreStateBadges={scoreCardStateBadges(
                                          displayCard,
                                          scoreAreaCardsBySide("corp"),
                                        )}
                                        {...fieldChoiceCardProps(card)}
                                        {...(discardOption
                                          ? {
                                              discardShortcut: {
                                                selected:
                                                  selectedDiscardOptionIdSet.has(
                                                    discardOption.id,
                                                  ),
                                                disabled: actionDisabled,
                                                onToggle: () =>
                                                  toggleDiscardOption(
                                                    discardOption.id,
                                                  ),
                                              },
                                            }
                                          : {})}
                                        onAction={onAction}
                                        onFocus={onFocus}
                                        onActionContextSelect={
                                          onActionContextSelect
                                        }
                                      />
                                    );
                                  })}
                                </HandCardsRow>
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
                                    style={
                                      {
                                        ...zoneCardsStyle,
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
                                    {opponentCorpHqPreviewCards.map((card) => (
                                      <CardView
                                        key={card.instanceId}
                                        card={card}
                                        compact
                                        displayMode={cardDisplayMode}
                                        hiddenSide="corp"
                                        onFocus={onFocus}
                                      />
                                    ))}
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
                </article>
              );
            })}
          </div>
        ) : null,
      )}
    </div>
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
