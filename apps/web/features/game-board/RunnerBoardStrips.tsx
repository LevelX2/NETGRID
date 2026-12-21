"use client";

import type { CSSProperties } from "react";
import { useMemo, useRef, useState } from "react";
import { ChevronDown, ChevronUp, Maximize2 } from "lucide-react";
import type { Side, VisibleCard } from "@netgrid/shared";
import type { LegalAction, PlayerView } from "../../lib/presented-player-view";
import { useLocale, useTranslations } from "use-intl/react";

import { type BoardHighlight } from "../../app/action-cues";
import {
  actionMatchesContext,
  groupRunnerRigCards,
  opponentRunnerRigCardActions,
  runAwareActionButtonLabel,
  attachedSpareParts,
  runnerRigCardInstanceMarker,
  runnerRigMemorySummary,
  type ActionContext,
} from "../../app/action-board-ui";
import {
  enrichVisibleCard,
  type DisplayVisibleCard,
} from "../cards/card-view-model";
import { useCardScaleSettings } from "../cards/card-display-settings";
import { useFittedRows, useZoneCardStyle } from "./card-row-fit";
import { useCatalogCardPresentations } from "../catalog/catalog-card-presentations";
import {
  CARD_SCALE_PERCENT_MIN,
  type CardDisplayMode,
} from "../settings/settings-model";
import { CardView, type CardChoiceShortcut } from "../cards/CardView";
import { RunnerHostedCardCluster } from "./RunnerHostedCardCluster";
import { useBoardCardRows } from "./board-card-order";
import { SideZoneFrame, ZoneIdentityIcon, zoneSideClass } from "./ZoneFrame";

const RUNNER_OPPONENT_GRIP_PREVIEW_LIMIT = 18;
const CARD_DISPLAY_BASE_MIN_WIDTH = 108;

type CardDetailsById = Parameters<typeof enrichVisibleCard>[1];

export type FieldChoiceCardProps = {
  trashAction?: LegalAction;
  choiceSelected?: boolean;
  choiceShortcut?: CardChoiceShortcut;
  onSelect?: (card: DisplayVisibleCard, hiddenSide?: Side) => void;
};

