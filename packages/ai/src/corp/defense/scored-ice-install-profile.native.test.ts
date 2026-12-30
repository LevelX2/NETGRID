import { afterEach, expect, it } from "vitest";
import {
  hashState,
  replayEvents,
  validateGameState,
  getPlayerView,
  buildMatchPlayerOffer,
} from "@netgrid/engine";
import { chooseCorpAction } from "../../index";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";
import {
  addInstalledRunnerProgramForTest,
  addRezzedCorpIceForTest,
  continueRunThroughMovement,
  enterEncounterFromMovementWindow,
} from "../../../../engine/src/test-fixtures/index-test-helpers";
import {
  toRunnerTurnFromCorpMain,
  putCorpIceOnServer,
} from "../../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import { removeFromAllZones } from "../../../../engine/src/game/state/zone-mutation";
import {
  networkExpansionFixture,
  nativeInput,
  apply,
  offered,
} from "../../../../../tests/maintenance-window/final-support/fixture";
import { fixture as blueprintFixture } from "../../../../../tests/maintenance-window/made-to-measure-blueprint/fixture";
import { scoredIceInstallProtection } from "./scored-ice-install-protection";
import { scoredIceInstallFacts } from "./scored-ice-install";
import { validKnownInstallProjection } from "./defense-validation";
import {
  readCorpCentralAgendaExposure,
  readCorpCentralDefenseAgendaLoss,
  readScoredInstallCentralAgendaLossUpperBound,
} from "./corp-central-defense-facts-adapter";
import { currentScoredAgendaServerDefenseNeeds } from "./scored-agenda-free-rez-defense-target";

afterEach(resetResidentPlanPortfolioMemory);
function scoredProfileBoard(
  swapped = false,
  credits = 4,
  protection?: number,
  runnerCredits = 10,
) {
  const f = networkExpansionFixture();
  // Controlled bare centrals, preserving normal leave/installation records.
  for (const id of f.before.corp.servers.flatMap((server) => [...server.ice])) {
    removeFromAllZones(f.before, id);
    f.before.corp.archives.push(id);
    Object.assign(f.before.cardInstances[id]!, {
      zone: { side: "corp", zone: "archives" },
      faceup: true,
      rezzed: false,
    });
  }
  if (swapped)
    [
      f.before.cardInstances[f.first]!.definitionId,
      f.before.cardInstances[f.second]!.definitionId,
    ] = [
      f.before.cardInstances[f.second]!.definitionId,
      f.before.cardInstances[f.first]!.definitionId,
    ];
  addInstalledRunnerProgramForTest(f.before, 226, "scored_install_profile");
  f.before.runner.memoryUsed++;
  f.before.runner.credits = runnerCredits;
  f.before.corp.credits = credits;
  if (protection)
    addRezzedCorpIceForTest(f.before, protection, "rd", "central-guard");
  const state = apply(
    f.before,
    offered(
      f.before,
      "corp",
      (a) => a.type === "score_agenda" && a.source === f.agenda,
    ),
  );
  expect(validateGameState(state).ok).toBe(true);
  return { ...f, state };
}

