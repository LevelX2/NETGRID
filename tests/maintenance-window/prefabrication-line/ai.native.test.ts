import { afterEach, expect, it } from "vitest";
import { chooseAiAction } from "../../../packages/ai/src/index";
import {
  resetResidentPlanPortfolioMemory,
  residentPlanPortfolioSnapshot,
} from "../../../packages/ai/src/plans/resident-plan-portfolio-memory";
import { simulationEngineRuntimeOptions } from "../../../packages/ai/src/simulation/engine-selection";
import { getLegalActions } from "../../../packages/engine/src/index";
import { fixture, advance, apply, nativeInput, AGENDA, BANK } from "./fixture";
import {
  putCorpRootInRemote,
  putCorpIceCopyOnServer,
  moveCorpCardCopyToHq,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
afterEach(resetResidentPlanPortfolioMemory);
it.each([
  [0, "pay"],
  [2, "decline"],
] as const)(
  "values a quoted transfer bank's marginal score need with %i counters before the basic advance",
  (counters, selectedOptionId) => {
    const f = fixture(1, 559);
    putCorpRootInRemote(f.state, AGENDA);
    f.state.cardInstances[f.target]!.advancementCounters = counters;
    const state = advance(f.state, f.target);
    const input = nativeInput(state, "corp");
    expect(
      input.playerView.servers
        .flatMap((s) => s.root)
        .find((c) => c.instanceId === f.target)?.counterBankPreparationQuote,
    ).toBeDefined();
    expect(
      input.playerView.pendingChoice!.options.find((o) => o.id === "pay")!
        .selectable,
    ).not.toBe(false);
    const decision = chooseAiAction(input);
    expect(decision.selectedChoices).toMatchObject({
      selectedOptionIds: [selectedOptionId],
    });
    const portfolio = residentPlanPortfolioSnapshot(input)!;
    expect(
      portfolio.instances.find(
        (i) => i.instanceId === portfolio.executorInstanceId,
      )!.moduleId,
    ).toBe("corp.score_agenda");
    const result = apply(
      state,
      input.legalActions.find((a) => a.actionId === decision.actionId)!,
      decision.selectedChoices,
    );
    expect(result.cardInstances[f.target]!.advancementCounters).toBe(
      counters + 1 + (selectedOptionId === "pay" ? 1 : 0),
    );
  },
);
it("keeps the native Score executor from the basic advance through both copies and the actual winning score", () => {
  const f = fixture(2);
  f.state.corp.clicks = 1;
  f.state.cardInstances[f.target]!.advancementCounters = 1;
  f.state.corpBonusAgendaPoints = 6;
  let state = f.state;
  const input = nativeInput(state, "corp");
  const first = chooseAiAction(input);
  const action = input.legalActions.find((a) => a.actionId === first.actionId)!;
  expect(action.type).toBe("advance_card");
  expect(action.source).toBe(f.target);
  const executor = residentPlanPortfolioSnapshot(input)!.executorInstanceId;
  state = apply(state, action, first.selectedChoices);
  while (state.pendingChoice) {
    const next = nativeInput(state, "corp");
    const decision = chooseAiAction(next);
    expect(residentPlanPortfolioSnapshot(next)!.executorInstanceId).toBe(
      executor,
    );
    state = apply(
      state,
      next.legalActions.find((a) => a.actionId === decision.actionId)!,
      decision.selectedChoices,
    );
  }
  const next = nativeInput(state, "corp");
  const decision = chooseAiAction(next);
  const score = next.legalActions.find(
    (a) => a.actionId === decision.actionId,
  )!;
  expect(score.type).toBe("score_agenda");
  state = apply(state, score, decision.selectedChoices);
  expect(state.winner).toBe("corp");
});
it.each([
  [AGENDA, "corp.score_agenda", 2, "pay"],
  // One Pacifica counter buys one action worth one credit in this position.
  [BANK, "corp.economy", 1, "pay"],
  [BANK, "corp.economy", 2, "decline"],
  [560, "corp.ambush_and_bluff", 2, "pay"],
] as const)(
  "resolves the current price for target %i through %s with %i active copies",
  (targetId, owner, copies, selectedOptionId) => {
    const f = fixture(copies, targetId);
    if (targetId === AGENDA) f.state.corp.clicks = 1;
    let state = advance(f.state, f.target);
    const creditsBeforeOptional = state.corp.credits;
    let executorId: string | undefined;
    while (state.pendingChoice) {
      const input = nativeInput(state, "corp");
      const decision = chooseAiAction(input);
      expect(decision).toMatchObject({
        fallbackUsed: false,
        timeoutUsed: false,
      });
      const action = getLegalActions(state, "corp").find(
        (a) => a.actionId === decision.actionId,
      )!;
      expect(action.type).toBe("resolve_choice");
      const portfolio = residentPlanPortfolioSnapshot(input)!;
      const executor = portfolio.instances.find(
        (i) => i.instanceId === portfolio.executorInstanceId,
      )!;
      expect(executor.moduleId).toBe(owner);
      if (executorId) expect(executor.instanceId).toBe(executorId);
      executorId = executor.instanceId;
      expect(executor.moduleState).toMatchObject({
        signal: {
          normalAdvanceChoice: {
            actionId: action.actionId,
            choiceId: state.pendingChoice.choiceId,
            stateVersion: state.stateVersion,
            targetCardId: f.target,
            selectedOptionId,
          },
        },
      });
      state = apply(state, action, decision.selectedChoices);
    }
    const payments = selectedOptionId === "pay" ? copies : 0;
    expect(state.cardInstances[f.target]!.advancementCounters).toBe(
      1 + payments,
    );
    expect(state.corp.credits).toBe(creditsBeforeOptional - copies * payments);
  },
);
it("binds an explicit decline when the Engine cannot fund the bonus", () => {
  const f = fixture(1);
  f.state.corp.credits = 1;
  f.state.corpBonusAgendaPoints = 6;
  f.state.cardInstances[f.target]!.advancementCounters = 1;
  const state = advance(f.state, f.target);
  const input = nativeInput(state, "corp");
  const decision = chooseAiAction(input);
  const portfolio = residentPlanPortfolioSnapshot(input)!;
  expect(
    portfolio.instances.find(
      (i) => i.instanceId === portfolio.executorInstanceId,
    )!.moduleState,
  ).toMatchObject({
    signal: { terminalScore: false, sameTurnCloseout: false },
  });
  const action = input.legalActions.find(
    (a) => a.actionId === decision.actionId,
  )!;
  const result = apply(state, action, decision.selectedChoices);
  expect(result.pendingChoice).toBeUndefined();
  expect(result.cardInstances[f.target]!.advancementCounters).toBe(2);
  expect(result.winner).toBeNull();
  expect(result.corp.credits).toBe(0);
  expect(decision.selectedChoices).toMatchObject({
    selectedOptionIds: ["decline"],
  });
});

it("funds an actual immediate winning score before the later end-turn obligation", () => {
  const f = fixture(1);
  f.state.corpBonusAgendaPoints = 6;
  f.state.cardInstances[f.target]!.advancementCounters = 1;
  f.state.corp.credits = 4;
  f.state.activeObligationDebtCount = 3;
  let state = advance(f.state, f.target);
  let input = nativeInput(state, "corp");
  let decision = chooseAiAction(input);
  expect(decision.selectedChoices).toMatchObject({
    selectedOptionIds: ["pay"],
  });
  state = apply(
    state,
    input.legalActions.find((a) => a.actionId === decision.actionId)!,
    decision.selectedChoices,
  );
  expect(state.corp.credits).toBe(2);
  input = nativeInput(state, "corp");
  decision = chooseAiAction(input);
  const action = input.legalActions.find(
    (a) => a.actionId === decision.actionId,
  )!;
  expect(action.type).toBe("score_agenda");
  state = apply(state, action, decision.selectedChoices);
  expect(state.winner).toBe("corp");
});

it("declines another overadvance point when the current agenda already wins", () => {
  const f = fixture(1);
  f.state.corpBonusAgendaPoints = 6;
  f.state.cardInstances[f.target]!.advancementCounters = 3;
  let state = advance(f.state, f.target);
  const creditsBeforeOptional = state.corp.credits;
  let input = nativeInput(state, "corp");
  let decision = chooseAiAction(input);
  expect(decision.selectedChoices).toMatchObject({
    selectedOptionIds: ["decline"],
  });
  state = apply(
    state,
    input.legalActions.find((a) => a.actionId === decision.actionId)!,
    decision.selectedChoices,
  );
  expect(state.cardInstances[f.target]!.advancementCounters).toBe(4);
  expect(state.corp.credits).toBe(creditsBeforeOptional);
  input = nativeInput(state, "corp");
  decision = chooseAiAction(input);
  const score = input.legalActions.find(
    (a) => a.actionId === decision.actionId,
  )!;
  expect(score.type).toBe("score_agenda");
  state = apply(state, score, decision.selectedChoices);
  expect(state.winner).toBe("corp");
});

it.each([
  [AGENDA, "corp.score_agenda"],
  [BANK, "corp.economy"],
  [560, "corp.ambush_and_bluff"],
] as const)(
  "%s declines an affordable optional payment to preserve the Engine's mandatory credit obligation under %s",
  (targetId, owner) => {
    const f = fixture(1, targetId);
    f.state.corp.credits = 4;
    f.state.activeObligationDebtCount = 3;
    const state = advance(f.state, f.target);
    const input = nativeInput(state, "corp");
    expect(input.playerView.own.corpEndTurnCreditObligation?.creditsDue).toBe(
      3,
    );
    expect(
      input.playerView.pendingChoice!.options.find((o) => o.id === "pay")!
        .selectable,
    ).not.toBe(false);
    const decision = chooseAiAction(input);
    expect(decision).toMatchObject({
      fallbackUsed: false,
      timeoutUsed: false,
      selectedChoices: { selectedOptionIds: ["decline"] },
    });
    const portfolio = residentPlanPortfolioSnapshot(input)!;
    expect(
      portfolio.instances.find(
        (i) => i.instanceId === portfolio.executorInstanceId,
      )!.moduleId,
    ).toBe(owner);
    const action = input.legalActions.find(
      (a) => a.actionId === decision.actionId,
    )!;
    const result = apply(state, action, decision.selectedChoices);
    expect(result.corp.credits).toBe(3);
    expect(result.cardInstances[f.target]!.advancementCounters).toBe(1);
  },
);

it("reassesses the next copy after the first payment has completed the agenda", () => {
  const f = fixture(2);
  f.state.corp.clicks = 1;
  f.state.cardInstances[f.target]!.advancementCounters = 1;
  let state = advance(f.state, f.target);
  const selected: string[] = [];
  let executorId: string | undefined;
  while (state.pendingChoice) {
    const input = nativeInput(state, "corp");
    const decision = chooseAiAction(input);
    const portfolio = residentPlanPortfolioSnapshot(input)!;
    if (executorId) expect(portfolio.executorInstanceId).toBe(executorId);
    executorId = portfolio.executorInstanceId;
    const selectedIds = decision.selectedChoices?.selectedOptionIds;
    if (!Array.isArray(selectedIds) || typeof selectedIds[0] !== "string")
      throw Error("Missing selected normal advancement option");
    selected.push(selectedIds[0]);
    state = apply(
      state,
      input.legalActions.find((a) => a.actionId === decision.actionId)!,
      decision.selectedChoices,
    );
  }
  expect(selected).toEqual(["pay", "decline"]);
  expect(state.cardInstances[f.target]!.advancementCounters).toBe(3);
});

it("keeps the resident score executor during an affordable nonterminal native advance reward", () => {
  const f = fixture(1, 656);
  for (const server of ["hq", "rd", "r1"] as const) {
    const ice = putCorpIceCopyOnServer(f.state, server, 588);
    Object.assign(f.state.cardInstances[ice]!, { rezzed: true, faceup: true });
  }
  for (const definition of [71, 560, 635]) {
    moveCorpCardCopyToHq(f.state, definition);
  }
  f.state.runner.credits = 0;
  f.state.cardInstances[f.target]!.advancementCounters = 1;
  f.state.corp.clicks = 2;
  f.state.corp.credits = 3;
  f.state.corpBonusAgendaPoints = 6;
  const before = nativeInput(f.state, "corp");
  const first = chooseAiAction(before, {
    ...simulationEngineRuntimeOptions(f.state, "corp"),
    persistTacticalPlanMemory: true,
  });
  const advance = before.legalActions.find(
    (a) => a.actionId === first.actionId,
  )!;
  expect(advance).toMatchObject({ type: "advance_card", source: f.target });
  const executor = residentPlanPortfolioSnapshot(before)!.executorInstanceId;
  const state = apply(f.state, advance, first.selectedChoices);
  expect(state.cardInstances[f.target]!.advancementCounters).toBe(2);
  expect(state.corp.credits).toBe(2);
  const input = nativeInput(state, "corp");
  expect(
    input.playerView.pendingChoice!.options.find((o) => o.id === "pay")!
      .selectable,
  ).not.toBe(false);
  const decision = chooseAiAction(input, {
    ...simulationEngineRuntimeOptions(state, "corp"),
    persistTacticalPlanMemory: true,
  });
  const action = input.legalActions.find(
    (a) => a.actionId === decision.actionId,
  )!;
  expect(action.type).toBe("resolve_choice");
  expect(decision.selectedChoices).toMatchObject({
    selectedOptionIds: ["pay"],
  });
  expect(residentPlanPortfolioSnapshot(input)!.executorInstanceId).toBe(
    executor,
  );
  const result = apply(state, action, decision.selectedChoices);
  expect(result.pendingChoice).toBeUndefined();
  expect(result.cardInstances[f.target]!.advancementCounters).toBe(3);
  expect(result.corp.credits).toBe(1);
  expect(result.corp.clicks).toBe(1);
});
