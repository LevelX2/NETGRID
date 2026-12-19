import { afterEach, expect, it } from "vitest";
import {
  applyAction,
  createGameAfterSetup,
  hashState,
  replayEvents,
} from "@netgrid/engine";
import type { GameState } from "@netgrid/shared";
import { toRunnerTurn } from "../../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import {
  standardDeck,
  deckDefinition,
} from "../../simulation/last-call-at-rd.test-support";
import { RealEngineFixtureBuilder } from "../../evaluation/real-engine-fixture-builder";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";
import { evaluateRunnerRunTargets } from "../../runner-run-target-evaluation";

afterEach(resetResidentPlanPortfolioMemory);
const deck = standardDeck("standard_runner_umweg_uebers_archiv");

function fixture(
  ice: number,
  clicks = 3,
  credits = 19,
  target: "hq" | "rd" = "rd",
) {
  const corp = deckDefinition(standardDeck("standard_corp_schichtwechsel"));
  const state = toRunnerTurn(
    createGameAfterSetup({
      seed: "installed-role-path",
      rulesFormatId: "revised_constructed",
      runnerDeck: deckDefinition(deck),
      corpDeck: {
        ...corp,
        cards: corp.cards.map((c) => (c.id === 654 ? { ...c, id: ice } : c)),
      },
    }),
  );
  RealEngineFixtureBuilder.forState(state)
    .withRunnerGripSize(0)
    .withRunnerCardInGrip(711)
    .withRunnerCardInGrip(ice === 457 ? 710 : 712)
    .withRunnerCardInGrip(668)
    .withRunnerCardInGrip(1221)
    .withRunnerProgramInstalled(1220)
    .withRunnerCredits(credits)
    .withRunnerClicks(clicks)
    .withRezzedCorpIceOnServer(target, ice);
  if (ice !== 457)
    RealEngineFixtureBuilder.forState(state).withRezzedCorpIceOnServer(
      target === "hq" ? "rd" : "hq",
      622,
    );
  state.turnSerial = 23;
  state.runner.memoryUsed = 1;
  return state;
}
function decide(state: GameState) {
  const input = buildAiDecisionInput(state, "runner", {
    difficulty: "hard",
    ownDeckSnapshot: {
      deckSnapshotId: deck.standardDeckId,
      side: "runner",
      cards: deck.cards,
    },
  });
  const decision = chooseAiAction(input);
  const plan = decision.decisionDebug!.planFirstDecision!;
  const action = input.legalActions.find(
    (a) => a.actionId === decision.actionId,
  )!;
  const rd = evaluateRunnerRunTargets({ input }).find(
    (q) =>
      q.targetServerId === "rd" &&
      q.runActionProjection?.sourceKind === "basic_action",
  )!;
  expect(decision).toMatchObject({ fallbackUsed: false, timeoutUsed: false });
  return { input, action, plan, rd };
}
function execute(state: GameState, actionId: string) {
  const result = applyAction(state, {
    matchId: state.matchId,
    side: "runner",
    actionId,
    clientKnownStateVersion: state.stateVersion,
  });
  if (!result.ok) throw Error(result.error.message);
  return result.state;
}
it.each([654, 73])(
  "uses a real sentry answer over cash when an installed universal breaker cannot pass ICE %i",
  (ice) => {
    // Leave just enough actions to install and run.
    const start = fixture(ice, 2);
    const { input, action, plan, rd } = decide(start);
    expect(rd.pathPassability).toBe("blocked_missing_coverage");
    expect(input.legalActions.some((a) => a.type === "gain_credit")).toBe(true);
    expect(
      input.legalActions.some(
        (a) =>
          a.type === "install_card" &&
          start.cardInstances[a.source]?.definitionId === 711,
      ),
    ).toBe(true);
    expect(action.type).toBe("install_card");
    expect(start.cardInstances[action.source]?.definitionId).toBe(712);
    expect(plan.selectedPlan).toMatchObject({
      moduleId: "runner.rig_and_coverage",
      phase: "install_answer",
    });
    expect(plan.route?.actionId).toBe(action.actionId);
    expect(plan.selectedPlan?.parentInstanceId).toBe(plan.rootPlanInstanceId);
    const installed = execute(start, action.actionId);
    expect(installed.runner.credits).toBe(start.runner.credits - 5);
    expect(installed.runner.clicks).toBe(start.runner.clicks - 1);
    const next = decide(installed);
    expect(next.rd.pathPassability).toBe("reachable");

    expect(next.plan.selectedPlan?.moduleId).toBe("runner.pressure_central");
    expect(next.action).toMatchObject({
      type: "start_run",
      payload: { serverId: "rd" },
    });
    const running = execute(installed, next.action.actionId);
    expect(running.run?.attackedServerId).toBe("rd");
    const replay = replayEvents(
      start,
      running.eventLog.slice(start.eventLog.length),
    );
    expect(replay.ok).toBe(true);
    expect(replay.actualFinalStateHash).toBe(hashState(running));
  },
);
it.each([
  [654, 1, 19],
  [654, 3, 5],
  [457, 3, 19],
] as const)(
  "does not assert a new route against %i with %i clicks and %i credits",
  (ice, clicks, credits) => {
    const state = fixture(ice, clicks, credits);
    const { input, plan, rd } = decide(state);
    expect(
      input.legalActions.some(
        (a) =>
          a.type === "install_card" &&
          state.cardInstances[a.source]?.definitionId ===
            (ice === 457 ? 710 : 712),
      ),
    ).toBe(true);
    expect(rd.pathPassability).toBe(
      ice === 457 ? "reachable" : "blocked_missing_coverage",
    );
    expect(
      plan.turnPlanning!.heads.some(
        (h) =>
          h.moduleId === "runner.rig_and_coverage" &&
          h.semanticActionType === "install.card",
      ),
    ).toBe(false);
  },
);
it("declines the install for a costly HQ probe with no additional access payoff", () => {
  const state = fixture(654, 3, 19, "hq");
  const { input, plan } = decide(state);
  const target = evaluateRunnerRunTargets({ input }).find(
    (q) =>
      q.targetServerId === "hq" &&
      q.runActionProjection?.sourceKind === "basic_action",
  )!;
  expect(target.pathPassability).toBe("blocked_missing_coverage");
  const legal = input.legalActions.find(
    (a) =>
      a.type === "install_card" &&
      state.cardInstances[a.source]?.definitionId === 712 &&
      !a.payload?.runnerProgramTrashBeforeInstall,
  )!;
  expect(
    plan.turnPlanning!.heads.some((h) => h.actionId === legal.actionId),
  ).toBe(false);
  const copy = execute(state, legal.actionId);
  const after = decide(copy);
  expect(
    evaluateRunnerRunTargets({ input: after.input }).find(
      (q) => q.targetServerId === "hq",
    ),
  ).toMatchObject({ pathPassability: "reachable", accessPayoff: "unknown" });
  expect(
    after.plan.turnPlanning!.heads.some((h) => h.actionId === target.actionId),
  ).toBe(false);
});
