import { afterEach, expect, it } from "vitest";
import {
  getLegalActions,
  hashState,
  replayEvents,
  validateGameState,
} from "@netgrid/engine";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";
import { failedMultiServerSequenceWindow } from "./multi-server-sequence-failure";
import {
  onrV1Game,
  toRunnerTurn,
} from "../../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import {
  apply,
  nativeInput,
} from "../../../../../tests/maintenance-window/final-support/fixture";

afterEach(resetResidentPlanPortfolioMemory);

function pendingSequence(target: "r99" | "rd") {
  const state = toRunnerTurn(onrV1Game(`sequence-debt-${target}`));
  const sourceCardId = "fixture_pirate_broadcast";
  state.runner.heap.push(sourceCardId);
  state.cardInstances[sourceCardId] = {
    instanceId: sourceCardId,
    definitionId: 174,
    owner: "runner",
    controller: "runner",
    zone: { side: "runner", zone: "heap" },
    faceup: true,
    rezzed: false,
    advancementCounters: 0,
    strengthModifier: 0,
  };
  state.runnerTurnFlags ??= {
    stoleAgendaThisTurn: false,
    stoleAgendaLastTurn: false,
  };
  state.runnerTurnFlags.pendingSequences = [
    {
      kind: "multi_server_success_sequence",
      sequence: "run_each_data_fort",
      sourceCardId,
      sourceDefinitionId: 174,
      sourceTitle: "Pirate Broadcast",
      pendingServerIds: [target],
      successfulServerIds: ["hq"],
      anyUnsuccessful: false,
      onAllSuccessful: "gain_runner_event_agenda_point",
      onAnyUnsuccessful: "forgo_next_action",
      advanceAfterEachRun: true,
      resolveAfterAllRuns: true,
    },
  ];
  return state;
}

it("resolves the sole native sequence-failure action and preserves the exact future debt", () => {
  const before = pendingSequence("r99");
  expect(validateGameState(before)).toEqual({ ok: true, errors: [] });
  const input = nativeInput(before, "runner");
  expect(input.legalActions).toHaveLength(1);
  const action = input.legalActions[0]!;
  expect(action).toMatchObject({
    type: "trigger_ability",
    source: "game_rule",
    costs: [],
    payload: {
      runnerAbility: "multi_server_success_sequence_failed",
      actionDebtAdded: 1,
    },
  });

  expect(
    failedMultiServerSequenceWindow({
      ...input,
      legalActions: [
        { ...action, expiresAtStateVersion: before.stateVersion - 1 },
      ],
    }),
  ).toBeUndefined();
  expect(
    failedMultiServerSequenceWindow({
      ...input,
      legalActions: [action, { ...action, actionId: "different" }],
    }),
  ).toBeUndefined();
  expect(
    failedMultiServerSequenceWindow({
      ...input,
      legalActions: [
        { ...action, payload: { ...action.payload, actionDebtAdded: 0 } },
      ],
    }),
  ).toBeUndefined();

  const decision = chooseAiAction(input);
  expect(decision).toMatchObject({
    actionId: action.actionId,
    fallbackUsed: false,
    timeoutUsed: false,
    reasonCode: "plan_first.engine_window",
  });
  const result = apply(before, action, decision.selectedChoices);
  expect(result.runnerTurnFlags?.pendingSequences).toBeUndefined();
  expect(result.runnerTurnFlags?.forgoNextActionsPending).toBe(1);
  expect(result.runner.clicks).toBe(before.runner.clicks);
  expect(result.runner.credits).toBe(before.runner.credits);
  expect(result.eventLog.at(-1)?.publicPayload).toMatchObject({
    abilityId: "multi_server_success_sequence_failed",
    amounts: { actionDebtAdded: 1 },
  });
  expect(
    replayEvents(before, result.eventLog.slice(before.eventLog.length)),
  ).toMatchObject({ ok: true, actualFinalStateHash: hashState(result) });
});

it("does not consume or bypass a sequence with a legal pending run", () => {
  const state = pendingSequence("rd");
  expect(getLegalActions(state, "runner")[0]).toMatchObject({
    type: "start_run",
    payload: { serverId: "rd", multiServerSuccessSequenceRun: true },
  });
  const input = nativeInput(state, "runner");
  expect(input.legalActions).toHaveLength(1);
  expect(input.legalActions[0]).toMatchObject({
    type: "start_run",
    payload: { serverId: "rd" },
  });
  expect(failedMultiServerSequenceWindow(input)).toBeUndefined();
});
