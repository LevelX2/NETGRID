import "./test-fixtures/maintenance-access-catalog-fixture.test-support";
import { expect, it } from "vitest";
import { listPlanningCardsWithFacts } from "@netgrid/cards/planning";
import { deriveCardSpecAiHint } from "./card-spec-ai-hint-compiler";
import { deriveMaintenanceHintOverlay } from "./card-spec-maintenance-hints";

function entry() {
  const value = listPlanningCardsWithFacts().find((e) => e.facts.id === 626);
  if (!value) throw new Error("Missing generic maintenance access fixture");
  return structuredClone(value);
}
it("describes finite current-access maintenance without an invented ability or automatic recovery", () => {
  const hint = deriveCardSpecAiHint(entry());
  expect(hint.effects).toContainEqual({
    kind: "global_modifier",
    scope: "accessed_card",
    timing: "on_access",
    resource: "credits",
    target: "maintenance.current_access_trash_surcharge_replacing_own_passive",
    amount: 4,
    amountKind: "fixed",
    finite: true,
  });
  expect(hint.requiredMechanics).toEqual(
    expect.arrayContaining([
      "maintenance_state",
      "enter_maintenance",
      "decline_maintenance",
      "repair_card",
      "access_trash_contribution",
      "source_text_disable",
    ]),
  );
  expect(hint.functionSignals).toEqual(
    expect.arrayContaining([
      "maintenance.cost_disables_source",
      "maintenance.explicit_paid_repair",
    ]),
  );
  expect(hint.effects?.some((e) => e.repeatable === true)).toBe(false);
  expect(hint.actionCapabilitySemantics).toBeUndefined();
  expect(hint.actionPlanOwnerBindings).toBeUndefined();
});
it("reads mechanical amounts independently of titles and explanatory text", () => {
  const value = entry(),
    before = deriveMaintenanceHintOverlay(value);
  const variant = {
    ...value,
    facts: { ...value.facts, id: 625, title: "Unrelated title" },
  };
  expect(deriveMaintenanceHintOverlay(variant)).toEqual(before);
});
it.each([
  (m: any) => {
    m.autoRepair = true;
  },
  (m: any) => {
    m.repair.actions = 0;
  },
  (m: any) => {
    m.repair.credits = Number.NaN;
  },
  (m: any) => {
    m.repair.timing = "start_of_turn";
  },
  (m: any) => {
    m.repair.other = true;
  },
  (m: any) => {
    m.accessProtection.targets = "any_card";
  },
  (m: any) => {
    m.accessProtection.cost.kind = "tap_source";
  },
  (m: any) => {
    m.accessProtection.contribution.amount = Number.POSITIVE_INFINITY;
  },
  (m: any) => {
    m.accessProtection.contribution.duration = "current_turn";
  },
  (m: any) => {
    m.accessProtection.contribution.replacesOwnPassive = false;
  },
  (m: any) => {
    m.accessProtection.contribution.dynamic = true;
  },
])(
  "refuses unsupported maintenance shapes rather than dropping them",
  (mutate) => {
    const value = entry();
    mutate(value.planning.engine.maintenance);
    expect(() => deriveMaintenanceHintOverlay(value)).toThrow(
      "card_spec_unknown_maintenance_shape",
    );
  },
);
it.each([null, [], 3])(
  "rejects a non-object maintenance header explicitly",
  (maintenance) => {
    const value = entry();
    (value.planning.engine as any).maintenance = maintenance;
    expect(() => deriveMaintenanceHintOverlay(value)).toThrow(
      "card_spec_unknown_maintenance_shape",
    );
  },
);

it("describes plain maintenance repair without claiming access protection", () => {
  const original = entry();
  const maintenance = original.planning.engine.maintenance;
  if (!maintenance) throw new Error("Missing maintenance fixture");
  const value = {
    ...original,
    planning: {
      ...original.planning,
      engine: {
        ...original.planning.engine,
        maintenance: { repair: maintenance.repair },
      },
    },
  };
  const hint = deriveMaintenanceHintOverlay(value);
  expect(hint.effects).toEqual([]);
  expect(hint.functionSignals).toEqual([
    "maintenance.cost_disables_source",
    "maintenance.explicit_paid_repair",
  ]);
  expect(hint.conditions).toEqual([{ kind: "requires_installed_card" }]);
});
