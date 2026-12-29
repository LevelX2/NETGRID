import { isCardDefinitionId, type PublicEventPayload } from "@netgrid/shared";
import { publicCardTitle } from "../../cards/public-card-presentation";
import type { ChronicleContext } from "./types";

export type FaceupCorpHqDiscardPresentation = {
  outcomes: string[];
  receiptCount: number;
  invalid: boolean;
};

export function faceupCorpHqDiscardCoverage(
  result: FaceupCorpHqDiscardPresentation | undefined,
  count: number | undefined,
): "covered" | "uncertain" | "hidden" {
  if (result?.invalid) return "uncertain";
  if (!result?.receiptCount) return "hidden";
  return result.receiptCount === count ? "covered" : "uncertain";
}

export function chronicleFaceupCorpHqDiscards(
  payload: PublicEventPayload,
  { translate: t, cardPresentationsById }: Omit<ChronicleContext, "side">,
  completeBatch?: { count: number | undefined },
): FaceupCorpHqDiscardPresentation {
  const outcomes: string[] = [];
  if (!t) return { outcomes, receiptCount: 0, invalid: false };
  for (const effect of payload.resolvedEffects ?? []) {
    if (
      effect.counterType !== "cam" ||
      effect.reason !== "runner_virus_successful_run" ||
      !effect.addedCounterAmount ||
      effect.remainingCounters === undefined
    )
      continue;
    const source =
      publicCardTitle(effect.sourceDefinitionId, cardPresentationsById) ??
      effect.sourceTitle;
    if (!source) throw Error("chronicle_cam_counter_source_missing");
    const total = effect.remainingCounters;
    outcomes.push(
      t("details.camCounterGained", {
        source,
        amount: effect.addedCounterAmount,
        total,
      }),
    );
    if (total >= 3 && total - effect.addedCounterAmount < 3)
      outcomes.push(t("details.camDiscardThresholdActive"));
  }
  const receipts = payload.faceupCorpHqDiscards;
  if (receipts === undefined)
    return { outcomes, receiptCount: 0, invalid: false };
  const invalid = { outcomes, receiptCount: 0, invalid: true };
  if (!Array.isArray(receipts)) return invalid;
  // Both atomic batch owners discard while the shared reveal pool is
  // unchanged. A supplied public list cannot describe only a subset.
  if (completeBatch && (completeBatch.count === undefined ||
      !Number.isSafeInteger(completeBatch.count) || completeBatch.count < 0 ||
      completeBatch.count !== receipts.length)) return invalid;
  const discards: string[] = [];
  for (const receipt of receipts) {
    if (!receipt || typeof receipt !== "object" || Array.isArray(receipt) ||
        !isCardDefinitionId(receipt.sourceDefinitionId) ||
        !isCardDefinitionId(receipt.discardedDefinitionId)) return invalid;
    const source = publicCardTitle(
      receipt.sourceDefinitionId,
      cardPresentationsById,
    );
    const card = publicCardTitle(
      receipt.discardedDefinitionId,
      cardPresentationsById,
    );
    if (typeof source !== "string" || !source.trim() ||
        typeof card !== "string" || !card.trim()) return invalid;
    discards.push(t("details.camFaceupHqDiscard", { source, card }));
  }
  return { outcomes: [...outcomes, ...discards], receiptCount: discards.length, invalid: false };
}
