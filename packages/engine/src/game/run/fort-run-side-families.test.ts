import type {
  CardDefinition,
  CardInstance,
  CardInstanceId,
  CorpServer,
  CounterType,
  GameState,
  LegalAction,
  PlayerAction,
} from "@netgrid/shared";
import { describe, expect, it } from "vitest";
import { applyAction, getLegalActions, getPlayerView, hashState, replayEvents, validateGameState } from "../../index";
import { apply, applyChoice, installRunnerProgramForTest, putCorpIceOnServer, putCorpRootInRemote, toRunnerTurn, v199CardReleaseGame } from "../../test-fixtures/mechanic-smoke-fixtures";
import {
  applyOncePerRunBreakTagAndAllStealthLoss,
  applyPostBreakStealthLoss,
  clearActivityGatedFortRunMarkers,
  isActivityGatedFortRunBlocked,
  markFortActivityForRunGate,
  fortTraceBitPoolSource,
  fortRunWindowImplementationForCard,
  fortTraceBitPoolTotal,
  resolveAardvarkInterceptionChoice,
  resolveHammerStealthLossChoice,
  runnerCanUseBreakerOnCurrentFort,
  shouldOpenAardvarkInterception,
  spendFortTraceBitPool,
  startAardvarkInterceptionChoice,
  validateActivityGatedFortRun,
  type FortRunSideFamiliesHost,
} from "./fort-run-side-families";

function instance(
  id: string,
  definitionId: number,
  options: Partial<CardInstance> = {},
): CardInstance {
  return {
    id: id as CardInstanceId,
    definitionId,
    owner: options.owner ?? "corp",
    controller: options.controller ?? "corp",
    zone: options.zone ?? { side: "corp", zone: "serverRoot", serverId: "rd" },
    faceup: options.faceup ?? true,
    rezzed: options.rezzed ?? true,
    strengthModifier: options.strengthModifier ?? 0,
    advancementCounters: options.advancementCounters ?? 0,
    counters: options.counters ?? {},
    ...options,
  } as CardInstance;
}

function definition(
  id: number,
  title: string,
  options: Partial<CardDefinition> = {},
): CardDefinition {
  return {
    id,
    title,
    side: options.side ?? "corp",
    type: options.type ?? "upgrade",
    subtypes: options.subtypes ?? [],
    rezCost: options.rezCost ?? 0,
    ...options,
  } as CardDefinition;
}

function makeState(): GameState {
  const aardvark = "aardvark_1" as CardInstanceId;
  const roving = "roving_1" as CardInstanceId;
  const paris = "paris_1" as CardInstanceId;
  const ice = "ice_1" as CardInstanceId;
  const worm = "worm_1" as CardInstanceId;
  const stealth = "stealth_1" as CardInstanceId;
  const breaker = "breaker_1" as CardInstanceId;
  return {
    rulesFormatId: "unlimited",
    rulesFormatRevision: "classic-2026-12-06",
    stateVersion: 12,
    activeSide: "runner",
    phase: "run",
    timingPoint: "run.encounter",
    baseline: { engineSchemaVersion: "0.99.0" },
    runner: {
      credits: 5,
      clicks: 0,
      tags: 0,
      stack: [],
      grip: [],
      heap: [],
      scoreArea: [],
      identity: "runner_identity" as CardInstanceId,
      rig: { programs: [worm, breaker, stealth], hardware: [], resources: [] },
    },
    corp: {
      credits: 4,
      hq: [],
      rd: [],
      archives: [],
      scoreArea: [],
      identity: "corp_identity" as CardInstanceId,
      servers: [
        {
          id: "rd",
          kind: "rd",
          label: "R&D",
          ice: [ice],
          root: [aardvark, roving, paris],
        },
      ],
    },
    cardInstances: {
      [aardvark]: instance(aardvark, 561, {
        faceup: false,
        rezzed: false,
      }),
      [roving]: instance(roving, 580, {
        counters: { mark: 0 },
      }),
      [paris]: instance(paris, 577, {
        counters: { bit: 3 },
      }),
      [ice]: instance(ice, 2630481112, {
        zone: { side: "corp", zone: "serverIce", serverId: "rd" },
      }),
      [worm]: instance(worm, 245004634, {
        owner: "runner",
        controller: "runner",
        zone: { side: "runner", zone: "rig" },
      }),
      [breaker]: instance(breaker, 265, {
        owner: "runner",
        controller: "runner",
        zone: { side: "runner", zone: "rig" },
      }),
      [stealth]: instance(stealth, 4146168588, {
        owner: "runner",
        controller: "runner",
        zone: { side: "runner", zone: "rig" },
        counters: { recurring_credit: 2 },
      }),
    },
    run: {
      attackedServerId: "rd",
      phase: "encounter",
      position: { kind: "ice", serverId: "rd", iceIndex: 0 },
      encounteredIceId: ice,
      approachIceId: undefined,
      passedIceIds: [],
      successful: false,
      accessCount: 1,
    },
  } as unknown as GameState;
}

