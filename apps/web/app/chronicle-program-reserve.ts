import type { PublicGameEvent } from "@netgrid/shared";
import { publicCardTitle } from "./public-card-presentation";
import type { ChronicleContext } from "./chronicle";
import type { ChronicleDetail } from "./chronicle-detail-presentation";

export function programReserveDetail(
  event: PublicGameEvent,
  context: Omit<ChronicleContext, "side">,
): ChronicleDetail | undefined {
  const changes = event.publicPayload.programReserveChanges;
  if (!changes?.length) return undefined;
  const t = context.translate!;
  const parts = changes.map((change) => {
    const source = publicCardTitle(
      change.sourceDefinitionId,
      context.cardPresentationsById,
    );
    if (!source) throw Error("program_reserve_source_title_missing");
    const target =
      change.targetDefinitionId === undefined
        ? undefined
        : publicCardTitle(
            change.targetDefinitionId,
            context.cardPresentationsById,
          );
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
      const material = publicCardTitle(
        change.materialDefinitionId,
        context.cardPresentationsById,
      );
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
      ...(target ? { target } : {}),
      ...(change.credits === undefined ? {} : { credits: change.credits }),
    });
  });
  return { title: parts.join(" · "), category: "card", visibility: "public" };
}
