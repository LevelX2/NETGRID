import { currentOffer } from "../../test-fixtures/current-offer.test-support";
import { readCompactReplay } from "../../test-fixtures/compact-input.test-support";
import { describe, expect, it } from "vitest";
import { corpMissingConcreteDefenseDrawNeed } from "../../runtime/corp-economy/corp-defensive-draw";
import { allocateCorpCentralDefenseFromAiFacts } from "../../corp/defense/corp-central-defense-facts-adapter";
import { buildAiDecisionInputDto } from "../../input-dto";
import { reconstructBeliefState } from "../../belief-state";
import { deriveObservedRemoteNoProgressAccessMemory } from "../../access/access-outcome-memory";
import { createCorpPurgeImpactEvaluator } from "../../corp/virus-pressure/corp-purge-impact";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import {
  resetResidentPlanPortfolioMemory,
  restoreResidentPlanPortfolioMemorySnapshot,
} from "../../plans/resident-plan-portfolio-memory";
import { restoreStrategicIntentMemorySnapshot } from "../../strategic-intent-memory";
import type { AiRuntimeCheckpointV1 } from "./runtime-checkpoint";
import type { AiDecisionInputWithDeckCapabilities } from "../../runtime/ai-decision-input";

const memoryJson = readCompactReplay(
  new URL(
    "../../../../../data/scenarios/ai-decision-checkpoints/cp-meta-403-surviving-remote-memory.json",
    import.meta.url,
  ),
);
const purgeJson = readCompactReplay(
  new URL(
    "../../../../../data/scenarios/ai-decision-checkpoints/cp-meta-403-pipe-purge.json",
    import.meta.url,
  ),
);
const funding18Json = readCompactReplay(
  new URL(
    "../../../../../data/scenarios/ai-decision-checkpoints/cp-meta-403-central-funding-g18.json",
    import.meta.url,
  ),
);
const funding36Json = readCompactReplay(
  new URL(
    "../../../../../data/scenarios/ai-decision-checkpoints/cp-meta-403-central-funding-g36.json",
    import.meta.url,
  ),
);

