import { describe, expect, it } from "vitest";
import type { GameState } from "@netgrid/shared";
import {
  applyAction,
  createGameAfterSetup,
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
} from "../../index";
import {
  ONR_V1_1_2K_CORP_DECK,
  ONR_V1_1_2K_RUNNER_DECK,
  apply,
  applyChoices,
  removeEverywhere,
  toRunnerTurn,
} from "../../test-fixtures/mechanic-smoke-fixtures";

const SERVICE_RETAINER = 625;
function fixture(seed: string): GameState {
  const state = toRunnerTurn(
    createGameAfterSetup({
      seed,
      runnerDeck: {
        ...ONR_V1_1_2K_RUNNER_DECK,
        cards: [
          ...ONR_V1_1_2K_RUNNER_DECK.cards,
          { id: SERVICE_RETAINER, quantity: 2 },
        ],
      },
      corpDeck: ONR_V1_1_2K_CORP_DECK,
    }),
  );
  state.runner.credits = 10;
  for (const [id, instance] of Object.entries(state.cardInstances)) {
    if (instance.definitionId !== SERVICE_RETAINER) continue;
    removeEverywhere(state, id);
    state.runner.grip.push(id);
    instance.zone = { side: "runner", zone: "grip" };
    instance.faceup = true;
    instance.rezzed = true;
  }
  return state;
}
function nextTurn(state: GameState, side: "corp" | "runner"): GameState {
  let next = apply(state, side, (action) => action.type === "end_turn");
  while (
    next.pendingChoice?.source === "discard_phase" &&
    next.pendingChoice.side === side
  ) {
    next = applyChoices(
      next,
      side,
      next.pendingChoice.options
        .slice(0, next.pendingChoice.minSelections)
        .map((option) => option.id),
    );
  }
  if (side === "runner")
    next = apply(next, "corp", (action) => action.type === "mandatory_draw");
  return next;
}
function install(state: GameState): GameState {
  return apply(
    state,
    "runner",
    (action) =>
      action.type === "install_card" &&
      typeof action.payload?.cardId === "string" &&
      state.cardInstances[action.payload.cardId]?.definitionId ===
        SERVICE_RETAINER,
  );
}
function replayMatches(initial: GameState, state: GameState) {
  const replay = replayEvents(
    initial,
    state.eventLog.slice(initial.eventLog.length),
  );
  expect(replay.ok).toBe(true);
  expect(replay.actualFinalStateHash).toBe(hashState(state));
}
describe("Maintenance Window pilot: Service Retainer", () => {
  it("pays four credits to install and gains exactly one on each subsequent own turn, never on the Corp turn", () => {
    let state = fixture("mw-service-retainer-timing");
    const initial = structuredClone(state);
    const credits = state.runner.credits;
    state = install(state);
    expect(state.runner.credits).toBe(credits - 4);
    const installed = state.runner.rig.resources.find(
      (id) => state.cardInstances[id]?.definitionId === SERVICE_RETAINER,
    )!;
    expect(installed).toBeDefined();
    expect(
      getPlayerView(state, "runner").own.rig?.find(
        (card) => card.instanceId === installed,
      )?.definitionId,
    ).toBe(SERVICE_RETAINER);
    expect(
      getPlayerView(state, "runner").own.rig?.find(
        (card) => card.instanceId === installed,
      )?.subtypes,
    ).toContain("unique");
    for (let cycle = 0; cycle < 2; cycle++) {
      const runnerCredits = state.runner.credits;
      const corpCredits = state.corp.credits;
      state = nextTurn(state, "runner");
      expect(state.runner.credits).toBe(runnerCredits);
      state = nextTurn(state, "corp");
      expect(state.runner.credits).toBe(runnerCredits + 1);
      expect(state.corp.credits).toBe(corpCredits);
    }
    replayMatches(initial, state);
  });
  it("offers a second Unique copy, rejects a stale offer and resolves the current installation", () => {
    let state = fixture("mw-service-retainer-unique");
    const initial = structuredClone(state);
    const offers = getLegalActions(state, "runner").filter(
      (action) =>
        action.type === "install_card" &&
        typeof action.payload?.cardId === "string" &&
        state.cardInstances[action.payload.cardId]?.definitionId ===
          SERVICE_RETAINER,
    );
    expect(offers).toHaveLength(2);
    const oldVersion = state.stateVersion;
    state = install(state);
    expect(
      getLegalActions(state, "runner").filter(
        (action) =>
          action.type === "install_card" &&
          typeof action.payload?.cardId === "string" &&
          state.cardInstances[action.payload.cardId]?.definitionId ===
            SERVICE_RETAINER,
      ),
    ).toHaveLength(1);
    const stale = applyAction(state, {
      matchId: state.matchId,
      side: "runner",
      actionId: offers[1]!.actionId,
      clientKnownStateVersion: oldVersion,
    });
    expect(stale.ok).toBe(false);
    const oldId = state.runner.rig.resources.find(
      (id) => state.cardInstances[id]!.definitionId === SERVICE_RETAINER,
    )!;
    state = install(state);
    expect(state.pendingChoice?.source).toBe("rules.unique_cleanup");
    state = applyChoices(state, "runner", [`keep_${oldId}`]);
    expect(
      state.runner.rig.resources.filter(
        (id) => state.cardInstances[id]?.definitionId === SERVICE_RETAINER,
      ),
    ).toHaveLength(1);
    replayMatches(initial, state);
  });
  it("stops income after an actual tagged-resource trash and never pays while merely in hand", () => {
    let state = fixture("mw-service-retainer-trash");
    state.runner.tags = 1;
    const initial = structuredClone(state);
    const inHandCredits = state.runner.credits;
    state = nextTurn(nextTurn(state, "runner"), "corp");
    expect(state.runner.credits).toBe(inHandCredits);
    state = install(state);
    const installed = state.runner.rig.resources.find(
      (id) => state.cardInstances[id]?.definitionId === SERVICE_RETAINER,
    )!;
    const before = state.runner.credits;
    state = nextTurn(state, "runner");
    state = apply(
      state,
      "corp",
      (action) =>
        action.type === "trash_resource" &&
        action.payload?.cardId === installed,
    );
    expect(state.runner.heap).toContain(installed);
    state = nextTurn(state, "corp");
    expect(state.runner.credits).toBe(before);
    replayMatches(initial, state);
  });
});
