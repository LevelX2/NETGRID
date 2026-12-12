import { readCompactReplay } from "../../test-fixtures/compact-input.test-support";
import { describe, expect, it } from "vitest";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { resetResidentPlanPortfolioMemory, residentPlanPortfolioSnapshot } from "../../plans/resident-plan-portfolio-memory";
import { bindPublicBoardStealQuoteCompanion } from "../../public-board-steal-quotes.test-support";
import type { AiDecisionInputWithDeckCapabilities } from "../../runtime/ai-decision-input";
import {
  restoreAiRuntimeCheckpoint,
  type AiRuntimeCheckpointV1,
} from "./runtime-checkpoint";

const coverage = readCompactReplay(
  new URL(
    "../../../../../data/scenarios/ai-decision-checkpoints/cp-meta-403-terminal-coverage-overfull.json",
    import.meta.url,
  ),
);
const protection = readCompactReplay(
  new URL(
    "../../../../../data/scenarios/ai-decision-checkpoints/cp-meta-403-unverified-combined-protection.json",
    import.meta.url,
  ),
);

function decide(
  json: unknown,
  change?: (input: AiDecisionInputWithDeckCapabilities) => void,
) {
  const { input, runtime } = structuredClone(json) as {
    input: AiDecisionInputWithDeckCapabilities;
    runtime: AiRuntimeCheckpointV1;
  };
  if (input.side === "runner") bindPublicBoardStealQuoteCompanion(input);
  change?.(input);
  resetResidentPlanPortfolioMemory();
  restoreAiRuntimeCheckpoint(
    input,
    input.ownDeckSnapshot!.deckSnapshotId,
    runtime,
  );
  const result = chooseAiAction(input);
  const action = input.legalActions.find(
    (a) => a.actionId === result.actionId,
  )!;
  expect(action.expiresAtStateVersion).toBe(input.playerView.stateVersion);
  expect(result.fallbackUsed).toBe(false);
  return { input, action, plan: result.decisionDebug?.planFirstDecision };
}

describe("meta 403 round 7 concrete plan feasibility", () => {
  it("allows the terminal remote's bound coverage search despite an overfull grip", () => {
    const { input, action, plan } = decide(coverage);
    expect(input.playerView.own.gripOrHq.length).toBeGreaterThan(
      input.playerView.own.maxHandSize,
    );
    expect(action.type).toBe("draw_card");
    expect(
      plan?.portfolio.find(
        (instance) => instance.instanceId === plan?.rootPlanInstanceId,
      )?.moduleId,
    ).toBe("runner.contest_remote");
    expect(
      plan?.portfolio.find(
        (instance) => instance.instanceId === plan?.leafExecutorInstanceId,
      )?.moduleId,
    ).toBe("runner.rig_and_coverage");
    expect(plan?.priority?.effectiveClass).toBe("P2");
  });

  it("keeps the ordinary overfull-hand draw boundary without a terminal threat", () => {
    const { action, plan } = decide(coverage, (input) => {
      input.playerView.opponent.agendaPoints = 0;
    });
    expect(action.type).not.toBe("draw_card");
    expect(
      plan?.portfolio.find(
        (instance) => instance.instanceId === plan?.rootPlanInstanceId,
      )?.moduleId,
    ).not.toBe("runner.contest_remote");
  });

  it("requires actual funded protection rather than treating combined installed ICE as a protected score server", () => {
    const { input, action, plan } = decide(protection);
    const signals = residentPlanPortfolioSnapshot(input)!.instances
      .filter(p => p.moduleId === "corp.score_agenda")
      .map(p => (p.moduleState as { signal: { phase: string; serverId?: string; feasible: boolean;
        protectionNeed?: { baseline: { fundedProtection?: boolean } } } }).signal)
      .filter(s => s.phase === "install_agenda" && s.serverId === "r1" && s.protectionNeed);
    expect(signals.length).toBeGreaterThan(0);
    expect(signals.every(s => !s.feasible && s.protectionNeed!.baseline.fundedProtection === false)).toBe(true);
    expect(action).toMatchObject({
      type: "install_card",
      payload: { placement: "root", serverId: "r1" },
    });
    expect(plan?.selectedPlan?.moduleId).toBe("corp.score_agenda");
    const selected = residentPlanPortfolioSnapshot(input)!.instances.find(
      (instance) => instance.instanceId === plan?.rootPlanInstanceId,
    );
    expect(selected?.moduleState).toMatchObject({
      signal: {
        agendaInstanceId: action.source,
        sameTurnConversionProof: "engine_quoted_path",
        feasible: true,
      },
    });
    expect(plan?.route).toMatchObject({ actionId: action.actionId, stateVersion: input.playerView.stateVersion });
  });
});
