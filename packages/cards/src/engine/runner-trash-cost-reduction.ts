import type { CardTrashCostModifierImplementation } from "./definition-modifier-contracts";

export type RunnerTrashCostReduction = Extract<
  CardTrashCostModifierImplementation,
  { sourceZone: "runner_installed" }
>;

/** Shared printed profile; the Engine alone derives the current combined price. */
export function runnerTrashCostReduction(
  value: unknown,
): RunnerTrashCostReduction | undefined {
  if (!value || typeof value !== "object" || Array.isArray(value)) return;
  const rule = value as Record<string, unknown>;
  if (rule.kind !== "trash_cost") return;
  if (rule.sourceZone !== "runner_installed") {
    if (rule.operation === "decrease" || rule.side === "runner")
      throw Error("unsupported_runner_trash_cost_reduction");
    return;
  }
  const target = rule.appliesTo as Record<string, unknown> | undefined;
  if (
    rule.operation !== "decrease" ||
    rule.activeWhile !== "installed" ||
    rule.side !== "runner" ||
    rule.visibility !== "public" ||
    rule.sameServerAsSource !== false ||
    rule.targetScope !== "stored_and_installed" ||
    typeof rule.amount !== "number" ||
    !Number.isSafeInteger(rule.amount) ||
    rule.amount < 0 ||
    !target ||
    !["asset", "upgrade"].includes(String(target.cardType)) ||
    Object.keys(target).some((key) => key !== "cardType") ||
    Object.keys(rule).some(
      (key) =>
        ![
          "kind",
          "operation",
          "amount",
          "activeWhile",
          "sourceZone",
          "side",
          "visibility",
          "appliesTo",
          "sameServerAsSource",
          "targetScope",
        ].includes(key),
    )
  )
    throw Error("unsupported_runner_trash_cost_reduction");
  return value as RunnerTrashCostReduction;
}
