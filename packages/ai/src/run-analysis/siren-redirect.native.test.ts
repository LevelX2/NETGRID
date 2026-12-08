import { afterEach, describe, expect, it } from "vitest";
import {
  getLegalActions,
  hashState,
  replayEvents,
  visibleRunStartRedirects,
} from "@netgrid/engine";
import {
  apply,
  applyChoice,
  onrV1Game,
  ONR_V1_RUNNER_DECK,
  toRunnerTurn,
} from "../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import {
  addRezzedCorpIceForTest,
  addRezzedCorpRootForTest,
} from "../../../engine/src/test-fixtures/index-test-helpers";
import { chooseAiAction } from "../ai-runtime-public-entrypoints";
import { resetResidentPlanPortfolioMemory } from "../plans/resident-plan-portfolio-memory";
import { evaluateRunnerRunTargets } from "../runner-run-target-evaluation";
import { buildAiDecisionInput } from "../runtime/ai-decision-input";

afterEach(resetResidentPlanPortfolioMemory);

function runnerState(seed: string, corpCredits: number) {
  const state = toRunnerTurn(onrV1Game(seed));
  state.corp.credits = corpCredits;
  return state;
}

function runnerInput(state: ReturnType<typeof runnerState>) {
  return buildAiDecisionInput(state, "runner", {
    difficulty: "hard",
    decisionId: "run-start-redirect-" + state.stateVersion,
    ownDeckSnapshot: {
      deckSnapshotId: ONR_V1_RUNNER_DECK.id,
      side: "runner",
      cards: ONR_V1_RUNNER_DECK.cards.map(({ id, quantity }) => ({
        cardId: id,
        quantity,
      })),
    },
  });
}

function startHq(state: ReturnType<typeof runnerState>) {
  return apply(
    state,
    "runner",
    (action) =>
      action.type === "start_run" && action.payload?.serverId === "hq",
  );
}

function hqRoute(state: ReturnType<typeof runnerState>) {
  const route = evaluateRunnerRunTargets({ input: runnerInput(state) }).find(
    (entry) =>
      entry.targetServerId === "hq" &&
      entry.runActionProjection.sourceKind === "basic_action",
  );
  expect(route).toBeDefined();
  return route!;
}

describe("Runner run-start redirection", () => {
  it("keeps the original path conditional and follows a native Corp pass", () => {
    const state = runnerState("redirect-pass", 1);
    addRezzedCorpRootForTest(state, 132, "r1", "siren");
    expect(hqRoute(state).routeQuote?.reachability).toBe("conditional_access");
    const started = startHq(state);
    const passed = applyChoice(started, "corp", "pass");
    expect(passed.run?.attackedServerId).toBe("hq");
    expect(
      getLegalActions(passed, "runner").some(
        (action) => action.type === "access_card",
      ),
    ).toBe(true);
    const replay = replayEvents(
      state,
      passed.eventLog.slice(state.eventLog.length),
    );
    expect(replay.ok && replay.actualFinalStateHash).toBe(hashState(passed));
  });

  it("preserves guaranteed HQ access when the Corp cannot fund the redirect", () => {
    const state = runnerState("redirect-no-funds", 0);
    addRezzedCorpRootForTest(state, 132, "r1", "siren");
    const route = hqRoute(state);
    expect(route.runStartRedirects).toBeUndefined();
    expect(route.routeQuote?.reachability).toBe("guaranteed_access");
    const started = startHq(state);
    expect(started.run?.attackedServerId).toBe("hq");
    expect(started.pendingChoice).toBeUndefined();
  });

  it("prioritizes an accessible redirect source and trashes it through the access owner", () => {
    const state = runnerState("redirect-trash", 1);
    const source = addRezzedCorpRootForTest(state, 132, "r1", "siren");
    const input = runnerInput(state);
    const route = evaluateRunnerRunTargets({ input }).find(
      (entry) => entry.targetServerId === "r1",
    );
    expect(route?.routeQuote?.reachability).toBe("guaranteed_access");
    expect(route?.evidence).toContain(
      "known_remote_root_trash_removes_run_start_redirect",
    );
    const decision = chooseAiAction(input);
    expect(
      input.legalActions.find((action) => action.actionId === decision.actionId)
        ?.payload?.serverId,
    ).toBe("r1");
    const run = apply(
      state,
      "runner",
      (action) => action.actionId === decision.actionId,
    );
    const access = apply(
      run,
      "runner",
      (action) => action.type === "access_card",
    );
    const trashDecision = chooseAiAction(runnerInput(access));
    const trashed = apply(
      access,
      "runner",
      (action) => action.actionId === trashDecision.actionId,
    );
    expect(trashed.cardInstances[source]!.zone.zone).toBe("archives");
    const view = runnerInput(trashed).playerView;
    expect(
      view.servers.find((server) => server.id === "archives")?.root,
    ).toContainEqual(
      expect.objectContaining({ instanceId: source, definitionId: 132 }),
    );
    expect(visibleRunStartRedirects(view, "hq")).toEqual([]);
  });

  it("considers every installed copy when a safe copy precedes a damaging dead end", () => {
    const state = runnerState("redirect-multiple", 2);
    const safe = addRezzedCorpRootForTest(state, 132, "r1", "safe");
    const dangerous = addRezzedCorpRootForTest(state, 132, "r2", "dangerous");
    addRezzedCorpIceForTest(state, 490, "r2", "wall");
    const route = hqRoute(state);
    expect(route.runStartRedirects).toEqual([
      expect.objectContaining({
        sourceCardInstanceId: safe,
        targetServerId: "r1",
        reachability: "guaranteed_access",
      }),
      expect.objectContaining({
        sourceCardInstanceId: dangerous,
        targetServerId: "r2",
        reachability: "no_access",
        openingDamage: 4,
      }),
    ]);
    expect(route.pathPassability).toBe("blocked_by_run_start_redirect");
    const started = startHq(state);
    expect(
      started.run?.runStartInterventions?.map(
        (entry) => entry.sourceCardInstanceId,
      ),
    ).toEqual([safe, dangerous]);
    for (const [source, target] of [
      [safe, "r1"],
      [dangerous, "r2"],
    ]) {
      const redirected = applyChoice(started, "corp", "redirect_" + source);
      expect(redirected.run?.attackedServerId).toBe(target);
      expect(redirected.corp.credits).toBe(1);
      expect(redirected.run?.runStartInterventions).toBeUndefined();
    }
  });
});