function definitions(): Record<string, CardDefinition> {
  return {
    561: definition(561, "Aardvark", {
      rezCost: 1,
    }),
    580: definition(580, "Roving Submarine"),
    577: definition(577, "Paris City Grid"),
    2630481112: definition(2630481112, "Simple ICE", { type: "ice" }),
    245004634: definition(245004634, "Worm", {
      side: "runner",
      type: "program",
      subtypes: ["worm"],
    }),
    265: definition(265, "Ramming Piston", { side: "runner", type: "program" }),
    4146168588: definition(4146168588, "Stealth Source", {
      side: "runner",
      type: "program",
      subtypes: ["stealth"],
    }),
  };
}

function hostFor(
  state: GameState,
  options: { suspendTrash?: boolean } = {},
): FortRunSideFamiliesHost {
  const defs = definitions();
  return {
    state,
    cards: {
      definitionFor: (cardId) =>
        defs[state.cardInstances[cardId]!.definitionId]!,
      cardInstanceFor: (cardId) => state.cardInstances[cardId]!,
      cardHasSubtype: (card, subtype) =>
        card.subtypes?.includes(subtype) ?? false,
      runnerInstalledCardIds: () => [
        ...state.runner.rig.hardware,
        ...state.runner.rig.programs,
        ...state.runner.rig.resources,
      ],
    },
    servers: {
      mustServer: (serverId) =>
        state.corp.servers.find(
          (server) => server.id === serverId,
        ) as CorpServer,
      publicServerLabel: (serverId) =>
        state.corp.servers.find((server) => server.id === serverId)?.label,
    },
    counters: {
      cardCounter: (cardId, counterType) =>
        Math.max(
          0,
          Math.floor(
            state.cardInstances[cardId]?.counters?.[
              counterType as CounterType
            ] ?? 0,
          ),
        ),
      setCardCounter: (cardId, counterType, amount) => {
        const instance = state.cardInstances[cardId]!;
        instance.counters = {
          ...(instance.counters ?? {}),
          [counterType]: Math.max(0, Math.floor(amount)),
        };
      },
      spendCardCounter: (cardId, counterType, amount) => {
        const instance = state.cardInstances[cardId]!;
        const current = Math.max(
          0,
          Math.floor(instance.counters?.[counterType] ?? 0),
        );
        instance.counters = {
          ...(instance.counters ?? {}),
          [counterType]: Math.max(0, current - amount),
        };
      },
    },
    payment: {
      hostedPaymentCredits: (cardId) =>
        Math.max(
          0,
          Math.floor(
            state.cardInstances[cardId]?.counters?.recurring_credit ?? 0,
          ),
        ),
      spendHostedPaymentCredits: (cardId, amount) => {
        const instance = state.cardInstances[cardId]!;
        instance.counters = {
          ...(instance.counters ?? {}),
          recurring_credit: Math.max(
            0,
            Math.floor(instance.counters?.recurring_credit ?? 0) - amount,
          ),
        };
      },
      rezCostForCard: (cardId) =>
        defs[state.cardInstances[cardId]!.definitionId]!.rezCost ?? 0,
    },
    breaker: {
      breakAbilityForLegalAction: () =>
        ({
          id: "ramming",
          abilityId: "ramming",
          type: "break_subroutine",
          cost: { credits: 1 },
          timingPoint: "encounter",
          breakCost: 1,
          count: 1,
          postBreakStealthLoss: 2,
          postBreakStealthLossSourceMode: "any_stealth_cards",
          postBreakStealthLossOptionalIfUnavailable: true,
        }) as unknown as ReturnType<
          FortRunSideFamiliesHost["breaker"]["breakAbilityForLegalAction"]
        >,
      resumePaidBreakerAction: (legalAction) => {
        (
          state as unknown as { resumedBreakerAction?: LegalAction }
        ).resumedBreakerAction = legalAction;
      },
    },
    rez: {
      rezRootCardAtReactionWindow: (cardId) => {
        state.corp.credits -=
          defs[state.cardInstances[cardId]!.definitionId]!.rezCost ?? 0;
        state.cardInstances[cardId] = {
          ...state.cardInstances[cardId]!,
          faceup: true,
          rezzed: true,
        };
      },
    },
    trash: {
      resolveRunnerInstalledProgramTrash: (cardId) => {
        if (options.suspendTrash) return { suspended: true };
        state.runner.rig.programs = state.runner.rig.programs.filter(
          (candidate) => candidate !== cardId,
        );
        state.runner.heap.push(cardId);
        return { suspended: false };
      },
    },
    tags: {
      addRunnerTagsWithPrevention: (legalAction, amount) => {
        state.runner.tags += amount;
        state.runnerTurnFlags ??= {
          stoleAgendaThisTurn: false,
          stoleAgendaLastTurn: false,
          stolenAgendaAdvancementCountersThisTurn: 0,
          stolenAgendaAdvancementCountersLastTurn: 0,
          runnerReceivedTagThisTurn: false,
          stoleResearchAgendaThisTurn: false,
          stoleGrayOpsAgendaThisTurn: false,
          stoleBlackOpsAgendaThisTurn: false,
          runAttemptsThisTurn: 0,
          runAttemptsLastTurn: 0,
          successfulHqRunThisTurn: false,
          successfulRunThisTurn: false,
          damagePreventionUsage: {},
          runnerActionOrdinal: 0,
        } as NonNullable<GameState["runnerTurnFlags"]>;
        state.runnerTurnFlags.runnerReceivedTagThisTurn = true;
        legalAction.payload = {
          ...(legalAction.payload ?? {}),
          tagsAdded: amount,
          runnerTagsAfter: state.runner.tags,
        };
        return false;
      },
    },
  };
}

