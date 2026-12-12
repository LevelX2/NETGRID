import { assessRunnerTagCreditInvestment } from "./runner-tag-credit-investment";
import { evaluateRunnerRunTargets } from "../runner-run-target-evaluation";
import { addRezzedCorpRootForTest } from "../../../engine/src/test-fixtures/index-test-helpers";
import {
  moveRunnerCardCopyToGrip,
  removeEverywhere,
  scoreCorpAgendaForTest,
} from "../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import { evaluateRunnerHandDevelopment } from "../runner/hand-development/hand-development-evaluation";
import { currentTagCreditExchangeQuote } from "../actions/runner-tag-credit-exchange-quote";
import { afterEach, expect, it } from "vitest";
import { chooseAiAction } from "../index";
import { buildAiDecisionInput } from "./ai-decision-input";
import { buildAiDecisionInputDto } from "../input-dto";
import {
  resetResidentPlanPortfolioMemory,
  residentPlanPortfolioSnapshot,
} from "../plans/resident-plan-portfolio-memory";
import { releaseAiMatchRuntime } from "./match-runtime-memory";
import { runnerTagCreditSelection } from "../runner/run-window/run-window-tag-credits";
import {
  fixture,
  start as startRun,
  advance,
  apply,
  assertReplay,
  runnerDeck,
} from "../../../../tests/maintenance-window/an-open-tab/fixture";

function inputFor(state: ReturnType<typeof fixture>) {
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
  Object.assign(input, buildAiDecisionInputDto(input));
  return input;
}
afterEach(() => {
  resetResidentPlanPortfolioMemory();
  releaseAiMatchRuntime("an-open-tab-native");
});
it("keeps the offered exchange independent of option order and rejects stale choices", () => {
  const input = inputFor(advance(startRun(fixture())));
  const choice = input.playerView.pendingChoice!;
  const exchange = choice.options.find(
    (option) => option.value === "take_tags",
  )!;
  Object.assign(exchange.metadata!, { creditCost: 42, privateExtra: true });
  const reordered = { ...choice, options: [...choice.options].reverse() };
  const project = (stateVersion: number) =>
    buildAiDecisionInputDto({
      ...input,
      playerView: {
        ...input.playerView,
        pendingChoice: { ...reordered, stateVersion },
      },
    }).playerView.pendingChoice!;
  const projected = project(choice.stateVersion);
  expect(
    projected.options.find((option) => option.value === "take_tags")?.metadata,
  ).toEqual({ tagAmount: 1, creditAmount: 4 });
  const decline = projected.options.find(
    (option) => option.value === "decline",
  );
  expect(decline).toBeDefined();
  expect(decline?.metadata).toBeUndefined();
  expect(() => project(choice.stateVersion - 1)).toThrow(
    /invalid_successful_run_tag_credit_metadata/,
  );
});

it.each([true, false])(
  "natively resolves the source-bound exchange with cleanup capacity %s",
  (recoverable) => {
    const before = fixture(2);
    before.runner.clicks = recoverable ? 4 : 1;
    const input = inputFor(before);
    input.legalActions = input.legalActions.filter(
      (a) => a.type === "start_run" && a.payload?.serverId === "hq",
    );
    const start = chooseAiAction(input);
    const root = start.decisionDebug!.planFirstDecision!.rootPlanInstanceId;
    let state = advance(
      apply(
        before,
        input.legalActions.find((a) => a.actionId === start.actionId)!,
        start.selectedChoices,
      ),
    );
    const choiceInput = inputFor(state);
    const decision = chooseAiAction(choiceInput);
    const action = choiceInput.legalActions.find(
      (a) => a.actionId === decision.actionId,
    )!;
    expect(decision).toMatchObject({ fallbackUsed: false, timeoutUsed: false });
    expect(decision.selectedChoices?.selectedOptionIds).toEqual([
      recoverable ? "take_tags" : "decline",
    ]);
    const debug = decision.decisionDebug!.planFirstDecision!;
    expect(debug.rootPlanInstanceId).toBe(root);
    expect(debug.lane).toBe("engine_window");
    // The exclusive Engine window continues the selected run route.
    // It has an execution origin and no second, independently selected route.
    expect(debug.route).toBeUndefined();
    expect(start.decisionDebug!.planFirstDecision!.route).toMatchObject({
      planInstanceId: debug.leafExecutorInstanceId,
      actionId: start.actionId,
      stateVersion: before.stateVersion,
    });
    expect(debug.executionOrigin).toMatchObject({
      rootPlanInstanceId: root,
      leafPlanInstanceId: debug.leafExecutorInstanceId,
      windowId: state.pendingChoice!.choiceId,
      stateVersion: state.stateVersion,
    });
    expect(decision.selectedChoices?.choiceId).toBe(
      state.pendingChoice!.choiceId,
    );
    expect(debug.selectedStep).toEqual({
      planInstanceId: debug.leafExecutorInstanceId,
      stepId: state.pendingChoice!.choiceId,
    });
    expect(
      residentPlanPortfolioSnapshot(choiceInput)?.runnerOptionalRunChoice,
    ).toMatchObject({
      actionId: action.actionId,
      stateVersion: state.stateVersion,
      choiceId: state.pendingChoice!.choiceId,
      rootPlanInstanceId: root,
      executorInstanceId: debug.leafExecutorInstanceId,
    });
    const tampered = structuredClone(choiceInput);
    const exchange = tampered.playerView.pendingChoice!.options.find(
      (option) => option.value === "take_tags",
    )!;
    exchange.metadata!.creditAmount = 999;
    expect(() => runnerTagCreditSelection(tampered, action)).toThrow();
    state = apply(state, action, decision.selectedChoices);
    expect(state.runner.tags).toBe(recoverable ? 1 : 0);
    expect(state.runner.credits).toBe(
      before.runner.credits + (recoverable ? 4 : 0),
    );
    expect(state.pendingChoice?.source).toBe("successful_run.tags_for_credits");
    const secondInput = inputFor(state);
    const second = chooseAiAction(secondInput);
    expect(second.selectedChoices?.selectedOptionIds).toEqual([
      recoverable ? "take_tags" : "decline",
    ]);
    expect(second.decisionDebug?.planFirstDecision?.rootPlanInstanceId).toBe(
      root,
    );
    state = apply(
      state,
      secondInput.legalActions.find((a) => a.actionId === second.actionId)!,
      second.selectedChoices,
    );
    expect(state.runner.tags).toBe(recoverable ? 2 : 0);
    expect(state.runner.credits).toBe(
      before.runner.credits + (recoverable ? 8 : 0),
    );
    expect(state.run?.breach).toBeDefined();
    assertReplay(before, state);
  },
);

