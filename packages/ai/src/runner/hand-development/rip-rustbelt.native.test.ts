import {
  applyAction,
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
} from "@netgrid/engine";
import type { GameState, LegalAction, PlayerAction } from "@netgrid/shared";
import { expect, it } from "vitest";
import {
  euroId,
  otherResource,
  cyberpunkResource,
  hardwareOutsideFilter,
  programOutsideFilter,
} from "../../../../../tests/cards/eurotheater/fixture";
import {
  rustbeltFixture,
  rustbeltId,
  secondHardwareId,
} from "../../../../../tests/cards/rustbelt/fixture";
import {
  apply,
  toCorpTurnFromRunnerMain,
} from "../../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import { removeFromAllZones } from "../../../../engine/src/game/state/zone-mutation";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";

function decide(state: GameState, label: string) {
  const input = buildAiDecisionInput(state, "runner", {
    difficulty: "hard",
    decisionId: `${state.matchId}:${label}:${state.stateVersion}`,
    ownDeckSnapshot: {
      deckSnapshotId: "rust-native-deck",
      side: "runner",
      cards: [
        rustbeltId,
        secondHardwareId,
        euroId,
        otherResource,
        cyberpunkResource,
        hardwareOutsideFilter,
        programOutsideFilter,
      ].map((cardId) => ({ cardId, quantity: 1 })),
    },
  });
  const picked = chooseAiAction(input);
  expect(picked).toMatchObject({ fallbackUsed: false, timeoutUsed: false });
  const action = input.legalActions.find(
    (a) => a.actionId === picked.actionId,
  )!;
  expect(action).toBeDefined();
  return {
    action,
    choices: picked.selectedChoices,
    ranked: picked.decisionDebug?.actionAlternatives,
  };
}
function play(
  s: GameState,
  action: LegalAction,
  selectedChoices?: PlayerAction["selectedChoices"],
) {
  const result = applyAction(s, {
    matchId: s.matchId,
    side: action.side,
    actionId: action.actionId,
    clientKnownStateVersion: s.stateVersion,
    idempotencyKey: `rust-native-${s.stateVersion}-${action.actionId}`,
    ...(selectedChoices ? { selectedChoices } : {}),
  });
  if (!result.ok) throw Error(result.error.message);
  return result.state;
}
function replay(s: GameState, after: GameState) {
  expect(
    replayEvents(s, after.eventLog.slice(s.eventLog.length))
      .actualFinalStateHash,
  ).toBe(hashState(after));
}
it("searches the plausible hardware route and chooses an engine-bound reveal natively", () => {
  const f = rustbeltFixture({ seed: "rust-native-search" });
  for (const id of f.state.runner.grip.slice()) {
    removeFromAllZones(f.state, id);
    f.state.runner.heap.push(id);
    Object.assign(f.state.cardInstances[id]!, {
      faceup: true,
      zone: { side: "runner", zone: "heap" },
    });
  }
  const first = decide(f.state, "search");
  expect(first.action).toMatchObject({
    source: f.rust,
    type: "activated_card_ability",
    payload: { cardImplementationSearchFilter: "hardware" },
  });
  const shown = play(f.state, first.action, first.choices);
  expect(getPlayerView(shown, "corp").pendingChoice).toBeUndefined();
  const pick = decide(shown, "pick");
  const traded = play(shown, pick.action, pick.choices);
  expect(traded.runner.grip).toHaveLength(1);
  expect([f.targets.hardware, f.extra]).toContain(traded.runner.grip[0]!);
  const runnerUp = first.ranked?.find((a) => !a.selected && !a.excluded);
  expect(runnerUp).toBeDefined();
  const alternative = getLegalActions(f.state, "runner").find(
    (a) => a.actionId === runnerUp?.actionId,
  )!;
  const ordinary = play(f.state, alternative);
  expect(
    getPlayerView(ordinary, "corp").publicEvents.at(-1)?.publicPayload
      .searchFilter,
  ).toBeUndefined();
  expect(traded.pendingChoice).toBeUndefined();
  replay(f.state, traded);
  replay(f.state, ordinary);
});
it("chooses pay for a still productive hardware Territory and really resolves the alternative disposal", () => {
  const f = rustbeltFixture({ seed: "rust-native-upkeep", credits: 1 });
  f.state.runner.maxHandSize = 20;
  const corp = toCorpTurnFromRunnerMain(f.state);
  const due = apply(corp, "corp", (a) => a.type === "end_turn");
  const decision = decide(due, "upkeep");
  expect(decision.choices).toMatchObject({ selectedOptionIds: ["pay"] });
  const kept = play(due, decision.action, decision.choices);
  expect(kept.runner.credits).toBe(0);
  expect(kept.runner.rig.resources).toContain(f.rust);
  const removed = play(due, decision.action, {
    choiceId: due.pendingChoice!.choiceId,
    selectedOptionIds: ["trash"],
  });
  expect(removed.runner.credits).toBe(1);
  expect(removed.runner.heap).toContain(f.rust);
  replay(due, kept);
  replay(due, removed);
});
