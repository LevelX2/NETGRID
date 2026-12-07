import { addRezzedCorpRootForTest } from "../../../engine/src/test-fixtures/index-test-helpers";
import { scoreCorpAgendaForTest } from "../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import { planBoundRunnerTraceStartFailureOption } from "../runner/run-window/run-window-trace-continuation";
import { addRezzedCorpIceForTest } from "../../../engine/src/test-fixtures/index-test-helpers";
import { afterEach, expect, it } from "vitest";
import { chooseAiAction, buildAiDecisionInput } from "../index";
import {
  resetResidentPlanPortfolioMemory,
  residentPlanPortfolioSnapshot,
} from "../plans/resident-plan-portfolio-memory";
import { getLegalActions } from "../../../engine/src/index";
import {
  fixture,
  operationTrace,
  beginTrace,
  select,
  apply,
  replayMatches,
  runnerDeck,
  action,
} from "../../../../tests/maintenance-window/ventriloquist/fixture";
afterEach(() => {
  resetResidentPlanPortfolioMemory();
});
function input(state: ReturnType<typeof fixture>["state"]) {
  return buildAiDecisionInput(state, "runner", {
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
}
it.each([false, true])(
  "resolves native out-of-run reactions through the Rules owner (automatic=%s)",
  (crash) => {
    const f = fixture(crash ? [1219, 1219, 48] : [1219, 1219]);
    f.state.runner.credits = 0;
    f.state.corp.credits = 4;
    const opened = operationTrace(f);
    let s = opened.state;
    const oldChoice = s.pendingChoice!.choiceId;
    for (let n = 0; s.trace?.status === "start_reaction" && n < 3; n++) {
      const current = input(s),
        d = chooseAiAction(current);
      expect(d.fallbackUsed || d.timeoutUsed).toBe(false);
      expect(d.selectedChoices?.choiceId).toBe(s.pendingChoice!.choiceId);
      expect(d.decisionDebug?.planFirstDecision?.leafExecutorInstanceId).toBe(
        "rules.window_resolution",
      );
      const a = getLegalActions(s, "runner").find(
        (a) => a.actionId === d.actionId,
      )!;
      expect(a.actionId).toBe(
        current.playerView.trace!.startReactionQuote!.actionId,
      );
      expect(d.selectedChoices?.selectedOptionIds).toEqual(
        crash ? ["pass"] : [expect.stringMatching(/^trace_start_link_/)],
      );
      s = apply(s, a, d.selectedChoices);
    }
    expect(s.pendingChoice!.choiceId).not.toBe(oldChoice);
    expect(s.trace?.status).toBe("corp_bid");
    expect(s.trace?.startLinkBonuses?.length ?? 0).toBe(crash ? 0 : 2);
    replayMatches(opened.before, s);
  },
);
it("rejects a missing current support quote instead of silently passing", () => {
  const f = fixture();
  const current = input(operationTrace(f).state);
  delete current.playerView.own.runnerTraceSupportQuote;
  expect(() => chooseAiAction(current)).toThrow(
    expect.objectContaining({
      code: "engine_quote_contract_failed",
      context: expect.objectContaining({
        owner: "rules_contract",
        removalCondition: expect.stringContaining("runnerTraceSupportQuote"),
      }),
    }),
  );
});

it("keeps the native Run executor when declining an unnecessary link reaction", () => {
  // Establish a real run invocation through chooseAiAction; limit this fixture
  // to its actual HQ route, not a synthetic choice or fabricated plan.
  const f = fixture();
  f.state.runner.credits = 20;
  f.state.corp.credits = 3;
  const current = input(f.state);
  current.legalActions = current.legalActions.filter(
    (a) => a.type === "start_run" && a.payload?.serverId === "hq",
  );
  current.playerView.legalActions = current.legalActions;
  const d = chooseAiAction(current);
  const a = getLegalActions(f.state, "runner").find(
    (a) => a.actionId === d.actionId,
  )!;
  let s = apply(f.state, a, d.selectedChoices);
  const origin = residentPlanPortfolioSnapshot(current)!;
  s = apply(
    s,
    action(s, "corp", (a) => a.type === "rez_ice"),
  );
  for (let n = 0; !s.trace && n < 8; n++) {
    const i = input(s),
      d = chooseAiAction(i);
    s = apply(
      s,
      getLegalActions(s, "runner").find((a) => a.actionId === d.actionId)!,
      d.selectedChoices,
    );
  }
  expect(s.trace?.status).toBe("start_reaction");
  const i = input(s),
    beforeChoice = residentPlanPortfolioSnapshot(i)!,
    result = chooseAiAction(i);
  const retained = residentPlanPortfolioSnapshot(i)!;
  expect(retained.rootForegroundInstanceId).toBe(
    origin.rootForegroundInstanceId,
  );
  expect(retained.executorInstanceId).toBe(beforeChoice.executorInstanceId);
  expect(
    retained.instances.find((p) => p.instanceId === retained.executorInstanceId)
      ?.moduleId,
  ).toBe("runner.convert_run_window");
  expect(result.selectedChoices!.selectedOptionIds).toEqual(["pass"]);
  const next = apply(
    s,
    getLegalActions(s, "runner").find((a) => a.actionId === result.actionId)!,
    result.selectedChoices,
  );
  expect(
    next.cardInstances[f.installed[1219]![0]!]!.maintenance,
  ).toBeUndefined();
  replayMatches(f.state, next);
});

it.each([
  { copies: 1, credits: 4, use: false },
  { copies: 2, credits: 4, use: true },
])(
  "preserves the known remaining decoder path after payment and bid with $copies copies/$credits credits",
  ({ copies, credits, use }) => {
    const f = fixture(Array.from({ length: copies }, () => 1219));
    const gate = addRezzedCorpIceForTest(f.state, 93, "hq", "remaining_gate");
    f.state.corp.servers.find((s) => s.id === "hq")!.ice = [gate, f.ice];
    f.state.corp.credits = 2;
    f.state.runner.credits = credits;
    f.state.runner.clicks = 4;
    const baseline = structuredClone(f.state);
    // Controlled Run invocation: this test compares the bound current reaction,
    // not the opening preference between HQ and the unprotected other centrals.
    const startInput = input(f.state);
    startInput.legalActions = startInput.legalActions.filter(
      (a) => a.type === "start_run" && a.payload?.serverId === "hq",
    );
    startInput.playerView.legalActions = startInput.legalActions;
    const start = chooseAiAction(startInput);
    let state = apply(
      f.state,
      startInput.legalActions.find((a) => a.actionId === start.actionId)!,
      start.selectedChoices,
    );
    for (let n = 0; !state.trace && n < 10; n++)
      state = apply(
        state,
        action(
          state,
          state.activeSide,
          (a) =>
            a.type === "rez_ice" ||
            a.type === "continue_run" ||
            a.type === "decline_rez",
        ),
      );
    const current = input(state),
      decision = chooseAiAction(current);
    expect(decision.fallbackUsed || decision.timeoutUsed).toBe(false);
    expect(decision.decisionDebug?.planFirstDecision?.rootPlanInstanceId).toBe(
      start.decisionDebug?.planFirstDecision?.rootPlanInstanceId,
    );
    expect(decision.selectedChoices?.selectedOptionIds).toEqual(
      use ? [expect.stringMatching(/^trace_start_link_/)] : ["pass"],
    );
    state = apply(
      state,
      current.legalActions.find((a) => a.actionId === decision.actionId)!,
      decision.selectedChoices,
    );
    for (let n = 0; state.trace && n < 12; n++) {
      const choice = state.pendingChoice!;
      const option =
        choice.options.find((o) => o.id === "pass") ??
        choice.options.find(
          (o) => o.id === (use && choice.side === "runner" ? "bid_1" : "bid_0"),
        );
      expect(option).toBeDefined();
      state = select(state, option!.id);
    }
    for (let n = 0; state.run && !state.run.successful && n < 12; n++) {
      const legal = getLegalActions(state, state.activeSide);
      const next =
        legal.find((a) => a.type === "break_subroutine") ??
        legal.find(
          (a) => a.type === "continue_run" || a.type === "decline_rez",
        );
      if (!next) throw Error("No native remaining path action");
      state = apply(state, next);
    }
    expect(state.run?.successful).toBe(true);
    expect(state.runner.tags).toBe(use ? 0 : 1);
    expect(
      f.installed[1219]!.filter((id) => state.cardInstances[id]!.maintenance),
    ).toHaveLength(use ? 1 : 0);
    replayMatches(baseline, state);
  },
);

it("reserves the bid before declaring the remaining decoder break funded", () => {
  const f = fixture([1219, 1219]);
  const gate = addRezzedCorpIceForTest(f.state, 93, "hq", "bid_reserve_gate");
  f.state.corp.servers.find((s) => s.id === "hq")!.ice = [gate, f.ice];
  f.state.corp.credits = 2;
  f.state.runner.credits = 1;
  const state = beginTrace(f),
    current = input(state);
  expect(
    planBoundRunnerTraceStartFailureOption(
      current,
      current.playerView.pendingChoice!,
    )?.optionId,
  ).toBe("pass");
});

it.each(["net", "first_tag"] as const)(
  "keeps immediate survival above losing access for %s damage",
  (kind) => {
    const f = fixture();
    f.state.corp.credits = 2;
    f.state.runner.credits = 4;
    for (const id of f.state.runner.grip.splice(1)) {
      f.state.runner.stack.push(id);
      f.state.cardInstances[id]!.zone = { side: "runner", zone: "stack" };
    }
    const gate = addRezzedCorpIceForTest(f.state, 93, "hq", "survival_gate");
    f.state.corp.servers.find((s) => s.id === "hq")!.ice = [gate, f.ice];
    if (kind === "first_tag") {
      addRezzedCorpRootForTest(f.state, 724, "r1", "trace_tag_damage");
      scoreCorpAgendaForTest(f.state, 724);
    }
    const state = beginTrace(f);
    // Controlled variation of the supported frozen Trace effect; the tag case
    // keeps the original printed source and real scored first-receipt reaction.
    if (kind === "net")
      state.trace!.successEffect = { type: "net_damage", amount: 5 };
    const current = input(state),
      q = current.playerView.trace!.startReactionQuote!;
    expect(q.successOutcome).toEqual({
      complete: true,
      allOutcomesFlatline: true,
    });
    const selected = planBoundRunnerTraceStartFailureOption(
      current,
      current.playerView.pendingChoice!,
    );
    expect(selected?.optionId).toMatch(/^trace_start_link_/);
  },
);
