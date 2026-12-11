import type { Side, VisibleCard } from "@netgrid/shared";
import type { CSSProperties } from "react";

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
  desktop = false,
}: ActiveHandCardsProps & { desktop?: boolean }) {
  const cardActionLabel = useBoardCardActionLabel(view);
  const isCorp = view.side === "corp";
  const hand = view.own.gripOrHq;

  return (
    <HandCardsRow
      className={isCorp && !desktop ? "corpHqHandCards" : ""}
      style={handCardsStyle}
      count={hand.length}
      maxRows={isCorp && !desktop ? 2 : 1}
      expandToAvailableWidth={!isCorp && !desktop && hand.length > 1}
    >
      {hand.map((card) => {
        const displayCard = enrichCard(card);
        const discardOption = discardOptionForCard(card);
        return (
          <CardView
            key={card.instanceId}
            card={displayCard}
            displayMode={cardDisplayMode}
            hiddenSide={view.side}
            highlightPlayableHandCard={playableHandHighlightEnabled}
            selected={
              selectedActionContext?.kind === "card" &&
              selectedActionContext.id === card.instanceId
            }
            actions={cardActionsFor(card)}
            actionLabelForAction={cardActionLabel}
            actionDisabled={actionDisabled}
            {...(isCorp
              ? {
                  scoreStateBadges: scoreCardStateBadges(
                    displayCard,
                    corpScoreAreaCards,
                  ),
                  ...fieldChoiceCardProps(card),
                }
              : {})}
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
      })}
    </HandCardsRow>
  );
}
