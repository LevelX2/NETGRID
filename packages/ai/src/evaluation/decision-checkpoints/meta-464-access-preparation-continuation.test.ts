import { currentOffer } from "../../test-fixtures/current-offer.test-support";
import { readCompactReplay } from "../../test-fixtures/compact-input.test-support";
import { visibleSourceDefinitionsByInstanceId } from "../../runtime/visible-source-definitions";
import { expect, it } from "vitest";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import {
  resetResidentPlanPortfolioMemory,
  restoreResidentPlanPortfolioMemorySnapshot,
  residentPlanPortfolioSnapshot,
} from "../../plans/resident-plan-portfolio-memory";
import type { AiDecisionInputWithDeckCapabilities } from "../../runtime/ai-decision-input";

const start = readCompactReplay(
  new URL(
    "../../../../../data/scenarios/ai-decision-checkpoints/cp-meta-464-r2-g32-d9.json",
    import.meta.url,
  ),
);
const encounter = readCompactReplay(
  new URL(
    "../../../../../data/scenarios/ai-decision-checkpoints/cp-meta-464-r2-g32-d11.json",
    import.meta.url,
  ),
);
const choice = readCompactReplay(
  new URL(
    "../../../../../data/scenarios/ai-decision-checkpoints/cp-meta-464-r2-g32-d12.json",
    import.meta.url,
  ),
);
function fixture() {
  return structuredClone(start);
}
function prepareHqAccess(input: AiDecisionInputWithDeckCapabilities) {
  const definitions = visibleSourceDefinitionsByInstanceId(input.playerView);
  const preparation = input.legalActions.find((a) =>
    a.type === "play_event" && definitions[a.source] === 176,
  );
  if (!preparation) throw new Error("Missing current Prearranged Drop offer");
  return preparation;
}
it("develops the admitted payoff under the resident HQ pressure owner", () => {
  const { input, runtime } = fixture();
  resetResidentPlanPortfolioMemory();
  restoreResidentPlanPortfolioMemorySnapshot(input, runtime.residentPlanPortfolio);
  const preparation = prepareHqAccess(input);
  const decision = chooseAiAction(input);
  expect(decision.actionId).toBe(preparation.actionId);
  expect(decision.decisionDebug?.planFirstDecision?.selectedPlan).toMatchObject({
    moduleId: "runner.pressure_central",
    phase: "develop_payoff",
  });
});
it("retains the admitted HQ access purpose through the original committed run and choice", () => {
  const { input, runtime } = fixture();
  const preparation = prepareHqAccess(input);
  // Isolate the original run head while retaining the same admitted HQ purpose.
  input.legalActions = input.legalActions.filter((a) => a.actionId !== preparation.actionId);
  input.playerView.legalActions = input.legalActions;
  resetResidentPlanPortfolioMemory();
  restoreResidentPlanPortfolioMemorySnapshot(input, runtime.residentPlanPortfolio);
  expect(chooseAiAction(input).actionId).toBe(currentOffer(input, "start_run", "hq").actionId);
  const p = residentPlanPortfolioSnapshot(input)!;
  const ex = p.instances.find((i) => i.instanceId === p.executorInstanceId)!;
  expect(ex.moduleId).toBe("runner.pressure_central");
  expect(ex.moduleState).toMatchObject({
    kind: "central_pressure",
    signal: {
      serverId: "hq",
      accessCommitment: { intendedAction: expect.any(String) },
      runRiskContract: expect.any(Object),
    },
  });
  const next = structuredClone(encounter.input);
  expect(chooseAiAction(next).actionId).toBe(next.legalActions[0]!.actionId);
  const final = structuredClone(choice.input);
  const decision = chooseAiAction(final);
  expect(decision.actionId).toBe(currentOffer(final, "resolve_choice").actionId);
  expect(decision.selectedChoices).toMatchObject({
    choiceId: final.playerView.pendingChoice!.choiceId,
  });
  expect(residentPlanPortfolioSnapshot(final)?.executorInstanceId).toBe(
    p.executorInstanceId,
  );
});
it("still rejects a captured continuation whose access purpose is absent", () => {
  const c = structuredClone(choice);
  resetResidentPlanPortfolioMemory();
  restoreResidentPlanPortfolioMemorySnapshot(
    c.input,
    c.runtime.residentPlanPortfolio,
  );
  expect(() => chooseAiAction(c.input)).toThrow(/window_origin_missing/);
});
