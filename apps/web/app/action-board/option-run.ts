import type { OptionContext } from "./option-context";
import {
  actionPresentationText,
  actionPresentationNoun,
} from "../../i18n/action-presentation";
import { localizedServerDisplayLabel } from "./servers";
import { optionPresentation } from "../../lib/presented-player-view";
import { publicCardTitle } from "../public-card-presentation";
import { installedIceTargetPresentation } from "./targets";

export function corpStoredAccessLimitOption({
  metadata,
  locale,
  normalizedLocale,
}: OptionContext): string | undefined {
  if (
    !metadata ||
    !["use", "decline"].includes(metadata.optionKind ?? "") ||
    typeof metadata.amount !== "number" ||
    !Number.isSafeInteger(metadata.amount) ||
    metadata.amount < 1 ||
    (metadata.targetServerId !== "hq" && metadata.targetServerId !== "rd")
  )
    throw Error("choice_stored_access_limit_option_invalid");
  return actionPresentationText(
    locale,
    metadata.optionKind === "use"
      ? "choiceStoredAccessLimitUse"
      : "choiceStoredAccessLimitDecline",
    {
      maximum: metadata.amount,
      server: localizedServerDisplayLabel(
        metadata.targetServerId,
        normalizedLocale,
      ),
    },
  );
}

export function successfulRunTagsForCreditsOption({
  option,
  locale,
}: OptionContext): string | undefined {
  if (optionPresentation(option) === "decline")
    return actionPresentationText(locale, "choicePass");
  const tags = option.metadata?.tagAmount,
    credits = option.metadata?.creditAmount;
  if (
    optionPresentation(option) !== "take_tags" ||
    typeof tags !== "number" ||
    typeof credits !== "number" ||
    !Number.isSafeInteger(tags) ||
    tags <= 0 ||
    !Number.isSafeInteger(credits) ||
    credits <= 0
  )
    throw Error("choice_tag_credit_amount_missing");
  return actionPresentationText(locale, "choiceTakeTagsForCredits", {
    tags,
    credits,
    tagNoun: actionPresentationNoun(locale, "tag", tags),
    creditNoun: actionPresentationNoun(locale, "credit", credits),
  });
}

export function successfulRunCreditReplacementOption({
  option,
  locale,
  numericValue,
  creditLabel,
}: OptionContext): string | undefined {
  if (optionPresentation(option) === "access")
    return actionPresentationText(locale, "choiceAccessNormally");
  if (
    optionPresentation(option) === "gain_credits" &&
    Number.isSafeInteger(numericValue) &&
    numericValue > 0
  )
    return actionPresentationText(locale, "choiceGainCreditsInsteadOfAccess", {
      amount: numericValue,
      credits: creditLabel(numericValue),
    });
  return `[missing choice option: successful_run_credit_replacement/${option.id}]`;
}

export function successfulRunTagTollOption({
  option,
  metadata,
  locale,
  creditLabel,
  tagLabel,
}: OptionContext): string | undefined {
  const amount =
    optionPresentation(option) === "pay"
      ? metadata?.creditCost
      : metadata?.amount;
  if (typeof amount !== "number" || !Number.isSafeInteger(amount) || amount < 0)
    throw Error("choice_tag_toll_amount_missing");
  if (optionPresentation(option) === "pay")
    return actionPresentationText(locale, "choiceTagTollPay", {
      amount,
      credits: creditLabel(amount),
    });
  if (optionPresentation(option) === "take_tag")
    return actionPresentationText(locale, "choiceTagTollTake", {
      amount,
      tags: tagLabel(amount),
    });
  throw Error("choice_tag_toll_option_missing");
}

export function accessAbilityOption({
  option,
  metadata,
  locale,
  creditLabel,
}: OptionContext): string | undefined {
  if (optionPresentation(option) === "pay") {
    const amount = Number(metadata?.creditCost);
    if (Number.isFinite(amount))
      return actionPresentationText(locale, "choicePayCredits", {
        amount,
        credits: creditLabel(amount),
      });
  }
  if (optionPresentation(option) === "use")
    return actionPresentationText(
      locale,
      metadata?.optionKind === "trash_source"
        ? "choiceUseAbilityAndTrashSource"
        : metadata?.optionKind === "tap_source"
          ? "choiceUseAbilityAndTapSource"
          : "choiceUseAbility",
    );
  return undefined;
}

