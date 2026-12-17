import type { PublicGameEvent } from "@netgrid/shared";
import { publicCardTitle } from "../../cards/public-card-presentation";
import { cardDefinitionIdValue, cardDefinitionIdsFromCsv } from "../../cards/card-definition-id";
import type { ChronicleContext, ChronicleTranslate } from "./types";

export function archiveServiceChronicle(
  event: PublicGameEvent,
  context: Omit<ChronicleContext,"side"> & { translate: ChronicleTranslate },
): string[] {
  const p = event.publicPayload;
  const stage=p.archiveServiceStage;
  const count=p.archiveServiceMarkersAfter;
  if (typeof count !== "number") return [];
  const name=(id:unknown)=>publicCardTitle(cardDefinitionIdValue(id),context.cardPresentationsById);
  const title=name(p.archiveServiceDefinitionId);
  if (!title) throw Error("archive_service_chronicle_source_missing");
  const t=context.translate;
  const details:string[]=[];
  if (stage === "placed") details.push(t("details.archiveServicePlaced",{title,count}));
  if (stage === "removed") details.push(t("details.archiveServiceRemoved",{title,count}));
  if (stage === "not_empty") details.push(t("details.archiveServiceNotEmpty",{title}));
  if (typeof p.archiveServiceTrashCount === "number" && typeof p.archiveServiceRunnerCredits === "number") {
    const cards=cardDefinitionIdsFromCsv(p.archiveServiceTrashedDefinitionIds).map(name);
    if (cards.length!==p.archiveServiceTrashCount || cards.some(card=>!card))
      throw Error("archive_service_chronicle_trashed_cards_missing");
    details.push(t("details.archiveServiceTrash",{title,cards:cards.join(", "),credits:p.archiveServiceRunnerCredits}));
  }
  return details;
}
