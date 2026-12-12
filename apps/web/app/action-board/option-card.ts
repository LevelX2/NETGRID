import type { OptionContext } from "./option-context";
import { runnerRigCardInstanceMarker } from "./breakers";
import {
  actionPresentationText,
  actionPresentationNoun,
} from "../../i18n/action-presentation";
import { rigHostLabel } from "./install";
import { localizedServerDisplayLabel } from "./servers";
import {
  publicCardPresentation,
  requirePublicCardTitle,
} from "../public-card-presentation";
import { maintenanceWindowGermanCardTerms } from "@netgrid/shared";
import { optionPresentation } from "../../lib/presented-player-view";
import { LEGACY_CHOICE_CARD_IDS } from "./choice-values";

export function uniqueCleanupOption({
  cardTitle,
  metadata,
  view,
  choice,
  option,
  locale,
  cardPresentationsById,
  normalizedLocale,
}: OptionContext): string | undefined {
  if (
    !cardTitle ||
    typeof metadata?.amount !== "number" ||
    !Number.isSafeInteger(metadata.amount) ||
    metadata.amount < 1
  )
    throw Error("unique_copy_presentation_missing");
  if (view && choice.side === "runner") {
    const rig = view.own.rig ?? [];
    const copy = rig.find((c) => c.instanceId === option.value);
    if (!copy?.known || copy.instanceId !== option.card?.instanceId)
      throw Error("unique_rig_copy_missing");
    const marker = runnerRigCardInstanceMarker(rig, copy.instanceId);
    if (!marker) throw Error("unique_rig_copy_marker_missing");
    const kind = metadata.optionKind;
    if (
      kind !== "unique_new" &&
      kind !== "unique_existing" &&
      kind !== "unique_copy"
    )
      throw Error("unique_copy_kind_invalid");
    const label =
      kind === "unique_new"
        ? actionPresentationText(locale, "choiceUniqueNew")
        : kind === "unique_existing"
          ? actionPresentationText(locale, "choiceUniqueExisting")
          : cardTitle;
    const host = copy.hostedOn
      ? rigHostLabel(
          view,
          copy.hostedOn,
          cardPresentationsById,
          normalizedLocale,
        )
      : undefined;
    return [`${label} ${marker}`, host].filter(Boolean).join(" · ");
  }
  const key =
    metadata.optionKind === "unique_new"
      ? "choiceUniqueKeepNew"
      : metadata.optionKind === "unique_existing"
        ? "choiceUniqueKeepExisting"
        : "choiceUniqueKeepCopy";
  const label = actionPresentationText(locale, key, {
    card: cardTitle,
    amount: metadata.amount,
  });
  return metadata.targetServerId
    ? `${label} · ${localizedServerDisplayLabel(metadata.targetServerId, normalizedLocale)}`
    : label;
}

export function genericSelectOption({
  normalizedLocale,
  choice,
  cardPresentationsById,
  option,
  cardTitle,
  metadata,
}: OptionContext): string | undefined {
  if (
    normalizedLocale === "de" &&
    choice.source === "corp.rez_ice_subtype" &&
    publicCardPresentation(choice.sourceCardDefinitionId, cardPresentationsById)
      ?.setId === "maintenance-window"
  ) {
    const label =
      typeof option.value === "string" &&
      maintenanceWindowGermanCardTerms.subtype[option.value];
    if (!label) throw Error("choice_rez_subtype_presentation_missing");
    return label;
  }
  if (
    option.card?.known &&
    option.value === option.card.instanceId &&
    cardTitle
  ) {
    return metadata?.sourceCardInstanceId &&
      metadata.targetCardInstanceId === option.card.instanceId
      ? `${cardTitle} (${metadata.sourceCardInstanceId})`
      : cardTitle;
  }
  return undefined;
}