export function startRunRedirectOption({
  metadata,
  cardPresentationsById,
  normalizedLocale,
  locale,
  option,
  choice,
  cardTitle,
}: OptionContext): string | undefined {
  if (metadata?.optionKind === "swap_rezzed_ice_between_forts_at_run_start") {
    const source = publicCardTitle(
      metadata.sourceDefinitionId,
      cardPresentationsById,
      normalizedLocale,
    );
    const first = publicCardTitle(
      metadata.targetDefinitionId,
      cardPresentationsById,
      normalizedLocale,
    );
    const second = publicCardTitle(
      metadata.exchangedDefinitionId,
      cardPresentationsById,
      normalizedLocale,
    );
    if (
      !source ||
      !first ||
      !second ||
      !metadata.sourceServerId ||
      !metadata.targetServerId ||
      !Number.isSafeInteger(metadata.sourceIcePosition) ||
      Number(metadata.sourceIcePosition) < 0 ||
      !Number.isSafeInteger(metadata.targetIcePosition) ||
      Number(metadata.targetIcePosition) < 0 ||
      !Number.isSafeInteger(metadata.sourceRootPosition) ||
      Number(metadata.sourceRootPosition) < 0 ||
      !Number.isSafeInteger(metadata.creditCost) ||
      Number(metadata.creditCost) < 0
    )
      throw Error("run_start_ice_swap_presentation_binding_missing");
    return actionPresentationText(locale, "choiceRunStartIceSwap", {
      source,
      sourcePosition: metadata.sourceRootPosition! + 1,
      first: installedIceTargetPresentation(
        metadata.sourceServerId,
        metadata.sourceIcePosition!,
        first,
        normalizedLocale,
      ),
      second: installedIceTargetPresentation(
        metadata.targetServerId,
        metadata.targetIcePosition!,
        second,
        normalizedLocale,
      ),
      amount: metadata.creditCost!,
    });
  }
  if (metadata?.optionKind === "boost_other_fort_ice_at_run_start") {
    if (
      typeof metadata.sourceDefinitionId !== "number" ||
      typeof metadata.targetIceCount !== "number" ||
      typeof metadata.strengthBonus !== "number" ||
      !metadata.targetServerId ||
      typeof metadata.sourceIcePosition !== "number"
    )
      throw Error("run_start_strength_option_presentation_missing");
    const sourceTitle = publicCardTitle(
      metadata.sourceDefinitionId,
      cardPresentationsById,
      normalizedLocale,
    );
    if (!sourceTitle)
      throw Error("run_start_strength_source_presentation_missing");
    return actionPresentationText(locale, "choiceRunStartOverload", {
      card: sourceTitle,
      count: metadata.targetIceCount,
      amount: metadata.strengthBonus,
      server: localizedServerDisplayLabel(
        metadata.targetServerId,
        normalizedLocale,
      ),
      position: metadata.sourceIcePosition + 1,
    });
  }
  if (optionPresentation(option) === "pass")
    return actionPresentationText(
      locale,
      choice.options.some(
        (o) =>
          o.metadata?.optionKind === "boost_other_fort_ice_at_run_start" ||
          o.metadata?.optionKind ===
            "swap_rezzed_ice_between_forts_at_run_start",
      )
        ? "choiceFinishRunStart"
        : "choiceDoNotRedirectRun",
    );
  if (cardTitle && optionPresentation(option) === "redirect")
    return actionPresentationText(locale, "choiceRedirectRunWithCard", {
      card: cardTitle,
    });
  if (cardTitle && optionPresentation(option) === "herman")
    return actionPresentationText(locale, "choiceReorderIceWithCard", {
      card: cardTitle,
    });
  if (cardTitle && metadata?.optionKind === "enforce_spend_cap")
    return actionPresentationText(locale, "choiceEnforceSpendCapWithCard", {
      card: cardTitle,
    });
  if (cardTitle && metadata?.optionKind === "rez_and_enforce_spend_cap")
    return actionPresentationText(
      locale,
      "choiceRezAndEnforceSpendCapWithCard",
      { card: cardTitle },
    );
  return undefined;
}
