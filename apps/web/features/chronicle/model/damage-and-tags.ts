import type { ChronicleViewer } from "./types";
import { numberValue, stringValue } from "./payload";
import type { PublicCardPresentationsById } from "../../cards/public-card-presentation";
import { cardDefinitionIdValue } from "../../cards/card-definition-id";
import { titleForDefinitionId } from "./card-titles";

export function tagGainAmountFromPublicPayload(
  payload: Record<string, unknown>,
): number {
  const directTagsAdded = nonNegativePayloadCount(payload.tagsAdded);
  const familySpecificTagsAdded = Math.max(
    nonNegativePayloadCount(payload.drawTaxTagsAdded) ?? 0,
    nonNegativePayloadCount(payload.citySurveillanceTagsAdded) ?? 0,
    nonNegativePayloadCount(payload.citySurveillanceTags) ?? 0,
    nonNegativePayloadCount(payload.endTurnTagIfRunnerReceivedTagAdded) ?? 0,
  );
  const additionalTraceTags =
    nonNegativePayloadCount(payload.traceAutoSuccessAdditionalTagsAdded) ?? 0;
  return (directTagsAdded ?? familySpecificTagsAdded) + additionalTraceTags;
}

export function runnerTagsAfterTagGain(
  payload: Record<string, unknown>,
): number | undefined {
  const runnerTagsAfter = nonNegativePayloadCount(payload.runnerTagsAfter);
  if (runnerTagsAfter !== undefined) return runnerTagsAfter;
  const afterTraceAutoSuccess = nonNegativePayloadCount(
    payload.runnerTagsAfterTraceAutoSuccess,
  );
  if (afterTraceAutoSuccess === undefined) return undefined;
  return (
    afterTraceAutoSuccess + (nonNegativePayloadCount(payload.tagsAdded) ?? 0)
  );
}

export function runnerTagGainOutcomeText(
  side: ChronicleViewer,
  amount: number,
): string {
  const subject = side === "runner" ? "Du" : "Der Runner";
  return `${subject} ${subject === "Du" ? "hast" : "hat"} ${tagCountText(amount)} erhalten`;
}

export function nonNegativePayloadCount(value: unknown): number | undefined {
  const number = numberValue(value);
  return number !== undefined && number >= 0 ? Math.floor(number) : undefined;
}

export function tagCountText(amount: number): string {
  return `${amount} Tag${amount === 1 ? "" : "s"}`;
}

export function subroutineDamagePreventionSummary(
  payload: Record<string, unknown>,
  effectAmount: number,
  damageType: string | undefined,
  subroutineSource: string,
  cardPresentationsById?: PublicCardPresentationsById,
):
  | {
      originalAmount: number;
      preventedAmount: number;
      finalAmount: number;
      sourceTitle: string;
    }
  | undefined {
  const preventedAmount = numberValue(payload.preventedAmount);
  if (preventedAmount === undefined || preventedAmount <= 0) return undefined;
  const payloadDamageType = stringValue(payload.damageType);
  if (payloadDamageType && damageType && payloadDamageType !== damageType)
    return undefined;
  const finalAmount =
    numberValue(payload.damageAmount) ??
    numberValue(payload.finalAmount) ??
    effectAmount;
  if (finalAmount !== effectAmount) return undefined;
  const originalAmount =
    numberValue(payload.originalAmount) ?? finalAmount + preventedAmount;
  if (originalAmount <= finalAmount) return undefined;
  const preventionSourceDefinitionId =
    cardDefinitionIdValue(payload.sourceDefinitionId) ??
    cardDefinitionIdValue(payload.cardDefinitionId);
  const sourceTitle =
    titleForDefinitionId(preventionSourceDefinitionId, cardPresentationsById) ??
    stringValue(payload.title) ??
    stringValue(payload.sourceTitle);
  if (!sourceTitle || sourceTitle === subroutineSource) return undefined;
  return {
    originalAmount,
    preventedAmount,
    finalAmount,
    sourceTitle,
  };
}
