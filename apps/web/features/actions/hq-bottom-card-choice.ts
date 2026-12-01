import type {
  PlayerView,
  SelectionId,
  VisibleChoiceOption,
} from "../../lib/presented-player-view";
import type { AppLocale } from "../../i18n/locale";
import type { PublicCardPresentationsById } from "../../app/public-card-presentation";
import { actionPresentationText } from "../../i18n/action-presentation";
import {
  choiceOptionPresentationLabel,
  isImmediateHqBottomCardChoice,
} from "../../app/action-board-ui";
import type { FieldChoiceCardProps } from "../game-board/RunnerBoardStrips";

export function hqBottomCardChoiceProps({
  choice,
  option,
  selected,
  disabled,
  locale,
  presentations,
  onSubmit,
  onToggle,
}: {
  choice: NonNullable<PlayerView["pendingChoice"]>;
  option: VisibleChoiceOption;
  selected: SelectionId[];
  disabled: boolean;
  locale: AppLocale;
  presentations: PublicCardPresentationsById;
  onSubmit(optionIds: SelectionId[]): void;
  onToggle(optionIds: SelectionId[]): void;
}): FieldChoiceCardProps {
  const immediate = isImmediateHqBottomCardChoice(choice);
  const index = selected.indexOf(option.id);
  const active = !immediate && index >= 0;
  const card = choiceOptionPresentationLabel(
    choice,
    option,
    locale,
    presentations,
  );
  const onSelect = () => {
    if (disabled) return;
    if (immediate) onSubmit([option.id]);
    else onToggle([option.id]);
  };
  return {
    choiceSelected: active,
    choiceShortcut: {
      selected: active,
      disabled,
      icon: "rd",
      ...(active && choice.selectionOrdering === "ordered"
        ? { selectionOrder: index + 1 }
        : {}),
      label: actionPresentationText(
        locale,
        immediate ? "choiceHqBottomCard" : "choiceHqBottomSelect",
        { card },
      ),
      selectedLabel: actionPresentationText(locale, "choiceHqBottomUnselect", {
        card,
        position: index + 1,
      }),
      onToggle: onSelect,
    },
    onSelect,
  };
}
