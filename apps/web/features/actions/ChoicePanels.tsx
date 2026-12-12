"use client";

import { type SelectionId } from "../../lib/presented-player-view";
import { Check, Clipboard, Crosshair, Trash2, X } from "lucide-react";
import type { LegalAction, PlayerView } from "../../lib/presented-player-view";
import { useLocale, useTranslations } from "use-intl/react";

import {
  choiceInteractionAmbience,
  choiceOptionPresentationLabel,
  choicePromptPresentationLabel,
  fieldCardChoiceAuxiliaryOptions,
  fieldCardChoiceInfo,
  interactionAmbienceClassName,
  isHqBottomCardChoice,
  isImmediateHqBottomCardChoice,
} from "../../app/action-board-ui";
import { actionPresentationText } from "../../i18n/action-presentation";
import { ZoneIdentityIcon } from "../game-board/ZoneFrame";
import { useCardDisplayPresentations } from "../cards/card-display-settings";

export function FieldCardChoicePanel({
  view,
  choice,
  action,
  selected,
  disabled,
  highlighted,
  onClear,
  onToggle,
  onChoiceOptions,
}: {
  view?: PlayerView;
  choice: NonNullable<PlayerView["pendingChoice"]>;
  action: LegalAction;
  selected: SelectionId[];
  disabled: boolean;
  highlighted: boolean;
  onClear(): void;
  onToggle?: ((optionIds: SelectionId[]) => void) | undefined;
  onChoiceOptions(
    action: LegalAction,
    choiceId: SelectionId,
    selectedOptionIds: SelectionId[],
  ): void;
}) {
  const locale = useLocale();
  const cardPresentationsById = useCardDisplayPresentations();
  const info = fieldCardChoiceInfo(
    choice,
    selected,
    locale,
    cardPresentationsById,
    view,
  );
  const hqBottom = isHqBottomCardChoice(choice);
  const immediate = isImmediateHqBottomCardChoice(choice);
  const auxiliaryOptions = fieldCardChoiceAuxiliaryOptions(choice);
  const uniqueCopies = choice.presentationKey === "unique_cleanup"
    ? choice.options.map((option) => {
        if (!onToggle) throw Error("unique_choice_toggle_missing");
        const active = selected.includes(option.id);
        return (
          <button
            type="button"
            key={option.id}
            className={`button wide uniqueCopyOption${active ? " primary" : ""}`}
            aria-pressed={active}
            disabled={disabled || option.selectable === false}
            onClick={() => onToggle([option.id])}
          >
            {active ? <Check size={15} /> : null}
            {choiceOptionPresentationLabel(
              choice,
              option,
              locale,
              cardPresentationsById,
              view,
            )}
          </button>
        );
      })
    : null;
  const ambienceClass = interactionAmbienceClassName(
    choiceInteractionAmbience(choice, action),
  );
  return (
    <section
      className={`section setupPanel ${ambienceClass} ${highlighted ? "cueHighlight" : ""}`}
      data-testid="field-card-choice-panel"
    >
      <h2>
        {hqBottom ? (
          <ZoneIdentityIcon side="corp" kind="rd" label={actionPresentationText(locale, "serverRd")} />
        ) : (
          <Crosshair size={16} />
        )}
        {hqBottom
          ? actionPresentationText(locale, "choiceHqBottomTitle")
          : info.title}
      </h2>
      <p className="meta">
        {info.prompt}
        {immediate ? null : ` · ${info.counterLabel}`}
      </p>
      {immediate ? null : (
        <div className="fieldChoiceControls">
          {uniqueCopies}
          <button
            className="button primary wide"
            onClick={() => onChoiceOptions(action, choice.choiceId, selected)}
            disabled={disabled || !info.canSubmit}
            type="button"
            data-testid="field-card-choice-submit"
          >
            <Check size={15} />
            {hqBottom && selected.length > 0
              ? actionPresentationText(locale, "choiceHqBottomSubmit")
              : hqBottom && choice.minSelections === 0
                ? actionPresentationText(locale, "choicePass")
                : info.submitLabel}
          </button>
          <button
            className="button wide"
            onClick={onClear}
            disabled={disabled || !info.canClear}
            type="button"
            data-testid="field-card-choice-clear"
          >
            <X size={15} />
            {info.clearLabel}
          </button>
          {auxiliaryOptions.map((option) => (
            <button
              className="button wide"
              onClick={() =>
                onChoiceOptions(action, choice.choiceId, [option.id])
              }
              disabled={disabled}
              type="button"
              data-testid="field-card-choice-auxiliary-option"
              key={option.id}
            >
              {option.metadata?.optionKind === "overload_without_targets" ? (
                <Check size={15} />
              ) : (
                <X size={15} />
              )}
              {choiceOptionPresentationLabel(
                choice,
                option,
                locale,
                cardPresentationsById,
              )}
            </button>
          ))}
        </div>
      )}
    </section>
  );
}

export function DiscardChoicePanel({
  choice,
  action,
  selected,
  disabled,
  highlighted,
  onToggle,
  onChoiceOptions,
}: {
  choice: NonNullable<PlayerView["pendingChoice"]>;
  action: LegalAction;
  selected: SelectionId[];
  disabled: boolean;
  highlighted: boolean;
  onToggle(optionId: SelectionId): void;
  onChoiceOptions(
    action: LegalAction,
    choiceId: SelectionId,
    selectedOptionIds: SelectionId[],
  ): void;
}) {
  const t = useTranslations("Actions.choices");
  const locale = useLocale();
  const cardPresentationsById = useCardDisplayPresentations();
  const required = choice.maxSelections;
  const selectedOptionIds = selected.filter((optionId) =>
    choice.options.some((option) => option.id === optionId),
  );
  return (
    <section
      className={`section setupPanel ${highlighted ? "cueHighlight" : ""}`}
      data-testid="discard-choice-panel"
    >
      <h2>
        <Trash2 size={16} />
        {t("discardTitle")}
      </h2>
      <p className="meta">
        {choicePromptPresentationLabel(choice, locale, cardPresentationsById)} ·{" "}
        {selectedOptionIds.length}/{required}
      </p>
      <div className="choiceCards">
        {choice.options.map((option) => {
          const active = selectedOptionIds.includes(option.id);
          return (
            <button
              className={`button actionButton ${active ? "primary" : ""}`}
              key={option.id}
              onClick={() => onToggle(option.id)}
              disabled={disabled}
              type="button"
              data-testid="discard-choice-option"
              aria-pressed={active}
            >
              {active ? <Check size={15} /> : <Clipboard size={15} />}
              <span className="actionButtonLabel">
                {choiceOptionPresentationLabel(
                  choice,
                  option,
                  locale,
                  cardPresentationsById,
                )}
              </span>
            </button>
          );
        })}
      </div>
      <button
        className="button primary wide"
        onClick={() =>
          onChoiceOptions(action, choice.choiceId, selectedOptionIds)
        }
        disabled={disabled || selectedOptionIds.length !== required}
        type="button"
        data-testid="discard-choice-submit"
      >
        <Trash2 size={15} />
        {t("discard")}
      </button>
    </section>
  );
}
