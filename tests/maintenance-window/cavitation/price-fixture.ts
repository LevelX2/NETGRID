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
import { cardSpec } from "../../../packages/cards/src/specs/maintenance-window/mw_r44_cavitation.card-spec";

/** Synthetic paid variant for payment boundaries. The shipped ability is free. */
export function bindPostPassPrice(price: number) {
  const variant = structuredClone(cardSpec);
  variant.engine.runnerUtilityLongtail.cost.amount = price;
  assertCardSpecContract(variant);
  const variantRegistry = createCardRegistry({
    cardSpecs: [variant],
    setSpecs: [setSpecForId(CARD_REGISTRY, "maintenance-window")!],
  });
  const engine = engineCardViewForDefinitionId(
      variantRegistry,
      variant.identity.cardDefinitionId,
    )!,
    plan = planningCardViewForDefinitionId(
      variantRegistry,
      variant.identity.cardDefinitionId,
    )!;
  const implementation = projectCardSpecImplementation(engine, variant);
  const original = registry.cardImplementationForDefinitionId;
  vi.spyOn(registry, "cardImplementationForDefinitionId").mockImplementation(
    (id) =>
      id === variant.identity.cardDefinitionId ? implementation : original(id),
  );
  const originalPlan = planning.planningCardByDefinitionId,
    originalEngine = engineCards.engineCardByDefinitionId;
  vi.spyOn(planning, "planningCardByDefinitionId").mockImplementation((id) =>
    id === variant.identity.cardDefinitionId ? plan : originalPlan(id),
  );
  vi.spyOn(engineCards, "engineCardByDefinitionId").mockImplementation((id) =>
    id === variant.identity.cardDefinitionId ? engine : originalEngine(id),
  );
}
