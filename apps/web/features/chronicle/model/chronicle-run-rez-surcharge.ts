import type { PublicGameEvent } from "@netgrid/shared";
import { cardDefinitionIdValue } from "../../cards/card-definition-id";
import { publicCardTitle } from "../../cards/public-card-presentation";
import { numberValue } from "./payload";
import type { ChronicleContext, ChronicleTranslate } from "./types";

/** Describe the public run modifier and paid result without recomputing costs. */
export function runRezSurchargeChronicle(
  event: PublicGameEvent,
  context: Omit<ChronicleContext, "side"> & { translate: ChronicleTranslate },
  reportedRezPayment?: boolean,
): string | undefined {
  const payload = event.publicPayload;
  const fixedStart = payload.corpRezCostSurchargeKind === "fixed";
  const paid =
    numberValue(payload.rezCostPaid) ?? numberValue(payload.rezCostTotal);
  if (
    !fixedStart &&
    (payload.corpRezCostSurchargeAmount === undefined || paid === undefined)
  )
    return;
  const amount = numberValue(payload.corpRezCostSurchargeAmount);
  if (amount === undefined || !Number.isSafeInteger(amount) || amount < 0)
    throw Error("chronicle_run_rez_surcharge_amount_invalid");
  if (amount === 0) return;
  const sourceId = cardDefinitionIdValue(
    payload.corpRezCostSurchargeSourceDefinitionId,
  );
  const source = publicCardTitle(sourceId, context.cardPresentationsById);
  if (!sourceId || !source)
    throw Error("chronicle_run_rez_surcharge_source_missing");
  const t = context.translate;
  if (paid !== undefined) {
    if (!Number.isSafeInteger(paid) || paid < 0)
      throw Error("chronicle_run_rez_surcharge_payment_invalid");
    if (reportedRezPayment)
      return t("details.rezSurchargeModifier", { source, amount });
    return t("details.runRezSurchargePaid", { source, amount, total: paid });
  }
  return t("details.runRezSurchargeStarted", { source, amount });
}
