"use client";

import { useContext } from "react";
import { Check, ListOrdered } from "lucide-react";
import { useLocale } from "use-intl/react";
import type {
  LegalAction,
  PlayerView,
  SelectionId,
} from "../../lib/presented-player-view";
import {
  choiceOptionPresentationLabel,
  choicePromptPresentationLabel,
} from "../../app/action-board-ui";
import {
  actionPresentationText,
  normalizeActionPresentationLocale,
} from "../../i18n/action-presentation";
import { useCardDisplayPresentations } from "../cards/card-display-settings";
import { resolveCardDisplayText } from "../cards/card-display-text";
import { turnStartOrderSourceId } from "./turn-start-order";
import {
  TurnStartOrderPreferenceControls,
  TurnStartOrderPreferencesContext,
} from "./TurnStartOrderPreferences";

export function TurnStartOrderChoicePanel({
  choice,
  action,
  selected,
  disabled,
  highlighted,
  onChoiceOptions,
}: {
  choice: NonNullable<PlayerView["pendingChoice"]>;
  action: LegalAction;
  selected: SelectionId[];
  disabled: boolean;
  highlighted: boolean;
  onChoiceOptions(
    action: LegalAction,
    choiceId: SelectionId,
    ids: SelectionId[],
  ): void;
}) {
  const locale = useLocale();
  const presentations = useCardDisplayPresentations();
  const settings = useContext(TurnStartOrderPreferencesContext);
  return (
    <section
      className={`section setupPanel turnStartOrderPanel${highlighted ? " cueHighlight" : ""}`}
      data-testid="turn-start-order-panel"
    >
      <h2>
        <ListOrdered size={16} />
        {actionPresentationText(locale, "choiceTurnStartOrderTitle")}
      </h2>
      <p className="meta">{choicePromptPresentationLabel(choice, locale)}</p>
      <div className="turnStartOrderOptions">
        {choice.options.map((option, index) => {
          const card = option.card;
          const rulesText =
            card?.known && card.rulesText !== undefined
              ? resolveCardDisplayText(
                  card.definitionId,
                  card.title ?? option.label,
                  card.rulesText,
                  normalizeActionPresentationLocale(locale),
                  presentations,
                ).rulesText
              : undefined;
          return (
            <div
              key={option.id}
              className={`turnStartOrderOption${selected.includes(option.id) ? " selected" : ""}`}
            >
              <strong>
                {choiceOptionPresentationLabel(
                  choice,
                  option,
                  locale,
                  presentations,
                )}{" "}
                <span className="meta">· {index + 1}</span>
              </strong>
              {rulesText ? (
                <p className="meta turnStartOrderRules">{rulesText}</p>
              ) : null}
              <button
                className="button primary wide"
                type="button"
                disabled={disabled || option.selectable === false}
                data-testid="turn-start-order-resolve"
                onClick={() =>
                  onChoiceOptions(action, choice.choiceId, [option.id])
                }
              >
                <Check size={14} />
                {actionPresentationText(locale, "choiceTriggerNextEffect")}
              </button>
              {settings?.side === choice.side &&
              card?.turnStartOrderSide === settings.side ? (
                <TurnStartOrderPreferenceControls
                  sourceId={turnStartOrderSourceId(option)}
                  disabled={disabled}
                />
              ) : null}
            </div>
          );
        })}
      </div>
      {settings ? (
        <p className="meta">
          {actionPresentationText(locale, "turnStartOrderPreferenceHelp")}
        </p>
      ) : null}
    </section>
  );
}
