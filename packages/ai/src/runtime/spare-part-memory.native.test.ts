import { sellHardware } from "../../../engine/src/test-fixtures/still-worth-something";
import { afterEach, expect, it } from "vitest";
import {
  applyAction,
  getPlayerView,
  validateGameState,
  replayEvents,
  hashState,
} from "@netgrid/engine";
import type { GameState } from "@netgrid/shared";
import {
  loadedMemoryAdapterFixture,
  sparePartMemoryFixture,
  installMemoryAdapter,
  moveDistinctRunnerCardToGrip,
} from "../../../engine/src/test-fixtures/spare-part-memory-fixture";
import { removeFromAllZones } from "../../../engine/src/game/state/zone-mutation";
import { buildAiDecisionInput } from "./ai-decision-input";
import { chooseAiAction } from "../ai-runtime-public-entrypoints";
import { resetResidentPlanPortfolioMemory } from "../plans/resident-plan-portfolio-memory";
import { currentRunnerSparePartMemoryFacts } from "../actions/runner-spare-part-memory-facts";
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
      deckSnapshotId: "spare-part-memory-native",
      side: "runner",
      cards: [...counts].map(([cardId, quantity]) => ({ cardId, quantity })),
    },
  });
}
function choose(state: GameState) {
  const i = input(state),
    decision = chooseAiAction(i);
  const action = i.legalActions.find((a) => a.actionId === decision.actionId);
  if (!action) throw Error("spare_part_native_action_missing");
  const result = applyAction(state, {
    matchId: state.matchId,
    side: "runner",
    actionId: action.actionId,
    clientKnownStateVersion: state.stateVersion,
    ...(decision.selectedChoices
      ? { selectedChoices: decision.selectedChoices }
      : {}),
  });
  if (!result.ok) throw Error(result.error.code + ":" + result.error.message);
  return { state: result.state, action, decision, input: i };
}
function controlledStart(full = true) {
  const f = sparePartMemoryFixture(358, [{ id: 35, quantity: 1 }]);
  for (const id of f.state.runner.grip.slice())
    if (id !== f.source) {
      removeFromAllZones(f.state, id);
      f.state.runner.stack.push(id);
      f.state.cardInstances[id]!.zone = { side: "runner", zone: "stack" };
    }
  const consumer = moveDistinctRunnerCardToGrip(f.state, 35, []);
  if (full)
    for (const [index, [id, c]] of Object.entries(f.state.cardInstances)
      .filter(([, c]) => c.definitionId === 220)
      .slice(0, 3)
      .entries()) {
      removeFromAllZones(f.state, id);
      f.state.runner.rig.programs.push(id);
      Object.assign(c, {
        definitionId: [264, 271, 220][index],
        faceup: true,
        rezzed: true,
        zone: { side: "runner", zone: "rig" },
      });
    }
  f.state.runner.memoryUsed = full ? 4 : 0;
  const iceIds = Object.entries(f.state.cardInstances)
    .filter(([id, c]) => c.owner === "corp" && id !== f.state.corp.identity)
    .slice(0, 3)
    .map(([id]) => id);
  for (const [i, server] of ["hq", "rd", "archives"].entries()) {
    const id = iceIds[i]!;
    removeFromAllZones(f.state, id);
    f.state.corp.servers.find((s) => s.id === server)!.ice.push(id);
    Object.assign(f.state.cardInstances[id]!, {
      definitionId: 435,
      faceup: true,
      rezzed: true,
      zone: { side: "corp", zone: "serverIce", serverId: server },
    });
  }
  return { ...f, consumer };
}

