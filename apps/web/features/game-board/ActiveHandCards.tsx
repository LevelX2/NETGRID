import type { Side, VisibleCard } from "@netgrid/shared";
import { useLayoutEffect, useRef, type CSSProperties } from "react";
import { useFittedHandStyle } from "./card-row-fit";

import type { ActionContext } from "../../app/action-board-ui";
import type {
  LegalAction,
  PlayerView,
  SelectionId,
} from "../../lib/presented-player-view";
import { CardView } from "../cards/CardView";
import { scoreCardStateBadges } from "../cards/ScoredAgendaState";
import type { DisplayVisibleCard } from "../cards/card-view-model";
import { useBoardCardActionLabel } from "../cards/use-board-card-action-label";
import type { CardDisplayMode } from "../settings/settings-model";
import { DesktopHandFan } from "./DesktopHand";
import { useBoardCardRows } from "./board-card-order";
import type { FieldChoiceCardProps } from "./RunnerBoardStrips";
import { HandCardsRow } from "./ZoneFrame";

type ActiveHandCardsProps = {
  view: PlayerView;
  actionDisabled: boolean;
  playableHandHighlightEnabled?: boolean;
  selectedActionContext: ActionContext | null;
  selectedDiscardOptionIdSet: ReadonlySet<SelectionId>;
  handCardsStyle: CSSProperties;
  cardDisplayMode: CardDisplayMode;
  cardActionsFor(card: VisibleCard): LegalAction[];
  enrichCard(card: VisibleCard): DisplayVisibleCard;
  discardOptionForCard(card: VisibleCard): { id: SelectionId } | null;
  toggleDiscardOption(optionId: SelectionId): void;
  fieldChoiceCardProps(card: VisibleCard): FieldChoiceCardProps;
  corpScoreAreaCards?: VisibleCard[];
  onAction(action: LegalAction): void;
  onFocus(card: DisplayVisibleCard, hiddenSide?: Side): void;
  onActionContextSelect(card: DisplayVisibleCard, hiddenSide?: Side): void;
};

export function ActiveHandCards({
  view,
  actionDisabled,
  playableHandHighlightEnabled = false,
  selectedActionContext,
  selectedDiscardOptionIdSet,
  handCardsStyle,
  cardDisplayMode,
  cardActionsFor,
  enrichCard,
  discardOptionForCard,
  toggleDiscardOption,
  fieldChoiceCardProps,
  corpScoreAreaCards,
  onAction,
  onFocus,
  onActionContextSelect,
  phone = false,
  desktop = false,
}: ActiveHandCardsProps & { desktop?: boolean; phone?: boolean }) {
  const cardActionLabel = useBoardCardActionLabel(view);
  const isCorp = view.side === "corp";
  const rowFor = useBoardCardRows(view.own.gripOrHq, true);
  const { cards: hand, dragProps } = rowFor("hand", view.own.gripOrHq);
  const phoneRow = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const row = phoneRow.current;
    if (!row) return;
    // Register before contact. Changing touch-action after a hold is too late
    // to keep the browser from taking over the drag as a scroll.
    const keepDrag = (event: TouchEvent) => {
      if (event.cancelable && row.querySelector("[data-card-lifted]"))
        event.preventDefault();
    };
    row.addEventListener("touchmove", keepDrag, { passive: false });
    return () => row.removeEventListener("touchmove", keepDrag);
  }, [phone]);
  const phoneStyle = useFittedHandStyle(
    phoneRow,
    handCardsStyle,
    phone ? hand.length : 0,
    "phone",
  );

  const cards = hand.map((card) => {
    const displayCard = enrichCard(card);
    const copies = view.own.gripOrHq.filter((item) =>
      item.known && item.definitionId && item.definitionId === card.definitionId,
    );
    const discardOption = discardOptionForCard(card);
    return (
      <CardView
        key={card.instanceId}
        {...dragProps(card)}
        {...(copies.length > 1 ? { handCopy: copies.indexOf(card) + 1 } : {})}
        card={displayCard}
        displayMode={cardDisplayMode}
        hiddenSide={view.side}
        highlightPlayableHandCard={playableHandHighlightEnabled}
        selected={
          selectedActionContext?.kind === "card" &&
          selectedActionContext.id === card.instanceId
        }
        actions={cardActionsFor(card)}
        actionMenuAboveMarker={desktop || phone}
        actionLabelForAction={cardActionLabel}
        actionDisabled={actionDisabled}
        {...(isCorp
          ? {
              scoreStateBadges: scoreCardStateBadges(
                displayCard,
                corpScoreAreaCards,
              ),
            }
          : {})}
        {...fieldChoiceCardProps(card)}
        {...(discardOption
          ? {
              discardShortcut: {
                selected: selectedDiscardOptionIdSet.has(discardOption.id),
                disabled: actionDisabled,
                onToggle: () => toggleDiscardOption(discardOption.id),
              },
            }
          : {})}
        onAction={onAction}
        onFocus={onFocus}
        onActionContextSelect={onActionContextSelect}
      />
    );
  });

  if (phone)
    return (
      <div className="phoneHandCards" ref={phoneRow} style={phoneStyle}>
        {cards}
      </div>
    );
  if (desktop) {
    return <DesktopHandFan style={handCardsStyle}>{cards}</DesktopHandFan>;
  }

  return (
    <HandCardsRow
      className={isCorp ? "corpHqHandCards" : ""}
      style={handCardsStyle}
      count={hand.length}
      maxRows={isCorp ? 2 : 1}
      expandToAvailableWidth={!isCorp && hand.length > 1}
    >
      {cards}
    </HandCardsRow>
  );
}
