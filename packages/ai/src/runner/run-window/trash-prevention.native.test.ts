import { afterEach, expect, it } from "vitest";
import {
  getLegalActions,
  getPlayerView,
  buildMatchPlayerOffer,
  hashState,
  validateGameState,
} from "@netgrid/engine";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { buildAiDecisionInputDto } from "../../input-dto";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";
import {
  fixture,
  encounter,
  threaten,
  apply,
  choose,
  offer,
  assertReplay,
} from "../../../../../tests/maintenance-window/bodyguard/fixture";
import { input } from "../../../../../tests/maintenance-window/repair-reactive-group/ai-fixture";
import { gladiatorEncounter } from "../../../../../tests/cards/gladiator-2-0/fixture";
afterEach(resetResidentPlanPortfolioMemory);
it.each([false, true])(
  "compares decline with paid protection through the remaining native ETR (spare breaker: %s)",
  (spare) => {
    const f = fixture(spare ? [712, 712, 686] : [712, 686]);
    const before = structuredClone(f.state),
      guard = f.installed[712]![0]!,
      target = f.installed[686]![0]!;
    let state = threaten(encounter(f), target);
    const initialHash = hashState(state),
      native = input(state),
      i = native;
    expect(hashState(state)).toBe(initialHash);
    expect(
      buildAiDecisionInputDto({ ...native, eventTail: [] }).playerView
        .pendingChoice!.options,
    ).toEqual(native.playerView.pendingChoice!.options);
    const alternatives = i.playerView.pendingChoice!.options;
    expect(
      alternatives.every((o) => o.runnerTrashPreventionQuote?.complete),
    ).toBe(true);
    const decision = chooseAiAction(i),
      debug = decision.decisionDebug!.planFirstDecision!;
    expect(debug.selectedPlan?.moduleId).toBe("runner.convert_run_window");
    expect(debug.route?.actionId).toBe(decision.actionId);
    if (spare)
      expect(decision.selectedChoices?.selectedOptionIds).not.toEqual(["pass"]);
    else expect(decision.selectedChoices?.selectedOptionIds).toEqual(["pass"]);
    const root = debug.executionOrigin.rootPlanInstanceId;
    state = apply(
      state,
      offer(
        state,
        "runner",
        "resolve_choice",
        (a) => a.actionId === decision.actionId,
      ),
      decision.selectedChoices,
    );
    if (spare) {
      const next = input(state),
        d = chooseAiAction(next);
      expect(d.selectedChoices?.selectedOptionIds).toEqual([target]);
      expect(
        d.decisionDebug!.planFirstDecision!.executionOrigin.rootPlanInstanceId,
      ).toBe(root);
      state = apply(
        state,
        next.legalActions.find((a) => a.actionId === d.actionId)!,
        d.selectedChoices,
      );
      expect(state.cardInstances[guard]!.maintenance).toBe(true);
      expect(state.runner.rig.programs).toContain(target);
    } else {
      expect(state.cardInstances[guard]!.maintenance).not.toBe(true);
      expect(state.runner.rig.programs).not.toContain(target);
    }
    for (let n = 0; n < 12 && state.run?.phase === "encounter_ice"; n++) {
      const next = input(state),
        d = chooseAiAction(next);
      const action = next.legalActions.find((a) => a.actionId === d.actionId)!;
      expect(action).toBeDefined();
      expect(d.fallbackUsed).toBe(false);
      state = apply(state, action, d.selectedChoices);
    }
    expect(state.run?.phase).toBe("movement");
    expect(validateGameState(state).ok).toBe(true);
    assertReplay(before, state);
  },
);
it("binds Bodyguard's own program as an Engine-offered protection target", () => {
  const f = fixture([712, 686]);
  const guard = f.installed[712]![0]!;
  const otherProgram = f.installed[686]![0]!;
  const before = structuredClone(f.state);
  let state = threaten(encounter(f), guard);
  const paymentChoice = state.pendingChoice!.options.find(
    (o) => o.metadata?.sourceCardInstanceId === guard,
  )!;
  expect(paymentChoice).toBeDefined();
  // Controlled continuation of the actual Engine offer, not an assertion that
  // free plan choice should always use Bodyguard instead of passing.
  state = choose(state, paymentChoice.id);
  const i = input(state);
  const c = i.playerView.pendingChoice!;
  const o = c.options.find((item) => item.id === guard)!;
  expect(o.metadata?.targetCardInstanceId).toBe(guard);
  expect(o.runnerTrashPreventionQuote?.complete).toBe(true);
  expect(o.metadata?.creditCost).toBe(1);
  const d = chooseAiAction(i);
  const action = i.legalActions.find((a) => a.actionId === d.actionId)!;
  const p = d.decisionDebug?.planFirstDecision;
  expect(p?.selectedPlan?.moduleId).toBe("runner.convert_run_window");
  expect(p?.route?.actionId).toBe(action.actionId);
  expect(action.expiresAtStateVersion).toBe(i.playerView.stateVersion);
  expect(d.selectedChoices).toMatchObject({
    choiceId: c.choiceId,
    selectedOptionIds: [guard],
  });
  const credits = state.runner.credits;
  const next = apply(state, action, d.selectedChoices);
  expect(next.runner.credits).toBe(credits - 1);
  expect(next.runner.rig.programs).toEqual(
    expect.arrayContaining([guard, otherProgram]),
  );
  expect(next.cardInstances[guard]!.maintenance).toBe(true);
  expect(d.fallbackUsed || d.timeoutUsed).toBe(false);
  assertReplay(before, next);

  const corrupt = structuredClone(i);
  corrupt.playerView.pendingChoice!.options.find(
    (item) => item.id === guard,
  )!.metadata!.targetCardInstanceId = otherProgram;
  expect(() => chooseAiAction(corrupt)).toThrow();
});

