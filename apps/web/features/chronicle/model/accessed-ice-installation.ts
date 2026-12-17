import type { PublicEventPayload } from "@netgrid/shared";
import { publicCardTitle } from "../../cards/public-card-presentation";
import { chronicleServerLabel } from "./chronicle-public-location";
import type { ChronicleContext } from "./types";

export function chronicleAccessedIceInstallation(
  payload: PublicEventPayload,
  { translate: t, cardPresentationsById }: Omit<ChronicleContext, "side">,
): string[] {
  const lines: string[] = [];
  if (!t) return lines;
  const name = (id: number | undefined) =>
    publicCardTitle(id, cardPresentationsById);
  const paid = payload.strengthMarkerCentralRun;
  if (paid) {
    const source = name(paid.sourceDefinitionId);
    const breaker = name(paid.breakerDefinitionId);
    if (source && paid.stage === "spent")
      lines.push(
        t("details.strengthMarkerCentralRunSpent", {
          source,
          server: chronicleServerLabel(paid.serverId, t),
        }),
      );
    else if (source && breaker)
      lines.push(
        t(
          paid.stage === "banked"
            ? "details.strengthMarkerCentralRunBanked"
            : "details.strengthMarkerCentralRun",
          { source, breaker },
        ),
      );
  }
  for (const effect of payload.resolvedEffects ?? []) {
    if (effect.reason !== "negative_installed_breaker_trashed") continue;
    const source = name(effect.sourceDefinitionId);
    const breaker = name(effect.cardDefinitionId);
    if (source && breaker)
      lines.push(
        t("details.negativeInstalledBreakerTrashed", { source, breaker }),
      );
  }
  const result = payload.accessedIceInstallation;
  if (result) {
    const source = name(result.sourceDefinitionId);
    const ice = name(result.iceDefinitionId);
    if (source && ice)
      lines.push(
        t(
          result.rezzed
            ? result.additionalCosts
              ? "details.accessedIceInstallationAdditionalCosts"
              : "details.accessedIceInstallationRezzed"
            : "details.accessedIceInstallationNotRezzed",
          {
            source,
            ice,
            server: chronicleServerLabel(result.serverId, t),
            ...result.additionalCosts,
          },
        ),
      );
  }
  return lines;
}