export function runnerDrawTaxRezOption({
  option,
  metadata,
  locale,
  cardTitle,
  cardPresentationsById,
  normalizedLocale,
  creditLabel,
}: OptionContext): string | undefined {
  if (optionPresentation(option) === "rez") {
    const amount = Number(metadata?.creditCost);
    if (Number.isFinite(amount) && amount >= 0)
      return actionPresentationText(locale, "choiceRezCardForCredits", {
        card:
          cardTitle ??
          requirePublicCardTitle(
            LEGACY_CHOICE_CARD_IDS.citySurveillance,
            cardPresentationsById,
            normalizedLocale,
          ),
        amount,
        credits: creditLabel(amount),
      });
  }
  return undefined;
}

export function extraDrawOption({
  option,
  metadata,
  locale,
}: OptionContext): string | undefined {
  if (
    typeof option.value === "number" &&
    Number.isSafeInteger(option.value) &&
    option.value >= 0 &&
    metadata?.amount === option.value
  )
    return actionPresentationText(locale, "choiceDrawAmount", {
      amount: option.value,
      cards: actionPresentationNoun(locale, "card", option.value),
    });
  if (optionPresentation(option) === "draw")
    return actionPresentationText(locale, "choiceDrawAdditionalCard");
  return undefined;
}

export function corpEconomyCreditChoiceOption({
  option,
  locale,
  metadata,
}: OptionContext): string | undefined {
  if (optionPresentation(option) === "take_credit")
    return actionPresentationText(locale, "choiceTakeOneCredit");
  if (optionPresentation(option) === "corp_installed_economy_credit")
    return actionPresentationText(locale, "choicePlaceCreditsOnEconomyCard", {
      number: Number(metadata?.secondaryAmount ?? 1),
    });
  return undefined;
}

export function playfulAiSplitOption({
  metadata,
  option,
  locale,
  creditLabel,
  normalizedLocale,
}: OptionContext): string | undefined {
  const creditsTaken = Number(metadata?.amount ?? option.value);
  const dice = Number(metadata?.secondaryAmount);
  if (Number.isFinite(creditsTaken) && Number.isFinite(dice))
    return actionPresentationText(locale, "choiceTakeCreditsSetAsideDice", {
      creditsTaken,
      credits: creditLabel(creditsTaken),
      dice,
      diceLabel:
        normalizedLocale === "de"
          ? dice === 1
            ? "Würfel"
            : "Würfel"
          : normalizedLocale === "fr"
            ? dice === 1
              ? "dé"
              : "dés"
            : dice === 1
              ? "die"
              : "dice",
    });
  return undefined;
}

export function gypsyRevealOption({
  metadata,
  locale,
}: OptionContext): string | undefined {
  switch (metadata?.optionKind) {
    case "reveal_first":
      return actionPresentationText(locale, "choiceRevealFirstRdCard");
    case "reveal_next":
      return actionPresentationText(locale, "choiceRevealNextRdCard");
    case "agenda_to_hq_and_shuffle":
      return actionPresentationText(locale, "choiceAgendaToHqAndShuffle");
    case "shuffle_and_finish":
      return actionPresentationText(locale, "choiceShuffleAndFinish");
    case "finish":
      return actionPresentationText(locale, "choiceFinishEffect");
  }
  return undefined;
}

export function onPlayRemoveTagsOption({
  option,
  locale,
}: OptionContext): string | undefined {
  if (
    typeof option.value !== "number" ||
    !Number.isSafeInteger(option.value) ||
    option.value < 0
  )
    throw Error("on_play_tag_choice_presentation_missing");
  return actionPresentationText(
    locale,
    option.value === 0 ? "choiceKeepTags" : "choiceRemoveTags",
    { amount: option.value },
  );
}

export function hostedCreditWithdrawalOption({
  option,
  locale,
}: OptionContext): string | undefined {
  const amount = option.value;
  if (typeof amount !== "number" || !Number.isSafeInteger(amount) || amount < 0)
    throw Error("hosted_withdrawal_presentation_amount_invalid");
  return actionPresentationText(locale, "choiceHostedWithdrawal", {
    amount,
  });
}