it("rejects missing and shifted native facts after a positive DTO control", () => {
  const f = fixture([712, 686]),
    state = threaten(encounter(f), f.installed[686]![0]!);
  const good = input(state);
  expect(() =>
    buildAiDecisionInputDto({ ...good, eventTail: [] }),
  ).not.toThrow();
  for (const mutation of [
    "version",
    "option",
    "frame",
    "missing",
    "run",
    "extra",
  ] as const) {
    const bad = structuredClone(good),
      o = bad.playerView.pendingChoice!.options.find((o) => o.id === "pass")!;
    const q = o.runnerTrashPreventionQuote!;
    if (mutation === "version") q.stateVersion++;
    if (mutation === "run") q.runId++;
    if (mutation === "extra")
      Object.assign(q, { futureActionId: "not-current" });
    if (mutation === "option") q.optionId = "other";
    if (mutation === "frame" && q.complete)
      q.outcomes[0]!.after.servers[0]!.runnerAgendaStealCostQuote!
        .stateVersion++;
    if (mutation === "missing") delete o.runnerTrashPreventionQuote;
    expect(() => chooseAiAction(bad)).toThrow();
  }
});
it("keeps actor-private counterfactuals out of normal numbered offers", () => {
  const f = fixture([712, 686]),
    state = threaten(encounter(f), f.installed[686]![0]!);
  const view = getPlayerView(state, "runner");
  expect(
    view.pendingChoice!.options.some((o) => o.runnerTrashPreventionQuote),
  ).toBe(true);
  // Match offers are the ordinary UI/server surface.
  expect(JSON.stringify(buildMatchPlayerOffer(view))).not.toContain(
    "runnerTrashPreventionQuote",
  );
});

