import { afterEach, expect, it } from "vitest";
import { cardSpec as workshop } from "../../../packages/cards/src/specs/maintenance-window/mw_r19_rig-doctor.card-spec";
import { cardSpec as corrosion } from "../../../packages/cards/src/specs/proteus/onr_proteus_083_corrosion.card-spec";
import {
  chooseCorpAction,
  chooseRunnerAction,
} from "../../../packages/ai/src/index";
import { buildAiDecisionInput } from "../../../packages/ai/src/runtime/ai-decision-input";
import { resetResidentPlanPortfolioMemory } from "../../../packages/ai/src/plans/resident-plan-portfolio-memory";
import { AI_HINTS_BY_CARD } from "../../../packages/ai/src/ai-hints";
import {
  actionClickCost,
  actionCreditCost,
} from "../../../packages/ai/src/runtime/action-cost";
import { costProfileForAction } from "../../../packages/ai/src/actions/action-cost-timing";
import { selectedCorpScoreDrawOption } from "../../../packages/ai/src/corp/score/score-draw-choice";
import { corpIceRezSupportOperationHasPositiveCurrentIncome } from "../../../packages/ai/src/corp/defense/corp-defense-rez-support-facts";
import type { GameState, Side } from "../../../packages/shared/src/index";
import {
  apply,
  assertReplay,
  corpDeck,
  definitionId,
  hashState,
  initial,
  installCorp,
  moveRunnerCardToGrip,
  offered,
  operation,
  rezFixture,
  runnerDeck,
  runnerInitial,
  scoreFixture,
  scoreRunnerAgendaForTest,
} from "./fixture";
afterEach(resetResidentPlanPortfolioMemory);
export function nativeInput(state: GameState, side: Side) {
  const deck = side === "corp" ? corpDeck : runnerDeck;
  return buildAiDecisionInput(state, side, {
    difficulty: "hard",
    ownDeckSnapshot: {
      deckSnapshotId: deck.id,
      side,
      cards: deck.cards.map((card) => ({
        cardId: card.id,
        quantity: card.quantity,
      })),
    },
  });
}

