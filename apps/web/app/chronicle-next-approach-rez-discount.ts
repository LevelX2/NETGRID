import type { PublicGameEvent } from "@netgrid/shared";
import { publicCardTitle } from "./public-card-presentation";
import { chronicleServerLabel } from "./chronicle-public-location";
import type { ChronicleContext } from "./chronicle";
import type { ChronicleDetail } from "./chronicle-detail-presentation";

export function nextApproachRezDiscountDetail(
  event: PublicGameEvent,
  context: Omit<ChronicleContext, "side">,
): ChronicleDetail | undefined {
  const changes = event.publicPayload.nextApproachRezDiscountChanges;
  if (!changes?.length) return;
  const t = context.translate!;
  return {
    category: "run",
    visibility: "public",
    title: changes
      .map((change) => {
        const source = publicCardTitle(
          change.sourceDefinitionId,
          context.cardPresentationsById,
        );
        if (!source) throw Error("next_approach_rez_chronicle_source_missing");
        if (change.status === "consumed" && change.applied === undefined)
          throw Error("next_approach_rez_chronicle_applied_missing");
        const target =
          change.targetDefinitionId === undefined
            ? t("card.unknown")
            : publicCardTitle(
                change.targetDefinitionId,
                context.cardPresentationsById,
              );
        if (!target) throw Error("next_approach_rez_chronicle_target_missing");
        return t(`details.nextApproachRez_${change.status}`, {
          source,
          target,
          server: chronicleServerLabel(change.serverId, t),
          position: change.iceIndex === undefined ? "?" : change.iceIndex + 1,
          amount: change.amount,
          applied: change.applied ?? 0,
        });
      })
      .join(" · "),
  };
}
