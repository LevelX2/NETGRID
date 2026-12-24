import { expect, it } from "vitest";
import {
  assertCardSpecContract,
  finalizeCardSpec,
} from "./card-spec-validation";
import type { CardSpec } from "./contracts";
import { cardSectionFingerprints } from "./fingerprints";
import { projectEngineCard } from "./projections";
import { projectCardSpecImplementation } from "./engine/card-spec-engine-projections";
import { cardSpec } from "./specs/maintenance-window/mw_r70_freshly-rigged.card-spec";

it("preserves reserved identities and Double event sequence through the canonical contract", () => {
  const spec = finalizeCardSpec(cardSpec);
  expect(JSON.parse(JSON.stringify(spec))).toEqual(cardSpec);
  expect(Object.isFrozen(spec.engine.runnerEventLongtail)).toBe(true);
  expect(spec.identity).toMatchObject({
    cardDefinitionId: 1240,
    title: "Freshly Rigged",
    cardType: "event",
  });
  expect(spec.text.localizations?.de?.title).toBe("Frisch zusammengesteckt");
  expect(spec.rules.references).toEqual([
    {
      source: "project_ruling",
      reference:
        "studio:card:f7597447-4637-43d4-9248-9b1f676b4197-idea-e749e390-0280-4e50-96af-5dfccb94ca9f:23b46710ced16c7f936db50ba176e749e82af1fa2e0476c436bda616a2e588e2",
    },
  ]);
  expect(spec.printings[0]).toMatchObject({
    printingId: "maintenance_window_mw-r70",
    collectorNumber: "MW-R70",
    rarity: "rare",
  });
  expect(spec.engine.characteristics.playCost).toEqual({
    kind: "fixed",
    credits: 1,
  });
  expect(spec.engine.characteristics.subtypes).toEqual(["double"]);
  const engine = projectEngineCard(spec, cardSectionFingerprints(spec));
  expect(engine.engine.characteristics.playCost).toEqual({ kind: "fixed", credits: 1 });
  expect(projectCardSpecImplementation(engine, spec).runnerEventLongtail).toMatchObject({
    kind: "install_grip_then_central_run",
    additionalClicks: 1,
    allowedTypes: ["program", "hardware"],
    allowedServers: ["hq", "rd"],
    additionalAccesses: 2,
    installPayment: "normal",
    visibility: "hidden_info_barrier",
  });
});

it.each([
  { cardId: "hidden" },
  { allowedTypes: ["program", "resource"] },
  { allowedServers: ["hq", "archives"] },
  { installPayment: "free" },
  { additionalClicks: 0 },
  { additionalAccesses: 1 },
  { visibility: "public" },
])("rejects identity-bearing or unsupported parameters on the paid install-and-run sequence: %j", (patch) => {
  const spec = JSON.parse(JSON.stringify(cardSpec));
  Object.assign(spec.engine.runnerEventLongtail, patch);
  expect(() => assertCardSpecContract(spec as CardSpec)).toThrow();
});
