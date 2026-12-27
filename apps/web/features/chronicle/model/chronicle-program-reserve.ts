import type { EventDetailContext } from "./event-detail-context";
import { installedProgramLabel, paidProgramInstall } from "./event-details/card-movement";
import type { ChronicleDetail } from "./detail-types";

export function programReserveDetail(
  facts: EventDetailContext,
): ChronicleDetail | { afterAction: ChronicleDetail } | undefined {
  const { p, name, t } = facts;
  const changes = p.programReserveChanges;
  if (!changes?.length) return;
  const parts = changes.map((change) => {
    const source = name(change.sourceDefinitionId);
    if (!source) throw Error("program_reserve_source_title_missing");
    const target = name(change.targetDefinitionId);
    if (change.status !== "opened" && change.status !== "declined" && !target)
      throw Error("program_reserve_target_title_missing");
    if (
      (change.status === "installed" || change.status === "sold") &&
      (typeof change.credits !== "number" ||
        !Number.isSafeInteger(change.credits) ||
        change.credits < 0)
    )
      throw Error("program_reserve_paid_cost_missing");
    if (change.memoryBonus !== undefined) {
      if (
        change.status !== "prepared" ||
        !Number.isSafeInteger(change.memoryBonus) ||
        change.memoryBonus <= 0 ||
        !Number.isSafeInteger(change.actions) ||
        change.actions! <= 0
      )
        throw Error("spare_part_memory_public_result_invalid");
      return t("details.programReserve_memory", {
        source,
        target: target!,
        amount: change.memoryBonus,
        actions: change.actions!,
      });
    }
    if (
      change.status === "prepared" &&
      change.materialDefinitionId !== undefined
    ) {
      const material = name(change.materialDefinitionId);
      if (!material || change.actions === undefined)
        throw Error("reserve_trade_public_material_missing");
      return t("details.programReserve_material_prepared", {
        source,
        target: target!,
        material,
        actions: change.actions,
      });
    }
    if (change.status === "prepared" && change.actions !== undefined)
      return t("details.programReserve_trade_prepared", {
        source,
        target: target!,
        actions: change.actions,
      });
    return t(`details.programReserve_${change.status}`, {
      source,
      ...(target ? { target: change.status === "installed"
        ? installedProgramLabel(facts, target) : target } : {}),
      ...(change.credits === undefined ? {} : { credits: change.credits }),
    });
  });
  const result = {
    title: parts.join(" · "), category: "card", visibility: "public",
  } satisfies ChronicleDetail;
  // A spare can return when its source leaves play at any stage of an action.
  if (changes.every(change => change.status === "returned")) return { afterAction: result };
  const installed = changes.find(change => change.status === "installed");
  if (!installed) return result;
  const id = installed.targetDefinitionId!;
  return paidProgramInstall(facts, {
    ...result, cardDefinitionId: id, cardTitle: name(id)!, replaceCardContext: true,
  }, installed.credits!);
}