it.each([
  { guard: 1317, runnerCredits: 10, reinforce: false },
  { guard: 1318, runnerCredits: 0, reinforce: false },
  { guard: 1318, runnerCredits: 10, reinforce: true },
])(
  "reinforces R&D only if Codecracker can pass $guard with $runnerCredits credits",
  ({ guard, runnerCredits, reinforce }) => {
    const f = scoredProfileBoard(false, 4, guard, runnerCredits);
    const input = nativeInput(f.state, "corp");
    const decision = chooseCorpAction(input);
    expect(decision).toMatchObject({ fallbackUsed: false, timeoutUsed: false });
    const plan = decision.decisionDebug?.planFirstDecision;
    expect(plan?.selectedPlan?.moduleId).toBe("corp.defend_servers");
    expect(plan?.route).toMatchObject({
      actionId: decision.actionId,
      stateVersion: f.state.stateVersion,
      stepId: plan!.selectedStep!.stepId,
      planInstanceId: plan!.selectedPlan!.instanceId,
    });
    const ids = decision.selectedChoices?.selectedOptionIds;
    expect(ids).toHaveLength(reinforce ? 1 : 0);
    const after = apply(
      f.state,
      input.legalActions.find((a) => a.actionId === decision.actionId)!,
      decision.selectedChoices,
    );
    const ice = after.corp.servers.find((s) => s.id === "rd")!.ice;
    expect(ice.map((id) => after.cardInstances[id]!.definitionId)).toEqual(
      reinforce ? [guard, 589] : [guard],
    );
    if (!reinforce) expect(after.corp.hq).toEqual(f.state.corp.hq);
    expect(
      replayEvents(f.before, after.eventLog.slice(f.before.eventLog.length)),
    ).toMatchObject({
      ok: true,
      actualFinalStateHash: hashState(after),
    });
  },
);

it.each([false, true])(
  "uses the existing Defense protection evaluation before same-price ICE identity ties (swapped %s)",
  (swapped) => {
    const f = scoredProfileBoard(swapped),
      input = nativeInput(f.state, "corp"),
      before = hashState(f.state);
    const decision = chooseCorpAction(input);
    expect(hashState(f.state)).toBe(before);
    expect(decision).toMatchObject({ fallbackUsed: false, timeoutUsed: false });
    const selectedIds = decision.selectedChoices!.selectedOptionIds;
    if (!Array.isArray(selectedIds))
      throw Error("Expected selected option IDs");
    expect(selectedIds).toHaveLength(1);
    const option = input.playerView.pendingChoice!.options.find(
      (o) => o.id === selectedIds![0],
    )!;
    expect(f.state.cardInstances[String(option.value)]!.definitionId).toBe(589);
    expect(option.metadata?.targetServerId).toBe("rd");
    const debug = decision.decisionDebug!.planFirstDecision!;
    expect(debug.selectedPlan?.moduleId).toBe("corp.defend_servers");
    expect(debug.route).toMatchObject({
      actionId: decision.actionId,
      stateVersion: f.state.stateVersion,
      planInstanceId: debug.selectedStep!.planInstanceId,
      stepId: debug.selectedStep!.stepId,
    });
    const action = input.legalActions.find(
      (a) => a.actionId === decision.actionId,
    )!;
    const after = apply(f.state, action, decision.selectedChoices);
    expect(after.corp.credits).toBe(
      f.state.corp.credits - option.metadata!.creditCost!,
    );
    // The chosen physical ICE, not merely another copy of its definition, is installed.
    expect(after.corp.servers.find((s) => s.id === "rd")!.ice.at(-1))
      .toBe(String(option.value));
    expect(after.corp.hq).not.toContain(String(option.value));
    const next = nativeInput(after, "corp");
    expect(
      next.playerView.pendingChoice?.options.every(
        (o) =>
          o.metadata?.targetServerId !== option.metadata!.targetServerId &&
          o.corpIceInstallQuote?.stateVersion === after.stateVersion &&
          o.corpIceInstallQuote?.actionId === next.legalActions[0]!.actionId,
      ),
    ).toBe(true);
    const r = replayEvents(
      f.state,
      after.eventLog.slice(f.state.eventLog.length),
    );
    expect(r.ok, JSON.stringify(r.errors)).toBe(true);
    expect(r.actualFinalStateHash).toBe(hashState(after));
  },
);

