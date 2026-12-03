import { Award } from "lucide-react";
import { useState } from "react";
import { useLocale } from "use-intl/react";
import type { VisibleCard } from "@netgrid/shared";
import type { LegalAction, PlayerView } from "../../lib/presented-player-view";
import { localizedServerDisplayLabel } from "../../app/action-board-ui";
import { publicCardTitle } from "../../app/public-card-presentation";
import { actionPresentationText } from "../../i18n/action-presentation";
import { localizedCardCapabilityLabel } from "../../i18n/card-capability-action-translations";
import { normalizeAppLocale } from "../../i18n/locale";
import {
  CostChips,
  OverflowAwareActionButton,
} from "../actions/ActionControls";
import { useCardDisplayPresentations } from "../cards/card-display-settings";
import type { ScoredAgendaArchivesInstallGroup } from "./scored-agenda-archives-install";

function useKnownCardTitle() {
  const locale = normalizeAppLocale(useLocale());
  const presentations = useCardDisplayPresentations();
  return (card: VisibleCard) => {
    if (!card.known || !card.title)
      throw new Error("scored_agenda_archives_install_title_missing");
    return (
      publicCardTitle(card.definitionId, presentations, locale) ?? card.title
    );
  };
}

export function ScoredAgendaArchivesInstallAction({
  group,
  view,
  disabled,
  onAction,
}: {
  group: ScoredAgendaArchivesInstallGroup;
  view: PlayerView;
  disabled: boolean;
  onAction(action: LegalAction): void;
}) {
  const locale = normalizeAppLocale(useLocale());
  const title = useKnownCardTitle();
  const [openedAtVersion, setOpenedAtVersion] = useState<number | null>(null);
  const [selectedCardId, setSelectedCardId] = useState<string | null>(null);
  const available = !disabled && group.targets.length > 0;
  const open = available && openedAtVersion === view.stateVersion;
  const label = actionPresentationText(locale, "archivesInstallAbility", {
    card: title(group.card),
  });
  const help = localizedCardCapabilityLabel(
    group.ability.sourceAbilityId,
    locale,
  );
  if (!help) throw new Error("scored_agenda_archives_install_label_missing");
  return (
    <div className="actionGroup" data-testid="scored-agenda-archives-install">
      <button
        className="button actionButton primary"
        type="button"
        disabled={!available}
        aria-label={label}
        title={help}
        aria-expanded={open}
        data-testid="scored-agenda-action"
        onClick={() => {
          setOpenedAtVersion(open ? null : view.stateVersion);
          setSelectedCardId(null);
        }}
      >
        <Award size={15} aria-hidden="true" />
        <span className="actionButtonLabel">{label}</span>
        <CostChips action={group.ability} />
      </button>
      {open ? (
        <ScoredAgendaArchivesInstallTargets
          group={group}
          selectedCardId={selectedCardId}
          onSelectCard={setSelectedCardId}
          onCancel={() => setOpenedAtVersion(null)}
          onAction={(action) => {
            setOpenedAtVersion(null);
            onAction(action);
          }}
        />
      ) : null}
    </div>
  );
}

export function ScoredAgendaArchivesInstallTargets({
  group,
  selectedCardId,
  onSelectCard,
  onCancel,
  onAction,
}: {
  group: ScoredAgendaArchivesInstallGroup;
  selectedCardId: string | null;
  onSelectCard(id: string | null): void;
  onCancel(): void;
  onAction(action: LegalAction): void;
}) {
  const locale = normalizeAppLocale(useLocale());
  const title = useKnownCardTitle();
  const selected =
    selectedCardId === null
      ? undefined
      : group.targets.find(
          (target) => target.card.instanceId === selectedCardId,
        );
  if (selectedCardId !== null && !selected)
    throw new Error("scored_agenda_archives_install_selection_missing");
  return (
    <div className="actions" data-testid="archives-install-targets">
      <p className="meta">
        {selected
          ? actionPresentationText(locale, "archivesInstallChooseServer", {
              card: title(selected.card),
            })
          : actionPresentationText(locale, "archivesInstallChooseCard")}
      </p>
      {selected
        ? selected.options.map(({ action, serverId }) => (
            <OverflowAwareActionButton
              key={action.actionId}
              action={action}
              className="button actionButton primary"
              label={`${title(selected.card)} · ${localizedServerDisplayLabel(serverId, locale)}`}
              serverTargetId={serverId}
              onClick={() => onAction(action)}
              data-testid="archives-install-target"
            />
          ))
        : group.targets.map(({ card }) => (
            <button
              key={card.instanceId}
              type="button"
              className="button"
              onClick={() => onSelectCard(card.instanceId)}
              data-testid="archives-install-card"
            >
              {title(card)}
            </button>
          ))}
      {selected ? (
        <button
          type="button"
          className="button"
          onClick={() => onSelectCard(null)}
        >
          {actionPresentationText(locale, "archivesInstallBack")}
        </button>
      ) : null}
      <button type="button" className="button" onClick={onCancel}>
        {actionPresentationText(locale, "archivesInstallCancel")}
      </button>
    </div>
  );
}