it.each(["pool", "hosted", "bank"] as const)(
  "preserves the selected protection through native %s payment",
  (payment) => {
    const f = fixture(
      payment === "hosted"
        ? [668, 712, 712, 686]
        : payment === "bank"
          ? [712, 712, 686, 191]
          : [712, 712, 686],
    );
    if (payment !== "pool") f.state.runner.credits = 1;
    const before = structuredClone(f.state),
      target = f.installed[686]![0]!;
    let state = threaten(encounter(f), target),
      root: string | undefined;
    for (
      let n = 0;
      n < 8 && (state.pendingChoice || state.runnerCostPenaltySupportWindow);
      n++
    ) {
      const i = input(state),
        d = chooseAiAction(i),
        debug = d.decisionDebug!.planFirstDecision!;
      if (!root) root = debug.executionOrigin.rootPlanInstanceId;
      expect(debug.executionOrigin.rootPlanInstanceId).toBe(root);
      expect(d.fallbackUsed).toBe(false);
      const a = i.legalActions.find((a) => a.actionId === d.actionId)!;
      if (a.type === "resolve_choice")
        expect(d.selectedChoices?.selectedOptionIds).not.toEqual(["pass"]);
      state = apply(state, a, d.selectedChoices);
    }
    expect(state.pendingChoice).toBeUndefined();
    expect(state.runnerCostPenaltySupportWindow).toBeUndefined();
    expect(state.runner.rig.programs).toContain(target);
    if (payment === "hosted") {
      expect(state.runner.credits).toBe(1);
      expect(state.cardInstances[f.installed[668]![0]!]!.counters?.bit).toBe(2);
    }
    expect(
      f.installed[712]!.filter((id) => state.cardInstances[id]!.maintenance),
    ).toHaveLength(1);
    assertReplay(before, state);
  },
);

it.each(["hosted", "bad_publicity"] as const)(
  "does not reuse %s credits consumed by protection in the remaining encounter",
  (pool) => {
    const f = fixture(
      pool === "hosted" ? [668, 712, 712, 686] : [712, 712, 686],
    );
    f.state.runner.credits = 0;
    if (pool === "bad_publicity") f.state.corp.badPublicity = 3;
    const before = structuredClone(f.state),
      target = f.installed[686]![0]!;
    const state = threaten(encounter(f), target),
      i = input(state),
      d = chooseAiAction(i);
    expect(d.selectedChoices?.selectedOptionIds).toEqual(["pass"]);
    const after = apply(
      state,
      i.legalActions.find((a) => a.actionId === d.actionId)!,
      d.selectedChoices,
    );
    expect(
      f.installed[712]!.every((id) => !after.cardInstances[id]!.maintenance),
    ).toBe(true);
    assertReplay(before, after);
  },
);

it("keeps the temporary-credit record closed after a positive current DTO control", () => {
  const f = fixture([712, 686]),
    state = threaten(encounter(f), f.installed[686]![0]!);
  state.run!.runnerRunTemporaryCredits = {
    sourceDefinitionId: 712,
    remaining: 1,
    returnUnusedAtRunEnd: true,
  };
  const good = input(state);
  expect(() =>
    buildAiDecisionInputDto({ ...good, eventTail: [] }),
  ).not.toThrow();
  for (const kind of ["extra", "missing", "return", "definition"] as const) {
    const bad = structuredClone(good),
      q = bad.playerView.pendingChoice!.options.find(
        (o) => o.id === "pass",
      )!.runnerTrashPreventionQuote!;
    if (!q.complete) throw Error(q.reason);
    const pool = q.outcomes[0]!.runCredits.runnerRunTemporaryCredits!;
    if (kind === "extra")
      Object.assign(pool, { futureActionId: "not-current" });
    if (kind === "missing")
      Reflect.deleteProperty(pool, "returnUnusedAtRunEnd");
    if (kind === "return") Object.assign(pool, { returnUnusedAtRunEnd: false });
    if (kind === "definition") Object.assign(pool, { sourceDefinitionId: 0 });
    expect(() => buildAiDecisionInputDto({ ...bad, eventTail: [] })).toThrow(
      "invalid_runner_trash_prevention_quote",
    );
  }
});