it.each([
  { credits: 2, expected: 590 },
  { credits: 0, expected: 589 },
])(
  "distinguishes currently funded progress from explicit staging with $credits credits",
  ({ credits, expected }) => {
    const f = scoredProfileBoard(true, credits),
      input = nativeInput(f.state, "corp");
    const facts = scoredIceInstallFacts(
      input,
      input.legalActions[0]!,
      input.playerView.pendingChoice!,
    );
    const barrier = facts.options.find(
      (o) => o.definitionId === 589 && o.serverId === "rd",
    )!;
    const protection = scoredIceInstallProtection(input, f.agenda, barrier);
    expect(protection.knowledge).toBe("known");
    expect(validKnownInstallProjection(protection)).toBe(true);
    if (protection.knowledge !== "known")
      throw Error("Expected bounded native protection");
    expect(protection.funded).toBe(false);
    expect(protection.after.minimumAdditionalCreditsToSatisfy).toBe(
      3 - credits,
    );
    expect(protection.installCostSource).toBe(
      "engine_choice_agreed_projection",
    );
    const decision = chooseCorpAction(input);
    const ids = decision.selectedChoices!.selectedOptionIds as string[];
    const option = input.playerView.pendingChoice!.options.find(
      (o) => o.id === ids[0],
    )!;
    expect(f.state.cardInstances[String(option.value)]!.definitionId).toBe(
      expected,
    );
    expect(() =>
      apply(f.state, input.legalActions[0]!, decision.selectedChoices),
    ).not.toThrow();
  },
);

it("keeps private placement proofs in the AI DTO and strips them from opponent views and numbered offers", () => {
  const f = scoredProfileBoard(),
    view = getPlayerView(f.state, "corp"),
    input = nativeInput(f.state, "corp");
  expect(
    input.playerView.pendingChoice!.options.map((o) => o.corpIceInstallQuote),
  ).toEqual(view.pendingChoice!.options.map((o) => o.corpIceInstallQuote));
  expect(view.pendingChoice!.options.every((o) => o.corpIceInstallQuote)).toBe(
    true,
  );
  expect(getPlayerView(f.state, "runner").pendingChoice).toBeUndefined();
  expect(JSON.stringify(buildMatchPlayerOffer(view))).not.toContain(
    "corpIceInstallQuote",
  );
  expect(JSON.stringify(view.publicEvents)).not.toContain(
    "postInstallFortRunQuoteJson",
  );
});

it("pays the current installation price and requotes both layers on the resulting fort", () => {
  const f = scoredProfileBoard();
  const inner = putCorpIceOnServer(f.before, "rd", 635);
  const state = apply(
    f.before,
    offered(
      f.before,
      "corp",
      (a) => a.type === "score_agenda" && a.source === f.agenda,
    ),
  );
  const input = nativeInput(state, "corp");
  const option = input.playerView.pendingChoice!.options.find(
    (o) =>
      o.corpIceInstallQuote?.definitionId === 590 &&
      o.metadata?.targetServerId === "rd",
  )!;
  const quote = option.corpIceInstallQuote!;
  expect(quote.installCredits).toBe(1);
  const fort = JSON.parse(String(quote.projection.postInstallFortRunQuoteJson));
  expect(fort.iceOrder).toEqual([inner, quote.cardId]);
  expect(fort.ice.map((ice: { instanceId: string }) => ice.instanceId)).toEqual(
    fort.iceOrder,
  );
  const after = apply(state, input.legalActions[0]!, {
    choiceId: input.playerView.pendingChoice!.choiceId,
    selectedOptionIds: [option.id],
  });
  expect(after.corp.credits).toBe(3);
  expect(after.corp.servers.find((s) => s.id === "rd")!.ice).toEqual(
    fort.iceOrder,
  );
  const replay = replayEvents(
    state,
    after.eventLog.slice(state.eventLog.length),
  );
  expect(replay.ok, JSON.stringify(replay.errors)).toBe(true);
  expect(replay.actualFinalStateHash).toBe(hashState(after));
});

it.each(["missing", "wrong_option", "old_state"] as const)(
  "fails closed on a %s current placement binding",
  (damage) => {
    const f = scoredProfileBoard(),
      input = nativeInput(f.state, "corp");
    for (const option of input.playerView.pendingChoice!.options) {
      if (damage === "missing") delete option.corpIceInstallQuote;
      else if (damage === "wrong_option")
        option.corpIceInstallQuote!.optionId = "other";
      else option.corpIceInstallQuote!.stateVersion--;
    }
    expect(() => chooseCorpAction(input)).toThrow();
  },
);

