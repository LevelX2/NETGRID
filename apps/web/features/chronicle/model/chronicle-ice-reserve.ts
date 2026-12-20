import type { PublicGameEvent } from "@netgrid/shared";
import { publicCardTitle } from "../../cards/public-card-presentation";
import { chronicleServerLabel } from "./chronicle-public-location";
import type { ChronicleContext } from "./types";
import type { ChronicleDetail } from "./detail-types";

export function iceReserveDetail(
  event: PublicGameEvent,
  context: Omit<ChronicleContext, "side">,
): ChronicleDetail | undefined {
  const changes = event.publicPayload.iceReserveChanges;
  if (!changes?.length) return;
  const t = context.translate!;
  const parts = changes.map((change) => {
    const source = publicCardTitle(
      change.sourceDefinitionId,
      context.cardPresentationsById,
    );
    const target = publicCardTitle(
      change.targetDefinitionId,
      context.cardPresentationsById,
    );
    const noTarget = [
      "lock_opened",
      "lock_declined",
      "success_reward",
      "salvage_opened",
      "salvage_declined",
      "sabotage_opened",
      "sabotage_declined",
      "preparation_opened",
      "preparation_declined",
      "turn_opened",
      "turn_declined",
    ].includes(change.status);
    const needsServer = [
      "lock_opened",
      "lock_declined",
      "locked",
      "success_reward",
      "salvage_opened",
      "salvage_declined",
      "sabotage_opened",
      "sabotage_declined",
      "sabotaged",
      "salvaged",
      "opened",
      "declined",
      "installed",
      "turn_installed",
    ].includes(change.status);
    if (!source || (!noTarget && !target) || (needsServer && !change.serverId))
      throw Error("ice_reserve_chronicle_binding_missing");
    if (
      (change.status === "installed" ||
        change.status === "turn_installed" ||
        change.status === "salvaged") &&
      (!Number.isSafeInteger(change.credits) || change.credits! < 0)
    )
      throw Error("ice_reserve_chronicle_price_missing");
    const detailKey =
      change.status === "preparation_opened" &&
      change.preparation?.sources === "hq_or_archives"
        ? "preparation_opened_hq_or_archives"
        : change.status;
    return t(`details.iceReserve_${detailKey}`, {
      source,
      ...(change.preparation ? { capacity: change.preparation.capacity } : {}),
      ...(target !== undefined ? { target } : {}),
      ...(change.serverId
        ? { server: chronicleServerLabel(change.serverId, t) }
        : {}),
      ...(change.credits === undefined ? {} : { credits: change.credits }),
    });
  });
  return { title: parts.join(" · "), category: "card", visibility: "public" };
}
