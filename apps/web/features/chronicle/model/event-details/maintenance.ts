import { chronicleCounterMutationResult } from "../counter-detail";
import type { EventDetailContext } from "../event-detail-context";
import { type ChronicleDetail } from "../detail-types";
import { cardDefinitionIdValue } from "../../../cards/card-definition-id";
import { chronicleServerLabel } from "../chronicle-public-location";

export function repairDetail(
  facts: EventDetailContext,
): ChronicleDetail | undefined {
  const { t, action, n, s, d, b, name, say, detail, p, context } = facts;
  const outcome = s("maintenancePairStrainRepairResult");
  if (action === "resolve_choice" && (outcome === "declined" || outcome === "repaired")) {
    const sourceId = d("maintenancePairStrainRepairSourceDefinitionId");
    if (!sourceId) throw Error("chronicle_maintenance_pair_repair_source_unbound");
    const source = name(sourceId) ?? t("card.unknown");
    if (outcome === "declined") return say("operationMaintenanceStrainDeclined", { source });
    const mutation = p.resolvedEffects?.find((effect) => effect.sourceDefinitionId === sourceId &&
      effect.counterMutation?.counterType === "strain" && effect.counterMutation.operation === "remove" &&
      effect.counterMutation.amount === 1);
    if (!mutation) throw Error("chronicle_maintenance_pair_repair_mutation_unbound");
    return say("operationMaintenanceStrainRepaired", {
      source,
      result: chronicleCounterMutationResult(mutation, context.cardPresentationsById, t),
    });
  }
  if (action === "play_operation" && n("repairedCardCount") !== undefined) {
    const amount = n("paidRepairCredits"),
      count = n("repairedCardCount");
    const encoded = s("maintenanceRepairTargets");
    if (
      (count !== 1 && count !== 2) ||
      amount === undefined ||
      amount < 0 ||
      !encoded
    )
      throw new Error("chronicle_operation_repair_result_binding_missing");
    const rows: unknown = JSON.parse(encoded);
    if (!Array.isArray(rows) || rows.length !== count)
      throw new Error("chronicle_operation_repair_targets_missing");
    const targets = rows
      .map((row: unknown) => {
        if (!row || typeof row !== "object")
          throw new Error("chronicle_operation_repair_target_invalid");
        const r = row as Record<string, unknown>;
        if (
          typeof r.serverId !== "string" ||
          !["ice", "root"].includes(String(r.zone)) ||
          typeof r.position !== "number" ||
          !Number.isSafeInteger(r.position) ||
          r.position < 1
        )
          throw new Error("chronicle_operation_repair_target_invalid");
        const id = cardDefinitionIdValue(r.definitionId);
        if (r.definitionId !== undefined && id === undefined)
          throw new Error("chronicle_operation_repair_target_identity_invalid");
        return `${chronicleServerLabel(r.serverId, t)}${r.zone === "ice" ? " ICE " : " · "}${r.position} · ${name(id) ?? t("card.unknown")}`;
      })
      .join("; ");
    const drawn = n("maintenanceRepairDrawnCards");
    const draw =
      b("maintenanceRepairDrawPending") === true
        ? detail("operationMaintenanceDrawPending")
        : drawn !== undefined
          ? detail("operationMaintenanceDrawn", { count: drawn })
          : "";
    return say("operationMaintenanceTargets", { amount, count, targets, draw });
  }
  if (n("repairedCardCount") !== undefined)
    return say("activatedRepair", { count: n("repairedCardCount")! });
}
