import { publicInstallationOf } from "../../../engine/src/game/state/public-installation";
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
import { buildAiDecisionInputDto } from "../input-dto";
import { resetResidentPlanPortfolioMemory } from "../plans/resident-plan-portfolio-memory";
import { evaluateRunnerRunTargets } from "../runner-run-target-evaluation";
import { buildAiDecisionInput } from "../runtime/ai-decision-input";
import { compareCurrentEncounterDeflection } from "../runner/run-window/run-window-deflection";
import { runnerRunWindowActionAssessments } from "../runner/run-window/run-window-assessment";
import { buildActionSemanticCandidates } from "../action-semantic-candidate";
import { buildActionCardSemanticProfilesByDefinitionId } from "../actions/action-card-semantic-profiles";
import { visibleSourceDefinitionsByInstanceId } from "../runtime/visible-source-definitions";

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

  function publiclyLockedHqState(seed: string) {
    const state = runnerState(seed, 1);
    addRezzedCorpRootForTest(state, 132, "r1", "siren");

    // Controlled already-resolved public fort marker, not a reconstruction of
    // the access that established it. Native PlayerView and legality are real.
    state.runnerRunDestinationLock = {
      serverId: "hq",
      sourceDefinitionId: 1011,
      sourceAbilityId: "access_persistent_fort_run_lock",
      counterType: "jar",
      placedDuringRunId: 0,
    };
    return state;
  }

  it("excludes a publicly prohibited persistent redirect and restores it when the public restriction ends", () => {
    const state = publiclyLockedHqState(
      "redirect-persistent-public-fort-lock-reader",
    );
    const lockedView = runnerInput(state).playerView;
    expect(
      lockedView.servers.find((server) => server.id === "r1")?.statuses,
    ).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          kind: "run_prohibited",
          reason: "different_fort_has_persistent_run_lock",
          targetServerId: "r1",
          permittedServerId: "hq",
        }),
      ]),
    );
    expect(
      getLegalActions(state, "runner").some(
        (action) =>
          action.type === "start_run" && action.payload?.serverId === "r1",
      ),
    ).toBe(false);
    expect(visibleRunStartRedirects(lockedView, "hq")).toEqual([]);

    // Same controlled public board after the already-resolved restriction ends.
    delete state.runnerRunDestinationLock;
    expect(
      visibleRunStartRedirects(runnerInput(state).playerView, "hq").map(
        (redirect) => redirect.targetServerId,
      ),
    ).toEqual(["r1"]);
  });

  it("keeps otherwise guaranteed direct access when a public persistent lock forbids the alternative", () => {
    const state = publiclyLockedHqState(
      "redirect-persistent-public-fort-lock-consumer",
    );
    const route = hqRoute(state);
    expect(route.routeQuote?.reachability).toBe("guaranteed_access");
    expect(route.runStartRedirects).toBeUndefined();
    const started = startHq(state);
    expect(started.run?.attackedServerId).toBe("hq");
    expect(started.pendingChoice).toBeUndefined();

    // Controlled state variant for an ended public restriction; no claim that
    // this fixture exercised the separate native access/release effect.
    delete state.runnerRunDestinationLock;
    expect(hqRoute(state).routeQuote?.reachability).toBe("conditional_access");
  });

  it("retains a legal redirect when only a turn-start prohibition is public", () => {
    const state = runnerState("redirect-public-turn-start-restriction", 1);
    addRezzedCorpRootForTest(state, 132, "r1", "siren");
    const source = addRezzedCorpRootForTest(state, 1017, "r1", "retinal");
    state.turnServerRunRestrictions = [
      {
        turnSerial: state.turnSerial!,
        serverId: "r1",
        sourceCardInstanceId: source,
        sourceDefinitionId: 1017,
        sourceAbilityId: "access_fort_run_prohibition",
      },
    ];
    const view = runnerInput(state).playerView;
    expect(view.servers.find((server) => server.id === "r1")?.statuses).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          kind: "run_prohibited",
          reason: "access_prohibition_until_turn_end",
          targetServerId: "r1",
        }),
      ]),
    );
    expect(
      getLegalActions(state, "runner").some(
        (action) =>
          action.type === "start_run" && action.payload?.serverId === "r1",
      ),
    ).toBe(false);
    expect(
      visibleRunStartRedirects(view, "hq").map(
        (redirect) => redirect.targetServerId,
      ),
    ).toEqual(["r1"]);
    expect(hqRoute(state).routeQuote?.reachability).toBe("conditional_access");
  });

  it("keeps the existing public activity gate for a redirect target", () => {
    const state = runnerState("redirect-public-activity-gate", 1);
    addRezzedCorpRootForTest(state, 132, "r1", "siren");
    addRezzedCorpRootForTest(state, 580, "r1", "activity-gate");
    const view = runnerInput(state).playerView;
    expect(view.servers.find((server) => server.id === "r1")?.statuses).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          kind: "run_prohibited",
          reason: "required_corp_activity_during_latest_corp_turn_missing",
          targetServerId: "r1",
        }),
      ]),
    );
    expect(visibleRunStartRedirects(view, "hq")).toEqual([]);
    expect(hqRoute(state).routeQuote?.reachability).toBe("guaranteed_access");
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
    const archiveIndex = trashed.corp.archives
      .filter((id) => trashed.cardInstances[id]!.faceup)
      .indexOf(source);
    expect(archiveIndex).toBeGreaterThanOrEqual(0);
    const archiveRef = `archives-${archiveIndex + 1}`;
    const view = runnerInput(trashed).playerView;
    expect(
      view.servers.find((server) => server.id === "archives")?.root,
    ).toContainEqual(
      expect.objectContaining({
        instanceId: archiveRef,
        definitionId: 132,
        known: true,
      }),
    );
    expect(visibleRunStartRedirects(view, "hq")).toEqual([]);
  });

  it("considers every installed copy when a safe copy precedes a damaging dead end", () => {
    const state = runnerState("redirect-multiple", 2);
    const safe = addRezzedCorpRootForTest(state, 132, "r1", "safe");
    const dangerous = addRezzedCorpRootForTest(state, 132, "r2", "dangerous");
    addRezzedCorpIceForTest(state, 490, "r2", "wall");
    const route = hqRoute(state);
    const safeRef = publicInstallationOf(state, safe);
    const dangerousRef = publicInstallationOf(state, dangerous);
    expect(safeRef).not.toBe(safe);
    expect(dangerousRef).not.toBe(dangerous);
    expect(safeRef).not.toBe(dangerousRef);
    expect(route.runStartRedirects).toEqual([
      expect.objectContaining({
        sourceCardInstanceId: safeRef,
        targetServerId: "r1",
        reachability: "guaranteed_access",
      }),
      expect.objectContaining({
        sourceCardInstanceId: dangerousRef,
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
  const siren = addRezzedCorpRootForTest(state, 132, "r1", "siren");
  addRezzedCorpIceForTest(state, 491, "r1", "wall-of-static");
  const outerIce = addRezzedCorpIceForTest(state, 72, "r1", "chihuahua");

  const route = hqRoute(state);
  expect(route.runStartRedirects?.[0]?.consequence).toMatchObject({
    reachability: "no_access",
    damage: 1,
    openingDamage: 1,
    lethal: false,
  });
  expect(route.runStartRedirects![0]!.sourceCardInstanceId).toBe(
    publicInstallationOf(state, siren),
  );
  const redirected = applyChoice(startHq(state), "corp", "redirect_" + siren);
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
  const siren = addRezzedCorpRootForTest(state, 132, "r1", "siren");
  addRezzedCorpIceForTest(state, 458, "r1", "program-trace");
  const line = hqRoute(state).runStartRedirects?.[0];
  expect(line?.costCredits).toBe(1);
  expect(line?.consequence?.programLossRisk).toBe(1);
  expect(line!.sourceCardInstanceId).toBe(publicInstallationOf(state, siren));
  const redirected = applyChoice(startHq(state), "corp", "redirect_" + siren);
  expect(redirected.corp.credits).toBe(7);
  expect(redirected.run?.attackedServerId).toBe("r1");
  expect(redirected.run?.encounteredIceId).toBe(
    redirected.corp.servers.find(({ id }) => id === "r1")!.ice[0],
  );
});

describe("Runner planning for a visible ICE deflection", () => {
  it("quotes the forced landing as a viable run even without a decoder", () => {
    const state = runnerState("plan-trapdoor-landing", 0);
    addRezzedCorpIceForTest(state, 18, "hq", "trapdoor");
    addVisibleAgenda(state, "r1");
    const skipped = addRezzedCorpIceForTest(state, 491, "r1", "outer-unrezzed");
    state.cardInstances[skipped]!.rezzed = false;
    state.cardInstances[skipped]!.faceup = false;

    const route = hqRoute(state);
    expect(route.iceDeflection).toMatchObject({
      prefer: "allow",
      destinations: [
        {
          serverId: "r1",
          consequence: { reachability: "guaranteed_access", damage: 0 },
        },
      ],
    });
    expect(route.accessServerId).toBe("r1");
    expect(route.targetServerId).toBe("hq");
    expect(route.pathPassability).toBe("reachable");
    expect(route.routeQuote?.reachability).toBe("conditional_access");
    const decision = chooseAiAction(runnerInput(state));
    expect(decision.actionId).toBe(route.actionId);
    expect(
      decision.decisionDebug?.planFirstDecision?.selectedPlan?.moduleId,
    ).toBe("runner.pressure_central");
    const redirected = apply(
      state,
      "runner",
      (action) => action.actionId === decision.actionId,
    );
    const landed = apply(
      redirected,
      "runner",
      (action) => action.type === "continue_run",
    );
    expect(landed.run?.attackedServerId).toBe("r1");
    expect(landed.run?.position?.kind).toBe("server");
  });

  it("carries a certified outer wall break into the inner deflection", () => {
    const state = runnerState("plan-inner-deflector", 0);
    state.runner.credits = 6;
    addInstalledRunnerProgramForTest(state, 259, "fracter");
    state.runner.memoryUsed = 1;
    addRezzedCorpIceForTest(state, 18, "hq", "trapdoor");
    addRezzedCorpIceForTest(state, 491, "hq", "outer-wall");
    addVisibleAgenda(state, "r1");

    const route = hqRoute(state);
    expect(route.iceDeflection?.prefer).toBe("allow");
    expect(route.accessServerId).toBe("r1");
    expect(route.pathCost).toBe(3);
    const encounter = startHq(state);
    const broken = apply(
      encounter,
      "runner",
      (action) => action.type === "break_subroutine",
    );
    expect(broken.runner.credits).toBe(state.runner.credits - route.pathCost);

    const insufficient = structuredClone(state);
    insufficient.runner.credits = 2;
    expect(hqRoute(insufficient).iceDeflection).toBeUndefined();
  });

  it("keeps a funded break when a forceable landing destroys a program", () => {
    const state = runnerState("plan-trapdoor-trap", 3);
    state.runner.credits = 10;
    addInstalledRunnerProgramForTest(state, 226, "decoder");
    state.runner.memoryUsed = 1;
    addRezzedCorpIceForTest(state, 18, "hq", "trapdoor");
    addVisibleAgenda(state, "r1");
    addRezzedCorpIceForTest(state, 435, "r1", "program-trash");

    const route = hqRoute(state);
    expect(route.iceDeflection).toMatchObject({
      prefer: "break",
      destinations: [
        {
          serverId: "r1",
          consequence: { programLossRisk: 1 },
        },
      ],
    });
    expect(route.accessServerId).toBe("hq");
    expect(route.pathCost).toBeGreaterThan(0);
  });

  it("leaves an unaffordable Deflector out of the run choice", () => {
    const state = runnerState("plan-unfunded-entrapment", 1);
    addRezzedCorpIceForTest(state, 14, "hq", "entrapment");
    addVisibleAgenda(state, "r1");
    expect(hqRoute(state).iceDeflection).toBeUndefined();
    expect(hqRoute(state).routeQuote?.reachability).toBe("guaranteed_access");
  });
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

  it("does not suppress Vortex continuation in favor of a break the bound probe cannot buy", () => {
    const state = runnerState("vortex-bound-information", 2);
    state.runner.credits = 8;
    addInstalledRunnerProgramForTest(state, 251, "krash");
    state.runner.memoryUsed = 1;
    addRezzedCorpIceForTest(state, 19, "hq", "vortex");
    addRezzedCorpIceForTest(state, 491, "rd", "first-wall");
    addRezzedCorpIceForTest(state, 491, "rd", "second-wall");
    const encounter = startHq(state);
    const input = runnerInput(encounter);
    const comparison = compareCurrentEncounterDeflection(input, () => true);
    expect(comparison?.protectTarget).toBe(true);
    const continueId = comparison!.continueActionId;
    const breaker = input.legalActions.find(
      ({ type }) => type === "pump_breaker" || type === "break_subroutine",
    );
    expect(breaker).toBeDefined();
    const candidates = buildActionSemanticCandidates({
      legalActions: input.legalActions,
      observerSide: "runner",
      stateVersion: input.playerView.stateVersion,
      visibleSourceDefinitionsByInstanceId:
        visibleSourceDefinitionsByInstanceId(input.playerView),
      cardSemanticProfilesByDefinitionId:
        buildActionCardSemanticProfilesByDefinitionId(),
    });
    const check = (encounterCreditSpendLimit: number) =>
      runnerRunWindowActionAssessments(
        input,
        candidates,
        [],
        { runnerEncounterActionExclusion: () => undefined },
        { purpose: "information", encounterCreditSpendLimit },
        undefined,
      );
    const constrained = check(0);
    expect(constrained[breaker!.actionId]?.evidenceCodes).toContain(
      "runner_run_window_action_excluded:run_plan_information_budget_exceeded",
    );
    expect(constrained[continueId]?.admissible).toBe(true);
    const funded = check(8);
    expect(funded[breaker!.actionId]?.admissible).toBe(true);
    expect(funded[continueId]?.evidenceCodes).toContain(
      "runner_run_window_action_excluded:run_plan_target_preserving_break_available",
    );
    const continued = apply(
      encounter,
      "runner",
      (action) => action.actionId === continueId,
    );
    expect(continued.pendingChoice).toBeDefined();
    const replay = replayEvents(
      state,
      continued.eventLog.slice(state.eventLog.length),
    );
    expect(replay.ok && replay.actualFinalStateHash).toBe(hashState(continued));
  });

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

  it("takes a free deflection before an open end-the-run subroutine", () => {
    const { encounter } = trapdoor("deflector-before-end-run", false);
    const ice = encounter.run!.encounteredIceId!;
    encounter.run!.encounterAdditionalSubroutines = [
      {
        sourceCardInstanceId: ice,
        sourceDefinitionId: 18,
        sourceTitle: "Trapdoor",
        subroutineKind: "end_the_run",
      },
    ];
    const input = runnerInput(encounter);
    const quote = compareCurrentEncounterDeflection(input, () => true);
    expect(quote?.protectTarget).toBe(false);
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
      encounter,
      redirected.eventLog.slice(encounter.eventLog.length),
    );
    expect(replay.ok && replay.actualFinalStateHash).toBe(
      hashState(redirected),
    );
  });

  it("quotes the Corp gain before a copied Deflector can spend it", () => {
    const state = runnerState("deflector-funded-by-prefix", 0);
    const accounting = addRezzedCorpIceForTest(state, 1023, "hq", "accounting");
    const entrapment = addRezzedCorpIceForTest(state, 14, "r1", "entrapment");
    const encounter = startHq(state);
    encounter.run!.encounterAdditionalSubroutines = [
      {
        sourceCardInstanceId: entrapment,
        sourceDefinitionId: 14,
        sourceTitle: "Entrapment",
        targetIceId: accounting,
        originalSubroutineProvenance: ["p", 1023, 0],
        subroutineKind: "deflect_run",
        copiedSubroutine: {
          id: "copied",
          type: "deflect_run",
          provenance: ["p", 14, 0],
          deflectorTarget: "any_data_fort",
          deflectorCost: 2,
        },
      },
    ];
    encounter.run!.encounterAdditionalSubroutines.push({
      ...encounter.run!.encounterAdditionalSubroutines[0]!,
      originalSubroutineProvenance: ["p", 1023, 1],
    });
    const input = runnerInput(encounter);
    const quote = input.playerView.run?.classicDeflectionQuote;
    expect(
      buildAiDecisionInputDto(input).playerView.run?.classicDeflectionQuote
        ?.prefix,
    ).toEqual(quote?.prefix);
    expect(quote?.prefix?.corpCredits).toBe(2);
    expect(quote?.prefix?.subroutineIds).toHaveLength(1);
    expect(
      quote?.destinations.every(({ board }) => board.corpCredits === 0),
    ).toBe(true);
    expect(
      compareCurrentEncounterDeflection(input, () => true)?.continueActionId,
    ).toBe(quote?.actionId);
    const pending = apply(
      encounter,
      "runner",
      (action) => action.actionId === quote?.actionId,
    );
    expect(pending.corp.credits).toBe(2);
    const redirected = applyChoice(pending, "corp", "server_rd");
    expect(redirected.corp.credits).toBe(0);
    expect(redirected.run?.attackedServerId).toBe("rd");

    const declined = applyChoice(pending, "corp", "decline");
    const nextQuote =
      runnerInput(declined).playerView.run?.classicDeflectionQuote;
    expect(nextQuote?.subroutineId).not.toBe(quote?.subroutineId);
    expect(nextQuote?.prefix?.corpCredits).toBe(4);
    expect(nextQuote?.stateVersion).toBe(declined.stateVersion);
  });

  it("does not quote a deflection behind an unresolved hard stop", () => {
    const { encounter } = trapdoor("deflector-behind-end-run", false);
    const ice = encounter.run!.encounteredIceId!;
    encounter.run!.encounterAdditionalSubroutines = [
      {
        sourceCardInstanceId: ice,
        sourceDefinitionId: 18,
        sourceTitle: "Trapdoor",
        subroutineKind: "end_the_run",
        position: "before_existing",
      },
    ];
    expect(
      runnerInput(encounter).playerView.run?.classicDeflectionQuote,
    ).toBeUndefined();
    const ended = apply(
      encounter,
      "runner",
      (action) => action.type === "continue_run",
    );
    expect(ended.run).toBeUndefined();
  });

  it("preserves the tail when the Corp can decline its paid deflection", () => {
    const state = runnerState("deflector-decline-tail", 2);
    state.runner.credits = 10;
    addInstalledRunnerProgramForTest(state, 226, "decoder");
    state.runner.memoryUsed = 1;
    const ice = addRezzedCorpIceForTest(state, 14, "hq", "entrapment");
    const encounter = startHq(state);
    encounter.run!.encounterAdditionalSubroutines = [
      {
        sourceCardInstanceId: ice,
        sourceDefinitionId: 14,
        sourceTitle: "Entrapment",
        subroutineKind: "end_the_run",
      },
    ];
    const input = runnerInput(encounter);
    const quote = compareCurrentEncounterDeflection(input, () => true);
    expect(quote?.evidence).toContainEqual(
      expect.stringContaining("runner_encounter_deflection_decline:"),
    );
    const pending = apply(
      encounter,
      "runner",
      (action) => action.actionId === quote?.continueActionId,
    );
    const decline = applyChoice(pending, "corp", "decline");
    expect(decline.run?.attackedServerId).toBe("hq");
    const remaining = getLegalActions(decline, "runner").find(
      (action) =>
        action.type === "continue_run" &&
        action.payload?.encounterContinue === true,
    );
    expect(remaining?.encounterRemainingSubroutineIds).toHaveLength(1);
    const ended = apply(
      decline,
      "runner",
      (action) => action.actionId === remaining?.actionId,
    );
    expect(ended.run).toBeUndefined();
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
  const siren = addRezzedCorpRootForTest(state, 132, "r1", "siren");
  addRezzedCorpIceForTest(state, 466, "r1", "liche");
  const route = hqRoute(state);
  expect(route.runStartRedirects?.[0]?.consequence).toMatchObject({
    reachability: "no_access",
    damage: 3,
    coreDamage: 3,
  });
  const choice = startHq(state);
  expect(route.runStartRedirects![0]!.sourceCardInstanceId).toBe(
    publicInstallationOf(state, siren),
  );
  const redirected = applyChoice(choice, "corp", "redirect_" + siren);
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