it("declines uncertified future protection instead of reverting to cheapest ICE", () => {
  const f = scoredProfileBoard(),
    input = nativeInput(f.state, "corp");
  for (const option of input.playerView.pendingChoice!.options) {
    const q = option.corpIceInstallQuote!;
    const fort = JSON.parse(String(q.projection.postInstallFortRunQuoteJson));
    delete fort.ice;
    delete fort.rezComposition;
    Object.assign(fort, {
      complete: false,
      reason: "on_install_lifecycle_projection_required",
      unavailableIceId: q.cardId,
    });
    q.projection.postInstallFortRunQuoteJson = JSON.stringify(fort);
    const branches = JSON.parse(
      String(q.projection.postInstallSourceRezBranchesQuoteJson),
    );
    delete branches.installedIce;
    delete branches.branches;
    Object.assign(branches, {
      complete: false,
      reason: "on_install_lifecycle_projection_required",
      unavailableIceId: q.cardId,
    });
    q.projection.postInstallSourceRezBranchesQuoteJson =
      JSON.stringify(branches);
  }
  const decision = chooseCorpAction(input);
  expect(decision.selectedChoices!.selectedOptionIds).toEqual([]);
  expect(
    decision.decisionDebug!.planFirstDecision!.selectedPlan?.moduleId,
  ).toBe("corp.defend_servers");
});

it("declines when the existing native fort has no certified additional protection", () => {
  const f = networkExpansionFixture(),
    input = nativeInput(f.state, "corp");
  const facts = scoredIceInstallFacts(
    input,
    input.legalActions[0]!,
    input.playerView.pendingChoice!,
  );
  const routes = facts.options
    .filter((o) => o.serverId === "hq" || o.serverId === "rd")
    .map((o) => scoredIceInstallProtection(input, f.agenda, o));
  expect(
    routes.every(
      (r) => r.knowledge === "unknown" || r.effect === "no_progress",
    ),
  ).toBe(true);
  expect(chooseCorpAction(input).selectedChoices!.selectedOptionIds).toEqual(
    [],
  );
});

it.each([589, 590])(
  "executes the real post-install rez and Codecracker run against alternative %s",
  (definitionId) => {
    const f = scoredProfileBoard(true),
      input = nativeInput(f.state, "corp");
    const decision = chooseCorpAction(input);
    const preferred = input.playerView.pendingChoice!.options.find(
      (o) =>
        o.id === (decision.selectedChoices!.selectedOptionIds as string[])[0],
    )!;
    expect(f.state.cardInstances[String(preferred.value)]!.definitionId).toBe(
      589,
    );
    const option = input.playerView.pendingChoice!.options.find(
      (o) =>
        f.state.cardInstances[String(o.value)]?.definitionId === definitionId &&
        o.metadata?.targetServerId === "rd",
    )!;
    let state = apply(f.state, input.legalActions[0]!, {
      choiceId: input.playerView.pendingChoice!.choiceId,
      selectedOptionIds: [option.id],
    });
    state = apply(
      state,
      offered(state, "corp", (a) => a.type === "resolve_choice"),
      {
        choiceId: state.pendingChoice!.choiceId,
        selectedOptionIds: [],
      },
    );
    state = toRunnerTurnFromCorpMain(state);
    state = apply(
      state,
      offered(
        state,
        "runner",
        (a) => a.type === "start_run" && a.payload?.serverId === "rd",
      ),
    );
    state = apply(
      state,
      offered(
        state,
        "corp",
        (a) => a.type === "rez_ice" && a.source === option.value,
      ),
    );
    state = enterEncounterFromMovementWindow(state);
    if (definitionId === 590) {
      for (let n = 0; n < 2; n++)
        state = apply(
          state,
          offered(state, "runner", (a) => a.type === "pump_breaker"),
        );
      for (const index of [0, 1])
        state = apply(
          state,
          offered(
            state,
            "runner",
            (a) =>
              a.type === "break_subroutine" &&
              a.payload?.subroutineIndex === index,
          ),
        );
    } else {
      expect(
        nativeInput(state, "runner").legalActions.some(
          (a) => a.type === "break_subroutine",
        ),
      ).toBe(false);
    }
    state = continueRunThroughMovement(state);
    if (definitionId === 590) expect(state.run).toBeDefined();
    else expect(state.run).toBeUndefined();
    expect(state.corp.credits).toBe(definitionId === 589 ? 1 : 2);
    const replay = replayEvents(
      f.state,
      state.eventLog.slice(f.state.eventLog.length),
    );
    expect(replay.ok, JSON.stringify(replay.errors)).toBe(true);
    expect(replay.actualFinalStateHash).toBe(hashState(state));
  },
);

