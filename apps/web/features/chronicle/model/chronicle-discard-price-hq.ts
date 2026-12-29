import { readDiscardPriceHqReceipt, readPublicChroniclePart, type ChronicleSequence, type PublicGameEvent, type projectChronicleSequences } from "@netgrid/shared";
import { publicCardTitle, type PublicCardPresentationsById } from "../../cards/public-card-presentation";
import type { CardLanguage } from "../../settings/settings-model";
import type { ChoiceEvent } from "./resolved-choices";
import type { ChronicleContext, ChronicleTranslate } from "./types";

/** Validate only the public parts of this event; history identity stays in Shared. */
export function discardPriceHqFacts(event: PublicGameEvent) {
  for (const raw of Array.isArray(event.publicPayload.chronicleParts) ? event.publicPayload.chronicleParts : []) {
    const part = readPublicChroniclePart(raw);
    if (!part || part.receipt.kind !== "discardPriceHq") continue;
    const facts = readDiscardPriceHqReceipt(event, part);
    if (facts) return facts;
  }
}

export function discardPriceHqTitles(
  facts: NonNullable<ReturnType<typeof discardPriceHqFacts>>,
  cards: PublicCardPresentationsById | undefined,
  language?: CardLanguage,
) {
  const source = publicCardTitle(facts.sourceDefinitionId, cards, language);
  const discard = publicCardTitle(facts.paidDefinitionId, cards, language);
  return source && discard ? { source, discard } : undefined;
}

export function discardPriceHqChronicle(
  event: ChoiceEvent,
  context: Omit<ChronicleContext, "side"> & { translate: ChronicleTranslate },
): string | undefined {
  if (event.settledReceipts?.has("discardPriceHq")) return;
  const facts = discardPriceHqFacts(event);
  if (!facts) return;
  const titles = discardPriceHqTitles(facts, context.cardPresentationsById);
  if (!titles) return;
  const { source, discard } = titles;
  const { price, count } = facts;
  switch (facts.phase) {
    case "choose":
      return context.translate("details.paidHqReviewChoose", {
        source,
        discard,
        count,
        price,
      });
    case "empty":
      return context.translate("details.paidHqReviewEmpty", {
        source,
        discard,
        price,
      });
    case "shown":
      return context.translate("details.paidHqReviewShown", { source, count });
    case "done":
      return context.translate("details.paidHqReviewDone", {
        source,
        discard,
        count,
        price,
      });
  }
}

/** A completed accepted group, not three neighbours in a raw event array. */
export function isCompletedDiscardPriceHqReview(
  sequence: ChronicleSequence,
  history: ReturnType<typeof projectChronicleSequences>["history"],
): boolean {
  if (sequence.condition !== "continuous" || sequence.steps.length !== 3) return false;
  const [opening, shown, done] = sequence.steps;
  if (!opening || !shown || !done) return false;
  const phases = ["choose", "shown", "done"];
  if (!sequence.steps.every((step, index) => step.part.receipt.kind === "discardPriceHq" && step.part.receipt.phase === phases[index])) return false;
  const first = history.eventAt(opening.event);
  return first?.turnSerial !== undefined && history.continuous(opening.event, done.event, first.turnSerial);
}