function capture(json: unknown) {
  return structuredClone(json) as {
    input: AiDecisionInputWithDeckCapabilities;
    runtime: AiRuntimeCheckpointV1;
  };
}
function missingCentralDefense(input: AiDecisionInputWithDeckCapabilities) {
  const draw = input.legalActions.find(
    (action) => action.type === "draw_card",
  )!;
  return corpMissingConcreteDefenseDrawNeed(
    input,
    draw,
    undefined,
    allocateCorpCentralDefenseFromAiFacts({ input }),
    { knowledge: "known", disposition: "effect_missing" },
  );
}
function choose(json: unknown) {
  const { input, runtime } = capture(json);
  resetResidentPlanPortfolioMemory();
  restoreStrategicIntentMemorySnapshot(
    input,
    runtime.strategicIntent,
    input.ownDeckSnapshot!.deckSnapshotId,
  );
  restoreResidentPlanPortfolioMemorySnapshot(
    input,
    runtime.residentPlanPortfolio,
  );
  const result = chooseAiAction(input, { runnerTurnPlannerMode: "cutover" });
  expect(result.fallbackUsed).toBe(false);
  expect(input.legalActions.some((a) => a.actionId === result.actionId)).toBe(
    true,
  );
  return result;
}
describe("meta 403 surviving observations and persistent action denial", () => {
  it.each([funding18Json, funding36Json])(
    "suppresses redundant HQ search without blocking independent Score protection search",
    (json) => {
      const current = capture(json);
      expect(missingCentralDefense(current.input)).toBeUndefined();
      const result = choose(json);
      expect(result.actionId).toBe(currentOffer(current.input, "draw_card").actionId);
      const plan = result.decisionDebug?.planFirstDecision;
      expect(
        plan?.portfolio.find(
          (instance) => instance.instanceId === plan?.rootPlanInstanceId,
        )?.moduleId,
      ).toBe("corp.score_agenda");
      expect(plan?.selectedPlan?.moduleId).toBe("corp.defend_servers");
      expect(plan?.route?.capabilityId).toBe("develop_score_protection");
      expect(plan?.selectedStep?.planInstanceId).toBe(
        plan?.selectedPlan?.instanceId,
      );
    },
  );
  it("keeps the bounded defense search when basic funding cannot reach the blocker", () => {
    const current = capture(funding18Json);
    current.input.playerView.own.credits = 4;
    expect(missingCentralDefense(current.input)?.serverId).toBe("hq");
    expect(choose(current).actionId).toBe(currentOffer(current.input, "draw_card").actionId);
  });
  it("does not treat an expired rez quote as a proved funding alternative", () => {
    const current = capture(funding18Json);
    for (const ice of current.input.playerView.servers.find(
      (s) => s.id === "hq",
    )!.ice)
      if (ice.effectiveRezCostQuote)
        ice.effectiveRezCostQuote.expiresAtStateVersion--;
    expect(missingCentralDefense(current.input)?.serverId).toBe("hq");
    expect(choose(current).actionId).toBe(currentOffer(current.input, "draw_card").actionId);
  });
  it("preserves public opaque identity through the DTO and removes only the stolen root", () => {
    const input = buildAiDecisionInputDto(capture(memoryJson).input);
    const history = input.eventTail;
    expect(
      history.find((e) => e.eventId === 378)?.publicPayload
        .installedPositionKey,
    ).toBe("installed-position-v1:c9dbfb7b");
    expect(
      reconstructBeliefState(
        input,
      ).runnerOpponentModel?.knownPositionMemory.filter(
        (e) => e.zone === "r1" && e.positionKey.startsWith("root:"),
      ),
    ).toEqual([
      expect.objectContaining({
        positionKey: "root:0",
        definitionId: 565,
          sourceEventId: 376,
      }),
    ]);
    expect(
      deriveObservedRemoteNoProgressAccessMemory(input, "r1"),
    ).toMatchObject({
      applies: true,
      suppressesPlanBonus: true,
      suppressUntilInvalidated: true,
    });
  });
  it("shifts the surviving observation when a lower root position is removed", () => {
    const { input } = capture(memoryJson);
    for (const e of [...input.eventTail, ...input.playerView.publicEvents]) {
      if (e.eventId === 375)
        e.publicPayload.accessedCardPositionKey = "root:1";
      if (e.eventId === 377)
        e.publicPayload.accessedCardPositionKey = "root:0";
    }
    expect(
      reconstructBeliefState(
        input,
      ).runnerOpponentModel?.knownPositionMemory.filter(
        (e) => e.zone === "r1" && e.positionKey.startsWith("root:"),
      ),
    ).toEqual([
      expect.objectContaining({
        positionKey: "root:0",
        definitionId: 565,
      }),
    ]);
  });
  it("does not let a remembered sibling answer a new unknown root", () => {
    const { input } = capture(memoryJson);
    const root = input.playerView.servers.find(
      (s) => s.id === "r1",
    )!.root;
    root.push({ ...root[0]!, instanceId: "new-unobserved-root" });
    expect(
      deriveObservedRemoteNoProgressAccessMemory(input, "r1"),
    ).toBeUndefined();
  });
  it("does not repeat the known declined remote after stealing its sibling", () => {
    const result = choose(memoryJson);
    expect(result.actionId).not.toBe(currentOffer(capture(memoryJson).input, "start_run", "r1").actionId);
    const plan = result.decisionDebug?.planFirstDecision;
    expect(plan?.selectedStep?.planInstanceId).toBe(
      plan?.selectedPlan?.instanceId,
    );
  });
  it("admits persistent action denial at the virus owner despite only one counter", () => {
    const { input } = capture(purgeJson),
      action = input.legalActions.find(
        (a) => a.type === "purge_runner_virus_counters",
      )!;
    expect(createCorpPurgeImpactEvaluator(input)(action)?.value).toBeGreaterThan(0);
    const result = choose(purgeJson);
    expect(result.actionId).toBe(action.actionId);
    expect(
      result.decisionDebug?.planFirstDecision?.selectedPlan?.moduleId,
    ).toBe("corp.respond_to_virus_pressure");
  });
  it("does not buy delayed recovery beyond the remaining deck horizon", () => {
    const { input } = capture(purgeJson),
      action = input.legalActions.find(
        (a) => a.type === "purge_runner_virus_counters",
      )!;
    input.playerView.own.stackOrRdCount = 1;
    expect(createCorpPurgeImpactEvaluator(input)(action)?.value).toBeLessThanOrEqual(0);
  });
  it("drops the purge value when the recurring marker is gone", () => {
    const { input } = capture(purgeJson),
      action = input.legalActions.find(
        (a) => a.type === "purge_runner_virus_counters",
      )!;
    input.playerView.own.identity.counterDisplays = [];
    expect(createCorpPurgeImpactEvaluator(input)(action)?.value).toBeLessThan(0);
  });
});
