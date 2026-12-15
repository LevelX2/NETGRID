import type {
  PublicGameEvent,
  RunTrashCostModifierSnapshot,
} from "@netgrid/shared";
import type { ChronicleContext } from "./types";
import { publicCardTitle } from "../../cards/public-card-presentation";
import { chronicleServerLabel } from "./chronicle-public-location";

/** Presentation of already public Engine outcomes; never reconstruct a price. */
export function trashProtectionOutcomes(
  payload: PublicGameEvent["publicPayload"],
  context: Omit<ChronicleContext, "side">,
): string[] {
  const t = context.translate!;
  const results: string[] = [];
  if (
    typeof payload.accessTrashTotalCost === "number" &&
    typeof payload.accessTrashCostModifier === "number" &&
    (payload.accessTrashCostModifier > 0 || payload.accessTrashCostModifier < 0)
  ) {
    results.push(
      t(
        payload.accessTrashCostModifier > 0
          ? "details.fortTrashPrice"
          : "details.accessTrashDiscountPrice",
        {
          amount: payload.accessTrashTotalCost,
          modifier: Math.abs(payload.accessTrashCostModifier),
        },
      ),
    );
  }
  for (const [field, key] of [
    ["runTrashCostPersistedJson", "fortTrashPersists"],
    ["runTrashCostExpiredJson", "fortTrashExpires"],
  ] as const) {
    const raw = payload[field];
    if (raw === undefined) continue;
    if (typeof raw !== "string")
      throw Error("chronicle_trash_protection_shape");
    const snapshots = JSON.parse(raw) as RunTrashCostModifierSnapshot[];
    if (!Array.isArray(snapshots))
      throw Error("chronicle_trash_protection_shape");
    const seen = new Set<string>();
    for (const snapshot of snapshots) {
      const source = publicCardTitle(
        snapshot.sourceDefinitionId,
        context.cardPresentationsById,
      );
      if (
        !source ||
        !snapshot.serverId ||
        !Number.isSafeInteger(snapshot.amount)
      )
        throw Error("chronicle_trash_protection_binding");
      const identity = `${snapshot.sourceCardInstanceId}:${snapshot.serverId}:${snapshot.amount}`;
      if (seen.has(identity)) continue;
      seen.add(identity);
      results.push(
        t(`details.${key}`, {
          source,
          amount: snapshot.amount,
          server: chronicleServerLabel(snapshot.serverId, t),
        }),
      );
    }
  }
  return results;
}
