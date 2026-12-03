import type { LegalAction, PlayerView } from "../../lib/presented-player-view";
import { useLocale, useTranslations } from "use-intl/react";

import { actionButtonLabel, actionButtonTone } from "../../app/action-board-ui";
import { OverflowAwareActionButton } from "../actions/ActionControls";
import {
  useCardDisplayPresentations,
  useCardDisplayTextResolver,
} from "../cards/card-display-settings";
import {
  isArchivesRootInstallAction,
  scoredAgendaArchivesInstallGroups,
} from "./scored-agenda-archives-install";
import { ScoredAgendaArchivesInstallAction } from "./ScoredAgendaArchivesInstallAction";

export function ScoredAgendaActions({
  view,
  actions,
  disabled,
  onAction,
}: {
  view: PlayerView;
  actions: LegalAction[];
  disabled: boolean;
  onAction(action: LegalAction): void;
}) {
  const t = useTranslations("Board.scoreArea");
  const locale = useLocale();
  const cardPresentationsById = useCardDisplayPresentations();
  const displayText = useCardDisplayTextResolver();
  const archivesInstallGroups = scoredAgendaArchivesInstallGroups(
    view,
    actions,
  );
  const entries = actions.flatMap((action) => {
    if (
      isArchivesRootInstallAction(action) ||
      action.side !== "corp" ||
      !["activated_card_ability", "trigger_ability", "gain_credit"].includes(
        action.type,
      )
    )
      return [];
    const card = view.own.scoreArea.find(
      (card) => card.known && card.instanceId === action.source,
    );
    if (!card?.title) return [];
    const title = displayText(card.definitionId, card.title).title;
    const amount = action.payload?.hostedCreditTakeAmount;
    const takesHostedCredits =
      action.payload?.cardImplementationTakesHostedCredits === true &&
      typeof amount === "number" &&
      amount > 0;
    const label = takesHostedCredits
      ? t("takeHostedCredits", { amount, card: title })
      : actionButtonLabel(action, cardPresentationsById, locale, card);
    const stored = card.counters?.bit;
    const tooltipLabel =
      takesHostedCredits && stored !== undefined
        ? t("hostedCreditsHelp", { label, amount: stored, card: title })
        : undefined;
    return (
      <OverflowAwareActionButton
        action={action}
        agendaIcon
        className="button actionButton primary"
        key={action.actionId}
        label={label}
        {...(tooltipLabel ? { tooltipLabel } : {})}
        tone={actionButtonTone(view, action)}
        onClick={() => onAction(action)}
        disabled={disabled}
        data-testid="scored-agenda-action"
        data-action-type={action.type}
      />
    );
  });

  return entries.length > 0 || archivesInstallGroups.length > 0 ? (
    <div className="actions">
      {entries}
      {archivesInstallGroups.map((group) => (
        <ScoredAgendaArchivesInstallAction
          key={`${group.card.instanceId}:${group.ability.sourceAbilityId}`}
          group={group}
          view={view}
          disabled={disabled}
          onAction={onAction}
        />
      ))}
    </div>
  ) : null;
}
