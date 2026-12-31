import { expect, it } from "vitest";
import type {
  GameState,
  PurgeableRunnerVirusCounterBucket,
} from "@netgrid/shared";
import {
  applyAction,
  createGame,
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
  validateGameState,
} from "../../index";
import { maxHandSize } from "../../ability-engine/effective-values";
import { hiddenTwin } from "../../test-fixtures/hidden-information-twin";

function origin() {
  const state = createGame({
    matchId: "virus-view",
    seed: "virus-view",
    setupMode: "completed",
  });
  const draw = getLegalActions(state, "corp").find(
    (a) => a.type === "mandatory_draw",
  )!;
  const result = applyAction(state, {
    matchId: state.matchId,
    side: "corp",
    actionId: draw.actionId,
    clientKnownStateVersion: state.stateVersion,
  });
  if (!result.ok) throw Error(result.error.message);
  return result.state;
}
function markers(
  state: GameState,
  corp: PurgeableRunnerVirusCounterBucket,
  socket = 0,
) {
  state.purgeableRunnerVirusCounters = {
    corp,
    servers: {
      rd: { socket_rd: socket },
      hq: { socket_hq: socket },
      archives: { socket_archives: socket },
    },
  };
}
function checkBoth(
  state: GameState,
  hand: number,
  expected: Record<string, { amount: number; label: string }>,
) {
  const corp = getPlayerView(state, "corp"),
    runner = getPlayerView(state, "runner");
  expect(corp.own.maxHandSize).toBe(hand);
  expect(runner.opponent.maxHandSize).toBe(hand);
  for (const view of [corp, runner]) {
    const identity =
      view.side === "corp" ? view.own.identity : view.opponent.identity;
    const displays = [
      ...(identity.counterDisplays ?? []),
      ...view.servers.flatMap((s) => s.counterDisplays ?? []),
    ].filter((d) => d.id.startsWith("runner_virus_"));
    expect(
      Object.fromEntries(
        displays.map((d) => [d.id, { amount: d.amount, label: d.label }]),
      ),
    ).toEqual(expected);
  }
  return { corp, runner };
}
function expected(n: number, multi: boolean) {
  if (!n) return {};
  return Object.fromEntries(
    (multi
      ? ([
          ["corp_gremlin", "Gremlin-Counter"],
          ["corp_crumble", "Crumble-Counter"],
          ["corp_garbage", "Garbage-Counter"],
          ["corp_successful_hq_run_pair_credit", "Butcher-Boy-Counter"],
          ["corp_cam", "Cam-Counter"],
          ["corp_chaos", "Chaos-Virusmarker"],
          ["corp_cascade", "Cascade-Counter"],
          ["server_rd_socket_rd", "Socket-Counter R&D"],
          ["server_hq_socket_hq", "Socket-Counter HQ"],
          ["server_archives_socket_archives", "Socket-Counter Archives"],
        ] as const)
      : ([["corp_gremlin", "Gremlin-Counter"]] as const)
    ).map(([id, label]) => [`runner_virus_${id}`, { amount: n, label }]),
  );
}
it("reads single and multiple live marker pools through both player views without retaining earlier counts", () => {
  const state = origin();
  state.corp.maxHandSize = 6;
  for (const multi of [false, true])
    for (const n of [0, 1, 2, 4, 0]) {
      markers(
        state,
        multi
          ? {
              gremlin: n,
              crumble: n,
              garbage: n,
              successful_hq_run_pair_credit: n,
              cam: n,
              chaos: n,
              cascade: n,
            }
          : { gremlin: n },
        multi ? n : 0,
      );
      checkBoth(state, 6 - Math.floor(n / 2), expected(n, multi));
    }
});
it("purges actual live public pools and preserves private HQ twin safety and native replay", () => {
  const state = origin();
  state.corp.maxHandSize = 6;
  markers(
    state,
    {
      gremlin: 4,
      crumble: 4,
      garbage: 4,
      successful_hq_run_pair_credit: 4,
      cam: 4,
      chaos: 4,
      cascade: 4,
    },
    4,
  );
  const left = state.corp.hq[0]!;
  const right = state.corp.hq.find(
    (id) =>
      state.cardInstances[id]!.definitionId !==
      state.cardInstances[left]!.definitionId,
  )!;
  expect(right).toBeDefined();
  const twin = hiddenTwin(state, left, right);
  expect(hashState(twin)).not.toBe(hashState(state));
  const before = checkBoth(state, 4, expected(4, true)),
    twinBefore = checkBoth(twin, 4, expected(4, true));
  expect(twinBefore.runner).toEqual(before.runner);
  expect(twinBefore.corp.own.gripOrHq).not.toEqual(before.corp.own.gripOrHq);
  const outs = [];
  for (const initial of [state, twin]) {
    expect(validateGameState(initial).ok).toBe(true);
    const hash = hashState(initial);
    const action = getLegalActions(initial, "corp").find(
      (a) => a.type === "purge_runner_virus_counters",
    )!;
    expect(action).toBeDefined();
    const result = applyAction(initial, {
      matchId: initial.matchId,
      side: "corp",
      actionId: action.actionId,
      clientKnownStateVersion: initial.stateVersion,
    });
    if (!result.ok) throw Error(result.error.message);
    const after = result.state;
    expect(after.purgeableRunnerVirusCounters).toBeUndefined();
    expect(maxHandSize(after, "corp")).toBe(6);
    expect(after.randomDrawRecords).toEqual(initial.randomDrawRecords);
    expect(hashState(initial)).toBe(hash);
    const replay = replayEvents(
      initial,
      after.eventLog.slice(initial.eventLog.length),
    );
    expect(replay.ok).toBe(true);
    expect(replay.actualFinalStateHash).toBe(hashState(after));
    outs.push(checkBoth(after, 6, {}));
  }
  expect(outs[1]!.runner).toEqual(outs[0]!.runner);
});
