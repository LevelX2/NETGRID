import { assessProgramReserveTargets } from "../runner/rig-coverage/program-reserve-targets";
import { afterEach, expect, it } from "vitest";
import { CARD_DEFINITIONS_BY_ID } from "../../../engine/src/card-definitions";
import {
  applyAction,
  replayEvents,
  hashState,
  getLegalActions,
  getPlayerView,
  validateGameState,
} from "@netgrid/engine";
import type { GameState } from "@netgrid/shared";
import {
  programReserveFixture,
  installReserveSource,
  finishReserveRun,
  nextRunnerTurn,
} from "../../../engine/src/test-fixtures/program-reserve-fixture";
import { removeFromAllZones } from "../../../engine/src/game/state/zone-mutation";
import { apply } from "../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import { buildAiDecisionInput } from "./ai-decision-input";
import { chooseAiAction } from "../ai-runtime-public-entrypoints";
import { resetResidentPlanPortfolioMemory } from "../plans/resident-plan-portfolio-memory";
afterEach(resetResidentPlanPortfolioMemory);
function input(state: GameState) {
  const counts = new Map<number, number>();
  for (const [id, c] of Object.entries(state.cardInstances))
    if (c.owner === "runner" && id !== state.runner.identity)
      counts.set(c.definitionId, (counts.get(c.definitionId) ?? 0) + 1);
  return buildAiDecisionInput(state, "runner", {
    difficulty: "hard",
    eventTail: state.eventLog,
    ownDeckSnapshot: {
      deckSnapshotId: "program-reserve-native",
      side: "runner",
      cards: [...counts].map(([cardId, quantity]) => ({ cardId, quantity })),
    },
  });
}
function choose(state: GameState) {
  const i = input(state);
  const decision = chooseAiAction(i);
  if (!decision.actionId) throw Error("reserve_ai_action_missing");
  const action = i.legalActions.find((a) => a.actionId === decision.actionId);
  if (!action) throw Error("reserve_ai_action_not_offered");
  const result = applyAction(state, {
    matchId: state.matchId,
    side: "runner",
    actionId: decision.actionId,
    clientKnownStateVersion: state.stateVersion,
    ...(decision.selectedChoices
      ? { selectedChoices: decision.selectedChoices }
      : {}),
  });
  if (!result.ok) throw Error(result.error.code + ":" + result.error.message);
  return { state: result.state, action, decision, input: i };
}
function controlledStart(
  duplicate = false,
  fullMemory = false,
  target = 227,
  ice = 435,
  layers = 1,
  reusable = false,
  market = false,
) {
  const f = programReserveFixture(
    target,
    [
      ...(duplicate ? [{ id: target, quantity: 1 }] : []),
      ...(reusable ? [{ id: 710, quantity: 1 }] : []),
      ...(market ? [{ id: 1238, quantity: 1 }] : []),
      ...(fullMemory ? [{ id: 220, quantity: 3 }] : []),
    ],
    [{ id: ice, quantity: 2 * layers }],
  );
  if (market) {
    const c = Object.values(f.state.cardInstances).find(
      (c) => c.definitionId === 1238,
    )!;
    removeFromAllZones(f.state, c.instanceId);
    f.state.runner.rig.resources.push(c.instanceId);
    Object.assign(c, {
      faceup: true,
      rezzed: true,
      zone: { side: "runner", zone: "rig" },
    });
  }
  if (reusable) {
    const c = Object.values(f.state.cardInstances).find(
      (c) => c.definitionId === 710,
    )!;
    removeFromAllZones(f.state, c.instanceId);
    f.state.runner.rig.programs.push(c.instanceId);
    Object.assign(c, {
      faceup: true,
      rezzed: true,
      zone: { side: "runner", zone: "rig" },
    });
    f.state.runner.memoryUsed = 1;
  }
  if (fullMemory) {
    for (const [id, card] of Object.entries(f.state.cardInstances).filter(
      ([, c]) => c.definitionId === 220,
    )) {
      removeFromAllZones(f.state, id);
      f.state.runner.rig.programs.push(id);
      Object.assign(card, {
        faceup: true,
        rezzed: true,
        zone: { side: "runner", zone: "rig" },
      });
    }
    f.state.runner.memoryUsed = 3;
  }

  // Only the reserve source is a current hand development; other programs remain in the stack.
  for (const id of f.state.runner.grip.slice())
    if (id !== f.source && f.state.cardInstances[id]!.definitionId !== 595) {
      removeFromAllZones(f.state, id);
      f.state.runner.stack.push(id);
      f.state.cardInstances[id]!.zone = { side: "runner", zone: "stack" };
    }
  // Both central paths have the same visible obstacle.
  const iceIds = Object.entries(f.state.cardInstances)
    .filter(([, c]) => c.owner === "corp" && c.definitionId === ice)
    .map(([id]) => id);
  for (const server of ["hq", "rd"] as const)
    for (let layer = 0; layer < layers; layer++) {
      const id = iceIds.shift()!;
      if (!id) throw Error("reserve_test_ice_missing");
      removeFromAllZones(f.state, id);
      f.state.corp.servers.find((s) => s.id === server)!.ice.push(id);
      Object.assign(f.state.cardInstances[id]!, {
        faceup: true,
        rezzed: true,
        zone: { side: "corp", zone: "serverIce", serverId: server },
      });
    }
  return f;
}
it("develops a missing recovery route even with a market already installed", () => {
  const f = controlledStart(false, false, 1220, 457, 1, false, true);
  expect(validateGameState(f.state).ok).toBe(true);
  const selected = choose(f.state);
  expect(
    selected.decision.decisionDebug?.planFirstDecision?.selectedPlan?.moduleId,
  ).toBe("runner.develop_board_and_hand");
  expect(selected.action).toMatchObject({
    type: "install_card",
    source: f.source,
  });
  expect(selected.state.runner.rig.programs).toContain(f.source);
  expect(selected.state.runner.rig.resources).toHaveLength(1);
});

