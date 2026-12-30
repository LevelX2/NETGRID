import { expect, it } from "vitest";
import { restrictedHostedCreditSourceIds } from "./run-duration-payment";
import { getLegalActions, hashState, replayEvents } from "../../index";
import {
  apply,
  onrV1Game,
  toRunnerTurn,
} from "../../test-fixtures/mechanic-smoke-fixtures";
import {
  addInstalledRunnerProgramForTest,
  addRezzedCorpIceForTest,
  enterEncounterFromMovementWindow,
  passCorpApproachRezWindowIfOpen,
} from "../../test-fixtures/index-test-helpers";

it.each([
  { initial: { bit: 2 }, remaining: { bit: 1 } },
  { initial: { bit: 1, power: 1 }, remaining: { power: 1 } },
])(
  "spends one hosted bit from $initial in a legal non-noisy break and replays the payment",
  ({ initial, remaining }) => {
    let state = toRunnerTurn(onrV1Game("native-run-counter-payment"));
    const breaker = addInstalledRunnerProgramForTest(state, 227, "codeslinger");
    const source = addInstalledRunnerProgramForTest(state, 283, "vewy");
    state.runner.memoryUsed += 2;
    state.cardInstances[source]!.counters = { ...initial };
    state.runner.credits = 0;
    state.corp.credits = 0;
    addRezzedCorpIceForTest(state, 435, "r1", "banpei");
    state = apply(
      state,
      "runner",
      (action) =>
        action.type === "start_run" && action.payload?.serverId === "r1",
    );
    state = passCorpApproachRezWindowIfOpen(state);
    state = enterEncounterFromMovementWindow(state);
    expect(state.run?.attackedServerId).toBe("r1");
    expect(state.run?.phase).toBe("encounter_ice");
    expect(state.run?.badPublicityCredits ?? 0).toBe(0);
    expect(state.run?.runnerRunTemporaryCredits?.remaining ?? 0).toBe(0);

    expect(
      restrictedHostedCreditSourceIds(
        state,
        "using_icebreaker_during_run_non_noisy",
        { breakerId: breaker },
      ),
    ).toEqual([source]);
    const beforeHash = hashState(state);
    const selected = getLegalActions(state, "runner").find(
      (action) =>
        action.type === "break_subroutine" &&
        String(action.payload?.breakerId) === breaker &&
        action.payload?.subroutineIndex === 0,
    );
    expect(selected).toBeDefined();
    const offset = state.eventLog.length;
    const settled = apply(
      state,
      "runner",
      (action) => action.actionId === selected!.actionId,
    );
    expect(settled.run?.brokenSubroutineIndexes).toContain(0);
    expect(settled.cardInstances[source]?.counters).toEqual(remaining);
    expect(hashState(settled)).not.toBe(beforeHash);
    expect(settled.runner.credits).toBe(0);
    const events = settled.eventLog.slice(offset);
    expect(
      events.some(
        (event) =>
          event.publicPayload.breakerCreditsPaid === 1 &&
          event.publicPayload.breakerCreditSourceDefinitionIds === "283" &&
          event.publicPayload.breakerCreditSourceAmounts === "1" &&
          event.publicPayload.breakerPoolCreditsPaid === 0,
      ),
    ).toBe(true);
    const replay = replayEvents(state, events);
    expect(replay.ok && replay.actualFinalStateHash).toBe(hashState(settled));
  },
);
