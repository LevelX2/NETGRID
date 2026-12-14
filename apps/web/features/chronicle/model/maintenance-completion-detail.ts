import type { PublicGameEvent } from "@netgrid/shared";
import type { ChronicleContext } from "./types";
import type { ChronicleDetail } from "./detail-types";
import { publicCardTitle } from "../../cards/public-card-presentation";
import { chronicleServerLabel } from "./chronicle-public-location";

export function maintenanceCompletionDetail(
  event: PublicGameEvent,
  context: Omit<ChronicleContext, "side">,
): ChronicleDetail | undefined {
  const t = context.translate!;
  const p = event.publicPayload;
  if (p.maintenanceCompletionChanges?.length) {
    const parts = p.maintenanceCompletionChanges.map((change) => {
      const source = publicCardTitle(
        change.sourceDefinitionId,
        context.cardPresentationsById,
      );
      if (!source) throw Error("maintenance_chronicle_source_missing");
      const target = change.targetDefinitionId
        ? publicCardTitle(
            change.targetDefinitionId,
            context.cardPresentationsById,
          )
        : t("card.unknown");
      if (!target) throw Error("maintenance_chronicle_target_missing");
      return t(`details.completion_${change.status}`, {
        source,
        target,
        ...(change.serverId
          ? { server: chronicleServerLabel(change.serverId, t) }
          : {}),
        ...(change.position ? { position: change.position } : {}),
        ...(change.credits !== undefined ? { credits: change.credits } : {}),
      });
    });
    return { title: parts.join(" · "), category: "card", visibility: "public" };
  }
}