it("does not reserve a disposable breaker for an already covered path", () => {
  const f = controlledStart(false, false, 1220, 457, 1, true);
  const i = input(f.state);
  expect(
    i.legalActions.some(
      (a) => a.type === "install_card" && a.source === f.source,
    ),
  ).toBe(true);
  expect(
    assessProgramReserveTargets(i, i.playerView.own.heapOrArchives),
  ).toEqual([]);
  expect(choose(f.state).action.source).not.toBe(f.source);
  expect(validateGameState(f.state).ok).toBe(true);
});
it("budgets the single payment after the source installation", () => {
  const f = controlledStart(false, false, 1220, 457);
  f.state.runner.credits = 4;
  const i = input(f.state);
  expect(
    assessProgramReserveTargets(i, i.playerView.own.heapOrArchives, 2)[0]
      ?.reason,
  ).toBe("visible_single_stop");
  f.state.runner.credits = 2;
  const poor = input(f.state);
  expect(
    assessProgramReserveTargets(poor, poor.playerView.own.heapOrArchives, 2),
  ).toEqual([]);
  expect(choose(f.state).action.source).not.toBe(f.source);
});

it("recovers a single-use answer, installs it on the next turn and pays for the actual last stop", () => {
  const f = controlledStart(false, false, 1220, 457);
  const start = structuredClone(f.state);
  let selected = choose(f.state);
  expect(selected.action).toMatchObject({
    type: "install_card",
    source: f.source,
  });
  expect(
    selected.decision.decisionDebug?.planFirstDecision?.selectedPlan?.moduleId,
  ).toBe("runner.develop_board_and_hand");
  selected = choose(selected.state);
  expect(selected.action).toMatchObject({
    type: "start_run",
    payload: { serverId: "archives" },
  });
  let state = selected.state;
  for (let n = 0; n < 20 && !state.pendingChoice; n++) {
    state =
      state.activeSide === "runner"
        ? choose(state).state
        : apply(state, "corp", (a) => a.type === "decline_rez");
  }
  expect(state.pendingChoice?.source).toBe("successful_run.program_reserve");
  selected = choose(state);
  expect(selected.decision.selectedChoices?.selectedOptionIds).toEqual([
    f.target,
  ]);
  expect(selected.state.runner.rig.programs).not.toContain(f.target);
  state = nextRunnerTurn(finishReserveRun(selected.state));
  selected = choose(state);
  expect(selected.action).toMatchObject({
    type: "install_card",
    source: f.target,
  });
  expect(selected.state.runner.credits).toBe(state.runner.credits);
  expect(
    selected.decision.decisionDebug?.planFirstDecision?.selectedPlan?.moduleId,
  ).toBe("runner.rig_and_coverage");
  selected = choose(selected.state);
  expect(selected.action.type).toBe("start_run");
  expect(["rd", "hq"]).toContain(selected.action.payload?.serverId);
  expect(
    selected.decision.decisionDebug?.planFirstDecision?.selectedPlan?.moduleId,
  ).toBe("runner.pressure_central");
  state = selected.state;
  let paid = false,
    access = false;
  for (let n = 0; n < 24 && state.run && !access; n++) {
    if (state.activeSide === "corp") {
      state = apply(state, "corp", (a) => a.type === "decline_rez");
      continue;
    }
    const before = state.runner.credits;
    selected = choose(state);
    state = selected.state;
    if (selected.action.type === "break_subroutine") {
      expect(selected.action.source).toBe(f.target);
      expect(
        selected.decision.decisionDebug?.planFirstDecision?.selectedPlan
          ?.moduleId,
      ).toBe("runner.convert_run_window");
      expect(state.runner.credits).toBe(before - 2);
      expect(state.runner.heap).toContain(f.target);
      expect(state.runner.rig.programs).not.toContain(f.target);
      paid = true;
    }
    access = selected.action.type === "access_card";
  }
  expect({ paid, access }).toEqual({ paid: true, access: true });
  expect(validateGameState(state).ok).toBe(true);
  const replay = replayEvents(
    start,
    state.eventLog.slice(start.eventLog.length),
  );
  expect(replay.ok).toBe(true);
  expect(replay.actualFinalStateHash).toBe(hashState(state));
});

