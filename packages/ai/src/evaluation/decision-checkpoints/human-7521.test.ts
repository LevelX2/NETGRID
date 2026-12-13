import { evaluateRunnerRunTargets } from "../../runner-run-target-evaluation";
import { readFileSync } from "node:fs";
import { afterEach, expect, it } from "vitest";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { buildAiDecisionInputDto } from "../../input-dto";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";
import type { AiDecisionInputWithDeckCapabilities } from "../../runtime/ai-decision-input";
import { restoreAiRuntimeCheckpoint } from "./runtime-checkpoint";

afterEach(resetResidentPlanPortfolioMemory);

function decide(index: number) {
  const capture = JSON.parse(
    readFileSync(
      new URL(
        `../../../../../data/scenarios/ai-decision-checkpoints/cp-7521-d${index}.json`,
        import.meta.url,
      ),
      "utf8",
    ),
  );
  expect(capture.provenance).toBe(
    "reconstructed_from_persisted_decision_sources",
  );
  expect(
    Object.values(capture.validation).every((value) => value === true),
  ).toBe(true);
  expect(capture.validation.humanPrivateHandExcluded).toBe(true);

  const input: AiDecisionInputWithDeckCapabilities = {
    ...capture.input,
    ...buildAiDecisionInputDto(capture.input),
  };
  expect(input.matchId).toBe("match_75210290f4104eff");
  restoreAiRuntimeCheckpoint(
    input,
    input.ownDeckSnapshot!.deckSnapshotId,
    capture.runtime,
  );
  const before = JSON.stringify({
    view: input.playerView,
    legal: input.legalActions,
  });
  const decision = chooseAiAction(input);
  expect(
    JSON.stringify({ view: input.playerView, legal: input.legalActions }) ===
      before,
  ).toBe(true);
  expect(decision.fallbackUsed || decision.timeoutUsed).toBe(false);
  const action = input.legalActions.find(
    (candidate) => candidate.actionId === decision.actionId,
  )!;
  expect(action).toBeDefined();
  const plan = decision.decisionDebug!.planFirstDecision!;
  expect(plan.route).toMatchObject({
    actionId: action.actionId,
    stateVersion: input.playerView.stateVersion,
  });
  expect(plan.route?.stepId).toBe(plan.selectedStep?.stepId);
  expect(plan.route?.planInstanceId).toBe(plan.leafExecutorInstanceId);
  return { input, action, plan };
}

it.each([110, 161, 164])(
  "D%i contests the existing accelerator before another installation",
  (n) => {
    const { input, action, plan } = decide(n);
    expect(action).toMatchObject({
      type: "start_run",
      payload: { serverId: "r1" },
    });
    expect(plan.selectedPlan?.moduleId).toBe("runner.contest_remote");
    const target = evaluateRunnerRunTargets({ input }).find(
      (t) => t.actionId === action.actionId,
    )!;
    expect(target.knownAccessState).toBe("known_payoff");
    expect(target.creditsAfterRun).toBeGreaterThanOrEqual(3);
    if (n !== 110)
      expect(target.prerunReserveQuote).toMatchObject({
        scoringRemoteTrashCredits: 3,
        status: "satisfied",
      });
  },
);
it.each([113, 167])("D%i still contests a newly occupied fort", (n) => {
  const { action, plan } = decide(n);
  expect(action).toMatchObject({
    type: "start_run",
    payload: { serverId: "r1" },
  });
  expect(plan.selectedPlan?.moduleId).toBe("runner.contest_remote");
});
it.each([82, 124, 183])(
  "D%i removes the already active scoring source at access",
  (n) => {
    const { input, action, plan } = decide(n);
    expect(action.type).toBe("trash_accessed_card");
    expect(action.source).toBe(input.playerView.run?.accessedCard?.instanceId);
    expect(plan.selectedPlan?.moduleId).toBe("runner.convert_run_window");
  },
);
it("D84 does not transfer the paid bonus to a different unrezzed copy", () => {
  const { action, input } = decide(84);
  expect(input.playerView.run?.accessedCard?.rezzed).toBe(false);
  expect(action.type).toBe("decline_trash");
});
it.each([99, 129, 145, 155])(
  "D%i sells the spent search hardware while preserving link and encounter support",
  (n) => {
    const { action, input, plan } = decide(n);
    expect(action).toMatchObject({
      type: "play_event",
      payload: { onPlayTrashCardId: "c7mr" },
    });
    expect(
      input.playerView.own.rig?.find((c) => c.instanceId === "c7mr")
        ?.definitionId,
    ).toBe(1236);
    expect(plan.selectedPlan?.moduleId).toBe(
      n === 129 ? "runner.rig_and_coverage" : "runner.economy",
    );
    if (n === 155) {
      const target = evaluateRunnerRunTargets({ input }).find(
        (t) => t.actionId === "rs.r1",
      )!;
      expect(target.prerunReserveQuote).toMatchObject({
        status: "blocked",
        scoringRemoteTrashCredits: 3,
        creditGap: 1,
      });
    }
  },
);
it.each([88, 222])("D%i never spends an unfunded route", (n) => {
  const { action, input } = decide(n);
  expect(input.legalActions.some((a) => a.actionId === "rs.r1")).toBe(true);
  expect(action.actionId).not.toBe("rs.r1");
});
