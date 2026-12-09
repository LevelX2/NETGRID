import { afterEach, expect, it } from "vitest";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { nativeInput } from "../../../../../tests/maintenance-window/final-support/fixture";
import {
  apply,
  assertReplay,
  fixture,
  reachWindow,
} from "../../../../../tests/maintenance-window/the-walls-have-ears/fixture";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";
import { reconstructBeliefState } from "../../belief-state";
import { evaluateRunnerRunTargets } from "../../runner-run-target-evaluation";

afterEach(resetResidentPlanPortfolioMemory);

it("uses the open Archives run to learn the HQ hand and does not repeat the look", () => {
  const before = fixture();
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
        (d) => d.actionId === "rs.archives",
      ),
      lines: trace?.turnPlanning?.heads
        ?.filter((h) => JSON.stringify(h).includes("rs.archives"))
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
  assertReplay(before, state);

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