it.each([
  [457, 2],
  [635, 1],
])(
  "does not reserve one consumable for two stops (ICE %i, layers %i)",
  (ice, layers) => {
    const f = controlledStart(false, false, 1220, ice, layers);
    expect(
      getLegalActions(f.state, "runner").some(
        (a) => a.type === "install_card" && a.source === f.source,
      ),
    ).toBe(true);
    expect(choose(f.state).action.source).not.toBe(f.source);
  },
);

it.each([false, true])(
  "chooses preparation, recovery and the later install including a native MU choice (full=%s)",
  (fullMemory) => {
    const f = controlledStart(false, fullMemory);
    let selected = choose(f.state),
      state = selected.state;
    expect(
      selected.action,
      JSON.stringify(
        selected.decision.decisionDebug?.planFirstDecision?.selectedPlan,
      ),
    ).toMatchObject({ type: "install_card", source: f.source });
    expect(
      selected.decision.decisionDebug?.planFirstDecision?.selectedPlan
        ?.moduleId,
    ).toBe("runner.develop_board_and_hand");
    selected = choose(state);
    state = selected.state;
    expect(
      selected.action,
      JSON.stringify(
        selected.decision.decisionDebug?.planFirstDecision?.selectedPlan,
      ),
    ).toMatchObject({ type: "start_run", payload: { serverId: "archives" } });
    for (let n = 0; n < 20 && !state.pendingChoice; n++) {
      if (state.activeSide === "runner") state = choose(state).state;
      else state = apply(state, "corp", (a) => a.type === "decline_rez");
    }
    expect(state.pendingChoice?.source).toBe("successful_run.program_reserve");
    selected = choose(state);
    state = selected.state;
    expect(selected.decision.selectedChoices?.selectedOptionIds).toEqual([
      f.target,
    ]);
    expect(state.cardInstances[f.target]!.programReserve?.sourceCardId).toBe(
      f.source,
    );
    state = nextRunnerTurn(finishReserveRun(state));
    const credits = state.runner.credits,
      clicks = state.runner.clicks;
    selected = choose(state);
    state = selected.state;
    expect(
      selected.action,
      JSON.stringify(
        selected.decision.decisionDebug?.planFirstDecision?.selectedPlan,
      ),
    ).toMatchObject({ type: "install_card", source: f.target });
    if (fullMemory) {
      expect(state.pendingChoice?.continuation?.family).toBe(
        "runner_program_trash_before_install",
      );
      selected = choose(state);
      state = selected.state;
      expect(selected.decision.selectedChoices?.selectedOptionIds).toHaveLength(
        1,
      );
    }
    expect(state.runner.credits).toBe(credits - 5);
    expect(state.runner.clicks).toBe(clicks - 1);
    expect(state.runner.rig.programs).toContain(f.target);
    expect(validateGameState(state).ok).toBe(true);
  },
);

it.each([
  [2, 4],
  [30, 1],
])(
  "defers source preparation when current funding or remaining actions are insufficient (%i/%i)",
  (credits, clicks) => {
    const f = controlledStart();
    f.state.runner.credits = credits;
    f.state.runner.clicks = clicks;
    expect(
      getLegalActions(f.state, "runner").some(
        (a) => a.type === "install_card" && a.source === f.source,
      ),
    ).toBe(true);
    const selected = choose(f.state);
    expect(selected.action.source).not.toBe(f.source);
    expect(validateGameState(selected.state).ok).toBe(true);
  },
);

it("natively declines a spare whose function is already available, despite sufficient credits", () => {
  const f = controlledStart(true);
  const duplicate = Object.keys(f.state.cardInstances).find(
    (id) => id !== f.target && f.state.cardInstances[id]!.definitionId === 227,
  )!;
  removeFromAllZones(f.state, duplicate);
  f.state.runner.grip.push(duplicate);
  f.state.cardInstances[duplicate]!.zone = { side: "runner", zone: "grip" };
  const agenda = Object.keys(f.state.cardInstances).find(
    (id) =>
      CARD_DEFINITIONS_BY_ID[f.state.cardInstances[id]!.definitionId]?.type ===
      "agenda",
  )!;
  removeFromAllZones(f.state, agenda);
  f.state.corp.archives.push(agenda);
  Object.assign(f.state.cardInstances[agenda]!, {
    faceup: true,
    zone: { side: "corp", zone: "archives" },
  });
  let state = installReserveSource(f.state, f.source);
  let selected = choose(state);
  state = selected.state;
  expect(selected.action).toMatchObject({
    type: "start_run",
    payload: { serverId: "archives" },
  });
  for (let n = 0; n < 20 && !state.pendingChoice; n++) {
    state =
      state.activeSide === "runner"
        ? choose(state).state
        : apply(state, "corp", (a) => a.type === "decline_rez");
  }
  expect(state.runner.credits).toBeGreaterThan(7);
  selected = choose(state);
  state = selected.state;
  expect(selected.decision.selectedChoices?.selectedOptionIds).toEqual([
    "decline",
  ]);
  expect(state.runner.heap).toContain(f.target);
  expect(
    getPlayerView(state, "runner").specialZones?.setAside ?? [],
  ).toHaveLength(0);
});
