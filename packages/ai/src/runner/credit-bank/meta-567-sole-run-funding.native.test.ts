import {
  applyAction,
  hashState,
  replayEvents,
  validateGameState,
} from "@netgrid/engine";
import { removeFromAllZones } from "../../../../engine/src/game/state/zone-mutation";
import { currentRunnerMainBoardCompanion } from "../../evaluation/decision-checkpoints/search-preparation-quote.test-support";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";
import { evaluateRunnerRunTargets } from "../../runner-run-target-evaluation";
import { expectCurrentPlanBinding } from "../../test-fixtures/current-plan-binding.test-support";
import { readFileSync } from "node:fs";
import { afterEach, expect, it } from "vitest";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import {
  restoreAiRuntimeCheckpoint,
  type AiRuntimeCheckpointV1,
} from "../../evaluation/decision-checkpoints/runtime-checkpoint";
import {
  resetResidentPlanPortfolioMemory,
  residentPlanPortfolioSnapshot,
} from "../../plans/resident-plan-portfolio-memory";
import { buildPlanningStateIdentity } from "../../plans/turn-planning-contracts";
import type { AiDecisionInputWithDeckCapabilities } from "../../runtime/ai-decision-input";
function decide(name: string) {
  const fixture = JSON.parse(
    readFileSync(
      new URL(
        "../../../../../data/scenarios/ai-decision-checkpoints/" + name,
        import.meta.url,
      ),
      "utf8",
    ),
  ) as {
    input: AiDecisionInputWithDeckCapabilities;
    runtime: AiRuntimeCheckpointV1;
    validation: Record<string, boolean>;
  };
  expect(Object.values(fixture.validation)).toEqual(Array(9).fill(true));
  const { input, runtime } = fixture;
  input.planningStateIdentity = buildPlanningStateIdentity(input);
  restoreAiRuntimeCheckpoint(
    input,
    input.ownDeckSnapshot!.deckSnapshotId,
    runtime,
  );
  const before = JSON.stringify(input),
    result = chooseAiAction(input);
  expect(JSON.stringify(input)).toBe(before);
  expect(result).toMatchObject({ fallbackUsed: false, timeoutUsed: false });
  const action = input.legalActions.find((a) => a.actionId === result.actionId);
  expect(action).toBeDefined();
  return {
    input,
    result,
    action,
    portfolio: residentPlanPortfolioSnapshot(input)!,
  };
}
afterEach(resetResidentPlanPortfolioMemory);
it("cashes the mature bank when basic income cannot fund the known run, then takes that native run", () => {
  const captured = JSON.parse(
    readFileSync(
      new URL(
        "../../../../../data/scenarios/ai-decision-checkpoints/cp-meta567-broker-sole-run-funding.json",
        import.meta.url,
      ),
      "utf8",
    ),
  ).input as AiDecisionInputWithDeckCapabilities;
  const { state: model } = currentRunnerMainBoardCompanion(captured);
  const options = {
    difficulty: captured.difficulty,
    profileId: captured.profileId,
    ownDeckSnapshot: captured.ownDeckSnapshot!,
  };
  const quoted = evaluateRunnerRunTargets({
    input: buildAiDecisionInput(model, "runner", options),
  }).find(
    (r) =>
      r.targetServerId === "hq" &&
      r.runActionProjection.sourceKind === "basic_action",
  )!;
  expect(quoted.pathCost).toBeGreaterThan(2);
  const state = structuredClone(model);
  state.runner.credits = quoted.pathCost - 3;
  const input = buildAiDecisionInput(state, "runner", options);
  expect(input.playerView.own.clicks).toBe(2);
  expect(quoted.pathCost - input.playerView.own.credits).toBeGreaterThan(
    input.playerView.own.clicks - 1,
  );
  const bank = input.playerView.own.rig!.find((c) => c.definitionId === 366)!;
  const stored = bank.counters!.bit!;
  const result = chooseAiAction(input);
  expect(
    input.legalActions.find((a) => a.actionId === result.actionId),
  ).toMatchObject({
    type: "activated_card_ability",
    source: bank.instanceId,
    payload: { cardImplementationAbilityKey: "withdraw_credits" },
  });
  expectCurrentPlanBinding(input, result, {
    root: "runner.credit_bank",
    executor: "runner.credit_bank",
  });
  if (!result.actionId) throw Error("Current bank offer missing");
  const payout = applyAction(state, {
    matchId: state.matchId,
    side: "runner",
    actionId: result.actionId,
    clientKnownStateVersion: state.stateVersion,
    ...(result.selectedChoices
      ? { selectedChoices: result.selectedChoices }
      : {}),
  });
  if (!payout.ok) throw Error(JSON.stringify(payout.error));
  expect(payout.state.runner.credits).toBe(state.runner.credits + stored);
  expect(payout.state.runner.clicks).toBe(1);
  const after = buildAiDecisionInput(payout.state, "runner", options),
    run = chooseAiAction(after);
  const selectedRun = after.legalActions.find(
    (a) => a.actionId === run.actionId,
  )!;
  expect(selectedRun.type).toBe("start_run");
  // The component board is freshly quoted, rather than a replay of the
  // historical HQ information goal. Certify the actual admitted central.
  const funded = evaluateRunnerRunTargets({ input: after }).find(
    (t) => t.actionId === selectedRun.actionId,
  )!;
  const beforeFunding = evaluateRunnerRunTargets({ input }).find(
    (t) => t.actionId === selectedRun.actionId,
  )!;
  expect(funded.pathPassability).toBe("reachable");
  expect(funded.pathCost).toBeLessThanOrEqual(after.playerView.own.credits);
  expect(beforeFunding.pathCost - input.playerView.own.credits).toBeGreaterThan(
    input.playerView.own.clicks - 1,
  );
  expectCurrentPlanBinding(after, run, {
    root: "runner.pressure_central",
    executor: "runner.pressure_central",
  });
  if (!run.actionId) throw Error("Current funded run missing");
  const entered = applyAction(payout.state, {
    matchId: state.matchId,
    side: "runner",
    actionId: run.actionId,
    clientKnownStateVersion: payout.state.stateVersion,
  });
  if (!entered.ok) throw Error(JSON.stringify(entered.error));
  expect(entered.state.run?.attackedServerId).toBe(
    selectedRun.payload!.serverId,
  );
  expect(validateGameState(entered.state)).toEqual({ ok: true, errors: [] });
  const replay = replayEvents(
    state,
    entered.state.eventLog.slice(state.eventLog.length),
  );
  expect(replay.ok).toBe(true);
  expect(hashState(replay.state)).toBe(hashState(entered.state));
});

