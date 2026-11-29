import type { CardInstanceId, GameState, LegalAction } from "@netgrid/shared";
import type { CorpIceRezDerezDiscount } from "@netgrid/shared";
import { cardImplementationForDefinitionId } from "../../card-implementations/registry";
import { canDerezInstalledCorpIce } from "../../mechanics/corp-ice-derez";
import {
  canPayMaintenanceEntryCost,
  isInstalledCorpRoot,
} from "../../mechanics/maintenance-state";
import { definitionFor } from "../state/card-server-lookup";

/** Read only current optional cost routes. A discount never becomes money. */
export function currentIceRezDerezDiscounts(
  state: GameState,
  targetId: CardInstanceId,
): CorpIceRezDerezDiscount[] {
  const run = state.run,
    target = state.cardInstances[targetId];
  if (
    !run ||
    !target ||
    target.rezzed ||
    target.controller !== "corp" ||
    target.zone.side !== "corp" ||
    target.zone.zone !== "serverIce" ||
    definitionFor(state, targetId).type !== "ice"
  )
    return [];
  const targetServer = state.corp.servers.find((s) => s.ice.includes(targetId));
  if (!targetServer) return [];
  const routes: CorpIceRezDerezDiscount[] = [];
  for (const server of state.corp.servers)
    for (const sourceId of server.root) {
      const source = state.cardInstances[sourceId];
      if (
        !source?.rezzed ||
        source.controller !== "corp" ||
        !isInstalledCorpRoot(state, sourceId) ||
        !canPayMaintenanceEntryCost(state, sourceId)
      )
        continue;
      const profiles =
        cardImplementationForDefinitionId(
          source.definitionId,
        )?.fortRunWindows?.filter(
          (w) => w.kind === "derez_other_fort_ice_for_rez_discount",
        ) ?? [];
      for (const profile of profiles) {
        if (
          !Number.isSafeInteger(profile.maximumDiscount) ||
          profile.maximumDiscount <= 0 ||
          profile.cost.kind !== "enter_maintenance" ||
          profile.cost.amount !== 1 ||
          typeof profile.capabilityKey !== "string" ||
          !profile.capabilityKey
        )
          throw Error("ice_rez_derez_discount_profile_invalid");
        for (const donorServer of state.corp.servers) {
          if (donorServer.id === targetServer.id) continue;
          for (const donorId of donorServer.ice) {
            const donor = state.cardInstances[donorId];
            if (
              !donor ||
              donor.maintenance ||
              !canDerezInstalledCorpIce(state, donorId)
            )
              continue;
            const printed = definitionFor(state, donorId).rezCost;
            if (!Number.isSafeInteger(printed) || printed! <= 0) continue;
            routes.push({
              runId: run.runId,
              sourceCardInstanceId: sourceId,
              sourceDefinitionId: source.definitionId,
              sourceServerId: server.id,
              sourceCapabilityKey: profile.capabilityKey!,
              donorIceInstanceId: donorId,
              donorDefinitionId: donor.definitionId,
              donorServerId: donorServer.id,
              donorPrintedRezCredits: printed!,
              discountCredits: Math.min(profile.maximumDiscount, printed!),
            });
          }
        }
      }
    }
  return routes.sort(
    (a, b) =>
      a.sourceCardInstanceId.localeCompare(b.sourceCardInstanceId) ||
      a.donorIceInstanceId.localeCompare(b.donorIceInstanceId),
  );
}

export function exactIceRezDerezDiscount(
  state: GameState,
  targetId: CardInstanceId,
  sourceId: CardInstanceId,
  donorId: CardInstanceId,
) {
  const routes = currentIceRezDerezDiscounts(state, targetId).filter(
    (r) =>
      r.sourceCardInstanceId === sourceId && r.donorIceInstanceId === donorId,
  );
  if (routes.length !== 1)
    throw Error("ice_rez_derez_discount_binding_invalid");
  return routes[0]!;
}

export function iceRezDerezDiscountForAction(
  state: GameState,
  action: LegalAction,
) {
  const source = action.payload?.iceRezDerezSourceCardId,
    donor = action.payload?.iceRezDerezDonorIceId;
  if (source === undefined && donor === undefined) return;
  if (
    action.side !== "corp" ||
    action.type !== "rez_ice" ||
    typeof source !== "string" ||
    typeof donor !== "string" ||
    action.payload?.cardId !== action.source
  )
    throw Error("ice_rez_derez_discount_action_invalid");
  const route = exactIceRezDerezDiscount(state, action.source, source, donor);
  if (
    !action.costs.some((c) => c.maintenanceSourceCardId === source) ||
    !action.costs.some((c) => c.derezCardId === donor)
  )
    throw Error("ice_rez_derez_discount_cost_binding_invalid");
  return route;
}
