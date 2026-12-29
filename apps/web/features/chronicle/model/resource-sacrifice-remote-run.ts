import type { PublicEventPayload } from "@netgrid/shared";
import { publicCardTitle } from "../../cards/public-card-presentation";
import { chronicleServerLabel } from "./chronicle-public-location";
import type { ChronicleContext } from "./types";

export function chronicleResourceSacrificeRemoteRun(
  payload: PublicEventPayload,
  { translate: t, cardPresentationsById, runGroupServerId }: Omit<ChronicleContext, "side">,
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
  if (!source || !resource) throw Error("chronicle_resource_run_cost_missing");
  if (receipt.stage === "paid")
    return [t("details.resourceSacrificeRemoteRunPaid", { source, resource })];
  if (receipt.stage === "banked")
    return [
      t("details.resourceSacrificeRemoteRunBanked", { source, resource }),
    ];
  if (!receipt.serverId) throw Error("chronicle_resource_run_target_missing");
  const grouped = receipt.serverId === payload.serverId && receipt.serverId === runGroupServerId;
  const server = chronicleServerLabel(receipt.serverId, t);
  return [
    t(
      receipt.stage === "spent"
        ? grouped ? "details.groupedResourceSacrificeRemoteRunSpent" : "details.resourceSacrificeRemoteRunSpent"
        : grouped ? "details.groupedResourceSacrificeRemoteRunDirect" : "details.resourceSacrificeRemoteRunDirect",
      { source, resource, server },
    ),
  ];
}
