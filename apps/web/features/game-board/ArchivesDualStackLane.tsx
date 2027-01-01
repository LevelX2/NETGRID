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
import type { CardDisplayMode } from "../settings/settings-model";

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
  const { boardPercent } = useCardScaleSettings();
  const showCorpFacedownBacks =
    viewerSide === "corp" && corpArchivesFacedownView === "backs";
  const archiveCardsStyle = {
    "--archive-card-scale": String(boardPercent / 100),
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

  function renderCard(card: VisibleCard, facedown: boolean) {
    const back = facedown && showCorpFacedownBacks;
    return (
      <CardView
        key={card.instanceId}
        card={enrichCard(card)}
        compact
        displayMode={displayMode}
        hiddenSide="corp"
        installedCorpCard={false}
        archiveFacedown={facedown}
        {...(back
          ? { forceCardBack: "corp" as const }
          : { inactiveZone: "archives" as const })}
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
  }

  return (
    <div className="archivesDualStack" data-testid="archives-dual-stack">
      {faceupCards.length > 0 && (
        <div role="group" aria-label={t("faceup")}>
          <div className="archiveGroupTitle">
            {t("faceup")} · {faceupCards.length}
          </div>
          <div className="discardCards">
            {faceupCards.map((card) => renderCard(card, false))}
          </div>
        </div>
      )}
      {facedownCount > 0 && (
        <div role="group" aria-label={t("facedown")}>
          <div className="archiveGroupTitle">
            {t("facedown")} · {facedownCount}
            {viewerSide === "corp" && (
              <button
                className="archivesViewToggle"
                type="button"
                aria-label={t(
                  showCorpFacedownBacks ? "showDetails" : "showBacks",
                )}
                aria-pressed={showCorpFacedownBacks}
                onClick={() =>
                  setCorpArchivesFacedownView(
                    showCorpFacedownBacks ? "details" : "backs",
                  )
                }
                title={t(showCorpFacedownBacks ? "showDetails" : "showBacks")}
              >
                {showCorpFacedownBacks ? (
                  <Eye size={18} />
                ) : (
                  <Image size={18} />
                )}
              </button>
            )}
          </div>
          <div className="discardCards">
            {viewerSide === "corp"
              ? facedownCards.map((card) => renderCard(card, true))
              : Array.from({ length: facedownCount }, (_, index) => (
                  <CardView
                    key={index}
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
          </div>
        </div>
      )}
    </div>
  );
}