it("shares the same protection evaluation with the draw-or-install score reward while Hand keeps its route", () => {
  const f = blueprintFixture([589, 590, 626, 671, 29]);
  addInstalledRunnerProgramForTest(f.before, 226, "score_build_profile");
  f.before.runner.memoryUsed++;
  f.before.runner.credits = 10;
  f.before.corp.credits = 4;
  const state = apply(
    f.before,
    offered(
      f.before,
      "corp",
      (a) => a.type === "score_agenda" && a.source === f.agenda,
    ),
  );
  const input = nativeInput(state, "corp"),
    decision = chooseCorpAction(input);
  const ids = decision.selectedChoices!.selectedOptionIds as string[];
  const option = input.playerView.pendingChoice!.options.find(
    (o) => o.id === ids[0],
  )!;
  expect(state.cardInstances[String(option.value)]!.definitionId).toBe(589);
  expect(option.metadata?.targetServerId).toBe("rd");
  expect(
    decision.decisionDebug!.planFirstDecision!.selectedPlan?.moduleId,
  ).toBe("corp.hand_and_agenda_management");
  const after = apply(state, input.legalActions[0]!, decision.selectedChoices);
  const replay = replayEvents(
    state,
    after.eventLog.slice(state.eventLog.length),
  );
  expect(replay.ok, JSON.stringify(replay.errors)).toBe(true);
  expect(replay.actualFinalStateHash).toBe(hashState(after));
});

