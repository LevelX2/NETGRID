import type { LegalAction, PlayerView } from "../../lib/presented-player-view";
import type { PublicCardPresentationsById } from "../public-card-presentation";
import type { AppLocale } from "../../i18n/locale";
import { localizedActionDefinitionTitle } from "./terminology";
import {
  actionPresentationText,
  actionPresentationNoun,
} from "../../i18n/action-presentation";
import { strengthCounterName } from "./counters";
import { installedIceActionTargetDetail } from "./targets";

export function postPassActionButtonLabel(
  action: LegalAction,
  cardPresentationsById: PublicCardPresentationsById | undefined,
  locale: AppLocale,
): string | null {
  const payload = action.payload;
  if (action.type !== "continue_run" || !payload) return null;
  if (payload.strengthCounterTransfer === true) {
    const target = localizedActionDefinitionTitle(
      payload.targetDefinitionId,
      cardPresentationsById,
    );
    if (!target) throw Error("strength_counter_transfer_label_target_missing");
    const keys = {
      target: "actionStrengthCounterTarget",
      accept: "actionStrengthCounterAccept",
      pay: "actionStrengthCounterPay",
      forgo: "actionStrengthCounterForgo",
    } as const;
    const decision = payload.decision;
    if (typeof decision !== "string" || !(decision in keys))
      throw Error("strength_counter_transfer_label_decision_invalid");
    return actionPresentationText(locale, keys[decision as keyof typeof keys], {
      target,
      amount: postPassActionAmount(payload.strengthCounterAmount),
      price: postPassActionAmount(payload.paymentAmount),
      counter: strengthCounterName(
        payload.strengthCounterType,
        locale,
        postPassActionAmount(payload.strengthCounterAmount),
      ),
    });
  }
  const returnsIce =
    payload.corpPostPassIceAbility === "return_passed_ice_to_hq";
  const paysPassTax =
    payload.fortRunWindowAbility ===
    "runner_pay_or_end_run_after_passing_ice_on_this_fort";
  const cancelsStrength =
    payload.postPassFutureStrengthAbility ===
    "cancel_future_ice_strength_bonus";
  if (!returnsIce && !paysPassTax && !cancelsStrength) return null;
  if (paysPassTax) {
    if (payload.decision === "end_run") {
      return actionPresentationText(locale, "actionPostPassEndRun");
    }
    if (payload.decision !== "pay") {
      throw new Error("run_post_pass_label_invalid: invalid pass-tax decision");
    }
    const count = postPassActionAmount(payload.paymentAmount);
    return actionPresentationText(locale, "actionPostPassPayTax", {
      count,
      credits: actionPresentationNoun(locale, "credit", count),
    });
  }
  const card = localizedActionDefinitionTitle(
    payload.sourceDefinitionId,
    cardPresentationsById,
  );
  if (!card) {
    throw new Error("run_post_pass_label_invalid: missing public source title");
  }
  if (cancelsStrength) {
    const amount = postPassActionAmount(payload.strengthBonusAmount);
    if (payload.decision === "continue") {
      return actionPresentationText(locale, "actionPostPassAllowStrength", {
        card,
        amount,
      });
    }
    if (payload.decision !== "pay") {
      throw new Error("run_post_pass_label_invalid: invalid strength decision");
    }
    const count = postPassActionAmount(payload.paymentAmount);
    return actionPresentationText(locale, "actionPostPassPreventStrength", {
      card,
      amount,
      count,
      credits: actionPresentationNoun(locale, "credit", count),
    });
  }
  if (payload.decision === "decline") {
    return actionPresentationText(locale, "actionPostPassKeepIce", { card });
  }
  if (
    payload.decision === "return_to_hq" &&
    payload.gainCredits === undefined
  ) {
    return actionPresentationText(locale, "actionPostPassReturnIce", { card });
  }
  if (payload.decision !== "pay" && payload.decision !== "return_to_hq") {
    throw new Error("run_post_pass_label_invalid: invalid ICE-return decision");
  }
  const count = postPassActionAmount(
    payload.decision === "pay" ? payload.paymentAmount : payload.gainCredits,
  );
  if (payload.decision === "return_to_hq" && count === 0) {
    return actionPresentationText(locale, "actionPostPassReturnIce", { card });
  }
  return actionPresentationText(
    locale,
    payload.decision === "pay"
      ? "actionPostPassPayCredits"
      : "actionPostPassReturnIceGain",
    { card, count, credits: actionPresentationNoun(locale, "credit", count) },
  );
}

function postPassActionAmount(value: unknown): number {
  if (typeof value !== "number" || !Number.isSafeInteger(value) || value < 0) {
    throw new Error("run_post_pass_label_invalid: invalid amount");
  }
  return value;
}

export function postPassCounterActionLabel(
  view: PlayerView,
  action: LegalAction,
  presentations: PublicCardPresentationsById | undefined,
  locale: AppLocale,
): string | null {
  if (
    action.payload?.runnerUtilityAbility !==
    "add_counters_to_fully_broken_passed_ice"
  )
    return null;
  const amount = action.payload.addedCounterAmount;
  const target = installedIceActionTargetDetail(
    view,
    action,
    presentations,
    locale,
    "",
  );
  if (
    !target ||
    typeof amount !== "number" ||
    !Number.isSafeInteger(amount) ||
    amount <= 0
  )
    throw Error("card_action_post_pass_counter_binding_missing");
  return `${actionPresentationText(locale, "actionAddIceStrain", { amount })} (${target})`;
}
