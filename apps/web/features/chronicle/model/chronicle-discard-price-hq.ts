import type { PublicGameEvent } from "@netgrid/shared";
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
      return context.translate("details.paidHqReviewDone", { source, count });
    default:
      throw Error("chronicle_discard_price_hq_invalid_stage");
  }
}
