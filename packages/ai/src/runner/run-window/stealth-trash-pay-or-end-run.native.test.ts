import {
  applyAction,
  createGameAfterSetup,
  getLegalActions,
  hashState,
  replayEvents,
  validateGameState,
} from "@netgrid/engine";
import type { GameState, LegalAction } from "@netgrid/shared";
import { afterEach, expect, it } from "vitest";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { RealEngineFixtureBuilder } from "../../evaluation/real-engine-fixture-builder";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";
import { pureEndRunEncounterPayment } from "./run-window-pure-etr-economics";
import { assessStealthTrash } from "./stealth-trash-assessment";

afterEach(resetResidentPlanPortfolioMemory);

function apply(state: GameState, action: LegalAction) {
  const result = applyAction(state, {
    matchId: state.matchId,
    side: action.side,
    actionId: action.actionId,
    clientKnownStateVersion: state.stateVersion,
  });
  if (!result.ok)
    throw Error(
      `${action.type}: ${result.error.code}: ${result.error.message}`,
    );
  return result.state;
}

it("keeps native stealth-trash preparation separate from a payable ETR", () => {
  // Synthetic predecessor: real installations and an actual rezzed toll.
  const runnerDeck = {
    id: "stealth-trash-pay-or-end-run",
    name: "Synthetic Runner",
    side: "runner" as const,
    identity: 587,
    cards: [
      { id: 1189, quantity: 1 },
      { id: 1188, quantity: 1 },
      { id: 291, quantity: 12 },
    ],
  };
  let state = createGameAfterSetup({
    seed: "native-stealth-trash-pay-or-end-run",
    runnerDeck,
    corpDeck: {
      id: "stealth-trash-corp",
      name: "Synthetic Corp",
      side: "corp",
      identity: 3,
      cards: [
        { id: 90, quantity: 1 },
        { id: 596, quantity: 12 },
      ],
    },
  });
  state = apply(
    state,
    getLegalActions(state, "corp").find((a) => a.type === "mandatory_draw")!,
  );
  RealEngineFixtureBuilder.forState(state)
    .withRunnerCredits(23)
    .withRunnerCardInGrip(1188)
    .withRunnerCardInGrip(1189)
    .withRezzedCorpIceOnServer("rd", 90);
  state.corp.clicks = 0;
  state = apply(
    state,
    getLegalActions(state, "corp").find((a) => a.type === "end_turn")!,
  );
  for (const id of [1188, 1189]) {
    const card = state.runner.grip.find(
      (i) => state.cardInstances[i]!.definitionId === id,
    )!;
    state = apply(
      state,
      getLegalActions(state, "runner").find(
        (a) => a.type === "install_card" && a.source === card,
      )!,
    );
  }
  const stealth = state.runner.rig.programs.find(
    (i) => state.cardInstances[i]!.definitionId === 1188,
  )!;
  const ninja = state.runner.rig.programs.find(
    (i) => state.cardInstances[i]!.definitionId === 1189,
  )!;
  // Explicit controlled preload for two native pumps, not an installed-card rule assertion.
  state.cardInstances[stealth]!.counters!.bit = 4;
  state = apply(
    state,
    getLegalActions(state, "runner").find(
      (a) => a.type === "start_run" && a.payload?.serverId === "rd",
    )!,
  );
  for (let n = 0; n < 6 && state.run?.phase !== "encounter_ice"; n++) {
    const offer = [
      ...getLegalActions(state, "corp"),
      ...getLegalActions(state, "runner"),
    ].find((a) => a.type === "continue_run" || a.type === "decline_rez");
    if (!offer) throw Error("Missing native approach transition");
    state = apply(state, offer);
  }
  expect(state.run?.phase).toBe("encounter_ice");
  expect(validateGameState(state).ok).toBe(true);
  const input = buildAiDecisionInput(state, "runner", {
    difficulty: "hard",
    ownDeckSnapshot: {
      deckSnapshotId: runnerDeck.id,
      side: "runner",
      cards: runnerDeck.cards.map((c) => ({
        cardId: c.id,
        quantity: c.quantity,
      })),
    },
  });
  const pump = input.legalActions.find(
    (a) => a.type === "pump_breaker" && a.source === ninja,
  )!;
  const pay = input.legalActions.find(
    (a) => a.payload?.payOrEndRunSubroutinePayment === 1,
  )!;
  expect(pump?.payload?.stealthTrashPrepSourceId).toBe(ninja);
  expect(assessStealthTrash(input, pump)?.admissible).toBe(true);
  expect(pureEndRunEncounterPayment(input, pump)).toBeUndefined();
  expect(pureEndRunEncounterPayment(input, pay)?.cost).toBe(1);
  const decision = chooseAiAction(input);
  expect(decision).toMatchObject({
    actionId: pay.actionId,
    fallbackUsed: false,
  });
  const after = apply(state, pay);
  expect(after.run?.phase).toBe("movement");
  expect(after.runner.credits).toBe(state.runner.credits - 1);
  expect(after.runner.rig.programs).toEqual(state.runner.rig.programs);
  const stored = state.cardInstances[stealth]!.counters!.bit;
  expect(typeof stored).toBe("number");
  expect(after.cardInstances[stealth]!.counters!.bit).toBe(stored);
  const replay = replayEvents(
    state,
    after.eventLog.slice(state.eventLog.length),
  );
  expect(replay.ok).toBe(true);
  expect(replay.actualFinalStateHash).toBe(hashState(after));
});
