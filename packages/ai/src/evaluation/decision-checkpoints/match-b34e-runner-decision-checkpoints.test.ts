import { publicInstallationOf } from "../../../../engine/src/game/state/public-installation";
import { applyAction, getLegalActions, hashGameState } from "@netgrid/engine";
import { describe, expect, it } from "vitest";

import librarySearchRoleJson from "../../../../../data/scenarios/ai-decision-checkpoints/cp-b34e-01-library-search-semantic-role-d69.json";
import tutorRoleJson from "../../../../../data/scenarios/ai-decision-checkpoints/cp-b34e-02-tutor-source-semantic-role-d106.json";
import closeoutDrawD91Json from "../../../../../data/scenarios/ai-decision-checkpoints/cp-b34e-03-closeout-over-overflow-draw-d91.json";
import closeoutElenaD92Json from "../../../../../data/scenarios/ai-decision-checkpoints/cp-b34e-04-closeout-over-elena-install-d92.json";
import closeoutBlackBoxD94Json from "../../../../../data/scenarios/ai-decision-checkpoints/cp-b34e-05-closeout-over-black-box-install-d94.json";
import productiveD97Json from "../../../../../data/scenarios/ai-decision-checkpoints/cp-b34e-06-productive-action-over-overflow-draw-d97.json";
import closeoutDrawD101Json from "../../../../../data/scenarios/ai-decision-checkpoints/cp-b34e-07-closeout-over-setup-draw-d101.json";
import closeoutNetworkingD102Json from "../../../../../data/scenarios/ai-decision-checkpoints/cp-b34e-08-closeout-over-networking-d102.json";
import remoteAnswerDrawD104Json from "../../../../../data/scenarios/ai-decision-checkpoints/cp-b34e-09-urgent-remote-answer-draw-control-d104.json";
import viral15SpendD54Json from "../../../../../data/scenarios/ai-decision-checkpoints/cp-b34e-10-viral15-minimal-encounter-spend-d54.json";
import jackOutFireWallD92Json from "../../../../../data/scenarios/ai-decision-checkpoints/cp-9fef-14-jack-out-fire-wall-control-d92.json";
import { bindHistoricalRunEventCadence } from "./checkpoint-cadence-fixture.test-support";
import { RealEngineFixtureBuilder } from "../real-engine-fixture-builder";
import type { AiDecisionCheckpointV1 } from "./checkpoint-types";
import { runAiDecisionCheckpoint } from "./checkpoint-runner";

describe("match B34E runner decision checkpoints", () => {
  it.each([
    [
      "searches for the missing Sentry answer before an unbreakable Library Search run",
      librarySearchRoleJson,
    ],
    [
      "does not classify a Corp Tutor continuation as setup search",
      tutorRoleJson,
    ],
    [
      "chooses the open HQ closeout over overflow draw at D91",
      closeoutDrawD91Json,
    ],
    ["chooses the open HQ closeout over Elena at D92", closeoutElenaD92Json],
    [
      "chooses the open HQ closeout over Little Black Box at D94",
      closeoutBlackBoxD94Json,
    ],
    [
      "does not draw an ordinary overflow card when all breaker roles are already installed at D97",
      productiveD97Json,
    ],
    [
      "chooses immediate closeout pressure over setup draw at D101",
      closeoutDrawD101Json,
    ],
    [
      "chooses immediate closeout pressure over Networking at D102",
      closeoutNetworkingD102Json,
    ],
  ])("%s", (_label, json) => {
    const current = fixture(json);
    if (json === productiveD97Json) {
      const state = current.engine.testOnlyGameState;
      for (const definition of [32, 34, 35])
        RealEngineFixtureBuilder.forState(state).withRunnerProgramInstalled(
          definition,
        );
      current.engine.stateHash = hashGameState(state);
      current.expectation = { forbiddenActions: [{ type: "draw_card" }] };
      current.source.kind = "synthetic_companion";
    }
    const result = expectCheckpointToPass(current);
    if (json === closeoutNetworkingD102Json) {
      const networking = result.input.playerView.own.gripOrHq.find(
        (c) => c.definitionId === 45,
      )!;
      expect(result.input.legalActions).toContainEqual(
        expect.objectContaining({
          type: "play_event",
          source: networking.instanceId,
          costs: [{ clicks: 2, credits: 3 }],
          payload: expect.objectContaining({ gainCreditsAmount: 9 }),
        }),
      );
    }
  });

  it("draws for a missing Sentry answer on the known R&D path at D97", () => {
    const checkpoint = fixture(productiveD97Json);
    const result = expectCheckpointToPass(checkpoint);
    expect(result.selectedAction).toMatchObject({
      source: "basic_action",
      costs: [{ clicks: 1 }],
    });
    expect(result.input.playerView.own.clicks).toBe(1);
    expect(
      result.input.playerView.servers
        .find((s) => s.id === "rd")
        ?.ice.filter((c) => c.rezzed).length,
    ).toBeGreaterThan(0);
  });

  it("keeps answer draw available before an urgent remote contest", () => {
    expectCheckpointToPass(fixture(remoteAnswerDrawD104Json));
  });

  it("accepts the Fire Wall end of run without spending on an insufficient pump", () => {
    const checkpoint = fixture(jackOutFireWallD92Json);
    const { selectedAction, input } = expectCheckpointToPass(checkpoint);
    const state = checkpoint.engine.testOnlyGameState,
      ice = state.run!.encounteredIceId!;
    expect(state.cardInstances[ice]!.definitionId).toBe(457);
    const iceRef = publicInstallationOf(state, ice);
    expect(input.playerView.run?.encounteredIce?.instanceId).toBe(iceRef);
    expect(input.legalActions).toContainEqual(
      expect.objectContaining({
        type: "pump_breaker",
        payload: expect.objectContaining({ iceId: iceRef }),
        costs: [{ credits: 2 }],
      }),
    );
    expect(selectedAction).toMatchObject({
      type: "continue_run",
      payload: { encounterWillEndRun: true },
      costs: [],
    });
    const after = resolveEncounter(checkpoint, selectedAction!.actionId);
    expect(after.run).toBeUndefined();
    expect(after.runner.credits).toBe(state.runner.credits);
  });
  it("spends one credit to unlock both Viral-15 breaks", () => {
    expectViralMitigation(fixture(viral15SpendD54Json));
  });

  it("applies required encounter mitigation against Viral-15", () => {
    const valuableProgram = mutateFixture(viral15SpendD54Json, (checkpoint) => {
      const state = checkpoint.engine.testOnlyGameState;
      const friend = state.runner.grip.find(
        (id) => state.cardInstances[id]!.definitionId === 34,
      );
      if (!friend) throw Error("Missing Psychic Friend in grip");
      state.runner.grip = state.runner.grip.filter(
        (instanceId) => instanceId !== friend,
      );
      state.runner.rig.programs.push(friend);
      state.runner.memoryUsed += 1;
      state.cardInstances[friend] = {
        ...state.cardInstances[friend]!,
        zone: { side: "runner", zone: "rig" },
      };
      checkpoint.source.kind = "synthetic_companion";
      checkpoint.source.findingId = "B34E-C02-VIRAL15-VALUABLE-PROGRAM";
      checkpoint.expectation = {
        acceptableActions: [{ type: "pump_breaker", sourceDefinitionId: 35 }],
        planExecution: {
          acceptablePlanKinds: ["runner.convert_run_window"],
          acceptableCapabilities: ["convert_active_run_window"],
          requiredAssessmentEvidence: [
            "runner_visible_encounter_requires_mitigation:488",
          ],
        },
      };
    });

    expectViralMitigation(valuableProgram);
  });
});