it("binds the scored ICE choice without pricing an unknown approach to an agenda-free HQ", () => {
  const f = networkExpansionFixture();
  addRezzedCorpIceForTest(f.before, 729, "hq", "smc-hq-guard");
  addInstalledRunnerProgramForTest(f.before, 271, "smc-hq");
  f.before.runner.memoryUsed++;
  f.before.runner.credits = 1;
  const state = apply(
    f.before,
    offered(
      f.before,
      "corp",
      (a) => a.type === "score_agenda" && a.source === f.agenda,
    ),
  );
  expect(validateGameState(state).ok).toBe(true);
  const input = nativeInput(state, "corp");
  expect(readCorpCentralAgendaExposure(input, "hq")?.maximumPoints).toBe(0);
  expect(readCorpCentralDefenseAgendaLoss(input, "hq")).toBeUndefined();
  // The missing path is still an error when the same visible approach can
  // actually lead to a valuable agenda.
  const exposed = structuredClone(state);
  const agenda = exposed.corp.rd.find(
    (id) => exposed.cardInstances[id]!.definitionId === 667,
  )!;
  expect(agenda).toBeTruthy();
  removeFromAllZones(exposed, agenda);
  exposed.corp.hq.push(agenda);
  exposed.cardInstances[agenda]!.zone = { side: "corp", zone: "hq" };
  const exposedInput = nativeInput(exposed, "corp");
  expect(
    readCorpCentralAgendaExposure(exposedInput, "hq")!.maximumPoints,
  ).toBeGreaterThan(0);
  expect(() =>
    currentScoredAgendaServerDefenseNeeds(exposedInput, f.agenda, ["hq"]),
  ).toThrow(/missing_plan_module_coverage/);
  // Native current inventory bounds the uncertainty but does not turn it
  // into an exact loss. Losing the access binding invalidates even the bound.
  const upper = readScoredInstallCentralAgendaLossUpperBound(exposedInput, "hq")!;
  const exposedAgenda = exposedInput.playerView.own.gripOrHq.find(
    (card) => card.instanceId === agenda,
  )!;
  expect(upper.numerator * exposed.corp.hq.length).toBe(
    upper.denominator * exposedAgenda.agendaPoints!,
  );
  const unbound = structuredClone(exposedInput);
  delete unbound.playerView.corpCentralAccessQuotes;
  expect(readScoredInstallCentralAgendaLossUpperBound(unbound, "hq")).toBeUndefined();
  const decision = chooseCorpAction(input);
  expect(decision).toMatchObject({ fallbackUsed: false, timeoutUsed: false });
  expect(
    decision.decisionDebug?.planFirstDecision?.selectedPlan?.moduleId,
  ).toBe("corp.defend_servers");
  const after = apply(
    state,
    input.legalActions.find((a) => a.actionId === decision.actionId)!,
    decision.selectedChoices,
  );
  expect(
    replayEvents(state, after.eventLog.slice(state.eventLog.length)),
  ).toMatchObject({ ok: true, actualFinalStateHash: hashState(after) });
});

it("resolves an optional scored install without requiring R&D odds when visible in-run stack search makes the route unknown", () => {
  const f = networkExpansionFixture();
  const guard = f.before.corp.servers.find((s) => s.id === "rd")!.ice[0]!;
  // A fixed rezzed stopping encounter can be crossed by an unknown program
  // installed from stack. This does not certify the existing path or a new one.
  Object.assign(f.before.cardInstances[guard]!, {
    definitionId: 622,
    rezzed: true,
    faceup: true,
  });
  addInstalledRunnerProgramForTest(
    f.before,
    271,
    "public-in-run-stack-install",
  );
  f.before.runner.memoryUsed++;
  const state = apply(
    f.before,
    offered(
      f.before,
      "corp",
      (a) => a.type === "score_agenda" && a.source === f.agenda,
    ),
  );
  const input = nativeInput(state, "corp");
  const pending = input.playerView.pendingChoice!;
  expect(pending.minSelections).toBe(0);
  expect(pending.options.some((o) => o.metadata?.targetServerId === "rd")).toBe(
    true,
  );
  expect(
    readCorpCentralAgendaExposure(input, "rd")?.maximumPoints,
  ).toBeGreaterThan(0);
  expect(readCorpCentralDefenseAgendaLoss(input, "rd")).toBeUndefined();
  const choiceAction = input.legalActions.find(
    (a) => a.type === "resolve_choice",
  )!;
  const decision = chooseCorpAction(input);
  const plan = decision.decisionDebug?.planFirstDecision;
  expect(decision).toMatchObject({
    actionId: choiceAction.actionId,
    fallbackUsed: false,
    timeoutUsed: false,
  });
  expect(plan?.selectedPlan?.moduleId).toBe("corp.defend_servers");
  expect(plan?.route).toMatchObject({
    actionId: choiceAction.actionId,
    stateVersion: state.stateVersion,
  });
  expect(decision.selectedChoices?.selectedOptionIds).toEqual([]);
  const after = apply(state, choiceAction, decision.selectedChoices);
  expect(after.pendingChoice).toBeUndefined();
  expect(after.corp.servers).toEqual(state.corp.servers);
  expect(after.corp.credits).toBe(state.corp.credits);
  expect(
    replayEvents(f.before, after.eventLog.slice(f.before.eventLog.length)),
  ).toMatchObject({ ok: true, actualFinalStateHash: hashState(after) });
});
