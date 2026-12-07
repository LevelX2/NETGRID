import { afterEach, expect, it } from "vitest";
import {
  chooseAiAction,
  buildAiDecisionInput,
} from "../../../packages/ai/src/index";
import {
  resetResidentPlanPortfolioMemory,
  residentPlanPortfolioSnapshot,
} from "../../../packages/ai/src/plans/resident-plan-portfolio-memory";
import { getLegalActions } from "../../../packages/engine/src/index";
import {
  fixture,
  operationTrace,
  apply,
  replayMatches,
  runnerDeck,
  action,
} from "./fixture";
afterEach(resetResidentPlanPortfolioMemory);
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