describe("fort run side families", () => {
  it("opens and resolves Aardvark interception without exposing extra hidden data", () => {
    const state = makeState();
    const host = hostFor(state);
    const worm = "worm_1" as CardInstanceId;
    const action = {
      side: "runner",
      type: "pump_breaker",
      source: worm,
      costs: [{ credits: 1 }],
      payload: { breakerId: worm, pumpAmount: 3 },
    } as unknown as LegalAction;

    expect(runnerCanUseBreakerOnCurrentFort(host, worm)).toBe(true);
    expect(shouldOpenAardvarkInterception(host, worm)).toBe(true);

    startAardvarkInterceptionChoice(host, worm, "pump_breaker", action);

    expect(state.pendingChoice).toMatchObject({
      side: "corp",
      source: "v199.aardvark:aardvark_1:worm_1:ice_1:pump_breaker:none:1",
      kind: "select_option",
      visibility: "private_to_side",
    });
    expect(action.payload).toMatchObject({
      hiddenZoneAction: "breaker_reaction_opened",
      aardvarkWindowOpened: true,
    });

    resolveAardvarkInterceptionChoice(host, action, {
      side: "corp",
      actionId: "choice",
      selectedChoices: { selectedOptionIds: ["rez_trash_worm"] },
    } as unknown as PlayerAction);

    expect(state.cardInstances.aardvark_1?.rezzed).toBe(true);
    expect(state.corp.credits).toBe(3);
    expect(state.pendingAardvarkBreakerContinuation).toBeUndefined();
    expect(state.runner.heap).toContain(worm);
    expect(action.payload).toMatchObject({
      publicRevealDefinitionId: 561,
      hiddenZoneAction: "aardvark_rez_trash_worm",
      aardvarkRezzed: true,
      aardvarkWormTrashed: true,
    });
  });

  it("binds the private native Aardvark opportunity to this fort, reveals only on rez, and rejects a foreign choice", () => {
    // Prepared board fixture; all run and choice transitions use real legal actions.
    let state = toRunnerTurn(v199CardReleaseGame("aardvark-native-hidden-window"));
    state.runner.credits = 20;
    state.corp.credits = 20;
    const worm = installRunnerProgramForTest(state, 286);
    const aardvark = putCorpRootInRemote(state, 561);
    const ice = putCorpIceOnServer(state, "r1", 491);
    state.cardInstances[ice] = { ...state.cardInstances[ice]!, faceup: true, rezzed: true };
    const decoy = "aardvark-other-fort" as CardInstanceId;
    state.cardInstances[decoy] = {
      ...state.cardInstances[aardvark]!, instanceId: decoy,
      zone: { side: "corp", zone: "serverRoot", serverId: "r2" },
    };
    state.corp.servers.push({ id: "r2", kind: "remote", label: "Remote 2", root: [decoy], ice: [] });
    const before = structuredClone(state);
    state = apply(state, "runner", (a) => a.type === "start_run" && a.payload?.serverId === "r1");
    state = apply(state, "corp", (a) => a.type === "decline_rez" && a.payload?.runRootRezPass !== true);
    expect(state.run?.encounteredIceId).toBe(ice);
    const credits = state.runner.credits;
    const strength = state.cardInstances[worm]!.strengthModifier;
    state = apply(state, "runner", (a) => a.type === "pump_breaker" && a.payload?.breakerId === worm);
    expect(state.runner.credits).toBe(credits - 3);
    expect(state.cardInstances[worm]!.strengthModifier).toBe(strength);
    const declined = applyChoice(state, "corp", "decline");
    expect(declined.runner.credits).toBe(credits - 3);
    expect(declined.cardInstances[worm]!.strengthModifier).toBe(strength + 1);
    expect(declined.pendingAardvarkBreakerContinuation).toBeUndefined();
    expect(declined.pendingChoice).toBeUndefined();
    expect(validateGameState(declined).errors).toEqual([]);
    const branch = replayEvents(before, declined.eventLog.slice(before.eventLog.length));
    expect(branch.ok).toBe(true);
    expect(hashState(branch.state)).toBe(hashState(declined));
    expect(state.pendingChoice?.side).toBe("corp");
    expect(state.pendingAardvarkBreakerContinuation).toMatchObject({
      aardvarkId: aardvark, breakerId: worm, encounteredIceId: ice,
    });
    const rootView = (side: "corp" | "runner", fort: "r1" | "r2") =>
      getPlayerView(state, side).servers.find(({ id }) => id === fort)!.root[0]!;
    expect(rootView("corp", "r1")).toMatchObject({ instanceId: aardvark, definitionId: 561, known: true });
    expect(rootView("corp", "r2")).toMatchObject({ instanceId: decoy, definitionId: 561, known: true });
    for (const fort of ["r1", "r2"] as const) {
      expect(rootView("runner", fort).known).toBe(false);
      expect(rootView("runner", fort).definitionId).toBeUndefined();
    }
    const waiting = getPlayerView(state, "runner");
    expect(waiting.pendingChoice?.options ?? []).toEqual([]);
    expect(JSON.stringify(waiting)).not.toMatch(/aardvark/iu);
    expect(JSON.stringify(waiting)).not.toContain(aardvark);
    expect(JSON.stringify(waiting)).not.toContain(decoy);
    const offered = getLegalActions(state, "corp").find((a) => a.type === "resolve_choice")!;
    expect(offered).toBeDefined();
    const locked = hashState(state);
    expect(applyAction(state, {
      matchId: state.matchId,
      side: "runner",
      actionId: offered.actionId,
      clientKnownStateVersion: state.stateVersion,
      selectedChoices: { choiceId: state.pendingChoice!.choiceId, selectedOptionIds: ["rez_trash_worm"] },
    }).ok).toBe(false);
    expect(hashState(state)).toBe(locked);
    const revealedRef = state.cardInstances[aardvark]!.publicInstallation;
    expect(revealedRef).toBeDefined();
    expect(revealedRef).not.toBe(state.cardInstances[decoy]!.publicInstallation);
    state = applyChoice(state, "corp", "rez_trash_worm");
    expect(state.pendingAardvarkBreakerContinuation).toBeUndefined();
    expect(state.runner.credits).toBe(credits - 3);
    expect(state.runner.heap).toContain(worm);
    expect(rootView("runner", "r1")).toMatchObject({ known: true, definitionId: 561, instanceId: revealedRef });
    expect(rootView("runner", "r1").instanceId).not.toBe(aardvark);
    expect(rootView("runner", "r2").known).toBe(false);
    expect(rootView("runner", "r2").definitionId).toBeUndefined();
    expect(state.cardInstances[decoy]!.rezzed).toBe(false);
    expect(validateGameState(state)).toEqual({ ok: true, errors: [] });
    const replay = replayEvents(before, state.eventLog.slice(before.eventLog.length));
    expect(replay.ok).toBe(true);
    expect(hashState(replay.state)).toBe(hashState(state));
  });

  it("offers Aardvark again on the same ICE after the Corp declines", () => {
    const state = makeState();
    const host = hostFor(state);
    const worm = "worm_1" as CardInstanceId;
    const action = {
      side: "runner",
      type: "pump_breaker",
      source: worm,
      costs: [{ credits: 1 }],
      payload: { breakerId: worm, pumpAmount: 3 },
    } as unknown as LegalAction;

    startAardvarkInterceptionChoice(host, worm, "pump_breaker", action);
    resolveAardvarkInterceptionChoice(host, action, {
      side: "corp",
      actionId: "choice",
      selectedChoices: { selectedOptionIds: ["decline"] },
    } as unknown as PlayerAction);

    expect(state.cardInstances.aardvark_1?.rezzed).toBe(false);
    expect(
      (state as unknown as { resumedBreakerAction?: LegalAction })
        .resumedBreakerAction?.payload,
    ).toMatchObject({ breakerId: worm, pumpAmount: 3 });
    expect(shouldOpenAardvarkInterception(host, worm)).toBe(true);
  });

  it("defers the Worm trash to the normal prevention window", () => {
    const state = makeState();
    const host = hostFor(state, { suspendTrash: true });
    const worm = "worm_1" as CardInstanceId;
    const action = {
      side: "runner",
      type: "pump_breaker",
      source: worm,
      costs: [{ credits: 1 }],
      payload: { breakerId: worm, pumpAmount: 3 },
    } as unknown as LegalAction;

    startAardvarkInterceptionChoice(host, worm, "pump_breaker", action);
    resolveAardvarkInterceptionChoice(host, action, {
      side: "corp",
      actionId: "choice",
      selectedChoices: { selectedOptionIds: ["rez_trash_worm"] },
    } as unknown as PlayerAction);

    expect(state.cardInstances.aardvark_1?.rezzed).toBe(true);
    expect(state.runner.rig.programs).toContain(worm);
    expect(state.runner.heap).not.toContain(worm);
    expect(action.payload).toMatchObject({ aardvarkWormTrashPending: true });
  });

  it("keeps server run restrictions and server activity stable", () => {
    const state = makeState();
    const host = hostFor(state);
    const action = { payload: {} } as LegalAction;

    expect(isActivityGatedFortRunBlocked(host, "rd")).toBe(true);
    expect(() => validateActivityGatedFortRun(host, "rd")).toThrow(
      /aktive Servereinschränkung/,
    );

    markFortActivityForRunGate(host, "rd", action);

    expect(
      state.corpTurnFlags?.fortActivityServerIdsSinceCorpTurnStart,
    ).toEqual(["rd"]);
    expect(action.payload).toMatchObject({
      fortRunGateActivityMarked: true,
      fortRunGateSourceCount: 1,
      targetServerLabel: "R&D",
    });
    expect(validateActivityGatedFortRun(host, "rd")).toMatchObject({
      runAllowed: true,
      sourceDefinitionId: 580,
    });

    clearActivityGatedFortRunMarkers(host);
    expect(
      state.corpTurnFlags?.fortActivityServerIdsSinceCorpTurnStart,
    ).toEqual([]);
    expect(isActivityGatedFortRunBlocked(host, "rd")).toBe(true);
  });

  it("reads only the matching public fort window from the current effective source definition", () => {
    const state = makeState();
    const host = hostFor(state);
    const id = "paris_1" as CardInstanceId;
    expect(fortRunWindowImplementationForCard(host, id, "corp_trace_bits_during_runs_on_this_fort")).toMatchObject({
      kind: "corp_trace_bits_during_runs_on_this_fort", amount: 3,
    });
    expect(fortRunWindowImplementationForCard(host, id, "add_advancement_counters_after_passing_last_ice_on_this_fort")).toBeUndefined();
    expect(fortRunWindowImplementationForCard(host, "ice_1" as CardInstanceId, "corp_trace_bits_during_runs_on_this_fort")).toBeUndefined();
    const original = host.cards.definitionFor;
    host.cards.definitionFor = cardId => cardId === id ? { ...original(cardId), id: 0 } : original(cardId);
    expect(fortRunWindowImplementationForCard(host, id, "corp_trace_bits_during_runs_on_this_fort")).toBeUndefined();
  });

  it("spends Paris City Grid trace-pool bits only for the active fort run", () => {
    const state = makeState();
    const host = hostFor(state);

    expect(fortTraceBitPoolSource(host)).toEqual({
      cardId: "paris_1",
      serverId: "rd",
    });
    expect(fortTraceBitPoolTotal(host)).toBe(3);
    expect(spendFortTraceBitPool(host, "paris_1", "rd", 2)).toBe(2);
    expect(state.cardInstances.paris_1?.counters?.bit).toBe(1);
    expect(() => spendFortTraceBitPool(host, "paris_1", "hq", 1)).toThrow(
      /Fort-Trace-Bit-Pool/,
    );
  });

  it("applies post-break stealth loss through existing hosted-credit callbacks", () => {
    const state = makeState();
    const host = hostFor(state);
    const action = {
      side: "runner",
      type: "break_subroutine",
      source: "breaker_1",
      costs: [{ credits: 1 }],
      payload: { breakerId: "breaker_1" },
    } as unknown as LegalAction;

    applyPostBreakStealthLoss(host, "breaker_1" as CardInstanceId, action);

    expect(state.cardInstances.stealth_1?.counters?.recurring_credit).toBe(0);
    expect(action.payload).toMatchObject({
      postBreakStealthLoss: 2,
      v1922RunnerProgramAbility: "post_break_stealth_loss",
    });
  });

  it("lets Jackhammer choose among multiple eligible stealth cards", () => {
    const state = makeState();
    const secondStealthId = "stealth_2" as CardInstanceId;
    state.runner.rig.programs.push(secondStealthId);
    state.cardInstances[secondStealthId] = instance(
      secondStealthId,
      4146168588,
      {
        owner: "runner",
        controller: "runner",
        zone: { side: "runner", zone: "rig" },
        counters: { recurring_credit: 2 },
      },
    );
    const host = hostFor(state);
    host.breaker.breakAbilityForLegalAction = () =>
      ({
        postBreakStealthLoss: 1,
        postBreakStealthLossSourceMode: "single_stealth_card",
        postBreakStealthLossOptionalIfUnavailable: true,
      }) as ReturnType<
        FortRunSideFamiliesHost["breaker"]["breakAbilityForLegalAction"]
      >;
    const action = {
      actionId: "r3.jackhammer",
      payload: {},
    } as LegalAction;

    const result = applyPostBreakStealthLoss(
      host,
      "breaker_1" as CardInstanceId,
      action,
    );

    expect(result.choiceStarted).toBe(true);
    expect(state.pendingChoice).toMatchObject({
      source: expect.stringContaining(
        "v1922.post_break_stealth_loss:single_stealth_card:1:",
      ),
      minSelections: 1,
      maxSelections: 1,
      continuation: {
        family: "runner_post_break_stealth_loss",
        originActionId: action.actionId,
        breakerInstanceId: "breaker_1",
        requiredLoss: 1,
        sourceMode: "single_stealth_card",
        createdAtStateVersion: state.stateVersion + 1,
      },
    });
    expect(state.cardInstances.stealth_1?.counters?.recurring_credit).toBe(2);
    const secondOption = state.pendingChoice?.options.find(
      (option) => option.value === secondStealthId,
    );
    expect(secondOption).toBeDefined();

    resolveHammerStealthLossChoice(host, action, {
      selectedChoices: { selectedOptionIds: [secondOption!.id] },
    } as unknown as PlayerAction);

    expect(state.cardInstances.stealth_1?.counters?.recurring_credit).toBe(2);
    expect(
      state.cardInstances[secondStealthId]?.counters?.recurring_credit,
    ).toBe(1);
  });

  it("applies MS-todon once-per-run tag and all stealth loss", () => {
    const state = makeState();
    const host = hostFor(state);
    const action = {
      side: "runner",
      type: "break_subroutine",
      source: "breaker_1",
      costs: [{ credits: 1 }],
      payload: { breakerId: "breaker_1" },
    } as unknown as LegalAction;

    const result = applyOncePerRunBreakTagAndAllStealthLoss(
      host,
      "breaker_1" as CardInstanceId,
      action,
    );

    expect(result).toMatchObject({
      handled: true,
      stealthCreditsLost: 2,
      sourceDefinitionId: 265,
      stateChanged: true,
    });
    expect(state.cardInstances.stealth_1?.counters?.recurring_credit).toBe(0);
    expect(state.runner.tags).toBe(1);
    expect(state.runnerTurnFlags?.runnerReceivedTagThisTurn).toBe(true);
    expect(state.run?.runOnceBreakTagAndStealthLossUsedBreakerIds).toEqual([
      "breaker_1",
    ]);
    expect(action.payload).toMatchObject({
      v1922RunnerProgramAbility: "once_per_run_break_tag_and_all_stealth_loss",
      postBreakStealthLoss: 2,
      tagsAdded: 1,
      runnerTagsAfter: 1,
    });

    const second = applyOncePerRunBreakTagAndAllStealthLoss(
      host,
      "breaker_1" as CardInstanceId,
      action,
    );
    expect(second).toEqual({ handled: false });
    expect(state.runner.tags).toBe(1);
  });
});
