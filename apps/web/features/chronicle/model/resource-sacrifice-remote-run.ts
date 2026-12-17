import type { PublicEventPayload } from "@netgrid/shared";
import { publicCardTitle } from "../../cards/public-card-presentation";
import { chronicleServerLabel } from "./chronicle-public-location";
import type { ChronicleContext } from "./types";

export function chronicleResourceSacrificeRemoteRun(
  payload: PublicEventPayload,
  { translate: t, cardPresentationsById }: Omit<ChronicleContext, "side">,
): string[] {
  const receipt = payload.resourceSacrificeRemoteRun;
  if (!t || !receipt) return [];
  const source = publicCardTitle(
    receipt.sourceDefinitionId,
    cardPresentationsById,
  );
  const resource = publicCardTitle(
    receipt.paidResourceDefinitionId,
    cardPresentationsById,
  );
  if (!source || !resource) return [];
  if (receipt.stage === "banked")
    return [
      t("details.resourceSacrificeRemoteRunBanked", { source, resource }),
    ];
  const server = chronicleServerLabel(receipt.serverId, t);
  return [
    t(
      receipt.stage === "spent"
        ? "details.resourceSacrificeRemoteRunSpent"
        : "details.resourceSacrificeRemoteRunDirect",
      { source, resource, server },
    ),
  ];
}