it("runs the already funded HQ path and keeps the mature Broker stored", () => {
  const { input, result, action, portfolio } = decide(
    "cp-meta567-broker-sole-run-funding.json",
  );
  expect(input.playerView.own).toMatchObject({ credits: 6, clicks: 2 });
  expect(action).toMatchObject({
    type: "start_run",
    source: "basic_action",
    payload: { serverId: "hq" },
  });
  expect(result.decisionDebug?.planFirstDecision?.selectedPlan?.moduleId).toBe(
    "runner.pressure_central",
  );
  const bank = input.playerView.own.rig!.find((c) => c.title === "Broker")!;
  expect(bank.counters?.bit).toBe(9);
  expect(
    portfolio.instances.find((p) => p.moduleId === "runner.credit_bank")
      ?.moduleState,
  ).toMatchObject({ signal: { phase: "hold", currentStoredCredits: 9 } });
});

it("keeps the bank stored when the last action must preserve the scoring-remote reserve", () => {
  const { result, action, portfolio } = decide(
    "cp-meta567-broker-last-action-run.json",
  );
  expect(action?.type).toBe("gain_credit");
  expect(result.decisionDebug?.planFirstDecision?.selectedPlan?.moduleId).toBe(
    "runner.economy",
  );
  const hq = portfolio.instances.find(
    (p) =>
      p.moduleId === "runner.pressure_central" &&
      (p.moduleState as { signal?: { serverId?: string } }).signal?.serverId ===
        "hq",
  )!;
  expect(hq.viability).toBe("blocked");
  expect(
    (
      hq.moduleState as {
        signal: { runActionExclusions: Record<string, string[]> };
      }
    ).signal.runActionExclusions["rs.hq"],
  ).toContain("runner_central_information_waits_for_scoring_remote_reserve:hq");
  expect(
    portfolio.instances.find((p) => p.moduleId === "runner.credit_bank")!
      .moduleState,
  ).toMatchObject({ signal: { phase: "hold", currentStoredCredits: 9 } });
});

it("uses the last action for a currently admitted free central run and keeps the bank stored", () => {
  const cp = JSON.parse(
    readFileSync(
      new URL(
        "../../../../../data/scenarios/ai-decision-checkpoints/cp-meta567-broker-last-action-run.json",
        import.meta.url,
      ),
      "utf8",
    ),
  );
  const { state } = currentRunnerMainBoardCompanion(cp.input);
  // Controlled current-board counterfactual. Keep physical inventory and
  // Engine actions; remove remote scoring consumers and the known paid
  // central paths so the current information run is genuinely admissible.
  for (const server of state.corp.servers) {
    const removed = server.kind === "remote" ? server.root.slice() : server.ice.slice();
    for (const id of removed) {
      removeFromAllZones(state, id);
      state.corp.archives.push(id);
      Object.assign(state.cardInstances[id]!, {
        zone: { side: "corp", zone: "archives" },
        faceup: true,
        rezzed: false,
      });
    }
  }
  expect(validateGameState(state).ok).toBe(true);
  const input = buildAiDecisionInput(state, "runner", {
    ownDeckSnapshot: cp.input.ownDeckSnapshot,
  });
  const result = chooseAiAction(input);
  const action = input.legalActions.find(
    (a) => a.actionId === result.actionId,
  )!;
  expect(action.type).toBe("start_run");
  expect(input.playerView.own.clicks).toBe(1);
  expectCurrentPlanBinding(input, result, {
    root: "runner.pressure_central",
    executor: "runner.pressure_central",
  });
  const beforeBank = input.playerView.own.rig!.find(
    (c) => c.definitionId === 366,
  )!;
  const applied = applyAction(state, {
    matchId: state.matchId,
    side: "runner",
    actionId: action.actionId,
    clientKnownStateVersion: state.stateVersion,
  });
  expect(applied.ok).toBe(true);
  if (!applied.ok) throw Error(applied.error.message);
  expect(
    applied.state.cardInstances[beforeBank.instanceId]!.counters?.bit,
  ).toBe(beforeBank.counters!.bit);
  expect(applied.state.runner.clicks).toBe(0);
});
