import type { PublicGameEvent } from "@netgrid/shared";
import { cardDefinitionIdValue } from "../../cards/card-definition-id";
import { publicCardTitle } from "../../cards/public-card-presentation";
import { numberValue } from "./payload";
import type { ChronicleContext, ChronicleTranslate } from "./types";

export function hqOperationReviewChronicle(
  event: PublicGameEvent,
  context: Omit<ChronicleContext, "side"> & { translate: ChronicleTranslate },
): string | undefined {
  const payload = event.publicPayload;
  if (payload.hqOperationReviewSource === undefined) return;
  const source = publicCardTitle(
    cardDefinitionIdValue(payload.hqOperationReviewSource),
    context.cardPresentationsById,
  );
  if (!source) throw Error("chronicle_hq_operation_review_source_missing");
  const trashed = numberValue(payload.hqOperationReviewTrashed);
  if (trashed !== undefined) {
    const cost = numberValue(payload.hqOperationReviewPaid);
    if (!Number.isSafeInteger(trashed) || trashed < 0 || cost !== trashed)
      throw Error("chronicle_hq_operation_review_payment_invalid");
    return context.translate("details.hqOperationReviewResolved", {
      source,
      trashed,
      cost,
    });
  }
  const count = numberValue(payload.hqOperationReviewCount);
  if (count === undefined || !Number.isSafeInteger(count) || count < 0)
    throw Error("chronicle_hq_operation_review_count_invalid");
  return context.translate("details.hqOperationReviewOpened", {
    source,
    count,
  });
}
