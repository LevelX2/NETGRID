import { readFileSync } from "node:fs";
import { afterEach, expect, it } from "vitest";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import type { AiDecisionInputWithDeckCapabilities } from "../../runtime/ai-decision-input";
import {
  restoreAiRuntimeCheckpoint,
  type AiRuntimeCheckpointV1,
} from "./runtime-checkpoint";
import {
  resetResidentPlanPortfolioMemory,
  residentPlanPortfolioSnapshot,
} from "../../plans/resident-plan-portfolio-memory";
import type { RunnerRemoteContestSignal } from "../../plans/runner-tactical-plan-contracts";

type Replay = {
  input: AiDecisionInputWithDeckCapabilities;
  runtime: AiRuntimeCheckpointV1;
  validation: Record<string, boolean>;
};

function fixture(name: string): Replay {
  const replay = JSON.parse(
    readFileSync(
      new URL(
        "../../../../../data/scenarios/ai-decision-checkpoints/" + name,
        import.meta.url,
      ),
      "utf8",
    ),
  ) as Replay;
  expect(Object.values(replay.validation).every((value) => value === true)).toBe(
    true,
  );
  expect(replay.input.playerView.opponent).not.toHaveProperty("gripOrHq");
  return replay;
}

function restore(replay: Replay) {
  restoreAiRuntimeCheckpoint(
    replay.input,
    replay.input.ownDeckSnapshot!.deckSnapshotId,
    replay.runtime,
  );
}

function decide(replay: Replay) {
  const inputBefore = JSON.stringify(replay.input);
  const decision = chooseAiAction(replay.input);
  const action = replay.input.legalActions.find(
    (offered) => offered.actionId === decision.actionId,
  )!;
  expect(action.expiresAtStateVersion).toBe(
    replay.input.playerView.stateVersion,
  );
  expect(decision).toMatchObject({ fallbackUsed: false, timeoutUsed: false });
  expect(JSON.stringify(replay.input)).toBe(inputBefore);
  const trace = decision.decisionDebug!.planFirstDecision!;
  const parent = residentPlanPortfolioSnapshot(replay.input)!.instances.find(
    (instance) => instance.moduleId === "runner.contest_remote",
  )!;
  const signal = (
    parent.moduleState as {
      kind: "remote_contest";
      signal: RunnerRemoteContestSignal;
    }
  ).signal;
  return { action, trace, parent, signal };
}

afterEach(resetResidentPlanPortfolioMemory);

it("binds the public terminal remote deadline to the run purpose and reserve at entry", () => {
  const replay = fixture("cp-human-salazar-d154-run-entry.json");
  restore(replay);
  const { action, trace, signal } = decide(replay);

  expect(action.actionId).toBe("rs.r1");
  expect(trace.selectedPlan?.moduleId).toBe("runner.contest_remote");
  expect(trace.priority?.effectiveClass).toBe("P2");
  expect(signal.purpose).toBe("contest");
  expect(signal.runRiskContract?.reserveQuote).toMatchObject({
    purpose: "contest",
    riskTolerance: "terminal_remote_last_chance",
    creditGap: 0,
    handBufferGap: 0,
  });
  expect(signal.encounterCreditSpendLimit).toBeUndefined();
});

it("retains that contest through the observed program payment and funds the next ETR", () => {
  const entry = fixture("cp-human-salazar-d154-run-entry.json");
  restore(entry);
  const started = decide(entry);
  expect(started.action.actionId).toBe("rs.r1");

  const program = fixture("cp-human-salazar-d155-program-payment.json");
  const paid = decide(program);
  expect(paid.action.actionId).toBe("r5.0.0");
  expect(paid.trace.rootPlanInstanceId).toBe(started.parent.instanceId);

  const continuation = fixture("cp-human-salazar-d156-run-continuation.json");
  const continued = decide(continuation);
  expect(continued.action).toMatchObject({
    type: "continue_run",
    payload: {
      encounterContinue: true,
      encounterWillEndRun: false,
      payOrEndRunSubroutinePayment: 1,
    },
  });
  expect(continued.trace.selectedPlan?.moduleId).toBe(
    "runner.convert_run_window",
  );
  expect(continued.trace.rootPlanInstanceId).toBe(started.parent.instanceId);
  expect(continued.signal.purpose).toBe("contest");
  expect(continued.signal.runRiskContract?.reserveQuote.riskTolerance).toBe(
    "terminal_remote_last_chance",
  );
});

it("keeps the ordinary zero-budget information run and its payment stop", () => {
  const entry = fixture("cp-human-salazar-d51-information-entry.json");
  restore(entry);
  const started = decide(entry);
  expect(started.signal).toMatchObject({
    purpose: "information",
    encounterCreditSpendLimit: 0,
    runRiskContract: {
      reserveQuote: { purpose: "information", riskTolerance: "standard" },
    },
  });

  resetResidentPlanPortfolioMemory();
  const stop = fixture("cp-human-salazar-d55-information-stop.json");
  restore(stop);
  const stopped = decide(stop);
  expect(stopped.action).toMatchObject({
    type: "continue_run",
    payload: { encounterWillEndRun: true },
  });
  expect(stopped.trace.dispositions).toContainEqual(
    expect.objectContaining({
      actionId: "r5.0.0.1",
      disposition: "explicitly_nonproductive",
      evidenceCode:
        "runner_run_window_action_excluded:run_plan_encounter_payment_degrades_bound_reserve",
    }),
  );
});

