import { afterEach, expect, it } from "vitest";
import { resetResidentPlanPortfolioMemory, residentPlanPortfolioSnapshot } from "../../plans/resident-plan-portfolio-memory";
import { load, decide, candidates } from "./match-28287.test-support";
import { runnerGenericDrawDevelopmentSignals } from "../../runner/hand-development/development-signals";
import { buildRunnerEconomyPosture } from "../../runner-economy-posture";
import type { RunnerHandRotationAssessment } from "../../runtime/runner-hand-rotation-assessment";
import type { RunnerStrategicIntentProfile } from "../../runner-strategic-intent";
import { focusCheckpointActions } from "./focus-checkpoint-actions.test-support";
afterEach(resetResidentPlanPortfolioMemory);

it("develops a fully dead hand before extending an already large credit reserve", () => {
  const funded = load(171);
  funded.input.playerView.own.credits = 100;
  // Isolate draw versus additional liquidity. Funding every current run with
  // 100 credits also creates independent P4 pressure opportunities.
  focusCheckpointActions(funded.input, (action) =>
    ["draw_card", "gain_credit", "end_turn"].includes(action.type),
  );
  const { action, plan } = decide(funded);
  expect(action.type).toBe("draw_card");
  expect(plan.selectedPlan?.moduleId).toBe("runner.develop_board_and_hand");
});

it("does not invent a bank-conversion need for an already funded dead hand", () => {
  const cp = load(171);
  expect(cp.input.playerView.own.credits).toBe(30);
  const { action } = decide(cp);
  expect(action.type).toBe("draw_card");
  const bank = residentPlanPortfolioSnapshot(cp.input)!.instances.find(p => p.moduleId === "runner.credit_bank")!;
  expect(bank.moduleState).toMatchObject({ phase: "hold", signal: {
    currentStoredCredits: 0, estimatedPayout: 0, actionIds: [],
  } });
  expect(action.payload?.cardImplementationAbilityId).not.toBe(440);
});

it("keeps optional draw at P6 for a useful/protected/mixed hand or an unfunded development floor", () => {
  const input = load(171).input;
  const rotation: RunnerHandRotationAssessment = {
    schemaVersion: "runner-hand-rotation-assessment-v1",
    handSize: 1,
    maxHandSize: 1,
    handCapacityGap: 0,
    stackHasCards: true,
    knownRotationTargetCardInstanceIds: [
      input.playerView.own.gripOrHq[0]!.instanceId,
    ],
    retentionProtectedCardInstanceIds: [],
    genericDrawAdmissible: true,
    exactKnownNeedDrawAdmissible: true,
    status: "known_rotation_target_available",
    evidenceCodes: [],
  };
  const economy = buildRunnerEconomyPosture({ input });
  const signal = (
    fact: RunnerHandRotationAssessment,
    credits = input.playerView.own.credits,
  ) =>
    runnerGenericDrawDevelopmentSignals(
      {
        ...input,
        playerView: {
          ...input.playerView,
          own: { ...input.playerView.own, credits },
        },
      },
      candidates(input),
      {} as RunnerStrategicIntentProfile,
      [],
      fact,
      { admissible: false, evidenceCodes: [] },
      economy,
    );
  expect(signal(rotation)[0]?.priorityClass).toBe("P5");
  expect(signal(rotation, 0)[0]?.priorityClass).toBe("P6");
  expect(
    signal({ ...rotation, retentionProtectedCardInstanceIds: ["protected"] })[0]
      ?.priorityClass,
  ).toBe("P6");
  expect(signal({ ...rotation, handSize: 2 })[0]?.priorityClass).toBe("P6");
  expect(
    signal({ ...rotation, genericDrawAdmissible: false, stackHasCards: false }),
  ).toEqual([]);
});