export function RunnerOpponentZonesStrip({
  view,
  cardDetailsById,
  displayMode,
  selectedContext,
  contextualActions,
  actionDisabled,
  highlightedZone,
  onFocus,
  onActionContext,
  onAction,
}: {
  view: PlayerView;
  cardDetailsById: CardDetailsById;
  displayMode: CardDisplayMode;
  selectedContext: ActionContext | null;
  contextualActions: LegalAction[];
  actionDisabled: boolean;
  highlightedZone: BoardHighlight | null;
  onFocus(card: DisplayVisibleCard, hiddenSide?: Side): void;
  onActionContext(card: DisplayVisibleCard, hiddenSide?: Side): void;
  onAction(action: LegalAction): void;
}) {
  const t = useTranslations("Board.runnerZones");
  const fitZones = useFittedRows("zone");
  const fitHeap = useFittedRows("zone");
  const zoneCardsStyle = useZoneCardStyle();
  const zoneT = useTranslations("Board.zone");
  const layoutT = useTranslations("Board.layout");
  const [gripOpen, setGripOpen] = useState(false);
  const [heapOpen, setHeapOpen] = useState(false);
  const heapDialog = useRef<HTMLDialogElement>(null);
  if (view.side !== "corp") return null;
  const heapCards = view.opponent.discardCards ?? [];
  const heapCount = view.opponent.discardCount ?? heapCards.length;
  const gripCount = Math.max(0, Math.floor(view.opponent.handCount));
  const gripCountLabel = t("handCount", {
    count: view.opponent.handCount,
    limit: view.opponent.maxHandSize,
  });
  const stackCountLabel = t("cardCount", { count: view.opponent.deckCount });
  const heapCountLabel = t("cardCount", { count: heapCount });
  const gripPreviewCount = Math.min(
    gripCount,
    RUNNER_OPPONENT_GRIP_PREVIEW_LIMIT,
  );
  const gripPreviewCards = Array.from(
    { length: gripPreviewCount },
    (_, index): DisplayVisibleCard => ({
      instanceId: `runner-opponent-grip-hidden-${index}`,
      known: false,
      rezzed: false,
      owner: "runner",
    }),
  );
  const cardActionsForHeap = (card: VisibleCard): LegalAction[] => {
    if (!card.known) return [];
    return contextualActions.filter((action) =>
      actionMatchesContext(action, {
        kind: "card",
        id: card.instanceId,
        label: card.title ?? t("card"),
      }),
    );
  };

  const zoneClass = (zone: "stack" | "grip" | "heap") =>
    `runnerOpponentZoneControl${zoneHighlighted(highlightedZone, "runner", zone) ? " cueHighlightSoft" : ""}`;
  const gripLabel = t("runnerGripAria", { count: gripCountLabel });
  const heapLabel = t("runnerHeapAria", { count: heapCountLabel });

  return (
    <>
      <section
        className="runnerOpponentZonesStrip"
        ref={fitZones}
        aria-label={t("runnerZones")}
        data-testid="runner-opponent-zones"
      >
        <div
          className={zoneClass("stack")}
          title={t("stackOpponentHelp")}
          role="group"
          aria-label={t("runnerStackAria", { count: stackCountLabel })}
        >
          <ZoneIdentityIcon side="runner" kind="stack" label={t("stack")} />
          <span>{t("stack")}</span>
          <strong>{view.opponent.deckCount}</strong>
        </div>
        <button
          type="button"
          className={zoneClass("grip")}
          title={t("gripOpponentHelp")}
          aria-label={zoneT(gripOpen ? "collapse" : "expand", {
            label: gripLabel,
          })}
          aria-expanded={gripOpen}
          onClick={() => setGripOpen((open) => !open)}
        >
          <ZoneIdentityIcon side="runner" kind="grip" label={t("grip")} />
          <span>{t("grip")}</span>
          <strong>
            {gripCount}/{view.opponent.maxHandSize}
          </strong>
          {gripOpen ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
        </button>
        <button
          type="button"
          className={zoneClass("heap")}
          title={t("heapHelp")}
          aria-label={heapLabel}
          aria-haspopup="dialog"
          onClick={() => {
            heapDialog.current!.showModal();
            setHeapOpen(true);
          }}
        >
          <ZoneIdentityIcon side="runner" kind="heap" label={t("heap")} />
          <span>{t("heap")}</span>
          <strong>{heapCount}</strong>
          <Maximize2 size={14} />
        </button>
        {gripOpen && (
          <div className="runnerOpponentGripDetails" style={zoneCardsStyle}>
            {gripPreviewCards.length > 0 ? (
              <div
                className="runnerOpponentGripPreview"
                aria-label={t("hiddenGripAria", { count: gripCountLabel })}
              >
                {gripPreviewCards.map((card) => (
                  <CardView
                    key={card.instanceId}
                    card={card}
                    compact
                    displayMode={displayMode}
                    hiddenSide="runner"
                    onFocus={onFocus}
                  />
                ))}
              </div>
            ) : (
              <p>{t("emptyGrip")}</p>
            )}
            {gripCount > gripPreviewCount && (
              <span className="archivesOverflowBadge">
                +{gripCount - gripPreviewCount}
              </span>
            )}
          </div>
        )}
      </section>
      <dialog
        ref={heapDialog}
        className="fortContents runnerHeapDialog"
        aria-label={heapLabel}
        onClose={() => setHeapOpen(false)}
        onClick={(event) => {
          if (event.target === event.currentTarget) event.currentTarget.close();
        }}
      >
        <section>
          <header>
            <strong>{heapLabel}</strong>
            <button
              type="button"
              className="button"
              onClick={() => heapDialog.current!.close()}
            >
              {layoutT("close")}
            </button>
          </header>
          {heapOpen &&
            (heapCards.length > 0 ? (
              <div
                className="runnerHeapDialogCards"
                ref={fitHeap}
                style={zoneCardsStyle}
              >
                {heapCards.map((card) => {
                  const displayCard = enrichVisibleCard(card, cardDetailsById);
                  return (
                    <CardView
                      key={card.instanceId}
                      card={displayCard}
                      compact
                      displayMode={displayMode}
                      inactiveZone="heap"
                      selected={
                        selectedContext?.kind === "card" &&
                        selectedContext.id === card.instanceId
                      }
                      actions={cardActionsForHeap(card)}
                      actionDisabled={actionDisabled}
                      onAction={(action) => {
                        heapDialog.current!.close();
                        onAction(action);
                      }}
                      onFocus={onFocus}
                      onActionContextSelect={onActionContext}
                    />
                  );
                })}
              </div>
            ) : (
              <p>{t("emptyHeap")}</p>
            ))}
        </section>
      </dialog>
    </>
  );
}

export function RunnerRigStrip({
  view,
  cardDetailsById,
  displayMode,
  selectedContext,
  contextualActions,
  actionDisabled,
  highlightedZone,
  fieldChoiceCardProps,
  onFocus,
  onActionContext,
  onAction,
}: {
  view: PlayerView;
  cardDetailsById: CardDetailsById;
  displayMode: CardDisplayMode;
  selectedContext: ActionContext | null;
  contextualActions: LegalAction[];
  actionDisabled: boolean;
  highlightedZone?: BoardHighlight | null;
  fieldChoiceCardProps?: (card: VisibleCard) => FieldChoiceCardProps;
  onFocus(card: DisplayVisibleCard, hiddenSide?: Side): void;
  onActionContext(card: DisplayVisibleCard, hiddenSide?: Side): void;
  onAction(action: LegalAction): void;
}) {
  const t = useTranslations("Board.runnerZones");
  const cardPresentationsById = useCatalogCardPresentations();
  const locale = useLocale();
  const { rigPercent } = useCardScaleSettings();
  const fitRig = useFittedRows("rig");
  const rigCardScale = Math.max(CARD_SCALE_PERCENT_MIN / 100, rigPercent / 100);
  const opponentRigStyle = useMemo(
    () =>
      ({
        "--zone-card-scale": String(rigCardScale),
        "--mini-cards-min-width": `${Math.round(CARD_DISPLAY_BASE_MIN_WIDTH * rigCardScale)}px`,
      }) as CSSProperties,
    [rigCardScale],
  );
  const [rigCollapsed, setRigCollapsed] = useState(false);
  const rowFor = useBoardCardRows(view.opponent.rig ?? [], false);
  if (opponentSide(view.side) !== "runner") return null;
  const runnerRig = view.opponent.rig ?? [];
  const spareParts = attachedSpareParts(view);
  const memorySummary = runnerRigMemorySummary(view, "opponent");
  const groups = groupRunnerRigCards(runnerRig, {
    includeEmptyProgramGroup: Boolean(memorySummary),
  });
  const cardActionsForRig = (card: VisibleCard): LegalAction[] =>
    opponentRunnerRigCardActions(card, contextualActions);
  return (
    <SideZoneFrame
      side="runner"
      label={t("rig")}
      countLabel={t("cardCount", { count: runnerRig.length })}
      iconKind="rig"
      highlighted={zoneHighlighted(highlightedZone ?? null, "runner", "rig")}
      className="runnerOpponentZone runnerOpponentRigZone runnerRigZone"
      style={opponentRigStyle}
      ariaLabel={t("runnerRigAria", {
        count: t("cardCount", { count: runnerRig.length }),
      })}
      testId="runner-rig"
      collapsed={rigCollapsed}
      onToggleCollapse={() => setRigCollapsed((current) => !current)}
      collapseLabel={t("rig")}
    >
      {groups.length > 0 ? (
        <div
          className="rigGroups rigGroupsHorizontal rigGroupsTrack runnerRigZoneGroups"
          ref={fitRig}
        >
          {groups.map((group) => (
            <div
              className="rigGroup rigGroupHorizontal"
              key={group.key}
              style={opponentRigStyle}
            >
              <div className="rigGroupLead">
                <h3 className={`rigGroupSideLabel ${zoneSideClass("runner")}`}>
                  {t(`groups.${group.key}`)}
                </h3>
                {group.key === "program" && memorySummary ? (
                  <span
                    className="zoneLimitBadge rigMemoryBadge"
                    aria-label={t("memoryAria", {
                      used: memorySummary.used,
                      limit: memorySummary.limit,
                    })}
                  >
                    MU <strong>{memorySummary.text}</strong>
                  </span>
                ) : null}
              </div>
              <div className="cards rigGroupCards rigGroupCardsMini">
                {group.cards.length > 0 ? (
                  rowFor(group.key, group.cards).cards.map((card) => {
                    return (
                      <RunnerHostedCardCluster
                        key={card.instanceId}
                        hostCard={card}
                        rig={runnerRig}
                        spareParts={spareParts}
                        renderCard={(rigCard) => {
                          const displayCard = enrichVisibleCard(
                            rigCard,
                            cardDetailsById,
                            view,
                          );
                          return (
                            <CardView
                              card={displayCard}
                              compact
                              displayMode={displayMode}
                              instanceMarker={runnerRigCardInstanceMarker(
                                runnerRig,
                                rigCard.instanceId,
                              )}
                              {...(rigCard.known
                                ? {}
                                : { hiddenSide: "runner" as const })}
                              selected={
                                selectedContext?.kind === "card" &&
                                selectedContext.id === rigCard.instanceId
                              }
                              actions={cardActionsForRig(rigCard)}
                              actionDisabled={actionDisabled}
                              actionLabelForAction={(action) =>
                                runAwareActionButtonLabel(
                                  view,
                                  action,
                                  cardPresentationsById,
                                  locale,
                                )
                              }
                              {...fieldChoiceCardProps?.(rigCard)}
                              onFocus={onFocus}
                              onActionContextSelect={onActionContext}
                              onAction={onAction}
                            />
                          );
                        }}
                      />
                    );
                  })
                ) : (
                  <span
                    className="rigProgramEmptyPlaceholder compact"
                    aria-hidden="true"
                  />
                )}
              </div>
            </div>
          ))}
        </div>
      ) : (
        <p className="archivesPileEmpty" style={opponentRigStyle}>
          {t("emptyRig")}
        </p>
      )}
    </SideZoneFrame>
  );
}

function zoneHighlighted(
  highlight: BoardHighlight | null,
  side: Side,
  zone: "grip" | "stack" | "heap" | "rig",
): boolean {
  return Boolean(
    highlight?.kind === "zone" &&
    highlight.side === side &&
    highlight.zone === zone,
  );
}

function opponentSide(side: Side): Side {
  return side === "corp" ? "runner" : "corp";
}
