import type { OptionContext } from "./option-context";
import { actionPresentationText } from "../../i18n/action-presentation";
import { localizedServerDisplayLabel } from "./servers";
import { optionPresentation } from "../../lib/presented-player-view";
import { encounterAugmentationAmount } from "./choice-values";

export function incubatorTransformOption({
  metadata,
  cardTitle,
  locale,
  normalizedLocale,
}: OptionContext): string | undefined {
  const amount = Number(metadata?.amount ?? 0);
  if (metadata?.optionKind === "card" && cardTitle)
    return actionPresentationText(locale, "choiceDoubleVirusCounterOnCard", {
      card: cardTitle,
      amount,
    });
  if (
    (metadata?.optionKind === "pox" || metadata?.optionKind === "fait") &&
    metadata.targetTitle
  )
    return actionPresentationText(locale, "choiceDoubleServerCounter", {
      counter: metadata.optionKind === "pox" ? "Pox" : "Fait",
      server: metadata.targetServerId
        ? localizedServerDisplayLabel(metadata.targetServerId, normalizedLocale)
        : metadata.targetTitle,
      amount,
    });
  if (metadata?.optionKind === "shared_pool" && metadata.targetTitle)
    return actionPresentationText(locale, "choiceSharedCounter", {
      counter: metadata.targetTitle,
      amount,
    });
  return undefined;
}

export function encounterCounterSubroutineOption({
  option,
  locale,
  choice,
}: OptionContext): string | undefined {
  if (optionPresentation(option) === "use")
    return actionPresentationText(locale, "choiceEncounterAugmentationAdd", {
      amount: encounterAugmentationAmount(choice),
    });
  if (optionPresentation(option) === "decline")
    return actionPresentationText(locale, "choiceEncounterAugmentationDecline");
  return undefined;
}

export function printedSubroutinePaymentOption({
  option,
  locale,
  metadata,
  creditLabel,
}: OptionContext): string | undefined {
  if (optionPresentation(option) === "end_run")
    return actionPresentationText(locale, "choicePrintedEndRun");
  if (
    optionPresentation(option) === "pay" &&
    typeof metadata?.creditCost === "number"
  )
    return actionPresentationText(locale, "choicePayCredits", {
      amount: metadata.creditCost,
      credits: creditLabel(metadata.creditCost),
    });
  return undefined;
}
