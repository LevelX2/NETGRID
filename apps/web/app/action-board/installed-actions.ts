import type { PlayerView, LegalAction } from "../../lib/presented-player-view";
import {
  type PublicCardPresentationsById,
  publicCardTitle,
} from "../public-card-presentation";
import type { AppLocale } from "../../i18n/locale";

import { actionPresentationText } from "../../i18n/action-presentation";
import { localizedServerDisplayLabel } from "./servers";
import {
  installedCardSacrificeActionLabel,
  installedIcebreakerActionLabel,
  iceCounterRepairActionLabel,
} from "./abilities";
import { postPassCounterActionLabel } from "./post-pass";
import { installedIceActionTargetDetail } from "./targets";
export function installedActionLabel(
  view: PlayerView,
  action: LegalAction,
  cardPresentationsById: PublicCardPresentationsById | undefined,
  locale: AppLocale,
): string | null {
  const sacrifice = installedCardSacrificeActionLabel(
    view,
    action,
    cardPresentationsById,
    locale,
  );
  if (sacrifice) return sacrifice;
  const postPassCounters = postPassCounterActionLabel(
    view,
    action,
    cardPresentationsById,
    locale,
  );
  if (postPassCounters) return postPassCounters;
  const breaker = installedIcebreakerActionLabel(
    view,
    action,
    cardPresentationsById,
    locale,
  );
  if (breaker) return breaker;
  const repair = iceCounterRepairActionLabel(
    view,
    action,
    cardPresentationsById,
    locale,
  );
  if (repair) return repair;
  if (
    action.type === "play_operation" &&
    action.payload?.cardImplementationEffectKind === "repair_maintained_cards"
  ) {
    const ids = [
      action.payload.targetCardId,
      action.payload.maintenanceRepairSecondTargetId,
    ].filter((id) => id !== undefined);
    if (ids.length < 1 || ids.some((id) => typeof id !== "string"))
      throw new Error("card_action_maintenance_targets_missing");
    const targets = ids.map((id) => {
      const targetAction = {
        ...action,
        payload: { ...action.payload, targetCardId: id },
      };
      const ice = installedIceActionTargetDetail(
        view,
        targetAction,
        cardPresentationsById,
        locale,
        "",
      );
      if (ice) return ice;
      const fort = view.servers.find((s) =>
        s.root.some((c) => c.instanceId === id),
      );
      const index = fort?.root.findIndex((c) => c.instanceId === id);
      if (!fort || index === undefined || index < 0)
        throw new Error("card_action_maintenance_target_missing");
      const card = fort.root[index]!;
      if (!card.known)
        throw new Error("card_action_maintenance_target_not_owned");
      const title =
        publicCardTitle(card.definitionId, cardPresentationsById, locale) ??
        card.title;
      if (!title)
        throw new Error("card_action_maintenance_target_title_missing");
      return `${localizedServerDisplayLabel(fort.id, locale)} · ${index + 1} · ${title}`;
    });
    return `${actionPresentationText(locale, "actionRepairCard")} (${targets.join("; ")})`;
  }

  return null;
}