it.each([
  { reaction: false, hand: 1, received: false, take: true },
  { reaction: true, hand: 1, received: false, take: false },
  { reaction: true, hand: 2, received: false, take: true },
  { reaction: true, hand: 1, received: true, take: true },
])(
  "uses the actual first receipt and surviving payout for $reaction/$hand/$received",
  ({ reaction, hand, received, take }) => {
    const before = fixture();
    before.runner.clicks = 4;
    for (const id of [...before.runner.grip]) {
      removeEverywhere(before, id);
      before.runner.stack.push(id);
      before.cardInstances[id]!.zone = { side: "runner", zone: "stack" };
    }
    const copies = Object.values(before.cardInstances)
      .filter(
        (c) =>
          c.definitionId === 734 &&
          !before.runner.rig.resources.includes(c.instanceId),
      )
      .slice(0, hand);
    for (const c of copies) {
      removeEverywhere(before, c.instanceId);
      before.runner.grip.push(c.instanceId);
      c.zone = { side: "runner", zone: "grip" };
    }
    if (reaction) {
      addRezzedCorpRootForTest(before, 724, "r1", "first_tag");
      scoreCorpAgendaForTest(before, 724);
    }
    if (received) before.runnerTagReceiptTurnSerial = before.turnSerial!;
    const startInput = inputFor(before),
      head = chooseAiAction(startInput);
    const startAction = startInput.legalActions.find(
      (a) => a.actionId === head.actionId,
    )!;
    expect(startAction.type).toBe("start_run"); // All normal competitors remain present.
    let state = advance(apply(before, startAction, head.selectedChoices));
    const current = inputFor(state),
      decision = chooseAiAction(current);
    expect(decision.selectedChoices?.selectedOptionIds).toEqual([
      take ? "take_tags" : "decline",
    ]);
    expect(decision.decisionDebug?.planFirstDecision?.rootPlanInstanceId).toBe(
      head.decisionDebug?.planFirstDecision?.rootPlanInstanceId,
    );
    const action = current.legalActions.find(
      (a) => a.actionId === decision.actionId,
    )!;
    const q = currentTagCreditExchangeQuote(action)!;
    expect(q.complete).toBe(true);
    const corrupt = structuredClone(current);
    corrupt.legalActions[0]!.runnerTagCreditExchangeQuote!.stateVersion--;
    expect(() =>
      runnerTagCreditSelection(corrupt, corrupt.legalActions[0]!),
    ).toThrow();
    state = apply(state, action, decision.selectedChoices);
    expect(state.winner).toBeNull();
    expect(state.runner.tags).toBe(take ? 1 : 0);
    expect(state.runner.credits).toBe(before.runner.credits + (take ? 4 : 0));
    expect(state.runner.grip.length).toBe(
      hand - (reaction && !received && take ? 2 : 0),
    );
    assertReplay(before, state);
  },
);

