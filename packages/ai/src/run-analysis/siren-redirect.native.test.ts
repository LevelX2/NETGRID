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
  addInstalledRunnerProgramForTest,
  addRezzedCorpIceForTest,
  addRezzedCorpRootForTest,
} from "../../../engine/src/test-fixtures/index-test-helpers";
import { chooseAiAction } from "../ai-runtime-public-entrypoints";
import { resetResidentPlanPortfolioMemory } from "../plans/resident-plan-portfolio-memory";
import { evaluateRunnerRunTargets } from "../runner-run-target-evaluation";
import { buildAiDecisionInput } from "../runtime/ai-decision-input";
import { compareCurrentEncounterDeflection } from "../runner/run-window/run-window-deflection";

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

it("rejects a redirect with unavoidable opening trace damage and no access", () => {
  const state = runnerState("redirect-trace-damage-before-wall", 2);
  state.runner.credits = 0;
  addRezzedCorpRootForTest(state, 132, "r1", "siren");
  addRezzedCorpIceForTest(state, 491, "r1", "wall-of-static");
  const outerIce = addRezzedCorpIceForTest(state, 72, "r1", "chihuahua");

  const route = hqRoute(state);
  expect(route.runStartRedirects?.[0]?.consequence).toMatchObject({
    reachability: "no_access",
    damage: 1,
    openingDamage: 1,
    lethal: false,
  });
  const redirected = applyChoice(
    startHq(state),
    "corp",
    "redirect_" + route.runStartRedirects![0]!.sourceCardInstanceId,
  );
  expect(redirected.run?.encounteredIceId).toBe(outerIce);
  const trace = apply(
    redirected,
    "runner",
    (action) => action.type === "continue_run",
  );
  const withBid = applyChoice(trace, "corp", "bid_1");
  const afterTrace = applyChoice(withBid, "runner", "bid_0");
  expect(afterTrace.runner.grip).toHaveLength(state.runner.grip.length - 1);

  expect(route.pathPassability).toBe("blocked_by_run_start_redirect");
});

it("does not count trace damage from behind an impassable opening ICE", () => {
  const state = runnerState("redirect-trace-damage-behind-wall", 2);
  state.runner.credits = 0;
  addRezzedCorpRootForTest(state, 132, "r1", "siren");
  addRezzedCorpIceForTest(state, 72, "r1", "chihuahua");
  addRezzedCorpIceForTest(state, 491, "r1", "wall-of-static");

  const route = hqRoute(state);
  expect(route.runStartRedirects?.[0]?.consequence).toMatchObject({
    reachability: "no_access",
    damage: 0,
    openingDamage: 0,
    lethal: false,
  });
  expect(route.pathPassability).toBe("reachable");
});

function addVisibleAgenda(
  state: ReturnType<typeof runnerState>,
  server: "r1" | "r2",
) {
  const instance = addRezzedCorpRootForTest(
    state,
    432,
    server,
    "visible-agenda-" + server,
  );
  state.cardInstances[instance]!.rezzed = false;
  return instance;
}

it("values two access routes to visible agendas equally when the alternate fort is also profitable", () => {
  const state = runnerState("redirect-both-sides-profitable", 1);
  addVisibleAgenda(state, "r1");
  addVisibleAgenda(state, "r2");
  const direct = (input: ReturnType<typeof runnerInput>) =>
    evaluateRunnerRunTargets({ input }).find(
      (route) =>
        route.targetServerId === "r1" &&
        route.runActionProjection.sourceKind === "basic_action",
    )!;
  const baseline = direct(runnerInput(state));
  addRezzedCorpRootForTest(state, 132, "r2", "siren");
  const route = direct(runnerInput(state));
  expect(route.routeQuote?.reachability).toBe("conditional_access");
  expect(route.runStartRedirects?.[0]?.consequence?.value).toBeGreaterThan(0);
  expect(route.score).toBe(baseline.score);
});

it("does not offer Siren when the visible credit is restricted to rez or installation", () => {
  const state = runnerState("redirect-restricted-corp-credit", 1);
  const source = addRezzedCorpRootForTest(state, 132, "r1", "siren");
  state.corpTemporaryInstallRezCredits = {
    sourceCardInstanceId: source,
    sourceDefinitionId: 132,
    remaining: 1,
    usableFor: "corp_install_or_rez",
    returnUnusedAtTurnEnd: true,
  };
  expect(runnerInput(state).playerView.opponent.installRezOnlyCredits).toBe(1);
  expect(hqRoute(state).runStartRedirects).toBeUndefined();
  expect(startHq(state).pendingChoice).toBeUndefined();
});

it("retains the program-loss consequence of a trace at the landing encounter", () => {
  const state = runnerState("redirect-program-trace", 8);
  state.runner.credits = 0;
  addInstalledRunnerProgramForTest(state, 226, "runner-program");
  state.runner.memoryUsed = 1;
  addRezzedCorpRootForTest(state, 132, "r1", "siren");
  addRezzedCorpIceForTest(state, 458, "r1", "program-trace");
  const line = hqRoute(state).runStartRedirects?.[0];
  expect(line?.costCredits).toBe(1);
  expect(line?.consequence?.programLossRisk).toBe(1);
  const redirected = applyChoice(
    startHq(state),
    "corp",
    "redirect_" + line!.sourceCardInstanceId,
  );
  expect(redirected.corp.credits).toBe(7);
  expect(redirected.run?.attackedServerId).toBe("r1");
  expect(redirected.run?.encounteredIceId).toBe(
    redirected.corp.servers.find(({ id }) => id === "r1")!.ice[0],
  );
});

