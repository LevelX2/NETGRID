import { expectCurrentPlanBinding } from "../../test-fixtures/current-plan-binding.test-support";
import { applyNativeDecision } from "./native-checkpoint-position.test-support";
import { describe, expect, it } from "vitest";
import { hashGameState } from "@netgrid/engine";
import { removeFromAllZones } from "../../../../engine/src/game/state/zone-mutation";

import knownDamageAmbushJson from "../../../../../data/scenarios/ai-decision-checkpoints/cp-f5d27033-01-known-damage-ambush-jack-out.json";
import marginalMemoryInstallJson from "../../../../../data/scenarios/ai-decision-checkpoints/cp-f5d27033-02-marginal-memory-install-yield.json";
import confirmedDamageReserveJson from "../../../../../data/scenarios/ai-decision-checkpoints/cp-f5d27033-03-confirmed-damage-reaction-reserve.json";
import safeRemoteContinueJson from "../../../../../data/scenarios/ai-decision-checkpoints/cp-f5d27033-04-safe-remote-continue-control.json";
import usefulBreakerInstallJson from "../../../../../data/scenarios/ai-decision-checkpoints/cp-f5d27033-05-useful-breaker-install-control.json";
import visiblePayoffRunJson from "../../../../../data/scenarios/ai-decision-checkpoints/cp-f5d27033-06-visible-payoff-run-control.json";
import { bindHistoricalRunEventCadence } from "./checkpoint-cadence-fixture.test-support";
import type { AiDecisionCheckpointV1 } from "./checkpoint-types";
import { runAiDecisionCheckpoint } from "./checkpoint-runner";
import { evaluateRunnerRunTargets } from "../../runner-run-target-evaluation";

