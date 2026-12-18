import type { OptionContext } from "./option-context";
import { optionPresentation } from "../../lib/presented-player-view";
import { actionPresentationText } from "../../i18n/action-presentation";
import { requirePublicCardTitle } from "../public-card-presentation";
import { LEGACY_CHOICE_CARD_IDS } from "./choice-values";

export function damageReplacementOption({
  option,
  locale,
  metadata,
  cardTitle,
  cardPresentationsById,
  normalizedLocale,
  tagLabel,
}: OptionContext): string | undefined {
  if (optionPresentation(option) === "pass")
    return actionPresentationText(locale, "choiceDoNotReplace");
  const amount = Number(metadata?.amount ?? 1);
  if (
    metadata?.optionKind === "flatline_replacement_from_grip" ||
    metadata?.optionKind === "play_identity_donor"
  )
    return actionPresentationText(locale, "choicePlayCard", {
      card:
        cardTitle ??
        requirePublicCardTitle(
          LEGACY_CHOICE_CARD_IDS.identityDonor,
          cardPresentationsById,
          normalizedLocale,
        ),
    });
  if (metadata?.optionKind === "flatline_replacement_installed")
    return actionPresentationText(locale, "choiceTriggerCard", {
      card: cardTitle ?? "Card",
    });
  return actionPresentationText(locale, "choiceReplaceDamageWithTags", {
    amount,
    tags: tagLabel(amount),
  });
}

export function damagePreventionOption({
  metadata,
  locale,
  creditLabel,
  cardTitle,
  tagLabel,
  cardPresentationsById,
  normalizedLocale,
}: OptionContext): string | undefined {
  const kind = metadata?.optionKind;
  const amount = Number(metadata?.amount ?? 1);
  if (kind === "buy_through_tag_avoidance") {
    const credits = Number(metadata?.creditCost ?? 0);
    return amount === 0
      ? actionPresentationText(locale, "choiceTagShieldPass")
      : actionPresentationText(locale, "choiceTagShieldPay", {
          credits,
          creditUnit: creditLabel(credits),
          amount,
          tags: tagLabel(amount),
        });
  }
  if (
    metadata?.damagePreventionTapsSource &&
    metadata.damagePreventionCostSourceDefinitionId !== undefined &&
    metadata.targetDefinitionId !== undefined &&
    metadata.damagePreventionCostTargetPosition !== undefined
  )
    return actionPresentationText(
      locale,
      "choiceConnectionNetDamagePrevention",
      {
        source: requirePublicCardTitle(
          metadata.damagePreventionCostSourceDefinitionId,
          cardPresentationsById,
          normalizedLocale,
        ),
        target: requirePublicCardTitle(
          metadata.targetDefinitionId,
          cardPresentationsById,
          normalizedLocale,
        ),
        position: metadata.damagePreventionCostTargetPosition,
        amount,
      },
    );
  if (kind === "allow_meat_damage") {
    const creditCost = Number(metadata?.creditCost ?? 0);
    return actionPresentationText(locale, "choiceAllowMeatDamage", {
      creditsAmount: creditCost,
      credits: creditLabel(creditCost),
      damageAmount: amount,
    });
  }
  if (kind === "receive_tag")
    return actionPresentationText(locale, "choiceReceiveTag");
  if (kind === "allow_trash")
    return actionPresentationText(locale, "choiceAllowTrash");
  if (kind === "do_not_increase")
    return actionPresentationText(locale, "choiceDoNotIncrease");
  if (kind === "allow_prevention")
    return actionPresentationText(locale, "choiceAllowPrevention");
  if (kind === "cancel_prevention")
    return actionPresentationText(locale, "choiceCancelPrevention");
  if (
    kind === "select_protected_cards" &&
    metadata?.maintenanceSourceCardId &&
    typeof metadata.creditCost === "number"
  )
    return actionPresentationText(locale, "choiceProtectWithOverload", {
      card: cardTitle ?? "Card",
      credits: metadata.creditCost,
      creditUnit: creditLabel(metadata.creditCost),
    });
  if (kind === "select_protected_cards")
    return actionPresentationText(locale, "choiceSelectProtectedCards", {
      card: cardTitle ?? "Card",
    });
  if (kind === "prevent_tag" && metadata?.tagAvoidanceEndsRun === true)
    return actionPresentationText(locale, "choiceAvoidTagTrashEndRun", {
      card: cardTitle ?? "Card",
    });
  if (kind === "prevent_tag" && metadata?.tagAvoidanceDrawAmount !== undefined)
    return actionPresentationText(locale, "choiceAvoidTagTrashDraw", {
      card: cardTitle ?? "Card",
      draw: metadata.tagAvoidanceDrawAmount,
    });
  if (kind === "prevent_tag")
    return actionPresentationText(locale, "choicePreventTagsWithCard", {
      card: cardTitle ?? "Card",
      amount,
      tags: tagLabel(amount),
    });
  if (kind === "prevent_trash")
    return actionPresentationText(locale, "choicePreventTrashWithCard", {
      card: cardTitle ?? "Card",
      amount,
    });
  if (kind === "increase_damage")
    return actionPresentationText(locale, "choiceIncreaseDamageWithCard", {
      card: cardTitle ?? "Card",
      amount,
    });
  if (
    kind === "prevent_damage" &&
    (metadata?.preventionSourceIndex !== undefined ||
      typeof metadata?.damagePreventionSurcharge === "number") &&
    typeof metadata.creditCost === "number"
  )
    return actionPresentationText(
      locale,
      metadata.maintenanceSourceCardId
        ? metadata.creditCost === 0
          ? "choicePreventDamageMaintenanceFree"
          : "choicePreventDamageMaintenance"
        : "choicePreventDamagePaid",
      {
        card: cardTitle ?? "Card",
        amount,
        credits: metadata.creditCost,
        creditUnit: creditLabel(metadata.creditCost),
      },
    );
  if (kind === "prevent_damage")
    return actionPresentationText(locale, "choicePreventDamageWithCard", {
      card: cardTitle ?? "Card",
      amount,
    });
  return actionPresentationText(locale, "choiceDoNotPrevent");
}

export function investmentFirmRedirectOption({
  option,
  locale,
  cardPresentationsById,
  normalizedLocale,
}: OptionContext): string | undefined {
  const amount = Number(option.value);
  if (amount === 0)
    return actionPresentationText(locale, "choiceDoNotRedirectCredits");
  if (Number.isFinite(amount))
    return actionPresentationText(locale, "choiceRedirectCredits", {
      amount,
      total: amount * 2,
      card: requirePublicCardTitle(
        LEGACY_CHOICE_CARD_IDS.investmentFirm,
        cardPresentationsById,
        normalizedLocale,
      ),
    });
  return undefined;
}
