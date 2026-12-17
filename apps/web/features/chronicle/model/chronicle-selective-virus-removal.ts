import type { PublicGameEvent } from "@netgrid/shared";
import { publicCardTitle } from "../../cards/public-card-presentation";
import { cardDefinitionIdValue } from "../../cards/card-definition-id";
import type { ChronicleContext, ChronicleTranslate } from "./types";
export function selectiveVirusRemovalChronicle(
  event: PublicGameEvent,
  context: Omit<ChronicleContext, "side"> & { translate: ChronicleTranslate },
) {
  const p = event.publicPayload;
  if (p.selectiveVirusRemovalStage === undefined) return;
  const source = publicCardTitle(
    cardDefinitionIdValue(p.selectiveVirusRemovalDefinitionId),
    context.cardPresentationsById,
  );
  const credits = p.selectiveVirusRemovalPaid;
  if (!source || typeof credits !== "number")
    throw Error("selective_virus_public_source_unbound");
  const started = () =>
    context.translate(
      p.selectiveVirusRemovalMode === "turn_start"
        ? "details.selectiveVirusRemovalStart"
        : "details.selectiveVirusRemovalMain",
      { source, credits },
    );
  if (p.selectiveVirusRemovalStage === "opened") return started();
  const complete = context.translate("details.selectiveVirusRemovalComplete", {
    source,
    count: Number(p.selectiveVirusRemovalCount),
  });
  return p.actionType === "play_operation"
    ? started() + " " + complete
    : complete;
}
