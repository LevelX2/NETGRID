import { currentOffer } from "../../test-fixtures/current-offer.test-support";
import { afterEach, expect, it } from "vitest";
import {
  onrV1Game,
  toRunnerTurn,
  toRunnerTurnFromCorpMain,
} from "../../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { nativeInput } from "../../../../../tests/maintenance-window/final-support/fixture";
import {
  addRunnerCard,
  apply,
  assertReplay,
  fixture,
  look,
  reachWindow,
  start,
  offer,
} from "../../../../../tests/maintenance-window/the-walls-have-ears/fixture";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";
import { reconstructBeliefState } from "../../belief-state";
import { RealEngineFixtureBuilder } from "../../evaluation/real-engine-fixture-builder";
import { evaluateRunnerRunTargets } from "../../runner-run-target-evaluation";

afterEach(resetResidentPlanPortfolioMemory);

it("uses the open Archives run to learn the HQ hand and does not repeat the look", () => {
  const initial = fixture(0);
  addRunnerCard(initial, 698, "walls_0");
  const installation = nativeInput(initial, "runner");
  const buy = chooseAiAction(installation);
  const install = installation.legalActions.find(
    (a) => a.actionId === buy.actionId,
  )!;
  expect(install).toMatchObject({ type: "install_card", source: "walls_0" });
  const plan = buy.decisionDebug!.planFirstDecision!;
  expect(plan.selectedPlan?.moduleId).toBe("runner.expose_information");
  expect(plan.route).toMatchObject({
    actionId: install.actionId,
    stateVersion: initial.stateVersion,
    stepId: plan.selectedStep!.stepId,
    planInstanceId: plan.leafExecutorInstanceId,
  });
  const before = apply(initial, install, buy.selectedChoices);
  const input = nativeInput(before, "runner");
  expect(input.playerView.opponent.handCount).toBeGreaterThan(1);
  const decision = chooseAiAction(input);
  const start = input.legalActions.find(
    (a) => a.actionId === decision.actionId,
  )!;
  const targets = evaluateRunnerRunTargets({ input }).map((t) => [
    t.actionId,
    t.hqInspection,
    t.recommendation,
    t.score,
    t.routeQuote?.reachability,
  ]);
  const trace = decision.decisionDebug?.planFirstDecision;
  expect(
    start,
    JSON.stringify({
      targets,
      archives: trace?.dispositions?.filter(
        (d) =>
          d.actionId === currentOffer(input, "start_run", "archives").actionId,
      ),
      lines: trace?.turnPlanning?.heads
        ?.filter((h) =>
          JSON.stringify(h).includes(
            currentOffer(input, "start_run", "archives").actionId,
          ),
        )
        .map((h) => Object.keys(h)),
    }),
  ).toMatchObject({ type: "start_run", payload: { serverId: "archives" } });
  expect(
    decision.decisionDebug?.planFirstDecision?.selectedPlan?.moduleId,
  ).toBe("runner.pressure_central");
  let state = reachWindow(apply(before, start));

  const breach = nativeInput(state, "runner");
  const look = chooseAiAction(breach);
  const replace = breach.legalActions.find(
    (a) => a.actionId === look.actionId,
  )!;
  expect(replace).toMatchObject({
    type: "activated_card_ability",
    source: "walls_0",
  });
  expect(look.decisionDebug?.planFirstDecision?.selectedPlan?.moduleId).toBe(
    "runner.convert_run_window",
  );
  state = apply(state, replace, look.selectedChoices);
  const pending = nativeInput(state, "runner");
  const done = chooseAiAction(pending);
  state = apply(
    state,
    pending.legalActions.find((a) => a.actionId === done.actionId)!,
    done.selectedChoices,
  );
  expect(state.run).toBeUndefined();
  assertReplay(initial, state);

  const observed = nativeInput(state, "runner");
  expect(
    reconstructBeliefState(observed).runnerOpponentModel?.hqHandMemory
      .allCardsKnown,
  ).toBe(true);
  expect(
    evaluateRunnerRunTargets({ input: observed }).find(
      (target) => target.actionId === start.actionId,
    )?.knownAccessState,
  ).toBe("known_no_current_payoff");
  expect(chooseAiAction(observed).actionId).not.toBe(start.actionId);
});

it.each([
  { credits: 0, clicks: 2, deferred: true },
  { credits: 40, clicks: 1, deferred: true },
  { credits: 40, clicks: 2, deferred: false },
])(
  "values a one-card HQ refresh at $credits credits and $clicks clicks",
  ({ credits, clicks, deferred }) => {
    const setup = onrV1Game("archives-one-card-hq-refresh");
    RealEngineFixtureBuilder.forState(setup).withCorpHqSize(1);
    let state = toRunnerTurn(setup);
    addRunnerCard(state, 698, "walls_0");
    state = apply(
      state,
      offer(
        state,
        "runner",
        (a) => a.type === "install_card" && a.source === "walls_0",
      ),
    );
    state = look(reachWindow(start(state)));
    const pending = nativeInput(state, "runner");
    const done = chooseAiAction(pending);
    state = apply(
      state,
      pending.legalActions.find((a) => a.actionId === done.actionId)!,
      done.selectedChoices,
    );
    expect(state.run).toBeUndefined();
    state = apply(
      state,
      offer(state, "runner", (a) => a.type === "end_turn"),
    );
    state = apply(
      state,
      offer(state, "corp", (a) => a.type === "mandatory_draw"),
    );
    state = toRunnerTurnFromCorpMain(state);
    state.runner.credits = credits;
    state.runner.clicks = clicks;

    const input = nativeInput(state, "runner");
    const memory =
      reconstructBeliefState(input).runnerOpponentModel!.hqHandMemory;
    expect(memory.knownCount).toBe(2);
    expect(memory.handCount - memory.knownCount).toBe(1);
    const target = evaluateRunnerRunTargets({ input }).find(
      (candidate) =>
        candidate.actionId ===
        currentOffer(input, "start_run", "archives").actionId,
    )!;
    if (deferred) {
      expect(target.evidence).toContain(
        "archives_hq_inspection_marginal_refresh_deferred",
      );
      expect(target.knownAccessState).toBe("known_no_current_payoff");
      expect(chooseAiAction(input).actionId).not.toBe(target.actionId);
    } else {
      expect(target.hqInspection?.unknownHqCards).toBe(1);
    }

    // Spending the run click manually does not forfeit a free look at access.
    const breach = nativeInput(reachWindow(start(state)), "runner");
    const inspect = chooseAiAction(breach);
    expect(
      breach.legalActions.find((a) => a.actionId === inspect.actionId),
    ).toMatchObject({
      type: "activated_card_ability",
      source: "walls_0",
    });
  },
);