it.each([false, true])(
  "uses discounted Corrosion when needed on the visible board (known Wall at HQ: %s)",
  (knownWall) => {
    let corpState = initial();
    if (knownWall) {
      corpState = installCorp(corpState, definitionId("Wall of Static"), "hq");
      // Controlled starting board: HQ's installed Wall is already rezzed and public.
      const wall = corpState.corp.servers.find((server) => server.id === "hq")!
        .ice[0]!;
      Object.assign(corpState.cardInstances[wall]!, {
        rezzed: true,
        faceup: true,
      });
    }
    const before = runnerInitial(true, corpState);
    const breaker = moveRunnerCardToGrip(before, definitionId("Corrosion"));
    const input = nativeInput(before, "runner"),
      hash = hashState(before),
      decision = chooseRunnerAction(input);
    const action = input.legalActions.find(
      (a) => a.actionId === decision.actionId,
    )!;
    expect(hashState(before)).toBe(hash);
    expect(decision.fallbackUsed).toBe(false);
    expect(decision.timeoutUsed).toBe(false);
    const installation = input.legalActions.find(
      (a) => a.type === "install_card" && a.source === breaker,
    )!;
    const discount = workshop.engine.modifiers[0]!.amount;
    const price = Math.max(
      0,
      corrosion.engine.characteristics.numeric.installCost - discount,
    );
    expect(actionClickCost(installation)).toBe(1);
    expect(actionCreditCost(installation)).toBe(price);
    expect(
      installation.costs.some(
        (cost) =>
          cost.trashInstalledCardId !== undefined ||
          cost.derezCardId !== undefined ||
          cost.maintenanceSourceCardId !== undefined ||
          cost.returnProgramToGripCardId !== undefined,
      ),
    ).toBe(false);
    const plan = decision.decisionDebug!.planFirstDecision!;
    expect(plan.route).toMatchObject({
      actionId: action.actionId,
      stateVersion: before.stateVersion,
      planInstanceId: plan.selectedStep!.planInstanceId,
      stepId: plan.selectedStep!.stepId,
    });
    expect(AI_HINTS_BY_CARD.get(647)?.effects).toContainEqual(
      expect.objectContaining({ kind: "install_discount", amount: discount }),
    );
    const after = apply(before, action, decision.selectedChoices);
    if (knownWall) {
      expect(plan.selectedPlan?.moduleId).toBe("runner.rig_and_coverage");
      expect(action.actionId).toBe(installation.actionId);
      expect(after.runner.rig.programs).toContain(breaker);
      expect(after.runner.credits).toBe(before.runner.credits - price);
    } else {
      expect(plan.selectedPlan?.moduleId).toBe("runner.pressure_central");
      expect(action.type).toBe("start_run");
      expect(
        before.corp.servers.find(
          (server) => server.id === action.payload?.serverId,
        )?.ice,
      ).toEqual([]);
      expect(after.runner.grip).toContain(breaker);
    }
    assertReplay(before, after);
  },
);
it.each([3, 1, 0])(
  "scores and resolves its real follow-up under the native score executor at %s cards in R&D",
  (rdCount) => {
    const before = scoreFixture(rdCount),
      input = nativeInput(before, "corp"),
      decision = chooseCorpAction(input);
    const action = input.legalActions.find(
      (a) => a.actionId === decision.actionId,
    )!;
    expect(action.type).toBe("score_agenda");
    const plan = decision.decisionDebug!.planFirstDecision!;
    expect(plan.selectedPlan?.moduleId).toBe("corp.score_agenda");
    expect(plan.route).toMatchObject({
      actionId: action.actionId,
      stateVersion: before.stateVersion,
      planInstanceId: plan.selectedStep!.planInstanceId,
      stepId: plan.selectedStep!.stepId,
    });
    const state = apply(before, action, decision.selectedChoices),
      nextInput = nativeInput(state, "corp"),
      next = chooseCorpAction(nextInput);
    const resolution = nextInput.legalActions.find(
      (a) => a.actionId === next.actionId,
    )!;
    expect(resolution.type).toBe("resolve_choice");
    expect(next.fallbackUsed).toBe(false);
    expect(next.timeoutUsed).toBe(false);
    expect(next.selectedChoices).toMatchObject({
      choiceId: state.pendingChoice!.choiceId,
      selectedOptionIds: [`draw_${Math.max(0, rdCount - 1)}`],
    });
    const after = apply(state, resolution, next.selectedChoices);
    expect(after.winner).toBeFalsy();
    assertReplay(before, after);
  },
);
it("projects every real Switch It On, Please rez credit and uses the native Defense decision path", () => {
  const before = rezFixture("Cerberus", 8),
    action = operation(before)!;
  scoreRunnerAgendaForTest(before, definitionId("Main-Office Relocation"));
  scoreRunnerAgendaForTest(before, definitionId("Corporate Retreat"));
  before.runner.credits = 0;
  expect(costProfileForAction(action).creditCost).toBe(8);
  const input = nativeInput(before, "corp"),
    decision = chooseCorpAction(input),
    selected = input.legalActions.find(
      (a) => a.actionId === decision.actionId,
    )!;
  expect(selected.type).toBe("play_operation");
  expect(before.cardInstances[selected.source]!.definitionId).toBe(649);
  const plan = decision.decisionDebug!.planFirstDecision!;
  expect(plan.selectedPlan?.moduleId).toBe("corp.defend_servers");
  expect(plan.route).toMatchObject({
    actionId: selected.actionId,
    stateVersion: before.stateVersion,
    planInstanceId: plan.selectedStep!.planInstanceId,
    stepId: plan.selectedStep!.stepId,
  });
  expect(decision.fallbackUsed).toBe(false);
  expect(decision.timeoutUsed).toBe(false);
  assertReplay(before, apply(before, selected, decision.selectedChoices));
});
it.each(["source", "amount", "reduction", "missing"])(
  "rejects a broken current Switch It On, Please cost binding: %s",
  (kind) => {
    const action = structuredClone(operation(rezFixture("Cerberus", 8))!);
    if (kind === "source")
      action.payload!.operationRezSourceCardId = "wrong-source";
    if (kind === "amount") action.payload!.operationRezCreditCost = -1;
    if (kind === "reduction") action.payload!.operationRezCreditReduction = 4;
    if (kind === "missing") delete action.payload!.operationRezEffect;
    expect(() => costProfileForAction(action)).toThrow(
      expect.objectContaining({
        code: "invalid_operation_ice_rez_cost",
        owner: "action_semantics",
      }),
    );
  },
);
it.each(["state", "target", "price", "missing"])(
  "rejects a broken current Switch It On, Please downstream quote: %s",
  (kind) => {
    const input = nativeInput(rezFixture("Cerberus", 8), "corp"),
      action = input.legalActions.find((a) => a.type === "play_operation")!;
    const quote = JSON.parse(
      String(action.payload!.operationPaidRezRunQuoteJson),
    );
    if (kind === "state") quote.stateVersion--;
    if (kind === "target") quote.postRez.cardId = "wrong-target";
    if (kind === "price") quote.creditCost--;
    action.payload!.operationPaidRezRunQuoteJson = JSON.stringify(quote);
    if (kind === "missing") delete action.payload!.operationPaidRezRunQuoteJson;
    expect(() =>
      corpIceRezSupportOperationHasPositiveCurrentIncome(input, action),
    ).toThrow();
  },
);
it.each(["source", "options", "version"])(
  "rejects current on-score draw drift: %s",
  (kind) => {
    const before = scoreFixture(3),
      input = nativeInput(before, "corp"),
      decision = chooseCorpAction(input);
    const state = apply(
        before,
        input.legalActions.find((a) => a.actionId === decision.actionId)!,
        decision.selectedChoices,
      ),
      next = nativeInput(state, "corp");
    const action = next.legalActions.find((a) => a.type === "resolve_choice")!,
      request = next.playerView.pendingChoice!;
    if (kind === "source")
      request.source = request.source.replace(/:[^:]+:([0-9]+)$/, ":wrong:$1");
    if (kind === "options") request.options[0]!.value = 3;
    if (kind === "version") request.stateVersion--;
    expect(() =>
      selectedCorpScoreDrawOption(next, action, request, request.options),
    ).toThrow();
  },
);
