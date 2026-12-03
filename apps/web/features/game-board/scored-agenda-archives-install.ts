import type {
  VisibleCard,
  VisibleCorpArchivesRootInstallAbility,
} from "@netgrid/shared";
import type { LegalAction, PlayerView } from "../../lib/presented-player-view";
import { cardCapabilityIdForAction } from "../../i18n/card-capability-action-translations";

export type ScoredAgendaArchivesInstallGroup = {
  card: VisibleCard;
  ability: VisibleCorpArchivesRootInstallAbility;
  targets: Array<{
    card: VisibleCard;
    options: Array<{ action: LegalAction; serverId: string }>;
  }>;
};

export function isArchivesRootInstallAction(action: LegalAction): boolean {
  return (
    action.side === "corp" &&
    action.type === "activated_card_ability" &&
    action.payload?.cardImplementationEffectKind ===
      "install_corp_root_from_faceup_archives"
  );
}

export function scoredAgendaArchivesInstallGroups(
  view: PlayerView,
  actions: LegalAction[],
): ScoredAgendaArchivesInstallGroup[] {
  if (view.side !== "corp") return [];
  const groups = view.own.scoreArea.flatMap((card) =>
    card.known
      ? (card.corpArchivesRootInstallAbilities ?? []).map((ability) => ({
          card,
          ability,
          targets: [] as ScoredAgendaArchivesInstallGroup["targets"],
        }))
      : [],
  );
  for (const action of actions.filter(isArchivesRootInstallAction)) {
    const group = groups.find(
      ({ card, ability }) =>
        card.instanceId === action.source &&
        ability.sourceAbilityId === cardCapabilityIdForAction(action),
    );
    if (!group)
      throw new Error("scored_agenda_archives_install_ability_missing");
    const card = view.own.heapOrArchives.find(
      (card) => card.instanceId === action.payload?.targetCardId,
    );
    const serverId = action.payload?.serverId;
    if (
      !card?.known ||
      !card.faceup ||
      (card.type !== "asset" && card.type !== "upgrade") ||
      typeof serverId !== "string" ||
      (serverId !== "new_remote" &&
        !view.servers.some((server) => server.id === serverId))
    )
      throw new Error("scored_agenda_archives_install_target_missing");
    let target = group.targets.find(
      (target) => target.card.instanceId === card.instanceId,
    );
    if (!target) {
      target = { card, options: [] };
      group.targets.push(target);
    }
    target.options.push({ action, serverId });
  }
  return groups;
}