it.each([false, true])(
  "retains native Joan program protection on the exact %s temporary encounter",
  (temporary) => {
    const f = gladiatorEncounter({
      temporary,
      definitionId: 73, // Colonel Failure
      rezCost: 17,
      breakerDefinitionId: 217,
      secondBreakerDefinitionId: 248,
      utilityDefinitionId: 250, // Joan of Arc
      credits: 0,
    });
    const target = f.breaker;
    const state = threaten(f.encounter, target);
    const raw = getPlayerView(state, "runner");
    const option = raw.pendingChoice!.options.find(
      (o) => o.metadata?.sourceCardInstanceId === f.nonBreaker,
    )!;
    const quote = option.runnerTrashPreventionQuote!;
    expect(quote.complete).toBe(true);
    if (!quote.complete) throw Error(quote.reason);
    const outcome = quote.outcomes.find((o) => o.protectedTargetId === target)!;
    expect(outcome).toBeDefined();
    expect(state.run?.encounteredIceId).toBe(f.ice);
    expect(state.cardInstances[f.ice]!.definitionId).toBe(73);
    const setAsideIndex = state.specialZones?.setAside.indexOf(f.ice) ?? -1;
    if (temporary) expect(setAsideIndex).toBeGreaterThanOrEqual(0);
    const iceRef = temporary
      ? `hs${setAsideIndex.toString(36)}`
      : state.cardInstances[f.ice]!.publicInstallation;
    expect(iceRef).toBeDefined();
    expect(iceRef).not.toBe(f.ice);
    expect(raw.run?.encounteredIce?.instanceId).toBe(iceRef);
    expect(outcome.currentEncounterIce).toMatchObject({
      known: true,
      faceup: true,
      rezzed: !temporary,
      instanceId: iceRef,
      definitionId: 73,
      effectiveRunQuote: { iceInstanceId: iceRef, iceDefinitionId: 73 },
    });
    expect(outcome.lostProgramInstanceIds).toContain(f.nonBreaker);
    expect(outcome.lostProgramInstanceIds).not.toContain(target);
    expect(outcome.after.own.rig?.map((c) => c.instanceId)).toContain(target);
    const i = input(state);
    const selected = chooseAiAction(i);
    const legal = i.legalActions.find((a) => a.actionId === selected.actionId)!;
    expect(legal.type).toBe("resolve_choice");
    expect(selected).toMatchObject({ timeoutUsed: false, fallbackUsed: false });
    expect(selected.selectedChoices?.choiceId).toBe(
      i.playerView.pendingChoice!.choiceId,
    );
    expect(
      selected.decisionDebug?.planFirstDecision?.leafExecutorInstanceId,
    ).toBe("rules.window_resolution");
    const selectedAfter = apply(state, legal, selected.selectedChoices);
    assertReplay(state, selectedAfter);

    // Controlled native use: actually pay Joan, preserve the threatened program.
    let protectedState = choose(state, option.id);
    protectedState = choose(protectedState, target);
    expect(protectedState.runner.rig.programs).toContain(target);
    expect(protectedState.runner.rig.programs).not.toContain(f.nonBreaker);
    expect(protectedState.runner.credits).toBe(state.runner.credits);
    assertReplay(state, protectedState);

    // The exception must not admit a forged unrezzed installed ICE or a wrong run.
    const corruptRun = structuredClone(i);
    corruptRun.playerView.pendingChoice!.options.find(
      (o) => o.id === option.id,
    )!.runnerTrashPreventionQuote!.runId++;
    expect(() =>
      buildAiDecisionInputDto({ ...corruptRun, eventTail: [] }),
    ).toThrow("invalid_runner_trash_prevention_quote");
    if (temporary) {
      const wrongSetAside = structuredClone(i);
      wrongSetAside.playerView.specialZones!.setAside = [];
      expect(() =>
        buildAiDecisionInputDto({ ...wrongSetAside, eventTail: [] }),
      ).toThrow("invalid_runner_trash_prevention_quote");
      const wrongEncounter = structuredClone(i);
      wrongEncounter.playerView.run!.encounteredIce!.instanceId = f.secondCopy;
      expect(() =>
        buildAiDecisionInputDto({ ...wrongEncounter, eventTail: [] }),
      ).toThrow("invalid_runner_trash_prevention_quote");
      const concealed = structuredClone(i);
      concealed.playerView.specialZones!.setAside.find(
        (c) => c.instanceId === iceRef,
      )!.faceup = false;
      expect(() =>
        buildAiDecisionInputDto({ ...concealed, eventTail: [] }),
      ).toThrow("invalid_runner_trash_prevention_quote");
    }
  },
);
