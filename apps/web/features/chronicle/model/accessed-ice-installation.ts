import type { PublicEventPayload, PublicResolvedGameEffect } from "@netgrid/shared";
import { publicCardTitle, type PublicCardPresentationsById } from "../../cards/public-card-presentation";
import { chronicleServerLabel } from "./chronicle-public-location";
import type { ChronicleContext, ChronicleTranslate } from "./types";

export function isNegativeBreakerTrash(effect: PublicResolvedGameEffect) {
  return effect.visibility === "public" && effect.kind === "counter_change" &&
    effect.reason === "negative_installed_breaker_trashed";
}

export function negativeBreakerTrashText(
  effect: PublicResolvedGameEffect,
  catalog: PublicCardPresentationsById | undefined,
  t: ChronicleTranslate,
) {
  const source = publicCardTitle(effect.sourceDefinitionId, catalog);
  const breaker = publicCardTitle(effect.cardDefinitionId, catalog);
  if (!source || !breaker || effect.cardDefinitionId === undefined)
    throw Error("chronicle_marker_trash_missing");
  return {
    title: t("details.negativeInstalledBreakerTrashed", { source, breaker }),
    cardTitle: breaker,
    cardDefinitionId: effect.cardDefinitionId,
  };
}

export function chronicleAccessedIceInstallation(
  payload: PublicEventPayload,
  { translate: t, cardPresentationsById }: Omit<ChronicleContext, "side">,
  roll?: PublicResolvedGameEffect,
) {
  const lines: string[] = [];
  const beforeRun: string[] = [];
  if (!t) return { beforeRun, lines };
  const name = (id: number | undefined) =>
    publicCardTitle(id, cardPresentationsById);
  const paid = payload.strengthMarkerCentralRun;
  if (paid?.stage === "banked") {
    const source = name(paid.sourceDefinitionId);
    const breaker = name(paid.breakerDefinitionId);
    if (!source || !breaker) throw Error("chronicle_marker_payment_missing");
    lines.push(t("details.strengthMarkerCentralRunBanked", { source, breaker }));
  }
  // Paying with the marker can remove a breaker before rolling for the run.
  // A later loss in this same event must stay after the roll.
  let settlingMarker = !!paid && paid.stage !== "banked";
  for (const effect of payload.resolvedEffects ?? []) {
    if (roll && effect.effectId === roll.effectId) settlingMarker = false;
    if (!isNegativeBreakerTrash(effect)) continue;
    (settlingMarker ? beforeRun : lines).push(
      negativeBreakerTrashText(effect, cardPresentationsById, t).title,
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
  return { beforeRun, lines };
}
