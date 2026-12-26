import type { PlayerView, LegalAction } from "../../lib/presented-player-view";
import {
  type PublicCardPresentationsById,
  publicCardTitle,
} from "../public-card-presentation";
import type { AppLocale } from "../../i18n/locale";

import {
  actionPresentationNoun,
  actionPresentationText,
} from "../../i18n/action-presentation";
import { runnerRigCardInstanceMarker, runnerRigForView } from "./breakers";
import { localizedServerDisplayLabel } from "./servers";
import {
  installedCardSacrificeActionLabel,
  installedIcebreakerActionLabel,
  iceCounterRepairActionLabel,
} from "./abilities";
import { postPassCounterActionLabel } from "./post-pass";
import { installedIceActionTargetDetail } from "./targets";
import { localizedActionButtonLabel } from "./localized-label";

export function installedActionLabel(
  view: PlayerView,
  action: LegalAction,
  cardPresentationsById: PublicCardPresentationsById | undefined,
  locale: AppLocale,
  surface: "list" | "card",
): string | null {
  if (action.payload?.runnerEndRunPairAction !== undefined) {
    const source = runnerRigForView(view).find(
      (card) => card.instanceId === action.source,
    );
    return localizedActionButtonLabel(
      action,
      locale,
      cardPresentationsById,
      source?.known ? source : undefined,
      surface === "card",
    );
  }
  if (
    action.type === "end_turn" &&
    action.payload?.paidFortIceStrength === true
  ) {
    const p = action.payload;
    const fort = p.paidFortIceStrengthServerId;
    const amount = p.paidFortIceStrengthAmount;
    const price = p.paidFortIceStrengthCost;
    const scored = view.own.scoreArea;
    const source = scored.find((card) => card.instanceId === action.source);
    if (
      !source?.known ||
      typeof fort !== "string" ||
      typeof amount !== "number" ||
      typeof price !== "number"
    )
      throw Error("end_turn_ice_strength_offer_missing");
    const effect = actionPresentationText(locale, "actionFortIceStrength", {
      fort: localizedServerDisplayLabel(fort, locale),
      amount,
      price,
      credits: actionPresentationNoun(locale, "credit", price),
    });
    if (surface === "card") return effect;
    const title =
      publicCardTitle(source.definitionId, cardPresentationsById, locale) ??
      source.title;
    if (!title) throw Error("end_turn_ice_strength_source_missing");
    const marker = runnerRigCardInstanceMarker(scored, source.instanceId);
    return [title, marker].filter(Boolean).join(" ") + " · " + effect;
  }
  const isEndTurnTrash =
    action.type === "end_turn" &&
    action.payload?.cardImplementationAbilityKey === "trash_at_end_of_turn";
  if (
    isEndTurnTrash ||
    (action.type === "activated_card_ability" &&
      action.payload?.cardImplementationAbilityKey === "trash_source_action")
  ) {
    const rig = runnerRigForView(view);
    const source = rig.find((card) => card.instanceId === action.source);
    if (!source?.known) throw Error("self_trash_source_missing");
    const title =
      publicCardTitle(source.definitionId, cardPresentationsById, locale) ??
      source.title;
    if (!title) throw Error("self_trash_title_missing");
    const marker = runnerRigCardInstanceMarker(rig, source.instanceId);
    const trash =
      surface === "card"
        ? actionPresentationText(locale, "actionTrash")
        : actionPresentationText(locale, "actionTrashCard", {
            card: marker ? `${title} ${marker}` : title,
          });
    if (!isEndTurnTrash) return trash;
    const amount =
      action.payload?.cardImplementationLifecycleLeavePlayPaymentAmount;
    const status =
      action.payload?.cardImplementationLifecycleLeavePlayPaymentStatus;
    if (
      typeof amount !== "number" ||
      (status !== "payable" && status !== "unpayable")
    )
      throw Error("end_turn_trash_payment_quote_missing");
    return actionPresentationText(
      locale,
      status === "payable" ? "actionLeavePlayPay" : "actionLeavePlayLose",
      {
        action: trash,
        amount,
        credits: actionPresentationNoun(locale, "credit", amount),
      },
    );
  }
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
