import { expect, it } from "vitest";
import { applyAction, createGameAfterSetup, getLegalActions, getPlayerView, hashState, replayEvents } from "../../index";
import {
  apply, applyChoice, moveRunnerCardCopyToGrip,
  ONR_V1_1_2K_CORP_DECK, ONR_V1_1_2K_RUNNER_DECK, toRunnerTurn,
} from "../../test-fixtures/mechanic-smoke-fixtures";

const FAVOR = 718;
const REPAIRABLE = 689;
function fixture(overloaded = true) {
  let state = toRunnerTurn(createGameAfterSetup({
    seed: "mw-r48-free-maintenance",
    corpDeck: ONR_V1_1_2K_CORP_DECK,
    runnerDeck: {
      ...ONR_V1_1_2K_RUNNER_DECK,
      cards: [...ONR_V1_1_2K_RUNNER_DECK.cards.filter((card) => ![FAVOR, REPAIRABLE].includes(card.id)), { id: FAVOR, quantity: 1 }, { id: REPAIRABLE, quantity: 2 }],
    },
  }));
  const targetId = moveRunnerCardCopyToGrip(state, REPAIRABLE);
  state = apply(state, "runner", (a) => a.type === "install_card" && a.source === targetId);
  const eventId = moveRunnerCardCopyToGrip(state, FAVOR);
  if (overloaded) state.cardInstances[targetId]!.maintenance = true;
  return { state, targetId, eventId };
}
it.each(["decline", "repair"] as const)("resolves the proper %s choice after gain and draw without normal maintenance", (mode) => {
  const { state, targetId, eventId } = fixture();
  const paid = apply(state, "runner", (a) => a.type === "play_event" && a.source === eventId);
  expect(paid.runner.credits).toBe(state.runner.credits + 1);
  expect(paid.runner.clicks).toBe(state.runner.clicks - 1);
  expect(paid.runner.grip).toHaveLength(state.runner.grip.length);
  const drawn = state.runner.stack.filter((id) => !paid.runner.stack.includes(id));
  expect(drawn).toHaveLength(1);
  expect(paid.runner.grip).toEqual([...state.runner.grip.filter((id) => id !== eventId), ...drawn]);
  expect(paid.runner.heap).toContain(eventId);
  expect(paid.pendingChoice?.source).toBe("runner.on_play_free_maintenance");
  expect(getPlayerView(paid, "corp").pendingChoice).toBeUndefined();
  const restored = applyChoice(paid, "runner", mode === "repair" ? targetId : "decline");
  expect(Boolean(restored.cardInstances[targetId]!.maintenance)).toBe(mode === "decline");
  expect(restored.runner.grip).toEqual(paid.runner.grip);
  expect(restored.runner.stack).toEqual(paid.runner.stack);
  expect(restored.normalMaintenanceThisTurn).toEqual(state.normalMaintenanceThisTurn);
  expect(restored.pendingChoice).toBeUndefined();
  expect(restored.pendingRunnerOnPlay).toBeUndefined();
  expect(restored.eventLog.at(-1)?.publicPayload).toMatchObject({
    freeMaintenanceSourceDefinitionId: FAVOR,
    freeMaintenanceResolved: mode === "repair",
    ...(mode === "repair" ? { freeMaintenanceTargetDefinitionId: REPAIRABLE } : {}),
  });
  expect(replayEvents(state, restored.eventLog.slice(state.eventLog.length))).toMatchObject(
    { ok: true, actualFinalStateHash: hashState(restored) },
  );
});

it("still gains and draws without any eligible repair target", () => {
  const { state, eventId } = fixture(false);
  const paid = apply(state, "runner", (a) => a.type === "play_event" && a.source === eventId);
  expect(paid.runner.credits).toBe(state.runner.credits + 1);
  expect(paid.runner.stack).toHaveLength(state.runner.stack.length - 1);
  expect(paid.pendingChoice).toBeUndefined();
  expect(paid.pendingRunnerOnPlay).toBeUndefined();
});

it("rejects a stale or no-longer-overloaded selection atomically", () => {
  const { state, eventId, targetId } = fixture();
  const paid = apply(state, "runner", (a) => a.type === "play_event" && a.source === eventId);
  const action = getLegalActions(paid, "runner").find((a) => a.type === "resolve_choice")!;
  for (const stale of [true, false]) {
    const before = structuredClone(paid);
    if (!stale) delete before.cardInstances[targetId]!.maintenance;
    const result = applyAction(before, {
      matchId: before.matchId,
      side: "runner",
      actionId: action.actionId,
      clientKnownStateVersion: before.stateVersion - (stale ? 1 : 0),
      selectedChoices: { choiceId: paid.pendingChoice!.choiceId, selectedOptionIds: [targetId] },
    });
    expect(result.ok).toBe(false);
    expect(hashState(result.state)).toBe(hashState(before));
  }
});