describe("Runner encounter deflection", () => {
  function trapdoor(seed: string, programTrash: boolean) {
    const state = runnerState(seed, 5);
    state.runner.credits = 10;
    addInstalledRunnerProgramForTest(state, 226, "decoder");
    state.runner.memoryUsed = 1;
    addRezzedCorpIceForTest(state, 18, "hq", "trapdoor");
    addVisibleAgenda(state, "r1");
    if (programTrash) addRezzedCorpIceForTest(state, 435, "r1", "banpei");
    return { state, encounter: startHq(state) };
  }

  it("allows Trapdoor to take the Runner to the better fort despite a payable break", () => {
    const { state, encounter } = trapdoor("deflector-better-fort", false);
    const input = runnerInput(encounter);
    const quote = compareCurrentEncounterDeflection(input, () => true);
    expect(quote?.protectTarget).toBe(false);
    expect(quote?.discountedBreakIds.size).toBeGreaterThan(0);
    const decision = chooseAiAction(input);
    expect(decision.actionId).toBe(quote?.continueActionId);
    expect(
      decision.decisionDebug?.planFirstDecision?.selectedPlan?.moduleId,
    ).toBe("runner.convert_run_window");
    const redirected = apply(
      encounter,
      "runner",
      (action) => action.actionId === decision.actionId,
    );
    expect(redirected.run?.attackedServerId).toBe("r1");
    expect(redirected.runner.credits).toBe(encounter.runner.credits);
    const replay = replayEvents(
      state,
      redirected.eventLog.slice(state.eventLog.length),
    );
    expect(replay.ok && replay.actualFinalStateHash).toBe(
      hashState(redirected),
    );
  });

  it("pays to preserve the original target when the promised access would cost a program", () => {
    const { state, encounter } = trapdoor("deflector-program-in-danger", true);
    const input = runnerInput(encounter);
    const quote = compareCurrentEncounterDeflection(input, () => true);
    expect(quote?.evidence).toContainEqual(expect.stringContaining("r1:"));
    expect(quote?.evidence).toContainEqual(
      expect.stringContaining("program_loss=1"),
    );
    expect(quote?.protectTarget).toBe(true);
    let next = encounter;
    for (
      let step = 0;
      step < 5 && next.run?.phase === "encounter_ice";
      step++
    ) {
      const current = runnerInput(next);
      const decision = chooseAiAction(current);
      next = apply(
        next,
        "runner",
        (action) => action.actionId === decision.actionId,
      );
    }
    expect(next.run?.attackedServerId).toBe("hq");
    expect(next.run?.phase).toBe("movement");
    expect(next.runner.credits).toBeLessThan(encounter.runner.credits);
    expect(next.runner.rig.programs).toEqual(encounter.runner.rig.programs);
    const replay = replayEvents(
      state,
      next.eventLog.slice(state.eventLog.length),
    );
    expect(replay.ok && replay.actualFinalStateHash).toBe(hashState(next));
  });
});

it("records core damage separately even when the redirected run also ends at the ICE", () => {
  const state = runnerState("redirect-core-damage", 1);
  addRezzedCorpRootForTest(state, 132, "r1", "siren");
  addRezzedCorpIceForTest(state, 466, "r1", "liche");
  const route = hqRoute(state);
  expect(route.runStartRedirects?.[0]?.consequence).toMatchObject({
    reachability: "no_access",
    damage: 3,
    coreDamage: 3,
  });
  const choice = startHq(state);
  const redirected = applyChoice(
    choice,
    "corp",
    "redirect_" + route.runStartRedirects![0]!.sourceCardInstanceId,
  );
  const ended = apply(
    redirected,
    "runner",
    (action) =>
      action.type === "continue_run" &&
      action.payload?.encounterContinue === true,
  );
  expect(ended.runner.coreDamage - state.runner.coreDamage).toBe(3);
  expect(ended.runner.grip).toHaveLength(state.runner.grip.length - 3);
});

it.each([
  [1, 0, false],
  [2, 1, false],
  [2, 0, true],
] as const)(
  "quotes Vortex only if its two credits are payable (%i total, %i restricted)",
  (total, reserved, payable) => {
    const state = runnerState(
      "redirect-vortex-" + total + "-" + reserved,
      total,
    );
    const vortex = addRezzedCorpIceForTest(state, 19, "hq", "vortex");
    if (reserved > 0)
      state.corpTemporaryInstallRezCredits = {
        sourceCardInstanceId: vortex,
        sourceDefinitionId: 19,
        remaining: reserved,
        usableFor: "corp_install_or_rez",
        returnUnusedAtTurnEnd: true,
      };
    const encounter = startHq(state);
    const input = runnerInput(encounter);
    const quote = input.playerView.run?.classicDeflectionQuote;
    const continued = apply(
      encounter,
      "runner",
      (action) =>
        action.type === "continue_run" &&
        action.payload?.encounterContinue === true,
    );
    if (!payable) {
      expect(quote).toBeUndefined();
      expect(continued.pendingChoice).toBeUndefined();
      expect(continued.run?.attackedServerId).toBe("hq");
      expect(continued.corp.credits).toBe(total);
      return;
    }
    expect(quote?.costCredits).toBe(2);
    expect(quote?.actionId).toBe(
      input.legalActions.find(
        (action) =>
          action.type === "continue_run" &&
          action.payload?.encounterContinue === true,
      )?.actionId,
    );
    expect(quote?.destinations.map(({ serverId }) => serverId)).toContain("rd");
    expect(
      quote?.destinations.every(({ board }) => board.corpCredits === 0),
    ).toBe(true);
    const redirected = applyChoice(continued, "corp", "server_rd");
    expect(redirected.corp.credits).toBe(0);
    expect(redirected.run?.attackedServerId).toBe("rd");
  },
);