function resolveEncounter(
  checkpoint: AiDecisionCheckpointV1,
  actionId: string,
) {
  const state = checkpoint.engine.testOnlyGameState;
  const result = applyAction(state, {
    matchId: state.matchId,
    side: "runner",
    actionId,
    clientKnownStateVersion: state.stateVersion,
  });
  if (!result.ok) throw Error(result.error.message);
  return result.state;
}
function expectViralMitigation(checkpoint: AiDecisionCheckpointV1) {
  const { input, selectedAction } = expectCheckpointToPass(checkpoint);
  const state = checkpoint.engine.testOnlyGameState;
  const ice = state.run!.encounteredIceId!;
  expect(state.cardInstances[ice]!.definitionId).toBe(488);
  const iceRef = publicInstallationOf(state, ice);
  expect(input.playerView.run?.encounteredIce?.instanceId).toBe(iceRef);
  expect(input.legalActions.some((a) => a.type === "break_subroutine")).toBe(
    false,
  );
  const breaker = selectedAction!.source;
  expect(selectedAction).toMatchObject({
    type: "pump_breaker",
    costs: [{ credits: 1 }],
    payload: {
      breakerId: breaker,
      iceId: iceRef,
      pumpStrengthAmount: 1,
    },
  });
  const after = resolveEncounter(checkpoint, selectedAction!.actionId);
  expect(after.runner.credits).toBe(state.runner.credits - 1);
  expect(after.run).toMatchObject({
    phase: "encounter_ice",
    encounteredIceId: ice,
    brokenSubroutineIndexes: [],
  });
  const breaks = getLegalActions(after, "runner").filter(
    (a) =>
      a.type === "break_subroutine" &&
      a.source === breaker &&
      a.payload?.iceId === ice,
  );
  expect(breaks.map((a) => a.payload?.subroutineIndex).sort()).toEqual([0, 1]);
  for (const action of breaks) expect(action.costs).toEqual([{ credits: 1 }]);
}
function fixture(value: unknown): AiDecisionCheckpointV1 {
  return bindHistoricalRunEventCadence(
    structuredClone(value) as AiDecisionCheckpointV1,
    [
      "cp-b34e-01-library-search-semantic-role-d69",
      "cp-b34e-03-closeout-over-overflow-draw-d91",
      "cp-b34e-04-closeout-over-elena-install-d92",
      "cp-b34e-05-closeout-over-black-box-install-d94",
      "cp-b34e-07-closeout-over-setup-draw-d101",
      "cp-b34e-08-closeout-over-networking-d102",
      "cp-b34e-09-urgent-remote-answer-draw-control-d104",
    ],
  );
}

function mutateFixture(
  value: unknown,
  mutation: (fixture: AiDecisionCheckpointV1) => void,
): AiDecisionCheckpointV1 {
  const result = fixture(value);
  mutation(result);
  result.engine.stateHash = hashGameState(result.engine.testOnlyGameState);
  return result;
}

function expectCheckpointToPass(checkpoint: AiDecisionCheckpointV1) {
  const result = runAiDecisionCheckpoint(checkpoint);
  expect(result.ok, `${result.code}: ${result.message}`).toBe(true);
  return result;
}
