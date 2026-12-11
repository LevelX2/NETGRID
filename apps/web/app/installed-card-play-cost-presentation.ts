import type { LegalAction, PlayerView } from "../lib/presented-player-view";
import { actionPresentationText } from "../i18n/action-presentation";
import type { AppLocale } from "../i18n/locale";
import {
  publicCardTitle,
  type PublicCardPresentationsById,
} from "./public-card-presentation";

/** Uses only the bound cost and the current known rig, including copy positions. */
export function installedCardPlayCostLabel(
  view: PlayerView,
  action: LegalAction,
  presentations: PublicCardPresentationsById | undefined,
  locale: AppLocale,
): string | null {
  const id = action.payload?.onPlayTrashCardId;
  if (id === undefined) return null;
  if (
    action.type !== "play_event" ||
    action.side !== "runner" ||
    typeof id !== "string" ||
    action.costs.filter((c) => c.trashInstalledCardId === id).length !== 1
  )
    throw Error("card_action_installed_play_cost_binding_invalid");
  const hardware = view.own.rig?.filter((c) => c.type === "hardware") ?? [];
  const index = hardware.findIndex((c) => c.instanceId === id);
  const card = hardware[index];
  if (!card?.known || !card.definitionId)
    throw Error("card_action_installed_play_cost_target_missing");
  const title =
    publicCardTitle(card.definitionId, presentations, locale) ?? card.title;
  if (!title) throw Error("card_action_installed_play_cost_title_missing");
  return actionPresentationText(locale, "actionPlayWithInstalledTrash", {
    target: title,
    position: index + 1,
  });
}
