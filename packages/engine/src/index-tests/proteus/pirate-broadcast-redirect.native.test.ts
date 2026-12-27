import { describe, expect, it } from "vitest";
import type { GameState } from "@netgrid/shared";
import { getLegalActions, hashState, replayEvents } from "../../index";
import {
  addRezzedCorpIceForTest,
  addRezzedCorpRootForTest,
  passRootRezWindowBeforeAccessIfOpen,
} from "../../test-fixtures/index-test-helpers";
import {
  apply,
  onrV1Game,
  toRunnerTurn,
} from "../../test-fixtures/mechanic-smoke-fixtures";

const PIRATE = 174;
const TRAPDOOR = 18;
const SCAFFOLDING = 95;

function finishRun(state: GameState, expectActualSuccess?: boolean): GameState {
  let actualSuccess = false;
  for (let steps = 0; state.run && steps < 8; steps++) {
    state = passRootRezWindowBeforeAccessIfOpen(state);
    if (!state.run) break;
    actualSuccess ||= state.run.successful;
    state = apply(
      state,
      state.activeSide,
      (a) =>
        a.type === "continue_run" ||
        a.type === "access_card" ||
        a.type === "decline_trash",
    );
  }
  expect(state.run).toBeUndefined();
  if (expectActualSuccess !== undefined)
    expect(actualSuccess).toBe(expectActualSuccess);
  return state;
}

describe("Pirate Broadcast attempt identity on a genuine Trapdoor redirect", () => {
  it.each([false, true])(
    "consumes the originally attempted fort without consuming the queued target (target end-the-run ICE: %s)",
    (endTheRun) => {
      let state = toRunnerTurn(onrV1Game("pirate-redirect-" + endTheRun));
      for (const zone of ["hq", "rd", "archives"] as const) {
        for (const id of state.corp[zone]) delete state.cardInstances[id];
        state.corp[zone] = [];
      }
      const pirate = "pirate_broadcast_redirect";
      state.runner.grip.push(pirate);
      state.cardInstances[pirate] = {
        instanceId: pirate,
        definitionId: PIRATE,
        owner: "runner",
        controller: "runner",
        zone: { side: "runner", zone: "grip" },
        faceup: false,
        rezzed: false,
        advancementCounters: 0,
        strengthModifier: 0,
      };
      state.runner.credits = 30;
      state.corp.credits = 0;
      addRezzedCorpIceForTest(state, TRAPDOOR, "rd", "deflector");
      if (endTheRun) addRezzedCorpIceForTest(state, SCAFFOLDING, "r1", "end");
      else addRezzedCorpRootForTest(state, 28, "r1", "target-root");
      const before = structuredClone(state);

      state = apply(
        state,
        "runner",
        (a) => a.type === "play_event" && a.payload?.cardId === pirate,
      );
      expect(state.runnerTurnFlags?.pendingSequences?.[0]).toMatchObject({
        pendingServerIds: ["rd", "archives", "r1"],
        successfulServerIds: ["hq"],
        anyUnsuccessful: false,
      });
      const clicks = state.runner.clicks;

      state = apply(
        state,
        "runner",
        (a) => a.type === "start_run" && a.payload?.serverId === "rd",
      );
      expect(state.run?.activeSequenceRedirectedFromServerId).toBeUndefined();
      state = apply(state, "runner", (a) => a.type === "continue_run");
      expect(state.run).toMatchObject({
        attackedServerId: "r1",
        activeSequenceRedirectedFromServerId: "rd",
      });
      state = finishRun(state, !endTheRun);
      expect(state.runner.clicks).toBe(clicks);
      expect(state.eventLog.at(-1)!.publicPayload.fortSequenceResult).toMatchObject({
        sourceDefinitionId: PIRATE, attemptedServerId: "rd", attackedServerId: "r1",
        runSuccessful: !endTheRun, stage: "pending", anyUnsuccessful: true,
        nextServerId: "archives", remaining: 2,
      });
      expect(state.runnerTurnFlags?.pendingSequences?.[0]).toMatchObject({
        pendingServerIds: ["archives", "r1"],
        successfulServerIds: ["hq"],
        anyUnsuccessful: true,
      });

      for (const target of ["archives", "r1"]) {
        const offer = getLegalActions(state, "runner");
        expect(offer).toHaveLength(1);
        expect(offer[0]).toMatchObject({
          type: "start_run",
          payload: { serverId: target, multiServerSuccessSequenceRun: true },
        });
        state = finishRun(
          apply(state, "runner", (a) => a.actionId === offer[0]?.actionId),
        );
      }
      expect(state.runner.scoreArea).not.toContain(pirate);
      expect(state.runner.clicks).toBe(clicks);
      expect(state.runnerTurnFlags?.pendingSequences).toBeUndefined();
      expect(state.runnerTurnFlags?.forgoNextActionsPending).toBe(1);
      expect(state.eventLog.at(-1)!.publicPayload.fortSequenceResult).toMatchObject({
        stage: "failed", attemptedServerId: "r1", actionDebtAdded: 1,
      });
      const replay = replayEvents(
        before,
        state.eventLog.slice(before.eventLog.length),
      );
      expect(replay.ok).toBe(true);
      expect(hashState(replay.state)).toBe(hashState(state));
    },
  );
});
