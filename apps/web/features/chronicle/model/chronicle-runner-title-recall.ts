import type { PublicGameEvent } from "@netgrid/shared";
import type { HostedOperationPlay } from "./chronicle-hosted-operations";
import { publicCardTitle } from "../../cards/public-card-presentation";
import { cardDefinitionIdValue } from "../../cards/card-definition-id";
import type { ChronicleContext, ChronicleTranslate } from "./types";

export function runnerTitleRecallChronicle(
  event: PublicGameEvent,
  context: Omit<ChronicleContext, "side"> & { translate: ChronicleTranslate },
  play?: HostedOperationPlay,
): string | undefined {
  const p = event.publicPayload;
  if (typeof p.runnerTitleRecallReturned !== "number") return;
  const source = publicCardTitle(
    cardDefinitionIdValue(p.runnerTitleRecallSourceDefinitionId),
    context.cardPresentationsById,
  );
  const target = publicCardTitle(
    cardDefinitionIdValue(p.runnerTitleRecallTargetDefinitionId),
    context.cardPresentationsById,
  );
  if (
    !source ||
    !target ||
    typeof p.runnerTitleRecallPaidCredits !== "number" ||
    typeof p.runnerTitleRecallCredits !== "number" ||
    (play && (p.cardDefinitionId !== p.runnerTitleRecallSourceDefinitionId ||
      play.credits !== p.runnerTitleRecallPaidCredits))
  )
    throw Error("runner_title_recall_chronicle_receipt_missing");
  return context.translate(
    p.runnerTitleRecallReturned === 0
      ? "details.runnerTitleRecallNone"
      : "details.runnerTitleRecallResolved",
    {
      source: play ? context.translate("details.scoreHostOperationsSource", play) : source,
      target,
      total: p.runnerTitleRecallPaidCredits,
      additional: p.runnerTitleRecallCredits,
      count: p.runnerTitleRecallReturned,
    },
  );
}
