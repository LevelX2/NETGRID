import type { ChronicleViewer } from "./types";
import { numberValue } from "./payload";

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
