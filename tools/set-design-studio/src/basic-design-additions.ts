import { randomUUID } from "node:crypto";
import type { BasicSelection, BasicTarget } from "./basic-design.ts";
import { ensure } from "./validation.ts";

/** Bind new design slots to the requested sides; designers choose their types. */
export function basicDesignAdditionScope(
  setId: string,
  value: Record<string, unknown>,
): { selector: BasicSelection; targets: BasicTarget[] } {
  const count = value.count;
  ensure(
    typeof count === "number" &&
      Number.isInteger(count) &&
      count >= 1 &&
      count <= 80,
    "BASIC_DESIGN_ADDITION_COUNT_INVALID",
    "Die Kartenanzahl muss eine ganze Zahl zwischen 1 und 80 sein.",
    422,
  );
  const counts = value.sideCounts;
  ensure(
    counts && typeof counts === "object" && !Array.isArray(counts),
    "BASIC_DESIGN_ADDITION_SPLIT_INVALID",
    "Die Seitenaufteilung für Runner und Corporation fehlt.",
    422,
  );
  const { runner, corp } = counts as Record<string, unknown>;
  ensure(
    typeof runner === "number" &&
      Number.isInteger(runner) &&
      runner >= 0 &&
      typeof corp === "number" &&
      Number.isInteger(corp) &&
      corp >= 0 &&
      runner + corp === count,
    "BASIC_DESIGN_ADDITION_SPLIT_INVALID",
    "Runner- und Corporation-Anzahl müssen ganze, nicht negative Zahlen sein und zusammen der Kartenanzahl entsprechen.",
    422,
  );
  const sideCounts = { runner, corp };
  return {
    selector: { kind: "additions", count, sideCounts },
    targets: (["runner", "corp"] as const).flatMap((side) =>
      Array.from({ length: sideCounts[side] }, (_, index) => ({
        id: `card:${setId}-idea-${randomUUID()}`,
        title: `Neue ${side === "runner" ? "Runnerkarte" : "Corporation-Karte"} ${index + 1}`,
        side,
        cardType: null,
        seed: `Entwirf eine neue ${side === "runner" ? "Runnerkarte" : "Corporation-Karte"} für den gemeinsamen Auftrag. Kartentyp, Name und Wirkung werden im Grunddesign entwickelt.`,
        sourceHash: null,
      })),
    ),
  };
}