it("chooses a useful current reserve head, applies it and installs its consumer on the fresh frame", () => {
  const f = controlledStart();
  let state = installMemoryAdapter(f.state, f.source);
  const before = structuredClone(state);
  const selected = choose(state);
  expect(
    selected.action,
    JSON.stringify(
      selected.decision.decisionDebug?.planFirstDecision?.selectedPlan,
    ),
  ).toMatchObject({
    type: "activated_card_ability",
    source: f.source,
    payload: { targetCardId: f.target },
  });
  expect(
    selected.decision.decisionDebug?.planFirstDecision?.selectedPlan?.moduleId,
  ).toBe("runner.rig_and_coverage");
  expect(
    currentRunnerSparePartMemoryFacts(selected.input, selected.action)?.quote
      .memoryLimitAfter,
  ).toBe(6);
  state = selected.state;
  const installed = choose(state);
  expect(
    installed.action,
    JSON.stringify(
      installed.decision.decisionDebug?.planFirstDecision?.selectedPlan,
    ),
  ).toMatchObject({ type: "install_card", source: f.consumer });
  expect(installed.state.runner.rig.programs).toContain(f.consumer);
  expect(installed.state.runner.memoryUsed).toBe(6);
  expect(validateGameState(installed.state)).toEqual({ ok: true, errors: [] });
  const replay = replayEvents(
    before,
    installed.state.eventLog.slice(before.eventLog.length),
  );
  expect(replay.ok).toBe(true);
  expect(replay.actualFinalStateHash).toBe(hashState(installed.state));
}, 30000);

it("does not bind usable hardware without a current memory shortage despite enough actions and credits", () => {
  const f = controlledStart(false);
  const state = installMemoryAdapter(f.state, f.source);
  expect(
    input(state).legalActions.some((a) => a.runnerSparePartMemoryQuote),
  ).toBe(true);
  const selected = choose(state);
  expect(selected.action.runnerSparePartMemoryQuote).toBeUndefined();
  expect(selected.state.runner.heap).toContain(f.target);
});

it("chooses the native source installation before using its conditional second MU", () => {
  const f = controlledStart();
  const selected = choose(f.state);
  expect(
    selected.action,
    JSON.stringify(
      selected.decision.decisionDebug?.planFirstDecision?.selectedPlan,
    ),
  ).toMatchObject({ type: "install_card", source: f.source });
  expect(
    selected.decision.decisionDebug?.planFirstDecision?.selectedPlan?.moduleId,
  ).toBe("runner.rig_and_coverage");
  expect(getPlayerView(selected.state, "runner").own.memoryLimit).toBe(5);
  const followup = choose(selected.state);
  expect(
    followup.action.runnerSparePartMemoryQuote,
    JSON.stringify(
      followup.decision.decisionDebug?.planFirstDecision?.selectedPlan,
    ),
  ).toBeDefined();
}, 30000);

it("rejects stale quote parameters and altered heap/source bindings at the DTO/fact boundary", () => {
  const f = controlledStart();
  const i = input(installMemoryAdapter(f.state, f.source));
  const action = i.legalActions.find((a) => a.runnerSparePartMemoryQuote)!;
  for (const key of [
    "stateVersion",
    "sourceDefinitionId",
    "targetDefinitionId",
  ] as const) {
    const changed = structuredClone(action);
    changed.runnerSparePartMemoryQuote![key] += 1;
    expect(() => currentRunnerSparePartMemoryFacts(i, changed)).toThrow();
  }
  const changed = structuredClone(i);
  changed.playerView.own.heapOrArchives = [];
  expect(() => currentRunnerSparePartMemoryFacts(changed, action)).toThrow();
});

it("resolves the actual memory cleanup after source loss through native AI decisions", () => {
  const f = loadedMemoryAdapterFixture();
  let state = sellHardware(f.state, f.event, f.source),
    choices = 0;
  while (state.pendingChoice) {
    expect(state.pendingChoice.source).toContain(
      "runner.checkpoint_memory_cleanup",
    );
    const selected = choose(state);
    expect(selected.action.type).toBe("resolve_choice");
    expect(selected.decision.selectedChoices?.selectedOptionIds).toHaveLength(
      2,
    );
    state = selected.state;
    if (++choices > 2) throw Error("unexpected_memory_cleanup_loop");
  }
  expect(choices).toBe(1);
  expect(state.runner.memoryUsed).toBe(4);
  expect(state.runner.heap).toContain(f.target);
  expect(validateGameState(state)).toEqual({ ok: true, errors: [] });
  const replay = replayEvents(
    f.state,
    state.eventLog.slice(f.state.eventLog.length),
  );
  expect(replay.ok).toBe(true);
  expect(replay.actualFinalStateHash).toBe(hashState(state));
}, 30000);
