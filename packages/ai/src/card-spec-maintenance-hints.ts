import type { listPlanningCardsWithFacts } from "@netgrid/cards/planning";
import type { AiCardHint } from "./ai-hint-contracts";

type PlanningEntry = ReturnType<typeof listPlanningCardsWithFacts>[number];
type MaintenanceHintOverlay = {
  effects: NonNullable<AiCardHint["effects"]>;
  conditions: NonNullable<AiCardHint["conditions"]>;
  functionSignals: string[];
};
const closed = (
  value: unknown,
  keys: string[],
): value is Record<string, unknown> =>
  typeof value === "object" &&
  value !== null &&
  !Array.isArray(value) &&
  Object.keys(value).length === keys.length &&
  Object.keys(value).every((key) => keys.includes(key));
const integer = (value: unknown): value is number =>
  Number.isSafeInteger(value) && Number(value) >= 0;

/** Describes the closed state-cost family. It creates no ability, LegalAction,
 * payment projection or owner recommendation. Current Engine facts retain all
 * authority over timing, costs, targets and the source's operational state. */
export function deriveMaintenanceHintOverlay(
  entry: PlanningEntry,
): MaintenanceHintOverlay {
  const maintenance = entry.planning.engine.maintenance;
  const empty: MaintenanceHintOverlay = {
    effects: [],
    conditions: [],
    functionSignals: [],
  };
  if (maintenance === undefined) return empty;
  if (
    maintenance === null ||
    typeof maintenance !== "object" ||
    !closed(
      maintenance,
      maintenance.accessProtection === undefined
        ? ["repair"]
        : ["repair", "accessProtection"],
    )
  )
    throw new Error("card_spec_unknown_maintenance_shape");
  const repair = maintenance.repair,
    access = maintenance.accessProtection;
  if (
    !(
      (["program", "hardware", "resource"].includes(entry.facts.type) &&
        entry.facts.side === "runner") ||
      (["asset", "upgrade", "ice"].includes(entry.facts.type) &&
        entry.facts.side === "corp")
    ) ||
    !closed(repair, ["actions", "credits", "timing"]) ||
    !integer(repair.actions) ||
    repair.actions === 0 ||
    !integer(repair.credits) ||
    repair.timing !== "owner_main_outside_run"
  )
    throw new Error("card_spec_unknown_maintenance_shape");
  if (access === undefined)
    return {
      ...empty,
      conditions: [{ kind: "requires_installed_card" }],
      functionSignals: [
        "maintenance.cost_disables_source",
        "maintenance.explicit_paid_repair",
      ],
    };
  if (
    entry.facts.side !== "corp" ||
    !["asset", "upgrade"].includes(entry.facts.type) ||
    !closed(access, ["timing", "targets", "cost", "contribution"]) ||
    access.timing !== "before_runner_trash_decision" ||
    access.targets !== "other_installed_nodes_and_upgrades_on_source_fort" ||
    !closed(access.cost, ["kind"]) ||
    access.cost.kind !== "enter_maintenance" ||
    !closed(access.contribution, [
      "amount",
      "duration",
      "replacesOwnPassive",
    ]) ||
    !integer(access.contribution.amount) ||
    access.contribution.amount === 0 ||
    access.contribution.duration !== "current_access" ||
    access.contribution.replacesOwnPassive !== true
  )
    throw new Error("card_spec_unknown_maintenance_shape");
  return {
    effects: [
      {
        kind: "global_modifier",
        scope: "accessed_card",
        timing: "on_access",
        resource: "credits",
        target:
          "maintenance.current_access_trash_surcharge_replacing_own_passive",
        amount: access.contribution.amount,
        amountKind: "fixed",
        finite: true,
      },
    ],
    conditions: [
      { kind: "requires_installed_card" },
      { kind: "requires_rezzed_card" },
      { kind: "requires_accessed_card" },
    ],
    functionSignals: [
      "maintenance.current_access_contribution",
      "maintenance.cost_disables_source",
      "maintenance.explicit_paid_repair",
    ],
  };
}
