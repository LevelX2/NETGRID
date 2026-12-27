import { afterEach, describe, expect, it } from "vitest";
import {
  applyAction,
  getLegalActions,
  hashState,
  replayEvents,
  validateGameState,
} from "@netgrid/engine";
import { DEMO_DECKS, type GameState } from "@netgrid/shared";
import {
  apply,
  onrV1Game,
} from "../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import {
  addCorpCardToHqForTest,
  addRezzedCorpIceForTest,
  addRezzedCorpRootForTest,
} from "../../../engine/src/test-fixtures/index-test-helpers";
import { buildAiDecisionInput } from "./ai-decision-input";
import { chooseAiAction } from "../ai-runtime-public-entrypoints";
import {
  resetResidentPlanPortfolioMemory,
  residentPlanPortfolioSnapshot,
} from "../plans/resident-plan-portfolio-memory";
import type { EconomyState } from "../corp/economy/economy-types";
import {
  resolveCorpLiquidGainWindow,
  selectedCorpLiquidGainOption,
} from "../corp/economy/liquid-gain-continuation";

afterEach(resetResidentPlanPortfolioMemory);

function inputFor(state: GameState) {
  return buildAiDecisionInput(state, "corp", {
    difficulty: "hard",
    ownDeckSnapshot: {
      deckSnapshotId: "security-pays-ai",
      side: "corp",
      cards: [
        { cardId: 690, quantity: 3 },
        { cardId: 541, quantity: 1 },
        ...DEMO_DECKS.demo_corp_001.cards.map((c) => ({
          cardId: c.id,
          quantity: c.quantity,
        })),
      ],
    },
    eventTail: state.eventLog,
  });
}
function fixture(bonus = true, debt = 0) {
  const state = apply(
    onrV1Game("security-pays-ai"),
    "corp",
    (a) => a.type === "mandatory_draw",
  );
  const operation = addCorpCardToHqForTest(state, 690, "security_pays_ai");
  if (bonus) {
    const ice = addRezzedCorpIceForTest(state, 465, "hq", "private_ai_ice");
    state.cardInstances[ice]!.rezzed = false;
    state.cardInstances[ice]!.faceup = false;
  }
  addRezzedCorpRootForTest(state, 541, "r1", "ai_firm");
  for (const id of [...state.corp.hq]) {
    if (id === operation) continue;
    state.corp.hq = state.corp.hq.filter((card) => card !== id);
    state.corp.rd.push(id);
    state.cardInstances[id]!.zone = { side: "corp", zone: "rd" };
  }
  state.corp.credits = 0;
  if (debt > 0)
    state.actionEconomy = {
      ...state.actionEconomy,
      corpCreditForfeitDebt: { remaining: debt },
    };
  return { state, operation };
}
function begin(bonus = true, debt = 0) {
  const { state: before, operation } = fixture(bonus, debt);
  const input = inputFor(before);
  const decision = chooseAiAction(input);
  const action = getLegalActions(before, "corp").find(
    (a) => a.actionId === decision.actionId,
  )!;
  expect(action).toMatchObject({ source: operation, type: "play_operation" });
  expect(decision.fallbackUsed || decision.timeoutUsed).toBe(false);
  const portfolio = residentPlanPortfolioSnapshot(input)!;
  const executor = portfolio.instances.find(
    (p) => p.instanceId === portfolio.executorInstanceId,
  )!;
  expect(executor.moduleId).toBe("corp.economy");
  const binding = (executor.moduleState as EconomyState)
    .liquidGainContinuation!;
  expect(binding).toMatchObject({
    sourceActionId: action.actionId,
    sourceCardInstanceId: operation,
    rootPlanInstanceId: portfolio.rootForegroundInstanceId,
    executorInstanceId: portfolio.executorInstanceId,
    routeKey: portfolio.turnPlanExecutionLease!.routeKey,
    grossCredits: bonus ? 4 : 2,
  });
  expect(binding.stepId.length).toBeGreaterThan(0);
  const result = applyAction(before, {
    matchId: before.matchId,
    side: "corp",
    actionId: action.actionId,
    clientKnownStateVersion: before.stateVersion,
  });
  if (!result.ok) throw Error(result.error.message);
  return { before, state: result.state, binding };
}