describe("match F5D27033 runner flatline-risk checkpoints", () => {
  it.each([
    [
      "jacks out before the sole known advanced damage ambush",
      knownDamageAmbushJson,
    ],
    [
      "keeps reaction reserve under confirmed damage and a locked hand buffer",
      confirmedDamageReserveJson,
    ],
    ["continues an unambiguous safe remote run", safeRemoteContinueJson],
  ])("%s", (_label, json) => {
    expectCheckpointToPass(fixture(json));
  });

  it.each([
    [
      "funds the reaction reserve before installing marginal memory",
      marginalMemoryInstallJson,
    ],
    [
      "keeps the useful breaker resident while funding the reaction reserve",
      usefulBreakerInstallJson,
    ],
    [
      "funds the final reserve credit before the paid-off R&D run",
      visiblePayoffRunJson,
    ],
  ])("%s", (_label, json) => {
    const checkpoint = fixture(json);
    const result = expectCheckpointToPass(checkpoint);
    const { root, action } = expectCurrentPlanBinding(
      result.input,
      result.decision!,
      {
        root: "runner.defense_and_recovery",
        target: { kind: "player", id: "runner" },
      },
    );
    expect(root.moduleState).toMatchObject({
      phase: "build_reaction_reserve",
      signals: { handSize: 3, minimumHandBuffer: 3, drawAllowed: false },
    });
    expect(action).toMatchObject({
      source: "basic_action",
      costs: [{ clicks: 1 }],
      payload: { gainCreditsAmount: 1 },
    });
    const state = checkpoint.engine.testOnlyGameState;
    state.eventLog = structuredClone(checkpoint.engine.eventPrefix);
    expect(state.runner.credits).toBe(9);
    const after = applyNativeDecision(state, "runner", result.decision!);
    expect(after.runner.credits).toBe(10);
    expect(after.runner.clicks).toBe(state.runner.clicks - 1);
    expect(after.runner.grip).toEqual(state.runner.grip);
    expect(after.runner.rig).toEqual(state.runner.rig);
  });

  it("does not expose the later hidden flatline combo to the reserve decision", () => {
    const checkpoint = fixture(confirmedDamageReserveJson);
    const publicPrefix = JSON.stringify(
      checkpoint.engine.eventPrefix.map((e) => e.publicPayload),
    );
    expect(publicPrefix).not.toMatch(/"\w*definitionId":(?:496|519)\b/i);
    expect(publicPrefix).not.toContain("Chance Observation");
    expect(publicPrefix).not.toContain("Urban Renewal");
  });

  it("still contests the known agenda once its ambush-free route is certified", () => {
    const checkpoint = fixture(marginalMemoryInstallJson);
    const state = checkpoint.engine.testOnlyGameState;
    const remote = state.corp.servers.find((server) => server.id === "r1")!;
    for (const id of remote.ice.slice()) {
      removeFromAllZones(state, id);
      state.corp.archives.push(id);
      Object.assign(state.cardInstances[id]!, {
        zone: { side: "corp", zone: "archives" },
        faceup: true,
        rezzed: false,
      });
    }
    state.cardInstances[remote.root[0]!]!.faceup = true;
    checkpoint.source.kind = "synthetic_companion";
    checkpoint.engine.stateHash = hashGameState(state);
    checkpoint.expectation = {
      ...checkpoint.expectation,
      acceptableActions: [{ type: "start_run", targetServerId: remote.id }],
      planExecution: {
        acceptablePlanKinds: ["runner.contest_remote"],
        acceptableCapabilities: ["contest_remote"],
        requiredAssessmentEvidence: ["visible_known_agenda_remote"],
      },
    };
    expectRun(checkpoint, remote.id, "runner.contest_remote");
  });

  it("uses the reachable paid-off R&D run once the reaction reserve is funded", () => {
    const checkpoint = fixture(visiblePayoffRunJson);
    checkpoint.engine.testOnlyGameState.runner.credits = 10;
    checkpoint.source.kind = "synthetic_companion";
    checkpoint.engine.stateHash = hashGameState(
      checkpoint.engine.testOnlyGameState,
    );
    checkpoint.expectation = {
      acceptableActions: [{ type: "start_run", targetServerId: "rd" }],
      planExecution: {
        acceptablePlanKinds: ["runner.pressure_central"],
        acceptableCapabilities: ["pressure_rd_access"],
      },
    };
    const result = expectRun(checkpoint, "rd", "runner.pressure_central");
    expect(
      evaluateRunnerRunTargets({ input: result.input }).find(
        (target) => target.actionId === result.selectedAction!.actionId,
      ),
    ).toMatchObject({
      targetServerId: "rd",
      pathPassability: "reachable",
      recommendation: "run_now",
    });
  });
});

function expectRun(
  checkpoint: AiDecisionCheckpointV1,
  serverId: string,
  owner: string,
) {
  const result = runAiDecisionCheckpoint(checkpoint);
  expect(result.ok, result.message).toBe(true);
  const { action } = expectCurrentPlanBinding(result.input, result.decision!, {
    root: owner,
    target: { kind: "server", id: serverId },
  });
  expect(action).toMatchObject({
    source: "basic_action",
    costs: [{ clicks: 1 }],
    payload: { serverId },
  });
  const state = checkpoint.engine.testOnlyGameState;
  state.eventLog = structuredClone(checkpoint.engine.eventPrefix);
  const after = applyNativeDecision(state, "runner", result.decision!);
  expect(after.run?.attackedServerId).toBe(serverId);
  expect(after.runner.clicks).toBe(state.runner.clicks - 1);
  return result;
}

function fixture(value: unknown): AiDecisionCheckpointV1 {
  return bindHistoricalRunEventCadence(
    structuredClone(value) as AiDecisionCheckpointV1,
    [
      "cp-f5d27033-05-useful-breaker-install-control",
      "cp-f5d27033-06-visible-payoff-run-control",
    ],
  );
}

function expectCheckpointToPass(checkpoint: AiDecisionCheckpointV1) {
  const result = runAiDecisionCheckpoint(checkpoint);
  expect(result.ok, `${result.code}: ${result.message}`).toBe(true);
  return result;
}
