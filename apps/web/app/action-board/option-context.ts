import type {
  PlayerView,
  VisibleChoiceOption,
} from "../../lib/presented-player-view";
import type { AppLocale } from "../../i18n/locale";
import {
  type PublicCardPresentationsById,
  publicCardTitle,
} from "../public-card-presentation";
import {
  normalizeActionPresentationLocale,
  actionPresentationNoun,
  actionPresentationText,
} from "../../i18n/action-presentation";

export function optionContext(
  choice: NonNullable<PlayerView["pendingChoice"]>,
  option: VisibleChoiceOption,
  locale: AppLocale | string = "de",
  cardPresentationsById?: PublicCardPresentationsById,
  view?: PlayerView,
) {
  const normalizedLocale = normalizeActionPresentationLocale(locale);
  const metadata = option.metadata;
  const cardTitle =
    (option.card?.known
      ? publicCardTitle(
          option.card.definitionId,
          cardPresentationsById,
          normalizedLocale,
        )
      : undefined) ??
    metadata?.cardTitle ??
    option.card?.title;
  const numericValue =
    typeof option.value === "number"
      ? option.value
      : typeof metadata?.amount === "number"
        ? metadata.amount
        : Number.NaN;
  const creditLabel = (amount: number) =>
    actionPresentationNoun(locale, "credit", amount);
  const cardLabel = (amount: number) =>
    actionPresentationNoun(locale, "card", amount);
  const tagLabel = (amount: number) =>
    normalizedLocale === "de"
      ? amount === 1
        ? "Tag"
        : "Tags"
      : amount === 1
        ? "tag"
        : "tags";
  const rezVariantLabel = (title: string): string => {
    const variant = metadata?.optionKind ?? "fixed";
    const [, rawAmount] = variant.split(":");
    const amount = Number(rawAmount);
    if (
      (variant.startsWith("x_strength:") ||
        variant.startsWith("x_counters:")) &&
      Number.isFinite(amount)
    )
      return actionPresentationText(locale, "choiceRezCardWithX", {
        card: title,
        amount,
      });
    if (
      variant.startsWith("paid_end_the_run_subroutines:") &&
      Number.isFinite(amount)
    )
      return actionPresentationText(locale, "choiceRezCardWithEtr", {
        card: title,
        amount,
      });
    if (variant.startsWith("alternate_subtype:") && metadata?.targetTitle)
      return actionPresentationText(locale, "choiceRezCardAsSubtype", {
        card: title,
        subtypes: metadata.targetTitle.replaceAll(",", "/"),
      });
    return actionPresentationText(locale, "choiceRezCard", { card: title });
  };
  return {
    choice,
    option,
    locale,
    cardPresentationsById,
    view,
    normalizedLocale,
    metadata,
    cardTitle,
    numericValue,
    creditLabel,
    cardLabel,
    tagLabel,
    rezVariantLabel,
  };
}

export type OptionContext = ReturnType<typeof optionContext>;
