import type { PublicEventPayload } from "@netgrid/shared";
import { publicCardTitle } from "../../cards/public-card-presentation";
import type { ChronicleContext } from "./types";

export function chronicleFaceupCorpHqDiscards(
  payload: PublicEventPayload,
  { translate: t, cardPresentationsById }: Omit<ChronicleContext, "side">,
): string[] {
  const outcomes: string[] = [];
  if (!t) return outcomes;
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
  for (const receipt of payload.faceupCorpHqDiscards ?? []) {
    const source = publicCardTitle(
      receipt.sourceDefinitionId,
      cardPresentationsById,
    );
    const card = publicCardTitle(
      receipt.discardedDefinitionId,
      cardPresentationsById,
    );
    if (source && card)
      outcomes.push(t("details.camFaceupHqDiscard", { source, card }));
  }
  return outcomes;
}
