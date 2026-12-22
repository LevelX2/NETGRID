import { isCardDefinitionId, type PublicGameEvent } from "@netgrid/shared";
import { cardDefinitionIdValue } from "../../cards/card-definition-id";
import { publicCardTitle } from "../../cards/public-card-presentation";
import { numberValue } from "./payload";
import type { ChronicleContext, ChronicleTranslate } from "./types";

export function discardPriceHqChronicle(
  event: PublicGameEvent,
  context: Omit<ChronicleContext, "side"> & { translate: ChronicleTranslate },
): string | undefined {
  const p = event.publicPayload;
  if (p.discardPriceHqSource === undefined) return;
  const source = publicCardTitle(
    cardDefinitionIdValue(p.discardPriceHqSource),
    context.cardPresentationsById,
  );
  const discard = publicCardTitle(
    cardDefinitionIdValue(p.discardPriceHqPaidDefinitionId),
    context.cardPresentationsById,
  );
  const price = numberValue(p.discardPriceHqValue);
  const count = numberValue(p.discardPriceHqCount);
  if (
    !source ||
    !discard ||
    price === undefined ||
    count === undefined ||
    !Number.isSafeInteger(price) ||
    !Number.isSafeInteger(count) ||
    count < 0 ||
    price < count
  )
    throw Error("chronicle_discard_price_hq_invalid_public_receipt");
  switch (p.discardPriceHqStage) {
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
    default:
      throw Error("chronicle_discard_price_hq_invalid_stage");
  }
}

/** Fold only the complete, adjacent public receipt chain once the review closes. */
export function isCompletedDiscardPriceHqReview(
  chosen: PublicGameEvent,
  shown: PublicGameEvent,
  done: PublicGameEvent,
): boolean {
  const opening = chosen.publicPayload;
  const count = numberValue(opening.discardPriceHqCount);
  const price = numberValue(opening.discardPriceHqValue);
  if (
    !isCardDefinitionId(opening.discardPriceHqSource) ||
    !isCardDefinitionId(opening.discardPriceHqPaidDefinitionId) ||
    count === undefined ||
    !Number.isSafeInteger(count) ||
    count < 1 ||
    price === undefined ||
    !Number.isSafeInteger(price) ||
    price < count
  )
    return false;

  return (
    (opening.actionType ?? chosen.type) === "trigger_ability" &&
    opening.hiddenZoneBarrier === true &&
    opening.actor === "runner" &&
    opening.discardPriceHqStage === "choose" &&
    matches(shown, chosen, "corp", "shown") &&
    matches(done, shown, "runner", "done")
  );

  function matches(
    event: PublicGameEvent,
    previous: PublicGameEvent,
    actor: "corp" | "runner",
    stage: "shown" | "done",
  ): boolean {
    const p = event.publicPayload;
    return (
      event.eventId === previous.eventId + 1 &&
      event.stateVersionBefore === previous.stateVersionAfter &&
      event.turnSerial === chosen.turnSerial &&
      (p.actionType ?? event.type) === "resolve_choice" &&
      p.actor === actor &&
      p.hiddenZoneBarrier === true &&
      p.discardPriceHqStage === stage &&
      p.discardPriceHqSource === opening.discardPriceHqSource &&
      p.discardPriceHqPaidDefinitionId ===
        opening.discardPriceHqPaidDefinitionId &&
      p.discardPriceHqValue === price &&
      p.discardPriceHqCount === count
    );
  }
}
