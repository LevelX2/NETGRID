import { Eye, Image } from "lucide-react";
import { useState } from "react";
import type { CSSProperties } from "react";
import type { Side, VisibleCard } from "@netgrid/shared";
import type { LegalAction } from "../../lib/presented-player-view";
import { useTranslations } from "use-intl/react";

import {
  splitArchiveCardsForDisplay,
  type ActionContext,
} from "../../app/action-board-ui";
import { useCardScaleSettings } from "../cards/card-display-settings";
import type { DisplayVisibleCard } from "../cards/card-view-model";
import { CardView } from "../cards/CardView";
import type { FieldChoiceCardProps } from "./RunnerBoardStrips";
import {
  CARD_SCALE_PERCENT_MIN,
  type CardDisplayMode,
} from "../settings/settings-model";

const ARCHIVES_STACK_PREVIEW_LIMIT = 18;

export function ArchivesDualStackLane({
  viewerSide,
  visibleCards,
  totalArchivesCount,
  emptyLabel,
  collapsed,
  displayMode,
  selectedContext,
  actionDisabled,
  cardActionsFor,
  actionLabelForAction,
  fieldChoiceCardProps,
  onAction,
  onFocus,
  onActionContextSelect,
  enrichCard,
}: {
  viewerSide: Side;
  visibleCards: VisibleCard[];
  totalArchivesCount: number;
  emptyLabel?: string;
  collapsed: boolean;
  displayMode: CardDisplayMode;
  selectedContext: ActionContext | null;
  actionDisabled: boolean;
  cardActionsFor(card: VisibleCard): LegalAction[];
  actionLabelForAction(action: LegalAction): string;
  fieldChoiceCardProps(card: VisibleCard): FieldChoiceCardProps;
  onAction(action: LegalAction): void;
  onFocus(card: DisplayVisibleCard, hiddenSide?: Side): void;
  onActionContextSelect(card: DisplayVisibleCard, hiddenSide?: Side): void;
  enrichCard(card: VisibleCard): DisplayVisibleCard;
}) {
  const t = useTranslations("Board.archives");
  const resolvedEmptyLabel = emptyLabel ?? t("empty");
  const { faceupCards, facedownCards, facedownCount } =
    splitArchiveCardsForDisplay(viewerSide, visibleCards, totalArchivesCount);
  const [corpArchivesFacedownView, setCorpArchivesFacedownView] = useState<
    "details" | "backs"
  >("details");
  const { archivePercent } = useCardScaleSettings();
  const archiveCardScale = Math.max(
    CARD_SCALE_PERCENT_MIN / 100,
    archivePercent / 100,
  );
  const hasFieldChoice = visibleCards.some((card) => {
    const props = fieldChoiceCardProps(card);
    return Boolean(props.choiceShortcut || props.onSelect);
  });
  const shownFaceupCards = hasFieldChoice
    ? faceupCards
    : faceupCards.slice(0, ARCHIVES_STACK_PREVIEW_LIMIT);
  const shownFacedownCards = hasFieldChoice
    ? facedownCards
    : facedownCards.slice(0, ARCHIVES_STACK_PREVIEW_LIMIT);
  const shownFacedownCount =
    viewerSide === "corp"
      ? shownFacedownCards.length
      : Math.min(ARCHIVES_STACK_PREVIEW_LIMIT, facedownCount);
  const faceupOverflow = Math.max(
    0,
    faceupCards.length - shownFaceupCards.length,
  );
  const facedownOverflow = Math.max(0, facedownCount - shownFacedownCount);
  const faceupRowItems = shownFaceupCards.length + (faceupOverflow > 0 ? 1 : 0);
  const facedownRowItems = shownFacedownCount + (facedownOverflow > 0 ? 1 : 0);
  const archiveRowStyle = {
    "--archive-visible-steps": String(
      Math.max(0, faceupRowItems + facedownRowItems - 1),
    ),
  } as CSSProperties;
  const showCorpFacedownBacks =
    viewerSide === "corp" && corpArchivesFacedownView === "backs";
  const archiveCardsStyle = {
    "--archive-card-scale": `var(--fitted-archive-scale, ${archiveCardScale})`,
  } as CSSProperties;

  if (collapsed) {
    return (
      <span
        className="laneCollapsedPlaceholder archiveCollapsedPlaceholder"
        style={archiveCardsStyle}
        aria-label={t("collapsed")}
      />
    );
  }

  if (faceupCards.length === 0 && facedownCount === 0) {
    return (
      <span
        className="laneEmptyPlaceholder archiveEmptyPlaceholder"
        style={archiveCardsStyle}
      >
        {resolvedEmptyLabel}
      </span>
    );
  }

  return (
    <div
      className="archivesDualStack"
      style={archiveCardsStyle}
      data-testid="archives-dual-stack"
    >
      <div className="archivesOverlapRow" style={archiveRowStyle}>
        {shownFaceupCards.map((card) => {
          const displayCard = enrichCard(card);
          return (
            <CardView
              key={card.instanceId}
              card={displayCard}
              compact
              displayMode={displayMode}
              hiddenSide="corp"
              installedCorpCard={false}
              inactiveZone="archives"
              selected={
                selectedContext?.kind === "card" &&
                selectedContext.id === card.instanceId
              }
              actions={cardActionsFor(card)}
              actionLabelForAction={actionLabelForAction}
              actionDisabled={actionDisabled}
              onAction={onAction}
              onFocus={onFocus}
              onActionContextSelect={onActionContextSelect}
              {...fieldChoiceCardProps(card)}
            />
          );
        })}
        {faceupOverflow > 0 ? (
          <span className="archivesOverflowBadge">+{faceupOverflow}</span>
        ) : null}
        {viewerSide === "corp"
          ? shownFacedownCards.map((card, index) => {
              const displayCard = enrichCard(card);
              const cardView = (
                <CardView
                  key={card.instanceId}
                  card={displayCard}
                  compact
                  displayMode={displayMode}
                  hiddenSide="corp"
                  installedCorpCard={false}
                  archiveFacedown
                  {...(!showCorpFacedownBacks
                    ? { inactiveZone: "archives" as const }
                    : {})}
                  {...(showCorpFacedownBacks
                    ? { forceCardBack: "corp" as Side }
                    : {})}
                  selected={
                    selectedContext?.kind === "card" &&
                    selectedContext.id === card.instanceId
                  }
                  actions={cardActionsFor(card)}
                  actionLabelForAction={actionLabelForAction}
                  actionDisabled={actionDisabled}
                  onAction={onAction}
                  onFocus={onFocus}
                  onActionContextSelect={onActionContextSelect}
                  {...fieldChoiceCardProps(card)}
                />
              );
              return index === 0 ? (
                <div className="archivesFacedownStart" key={card.instanceId}>
                  {cardView}
                  <button
                    className="archivesViewToggle"
                    type="button"
                    aria-label={t(
                      showCorpFacedownBacks ? "showDetails" : "showBacks",
                    )}
                    aria-pressed={showCorpFacedownBacks}
                    onClick={() =>
                      setCorpArchivesFacedownView((current) =>
                        current === "details" ? "backs" : "details",
                      )
                    }
                    title={t(
                      showCorpFacedownBacks ? "showDetails" : "showBacks",
                    )}
                  >
                    {showCorpFacedownBacks ? (
                      <Eye size={12} strokeWidth={2.4} />
                    ) : (
                      <Image size={12} strokeWidth={2.4} />
                    )}
                  </button>
                </div>
              ) : (
                cardView
              );
            })
          : Array.from({ length: shownFacedownCount }, (_, index) => (
              <CardView
                key={`archives-facedown-${index}`}
                card={{
                  instanceId: `archives-facedown-${index}`,
                  known: false,
                  rezzed: false,
                }}
                compact
                displayMode={displayMode}
                hiddenSide="corp"
                installedCorpCard={false}
                actions={[]}
                actionDisabled
              />
            ))}
        {facedownOverflow > 0 ? (
          <span className="archivesOverflowBadge">+{facedownOverflow}</span>
        ) : null}
      </div>
    </div>
  );
}
