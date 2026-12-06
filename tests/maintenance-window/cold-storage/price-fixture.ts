import { vi } from "vitest";
import * as registry from "../../../packages/engine/src/card-implementations/registry";
import * as planning from "../../../packages/cards/src/planning";
import * as engineCards from "../../../packages/cards/src/engine";
import {
  createCardRegistry,
  engineCardViewForDefinitionId,
  planningCardViewForDefinitionId,
  setSpecForId,
} from "../../../packages/cards/src/registry";
import { CARD_REGISTRY } from "../../../packages/cards/src/registry-runtime";
import { projectCardSpecImplementation } from "../../../packages/cards/src/engine/card-spec-engine-projections";
import { assertCardSpecContract } from "../../../packages/cards/src/card-spec-validation";
import { cardSpec } from "../../../packages/cards/src/specs/maintenance-window/mw_c20_cold-storage.card-spec";

/** One changed CardSpec projected through both runtime views. */
export function bindRecoveryPriceForTest(price: number) {
  const variant = structuredClone(cardSpec);
  variant.engine.accessHooks[0]!.cost.credits = price;
  assertCardSpecContract(variant);
  const variantRegistry = createCardRegistry({
    cardSpecs: [variant],
    setSpecs: [setSpecForId(CARD_REGISTRY, "maintenance-window")!],
  });
  const engine = engineCardViewForDefinitionId(variantRegistry, 675)!,
    plan = planningCardViewForDefinitionId(variantRegistry, 675)!;
  const implementation = projectCardSpecImplementation(engine, variant);
  const original = registry.cardImplementationForDefinitionId;
  vi.spyOn(registry, "cardImplementationForDefinitionId").mockImplementation(
    (id) => (id === 675 ? implementation : original(id)),
  );
  const originalPlan = planning.planningCardByDefinitionId,
    originalEngine = engineCards.engineCardByDefinitionId;
  vi.spyOn(planning, "planningCardByDefinitionId").mockImplementation((id) =>
    id === 675 ? plan : originalPlan(id),
  );
  vi.spyOn(engineCards, "engineCardByDefinitionId").mockImplementation((id) =>
    id === 675 ? engine : originalEngine(id),
  );
}
