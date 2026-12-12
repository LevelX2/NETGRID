import type { OptionContext } from "./option-context";
import { optionPresentation } from "../../lib/presented-player-view";
import { actionPresentationText } from "../../i18n/action-presentation";

export function tracePostBidLinkOption({
  option,
  locale,
  metadata,
  cardTitle,
}: OptionContext): string | undefined {
  if (optionPresentation(option) === "pass")
    return actionPresentationText(locale, "choiceDoNotUsePostBidLink");
  const amount = Number(metadata?.postBidTraceLinkDelta);
  if (cardTitle && Number.isFinite(amount))
    return actionPresentationText(locale, "choiceUsePostBidLinkCard", {
      card: cardTitle,
      amount,
    });
  return undefined;
}

export function optionalTraceOption({
  option,
  metadata,
  locale,
}: OptionContext): string | undefined {
  if (
    optionPresentation(option) === "trace" &&
    typeof metadata?.amount === "number"
  )
    return actionPresentationText(locale, "choiceOptionalTraceStart", {
      amount: metadata.amount,
    });
  if (optionPresentation(option) === "decline")
    return actionPresentationText(locale, "choiceOptionalTraceDecline");
  return undefined;
}

export function traceStartReactionOption({
  option,
  locale,
  metadata,
  cardTitle,
}: OptionContext): string | undefined {
  if (optionPresentation(option) === "pass")
    return actionPresentationText(locale, "choiceContinueTrace");
  if (
    metadata?.optionKind === "link_bonus" &&
    cardTitle &&
    typeof metadata.amount === "number" &&
    Number.isSafeInteger(metadata.amount) &&
    metadata.amount > 0
  )
    return actionPresentationText(locale, "choiceTraceLinkOverload", {
      card: cardTitle,
      amount: metadata.amount,
    });
  if (metadata?.optionKind === "final_failure" && cardTitle)
    return actionPresentationText(locale, "choiceFailTraceWithCard", {
      card: cardTitle,
    });
  throw Error("trace_start_reaction_presentation_missing");
}
