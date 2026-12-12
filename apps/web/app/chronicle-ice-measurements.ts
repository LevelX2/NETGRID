import type { PublicGameEvent } from "@netgrid/shared";
import { publicCardTitle } from "./public-card-presentation";
import { chronicleServerLabel } from "./chronicle-public-location";
import type { ChronicleContext } from "./chronicle";
import type { ChronicleDetail } from "./chronicle-detail-presentation";

export function iceMeasurementDetail(
  event: PublicGameEvent,
  context: Omit<ChronicleContext, "side">,
): ChronicleDetail | undefined {
  const changes = event.publicPayload.iceMeasurementChanges;
  if (!changes?.length) return;
  const t = context.translate!;
  return {
    category: "card",
    visibility: "public",
    title: changes
      .map((change) => {
        const source = publicCardTitle(
          change.sourceDefinitionId,
          context.cardPresentationsById,
        );
        const target =
          change.targetDefinitionId === undefined
            ? t("card.unknown")
            : publicCardTitle(
                change.targetDefinitionId,
                context.cardPresentationsById,
              );
        if (
          !source ||
          !target ||
          !Number.isSafeInteger(change.iceIndex) ||
          change.iceIndex < 0 ||
          !Number.isSafeInteger(change.amount) ||
          change.amount === 0
        )
          throw Error("ice_measurement_chronicle_binding_invalid");
        return t(`details.iceMeasurement_${change.status}`, {
          source,
          target,
          server: chronicleServerLabel(change.serverId, t),
          position: change.iceIndex + 1,
          amount:
            change.amount > 0
              ? "+" + change.amount
              : "−" + Math.abs(change.amount),
        });
      })
      .join(" · "),
  };
}
