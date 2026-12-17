import type { PublicGameEvent } from "@netgrid/shared";
import { cardDefinitionIdValue } from "../../cards/card-definition-id";
import { publicCardTitle } from "../../cards/public-card-presentation";
import { chronicleServerLabel } from "./chronicle-public-location";
import type { ChronicleContext, ChronicleTranslate } from "./types";

export function storedAccessTrashChronicle(
  event: PublicGameEvent,
  context: Omit<ChronicleContext, "side"> & { translate: ChronicleTranslate },
): string | undefined {
  const p = event.publicPayload;
  if (typeof p.storedAccessTrashSourceDefinitionId !== "number") return;
  const title = publicCardTitle(
    cardDefinitionIdValue(p.storedAccessTrashSourceDefinitionId),
    context.cardPresentationsById,
  );
  if (!title) throw Error("stored_access_trash_chronicle_unbound");
  const t = context.translate;
  if (
    p.storedAccessTrashStage === "banked" &&
    typeof p.storedAccessTrashHandSizeBefore === "number" &&
    typeof p.storedAccessTrashHandSizeAfter === "number"
  )
    return t("details.storedAccessTrashBanked", {
      title,
      before: p.storedAccessTrashHandSizeBefore,
      after: p.storedAccessTrashHandSizeAfter,
    });
  if (
    p.storedAccessTrashStage === "redraw" &&
    typeof p.storedAccessTrashShuffled === "number" &&
    typeof p.storedAccessTrashDrawRequested === "number" &&
    typeof p.storedAccessTrashDrawnNow === "number"
  )
    return t("details.storedAccessTrashRedraw", {
      title,
      shuffled: p.storedAccessTrashShuffled,
      requested: p.storedAccessTrashDrawRequested,
      drawn: p.storedAccessTrashDrawnNow,
    });
  if (
    p.storedAccessTrashStage === "run_started" ||
    p.storedAccessTrashStage === "trashed"
  ) {
    const server =
      typeof p.storedAccessTrashServerId === "string" &&
      chronicleServerLabel(p.storedAccessTrashServerId, t);
    if (!server) throw Error("stored_access_trash_chronicle_server_missing");
    if (p.storedAccessTrashStage === "run_started")
      return t("details.storedAccessTrashRun", { title, server });
    const card = publicCardTitle(
      cardDefinitionIdValue(p.storedAccessTrashTargetDefinitionId),
      context.cardPresentationsById,
    );
    if (!card) throw Error("stored_access_trash_chronicle_target_missing");
    return t("details.storedAccessTrashTrashed", { title, server, card });
  }
  throw Error("stored_access_trash_chronicle_receipt_invalid");
}