describe("Security Pays native Economy continuation", () => {
  it.each([
    [false, 0],
    [true, 0],
    [true, 2],
  ] as const)(
    "keeps the selected liquidity route through Investment Firm, bonus %s, debt %i",
    (bonus, debt) => {
      let { state, before } = begin(bonus, debt);
      const original = residentPlanPortfolioSnapshot(inputFor(state))!;
      const originalExecutor = original.executorInstanceId;
      const originalBinding = (
        original.instances.find((p) => p.instanceId === originalExecutor)!
          .moduleState as EconomyState
      ).liquidGainContinuation!;
      {
        expect(state.pendingChoice).toMatchObject({
          source: `investment_firm.credit_gain:${state.stateVersion}`,
          resolutionKind: "corp_credit_gain_allocation",
        });
        const input = inputFor(state);
        const action = input.legalActions.find(
          (a) => a.type === "resolve_choice",
        )!;
        const decision = chooseAiAction(input);
        expect(decision.fallbackUsed || decision.timeoutUsed).toBe(false);
        expect(decision.actionId).toBe(action.actionId);
        expect(decision.selectedChoices).toEqual({
          choiceId: state.pendingChoice!.choiceId,
          selectedOptionIds: ["redirect_0"],
        });
        const portfolio = residentPlanPortfolioSnapshot(input)!;
        expect(portfolio.executorInstanceId).toBe(originalExecutor);
        expect(portfolio.rootForegroundInstanceId).toBe(
          original.rootForegroundInstanceId,
        );
        const binding = (
          portfolio.instances.find((p) => p.instanceId === originalExecutor)!
            .moduleState as EconomyState
        ).liquidGainContinuation!;
        expect(binding.stepId).toBe(originalBinding.stepId);
        expect(binding.routeKey).toBe(originalBinding.routeKey);
        expect(JSON.stringify(input.playerView.opponent)).not.toContain(
          "private_ai_ice",
        );
        const result = applyAction(state, {
          matchId: state.matchId,
          side: "corp",
          actionId: decision.actionId!,
          clientKnownStateVersion: state.stateVersion,
          selectedChoices: decision.selectedChoices!,
        });
        if (!result.ok) throw Error(result.error.message);
        state = result.state;
      }
      expect(state.pendingChoice).toBeUndefined();
      expect(state.corp.credits).toBe((bonus ? 4 : 2) - debt);
      if (debt > 0)
        expect(state.actionEconomy?.corpCreditForfeitDebt).toBeUndefined();
      expect(validateGameState(state)).toEqual({ ok: true, errors: [] });
      expect(
        replayEvents(before, state.eventLog.slice(before.eventLog.length)),
      ).toMatchObject({ ok: true, actualFinalStateHash: hashState(state) });
    },
  );

  it.each(["missing_owner", "wrong_source", "stale_options"] as const)(
    "rejects %s instead of choosing an unbound zero allocation",
    (mode) => {
      const { state } = begin();
      const input = inputFor(state);
      if (mode === "missing_owner") resetResidentPlanPortfolioMemory();
      if (mode === "wrong_source")
        input.playerView.publicEvents.at(
          -1,
        )!.publicPayload.creditGainReplacement!.opened!.sourceDefinitionId =
          541;
      if (mode === "stale_options")
        input.legalActions[0]!.choiceRequirements![0]!.optionIds = [
          "redirect_0",
        ];
      expect(() => chooseAiAction(input)).toThrow(/window_origin_missing/);
    },
  );

  it("reports a missing Engine offer as a structured continuation failure", () => {
    const { state } = begin();
    const input = inputFor(state);
    const portfolio = residentPlanPortfolioSnapshot(input)!;
    input.legalActions = [];
    expect(() =>
      resolveCorpLiquidGainWindow(
        { input, actionCandidates: [], turnKey: "security-pays" },
        portfolio,
      ),
    ).toThrow(/window_origin_missing/);
  });

  it("does not let the payload resolver invent a choice before Economy binds it", () => {
    const { state } = begin();
    const input = inputFor(state);
    const portfolio = residentPlanPortfolioSnapshot(input)!;
    expect(() =>
      selectedCorpLiquidGainOption(input, input.legalActions[0]!, portfolio),
    ).toThrow(/window_origin_missing/);
  });
});
