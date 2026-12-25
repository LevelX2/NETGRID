import { once } from "node:events";
import { MessageChannel, Worker } from "node:worker_threads";
import {
  getPlayerView,
  quoteCorpPunishRoute,
  quoteRandomizedIceInstallSelection,
  quoteRandomizedTraceBidSelection,
  quoteRandomizedTurnPlanSelection,
  validateGameState,
} from "@netgrid/engine";
import {
  hiddenTwin,
  playerOutput,
} from "@netgrid/engine/test-fixtures/hidden-information-twin";
import {
  ENGINE_RANDOMIZED_TURN_PLAN_SELECTION_SCHEMA_VERSION,
  type EngineRandomizedTurnPlanSelectionRequest,
  type GameState,
} from "@netgrid/shared";
import { expect, it } from "vitest";
import { simulationEngineRuntimeOptions } from "../../../packages/ai/src/simulation/engine-selection";
import {
  apply,
  installRunnerProgramForTest,
  putCorpIceOnServer,
  putCorpRootInRemote,
  toRunnerTurn,
  v199CardReleaseGame,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { answerWorkerQuote } from "./ai-decision-worker-pool";

// A scripted requester can ask about an encounter even though the current
// Runner strategy only asks about central runs during its main phase.
async function workerQuote(
  state: GameState,
  request: EngineRandomizedTurnPlanSelectionRequest,
) {
  const { port1, port2 } = new MessageChannel();
  const signal = new Int32Array(
    new SharedArrayBuffer(Int32Array.BYTES_PER_ELEMENT),
  );
  port1.once("message", (message) =>
    answerWorkerQuote(
      port1,
      signal,
      {
        quoteCorpPunishRoute: (q) => quoteCorpPunishRoute(state, q),
        quoteRandomizedIceInstallSelection: (q) =>
          quoteRandomizedIceInstallSelection(state, q),
        quoteRandomizedTraceBidSelection: (q) =>
          quoteRandomizedTraceBidSelection(state, q),
        quoteRandomizedTurnPlanSelection: (q) =>
          quoteRandomizedTurnPlanSelection(state, q),
      },
      message,
    ),
  );
  const worker = new Worker(
    `
    const { parentPort, receiveMessageOnPort, workerData } = require("node:worker_threads");
    const { port, signal, request } = workerData;
    port.postMessage({kind: "quote", name: "quoteRandomizedTurnPlanSelection", input: request});
    if (Atomics.wait(signal, 0, 0, 10000) === "timed-out") throw Error("quote timeout");
    parentPort.postMessage(receiveMessageOnPort(port).message);
    port.close();
  `,
    {
      eval: true,
      workerData: { port: port2, signal, request },
      transferList: [port2],
    },
  );
  try {
    const [reply] = await once(worker, "message");
    expect(reply.kind).toBe("quote-result");
    return reply.value;
  } finally {
    port1.close();
    await worker.terminate();
  }
}

function encounter(state: GameState) {
  const started = apply(
    state,
    "runner",
    (a) => a.type === "start_run" && a.payload?.serverId === "r1",
  );
  return apply(
    started,
    "corp",
    (a) => a.type === "decline_rez" && a.payload?.runRootRezPass !== true,
  );
}

function requestFor(
  state: GameState,
): EngineRandomizedTurnPlanSelectionRequest {
  const view = getPlayerView(state, "runner");
  return {
    schemaVersion: ENGINE_RANDOMIZED_TURN_PLAN_SELECTION_SCHEMA_VERSION,
    matchId: state.matchId,
    side: view.side,
    timingPoint: view.timingPoint,
    stateVersion: view.stateVersion,
    opportunityKey: "review",
    candidates: ["pump_breaker", "continue_run"].map((type) => ({
      actionId: view.legalActions.find((a) => a.type === type)!.actionId,
      familyKey: type,
      lineId: type,
      weight: 1,
    })),
  };
}

it("confirms two offered central runs without returning native actions", async () => {
  const state = toRunnerTurn(v199CardReleaseGame("v199-aardvark"));
  const view = getPlayerView(state, "runner");
  const request: EngineRandomizedTurnPlanSelectionRequest = {
    schemaVersion: ENGINE_RANDOMIZED_TURN_PLAN_SELECTION_SCHEMA_VERSION,
    matchId: state.matchId,
    side: view.side,
    timingPoint: view.timingPoint,
    stateVersion: view.stateVersion,
    opportunityKey: "central",
    candidates: ["hq", "rd"].map((server) => ({
      actionId: view.legalActions.find(
        (a) => a.type === "start_run" && a.payload?.serverId === server,
      )!.actionId,
      familyKey: server,
      lineId: server,
      weight: server === "hq" ? 2 : 1,
    })),
  };
  const result = quoteRandomizedTurnPlanSelection(state, request);
  if (!result.ok) throw Error(result.error.message);
  expect(result.quote).not.toHaveProperty("legalActions");
  expect(result.quote.candidates).toEqual(request.candidates);
  expect(await workerQuote(state, request)).toEqual(result);
  expect(
    simulationEngineRuntimeOptions(state).quoteRandomizedTurnPlanSelection!(
      request,
    ),
  ).toEqual(result);
});

it("keeps the physical ICE copy private even in an off-window turn plan request", async () => {
  const start = toRunnerTurn(v199CardReleaseGame("v199-aardvark"));
  start.corp.credits = start.runner.credits = 20;
  installRunnerProgramForTest(start, 286);
  putCorpRootInRemote(start, 561);
  const wall = putCorpIceOnServer(start, "r1", 491);
  start.cardInstances[wall]!.faceup = start.cardInstances[wall]!.rezzed = true;
  const other = start.corp.rd.find(
    (id) => start.cardInstances[id]!.definitionId === 491,
  )!;
  expect(other).toBeDefined();
  const left = encounter(start);
  const right = encounter(hiddenTwin(start, wall, other));
  expect(playerOutput(left, "runner")).toEqual(playerOutput(right, "runner"));
  const request = requestFor(left);
  expect(requestFor(right)).toEqual(request);
  expect(request.timingPoint).toBe("run.encounter_ice");
  const results = [];
  for (const state of [left, right]) {
    expect(validateGameState(state).ok).toBe(true);
    const direct = quoteRandomizedTurnPlanSelection(state, request);
    const simulated =
      simulationEngineRuntimeOptions(state).quoteRandomizedTurnPlanSelection!(
        request,
      );
    expect(simulated).toEqual(direct);
    expect(await workerQuote(state, request)).toEqual(direct);
    results.push(direct);
  }
  expect(results[0]).toEqual(results[1]);
  expect(results[0]).toMatchObject({
    ok: false,
    error: { code: "ERR_UNKNOWN_ACTION" },
  });
});