it.each([2, 3, 6, 10])(
  "admits the funded hand setup without overriding better native pressure at %i credits",
  (credits) => {
    const before = fixture(0);
    before.runner.credits = credits;
    before.runner.clicks = 4;
    for (const id of [...before.runner.grip]) {
      removeEverywhere(before, id);
      before.runner.stack.push(id);
      before.cardInstances[id]!.zone = { side: "runner", zone: "stack" };
    }
    const source = moveRunnerCardCopyToGrip(before, 734);
    const current = inputFor(before),
      evaluation = evaluateRunnerHandDevelopment({ input: current }).find(
        (e) => e.cardInstanceId === source,
      )!;
    expect(evaluation.persistentInstallEvaluation?.engineAssessment.kind).toBe(
      "successful_run_followup_engine",
    );
    expect(evaluation.activationPrerequisites).toContainEqual({
      kind: "first_successful_run",
      satisfied: true,
    });
    expect(
      assessRunnerTagCreditInvestment(
        current,
        evaluation,
        evaluateRunnerRunTargets({ input: current }),
      ),
    ).toMatchObject({ admitted: true });
    const d = chooseAiAction(current),
      a = current.legalActions.find((a) => a.actionId === d.actionId)!;
    expect(a.type).toBe("start_run");
    const setup = residentPlanPortfolioSnapshot(current)?.instances.find(
      (p) =>
        p.moduleId === "runner.develop_board_and_hand" &&
        p.dedupeKey === `card:${source}`,
    );
    expect(setup?.moduleState).toMatchObject({
      signal: { definitionId: 734 },
    });
  },
);

it("pays the admitted source before the independently selected native Run and receipt", () => {
  const before = fixture(0);
  before.runner.credits = 3;
  before.runner.clicks = 4;
  for (const id of [...before.runner.grip]) {
    removeEverywhere(before, id);
    before.runner.stack.push(id);
    before.cardInstances[id]!.zone = { side: "runner", zone: "stack" };
  }
  const source = moveRunnerCardCopyToGrip(before, 734),
    current = inputFor(before);
  const evaluation = evaluateRunnerHandDevelopment({ input: current }).find(
    (e) => e.cardInstanceId === source,
  )!;
  expect(
    assessRunnerTagCreditInvestment(
      current,
      evaluation,
      evaluateRunnerRunTargets({ input: current }),
    ),
  ).toMatchObject({ admitted: true });
  // Controlled execution of the admitted setup; the test above preserves the
  // global scheduler's independently stronger pressure choice.
  const install = current.legalActions.find(
    (a) => a.actionId === evaluation.legalActionId,
  )!;
  let state = apply(before, install);
  expect(state.runner.credits).toBe(1);
  const runInput = inputFor(state),
    run = chooseAiAction(runInput),
    runAction = runInput.legalActions.find((a) => a.actionId === run.actionId)!;
  expect(runAction.type).toBe("start_run");
  state = advance(apply(state, runAction, run.selectedChoices));
  const choiceInput = inputFor(state),
    choice = chooseAiAction(choiceInput);
  expect(choice.selectedChoices?.selectedOptionIds).toEqual(["take_tags"]);
  state = apply(
    state,
    choiceInput.legalActions.find((a) => a.actionId === choice.actionId)!,
    choice.selectedChoices,
  );
  expect(state.runner.tags).toBe(1);
  expect(state.runner.credits).toBe(5);
  assertReplay(before, state);
});

it.each(["lethal", "late", "no_cleanup_click"] as const)(
  "keeps the affordable install unchosen when setup is %s",
  (reason) => {
    let before = fixture(0);
    before.runner.credits = 6;
    before.runner.clicks = reason === "no_cleanup_click" ? 2 : 4;
    const source = moveRunnerCardCopyToGrip(before, 734);
    if (reason === "lethal") {
      addRezzedCorpRootForTest(before, 724, "r1", "unsafe_setup");
      scoreCorpAgendaForTest(before, 724);
      for (const id of before.runner.grip.filter((id) => id !== source)) {
        removeEverywhere(before, id);
        before.runner.stack.push(id);
        before.cardInstances[id]!.zone = { side: "runner", zone: "stack" };
      }
    }
    if (reason === "late") before.runnerTurnRunHistory!.current = ["hq"];
    const input = inputFor(before),
      evaluation = evaluateRunnerHandDevelopment({ input }).find(
        (e) => e.cardInstanceId === source,
      )!;
    expect(
      input.legalActions.some(
        (a) => a.type === "install_card" && a.source === source,
      ),
    ).toBe(true);
    expect(
      assessRunnerTagCreditInvestment(
        input,
        evaluation,
        evaluateRunnerRunTargets({ input }),
      ),
    ).toMatchObject({ admitted: false });
    const decision = chooseAiAction(input);
    expect(decision.actionId).not.toBe(evaluation.legalActionId);
  },
);
