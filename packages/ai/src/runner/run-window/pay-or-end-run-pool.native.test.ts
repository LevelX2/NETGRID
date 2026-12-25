import {
  applyAction,
  createGameAfterSetup,
  getLegalActions,
  hashState,
  replayEvents,
} from "@netgrid/engine";
import type { GameState, LegalAction } from "@netgrid/shared";
import { afterEach, expect, it } from "vitest";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { pureEndRunEncounterPayment } from "./run-window-pure-etr-economics";
import { currentPayOrEndRunEncounterFacts } from "../../actions/current-pay-or-end-run-encounter-facts";
import { RealEngineFixtureBuilder } from "../../evaluation/real-engine-fixture-builder";
import {
  resetResidentPlanPortfolioMemory,
  residentPlanPortfolioSnapshot,
} from "../../plans/resident-plan-portfolio-memory";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";
import { assertAiInputIsSideSafe } from "../../simulation/side-safe-input";

afterEach(resetResidentPlanPortfolioMemory);

const runnerDeck = {
  id: "run-pool-payment-runner",
  name: "Synthetic Runner",
  side: "runner" as const,
  identity: 587,
  cards: [
    { id: 310, quantity: 1 },
    { id: 291, quantity: 12 },
  ],
};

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

function encounter() {
  let state = createGameAfterSetup({
    seed: "native-run-pool-payment",
    runnerDeck,
    corpDeck: {
      id: "run-pool-payment-corp",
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
    .withRunnerCredits(0)
    .withRunnerGripSize(4)
    .withRunnerCardInGrip(310)
    .withRezzedCorpIceOnServer("rd", 90);
  state.corp.clicks = 0;
  state = apply(
    state,
    getLegalActions(state, "corp").find((a) => a.type === "end_turn")!,
  );
  state = apply(
    state,
    getLegalActions(state, "runner").find(
      (a) =>
        a.type === "play_event" &&
        a.payload?.serverId === "rd" &&
        state.cardInstances[String(a.payload?.cardId)]?.definitionId === 310,
    )!,
  );
  for (let n = 0; n < 6 && state.run?.phase !== "encounter_ice"; n++) {
    const action = [
      ...getLegalActions(state, "corp"),
      ...getLegalActions(state, "runner"),
    ].find((a) => a.type === "continue_run" || a.type === "decline_rez");
    if (!action) throw Error("missing native approach transition");
    state = apply(state, action);
  }
  expect(state.run?.phase).toBe("encounter_ice");
  expect(state.run?.runnerRunTemporaryCredits?.remaining).toBe(9);
  return state;
}
const decisionInput = (state: GameState) =>
  buildAiDecisionInput(state, "runner", {
    difficulty: "normal",
    ownDeckSnapshot: {
      deckSnapshotId: runnerDeck.id,
      side: "runner",
      cards: runnerDeck.cards.map(({ id, quantity }) => ({
        cardId: id,
        quantity,
      })),
    },
  });

it.each([
  { name: "Runmittel", temporary: 9, liquid: 0 },
  { name: "nur allgemeine Credits", temporary: 0, liquid: 1 },
  { name: "beide leer", temporary: 0, liquid: 0 },
])(
  "binds the native toll from $name without making Run credits liquid",
  ({ temporary, liquid }) => {
    const initial = encounter();
    // Controlled branches begin at exactly this native encounter. Do not
    // attribute these edited starting budgets to the recorded opening.
    initial.runner.credits = liquid;
    initial.run!.runnerRunTemporaryCredits!.remaining = temporary;
    const input = decisionInput(initial);
    expect(assertAiInputIsSideSafe(input)).toBe(true);
    const payment = input.legalActions.find(
      (a) => a.payload?.payOrEndRunSubroutinePayment === 1,
    );
    const decline = input.legalActions.find(
      (a) =>
        a.type === "continue_run" && a.payload?.encounterWillEndRun === true,
    )!;
    const canPay = temporary + liquid > 0;
    expect(Boolean(payment)).toBe(canPay);
    if (payment) {
      // Printed Lucidrine's pool is usable for this run, not liquid.
      // Misleading Access Menus demands precisely one credit.
      expect(initial.cardInstances[initial.run!.encounteredIceId!]!.definitionId).toBe(90);
      const quote = pureEndRunEncounterPayment(input, payment)!;
      expect(quote).toMatchObject({ cost: 1, cashCost: temporary > 0 ? 0 : 1, liquidCreditsAfterPayment: liquid - (temporary > 0 ? 0 : 1) });
      expect(payment.costs).toEqual([{ credits: 1 }]);
      expect(payment.payOrEndRunSubroutineIndexes).toEqual([0]);
      expect(currentPayOrEndRunEncounterFacts(input, payment)).toMatchObject({
        currentCost: 1,
        encounterCost: 1,
        currentSubroutineIndexes: new Set([0]),
        hasLaterHardEndRun: false,
      });
      expect(
        currentPayOrEndRunEncounterFacts(input, {
          ...payment,
          expiresAtStateVersion: initial.stateVersion - 1,
        }),
      ).toBeUndefined();
      expect(
        currentPayOrEndRunEncounterFacts(input, {
          ...payment,
          payOrEndRunSubroutineIndexes: [1],
        }),
      ).toBeUndefined();
      expect(() =>
        currentPayOrEndRunEncounterFacts(input, {
          ...payment,
          payOrEndRunSubroutineIndexes: [0, 0],
        }),
      ).toThrow("Invalid Engine subroutine indexes.");
    }
    const decision = chooseAiAction(input);
    const selected = payment ?? decline;
    expect(decision).toMatchObject({
      actionId: selected.actionId,
      fallbackUsed: false,
      timeoutUsed: false,
    });
    const plan = decision.decisionDebug!.planFirstDecision!;
    if (canPay) {
      expect(
        residentPlanPortfolioSnapshot(input)?.instances.find(
          (x) => x.instanceId === plan.leafExecutorInstanceId,
        )?.moduleId,
      ).toBe("runner.convert_run_window");
      expect(plan.route).toMatchObject({
        actionId: selected.actionId,
        stateVersion: initial.stateVersion,
        stepId: plan.selectedStep.stepId,
        planInstanceId: plan.leafExecutorInstanceId,
      });
    } else {
      expect(plan.leafExecutorInstanceId).toBe("rules.window_resolution");
    }
    const after = apply(initial, selected);
    if (canPay) {
      expect(after.run?.phase).not.toBe("encounter_ice");
      expect(after.run?.runnerRunTemporaryCredits?.remaining).toBe(
        Math.max(0, temporary - 1),
      );
      expect(after.runner.credits).toBe(liquid - (temporary > 0 ? 0 : 1));
    } else {
      expect(after.run).toBeUndefined();
    }
    const replay = replayEvents(
      initial,
      after.eventLog.slice(initial.eventLog.length),
    );
    expect(replay.ok).toBe(true);
    expect(replay.actualFinalStateHash).toBe(hashState(after));
  },
);
