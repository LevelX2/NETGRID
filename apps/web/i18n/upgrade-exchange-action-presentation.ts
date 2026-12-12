import {
  isCardDefinitionId,
  isRemoteServerId,
  type ServerId,
} from "@netgrid/shared";
import type { LegalAction } from "../lib/presented-player-view";
import {
  publicCardTitle,
  type PublicCardPresentationsById,
} from "../app/public-card-presentation";
import { actionPresentationText } from "./action-presentation";
import type { AppLocale } from "./locale";

export function upgradeExchangeActionPresentation(
  action: LegalAction,
  presentations: PublicCardPresentationsById | undefined,
  locale: AppLocale,
  serverLabel: (server: ServerId) => string,
): { label: string; tooltip: string } | null {
  const p = action.payload;
  if (
    action.type !== "play_operation" ||
    p?.corpUtilityAbility !== "exchange_rezzed_upgrade_from_rd"
  )
    return null;
  const id = p.upgradeExchangePredecessorDefinitionId,
    server = p.targetServerId;
  if (
    action.side !== "corp" ||
    !isCardDefinitionId(id) ||
    typeof server !== "string" ||
    (!["hq", "rd", "archives"].includes(server) && !isRemoteServerId(server))
  )
    throw Error("upgrade_exchange_action_presentation_unbound");
  const card = publicCardTitle(id, presentations);
  if (!card) throw Error("upgrade_exchange_target_title_missing");
  const values = { card, server: serverLabel(server as ServerId) };
  return {
    label: actionPresentationText(locale, "actionUpgradeExchange", values),
    tooltip: actionPresentationText(
      locale,
      "actionUpgradeExchangeDetails",
      values,
    ),
  };
}
