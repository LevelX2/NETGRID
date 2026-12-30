import { openCorpArchivesRootRezChoice } from "../../game/install/corp-archives-root-install";
import { describe, expect, it } from "vitest";
import {
  applyAction,
  createGameAfterSetup,
  getLegalActions,
  getPlayerView,
  buildMatchPlayerOffer,
  hashState,
  replayEvents,
} from "../../index";
import {
  ONR_V1_1_2K_CORP_DECK,
  ONR_V1_1_2K_RUNNER_DECK,
  apply,
  applyChoice,
  applyChoices,
  mustAction,
} from "../../test-fixtures/mechanic-smoke-fixtures";
import { CARD_IMPLEMENTATIONS } from "../../card-implementations/registry";
import {
  CURRENT_RULES_BASELINE,
  type CardDefinitionId,
  type CardInstanceId,
  type GameState,
  type ServerId,
} from "@netgrid/shared";

const EMERGENCY_RIG = 107;
const RENT_TO_OWN = 109;
const ICE_AND_DATA = 169;
const HERMAN = 118;
const MARCEL = 122;
const OBFUSCATED = 124;
const PAVIT = 127;
const SIMON = 131;
const WALL = 491;
const CHIHUAHUA = 72;
const SIMPLE_ASSET = 594;
const SIMPLE_AGENDA = 588;
const SIMPLE_UPGRADE = 606;

const PRO019_IDS = [
  EMERGENCY_RIG,
  RENT_TO_OWN,
  HERMAN,
  MARCEL,
  OBFUSCATED,
  PAVIT,
  SIMON,
  ICE_AND_DATA,
] as const;

function corpActionState(seed: string): GameState {
  const state = createGameAfterSetup({
    seed,
    baseline: CURRENT_RULES_BASELINE,
    agendaPointsToWin: 7,
    runnerDeck: {
      ...ONR_V1_1_2K_RUNNER_DECK,
      id: `${seed}_runner`,
      cards: [...ONR_V1_1_2K_RUNNER_DECK.cards],
    },
    corpDeck: {
      ...ONR_V1_1_2K_CORP_DECK,
      id: `${seed}_corp`,
      cards: [...ONR_V1_1_2K_CORP_DECK.cards],
    },
  });
  state.activeSide = "corp";
  state.phase = "corp_action_phase";
  state.timingPoint = "corp_action.main";
  state.corp.clicks = 3;
  state.corp.credits = 20;
  state.runner.credits = 20;
  return state;
}

function removeEverywhere(state: GameState, cardId: CardInstanceId): void {
  state.corp.hq = state.corp.hq.filter((id) => id !== cardId);
  state.corp.rd = state.corp.rd.filter((id) => id !== cardId);
  state.corp.archives = state.corp.archives.filter((id) => id !== cardId);
  for (const server of state.corp.servers) {
    server.ice = server.ice.filter((id) => id !== cardId);
    server.root = server.root.filter((id) => id !== cardId);
  }
  state.runner.grip = state.runner.grip.filter((id) => id !== cardId);
}

function addCorpHq(
  state: GameState,
  definitionId: number,
  id: string,
): CardInstanceId {
  const cardId = id as CardInstanceId;
  removeEverywhere(state, cardId);
  state.corp.hq.unshift(cardId);
  state.cardInstances[cardId] = {
    instanceId: cardId,
    definitionId: definitionId as CardDefinitionId,
    owner: "corp",
    controller: "corp",
    zone: { side: "corp", zone: "hq" },
    faceup: false,
    rezzed: false,
    advancementCounters: 0,
    strengthModifier: 0,
  };
  return cardId;
}

function addRunnerGrip(
  state: GameState,
  definitionId: number,
  id: string,
): CardInstanceId {
  const cardId = id as CardInstanceId;
  removeEverywhere(state, cardId);
  state.runner.grip.unshift(cardId);
  state.cardInstances[cardId] = {
    instanceId: cardId,
    definitionId: definitionId as CardDefinitionId,
    owner: "runner",
    controller: "runner",
    zone: { side: "runner", zone: "grip" },
    faceup: true,
    rezzed: true,
    advancementCounters: 0,
    strengthModifier: 0,
  };
  return cardId;
}

function addCorpIce(
  state: GameState,
  definitionId: number,
  id: string,
  serverId: Exclude<ServerId, "new_remote">,
  rezzed = false,
): CardInstanceId {
  const cardId = id as CardInstanceId;
  removeEverywhere(state, cardId);
  let server = state.corp.servers.find(
    (candidate) => candidate.id === serverId,
  );
  if (!server) {
    server = {
      id: serverId,
      kind: "remote",
      label: "Remote 1",
      ice: [],
      root: [],
    };
    state.corp.servers.push(server);
  }
  server.ice.push(cardId);
  state.cardInstances[cardId] = {
    instanceId: cardId,
    definitionId: definitionId as CardDefinitionId,
    owner: "corp",
    controller: "corp",
    zone: { side: "corp", zone: "serverIce", serverId },
    faceup: rezzed,
    rezzed,
    advancementCounters: 0,
    strengthModifier: 0,
  };
  return cardId;
}

function addCorpRoot(
  state: GameState,
  definitionId: number,
  id: string,
  serverId: Exclude<ServerId, "new_remote">,
  rezzed = true,
): CardInstanceId {
  const cardId = id as CardInstanceId;
  removeEverywhere(state, cardId);
  let server = state.corp.servers.find(
    (candidate) => candidate.id === serverId,
  );
  if (!server) {
    server = {
      id: serverId,
      kind: "remote",
      label: "Remote 1",
      ice: [],
      root: [],
    };
    state.corp.servers.push(server);
  }
  server.root.push(cardId);
  state.cardInstances[cardId] = {
    instanceId: cardId,
    definitionId: definitionId as CardDefinitionId,
    owner: "corp",
    controller: "corp",
    zone: { side: "corp", zone: "serverRoot", serverId },
    faceup: rezzed,
    rezzed,
    advancementCounters: 0,
    strengthModifier: 0,
  };
  return cardId;
}

function addCorpRd(
  state: GameState,
  definitionId: number,
  id: string,
): CardInstanceId {
  const cardId = id as CardInstanceId;
  removeEverywhere(state, cardId);
  state.corp.rd.unshift(cardId);
  state.cardInstances[cardId] = {
    instanceId: cardId,
    definitionId: definitionId as CardDefinitionId,
    owner: "corp",
    controller: "corp",
    zone: { side: "corp", zone: "rd" },
    faceup: false,
    rezzed: false,
    advancementCounters: 0,
    strengthModifier: 0,
  };
  return cardId;
}

function clearCorpHq(state: GameState): void {
  for (const cardId of state.corp.hq) {
    if (!state.corp.archives.includes(cardId)) state.corp.archives.push(cardId);
    state.cardInstances[cardId] = {
      ...mustExistingInstance(state, cardId),
      zone: { side: "corp", zone: "archives" },
    };
  }
  state.corp.hq = [];
}

function mustExistingInstance(state: GameState, cardId: CardInstanceId) {
  const instance = state.cardInstances[cardId];
  if (!instance) throw new Error(`Missing instance ${cardId}`);
  return instance;
}

function applySelected(
  state: GameState,
  side: "corp" | "runner",
  actionId: string,
): GameState {
  const result = applyAction(state, {
    matchId: state.matchId,
    side,
    actionId,
    clientKnownStateVersion: state.stateVersion,
    idempotencyKey: `${side}-${state.stateVersion}-${actionId}`,
  });
  if (!result.ok) throw new Error(result.error.message);
  return result.state;
}

function remoteServer(
  state: GameState,
  serverId: Exclude<ServerId, "new_remote">,
) {
  const server = state.corp.servers.find(
    (candidate) => candidate.id === serverId,
  );
  if (!server) throw new Error(`Missing server ${serverId}`);
  return server;
}

function forceRunAtServer(
  state: GameState,
  serverId: Exclude<ServerId, "new_remote">,
): void {
  const server = remoteServer(state, serverId);
  state.run = {
    runId: state.stateVersion + 1,
    attackedServerId: serverId,
    phase: "movement",
    position: { kind: "server", serverId },
    ...(server.ice[0] ? { lastPassedIceId: server.ice[0] } : {}),
    brokenSubroutineIndexes: [],
    resolvedSubroutineIndexes: [],
    successful: false,
    accessCount: 2,
  };
  state.phase = "run";
  state.timingPoint = "run.movement_rez_window";
  state.activeSide = "corp";
}

describe("PRO019 rule-contract baseline utilities", () => {
  it("registers each of the eight PRO019 CardImplementation definitions exactly once", () => {
    expect(PRO019_IDS).toHaveLength(8);
    expect(new Set(PRO019_IDS).size).toBe(8);
    for (const cardDefinitionId of PRO019_IDS) {
      expect(
        CARD_IMPLEMENTATIONS.filter(
          (implementation) =>
            implementation.cardDefinitionId === cardDefinitionId,
        ),
        String(cardDefinitionId),
      ).toHaveLength(1);
    }
  });

  it("lets Emergency Rig choose any affordable nonzero X independent of the ICE rez cost", () => {
    let state = corpActionState("pro019-emergency");
    state.corp.credits = 5;
    addCorpHq(state, EMERGENCY_RIG, "emergency_1");
    const iceId = addCorpIce(state, WALL, "wall_1", "r1");

    const actions = getLegalActions(state, "corp")
      .filter(
        (action) =>
          action.type === "play_operation" &&
          action.payload?.cardId === "emergency_1",
      )
      .sort(
        (left, right) =>
          Number(left.payload?.xValue) - Number(right.payload?.xValue),
      );
    expect(actions.map((action) => action.payload?.xValue)).toEqual([
      1, 2, 3, 4, 5,
    ]);
    expect(actions.map((action) => action.costs)).toEqual([
      [{ clicks: 1, credits: 1 }],
      [{ clicks: 1, credits: 2 }],
      [{ clicks: 1, credits: 3 }],
      [{ clicks: 1, credits: 4 }],
      [{ clicks: 1, credits: 5 }],
    ]);
    expect(new Set(actions.map((action) => action.actionId)).size).toBe(
      actions.length,
    );
    expect(
      actions.map((action) => ({
        xMinimum: action.payload?.xMinimum,
        xMaximum: action.payload?.xMaximum,
        xCreditsPerUnit: action.payload?.xCreditsPerUnit,
        variableCostKind: action.payload?.variableCostKind,
      })),
    ).toEqual([
      {
        xMinimum: 1,
        xMaximum: 5,
        xCreditsPerUnit: 1,
        variableCostKind: "printed_play_cost",
      },
      {
        xMinimum: 1,
        xMaximum: 5,
        xCreditsPerUnit: 1,
        variableCostKind: "printed_play_cost",
      },
      {
        xMinimum: 1,
        xMaximum: 5,
        xCreditsPerUnit: 1,
        variableCostKind: "printed_play_cost",
      },
      {
        xMinimum: 1,
        xMaximum: 5,
        xCreditsPerUnit: 1,
        variableCostKind: "printed_play_cost",
      },
      {
        xMinimum: 1,
        xMaximum: 5,
        xCreditsPerUnit: 1,
        variableCostKind: "printed_play_cost",
      },
    ]);

    const selected = actions.find((action) => action.payload?.xValue === 5);
    expect(selected).toBeDefined();
    const initial = structuredClone(state);
    const replayStart = state.eventLog.length;
    const creditsBefore = state.corp.credits;
    state = applySelected(state, "corp", selected!.actionId);

    expect(state.cardInstances[iceId]?.rezzed).toBe(true);
    expect(state.cardInstances[iceId]?.counters?.kludge).toBe(5);
    expect(state.corp.credits).toBe(creditsBefore - 5);
    expect(hashState(state)).toMatch(/^fnv1a:/);
    const replay = replayEvents(initial, state.eventLog.slice(replayStart));
    expect(replay.ok).toBe(true);
    expect(hashState(replay.state)).toBe(hashState(state));
  });

  it("bounds Emergency Rig X by credits and rejects zero, forged, and stale actions", () => {
    const setup = (seed: string, credits: number) => {
      const state = corpActionState(seed);
      state.corp.credits = credits;
      addCorpHq(state, EMERGENCY_RIG, "emergency_cost_guard");
      addCorpIce(state, WALL, "emergency_cost_wall", "r1");
      return state;
    };
    const emergencyActions = (state: GameState) =>
      getLegalActions(state, "corp")
        .filter(
          (action) =>
            action.type === "play_operation" &&
            action.payload?.cardId === "emergency_cost_guard",
        )
        .sort(
          (left, right) =>
            Number(left.payload?.xValue) - Number(right.payload?.xValue),
        );

    const zeroCredits = setup("pro019-emergency-zero-credits", 0);
    expect(emergencyActions(zeroCredits)).toEqual([]);

    let twoCredits = setup("pro019-emergency-two-credits", 2);
    const twoCreditActions = emergencyActions(twoCredits);
    expect(twoCreditActions.map((action) => action.payload?.xValue)).toEqual([
      1, 2,
    ]);
    expect(twoCreditActions.map((action) => action.costs[0]?.credits)).toEqual([
      1, 2,
    ]);
    const twoCreditApplyState = setup("pro019-emergency-two-credits-apply", 2);
    const payableX2 = emergencyActions(twoCreditApplyState).find(
      (action) => action.payload?.xValue === 2,
    );
    expect(payableX2).toBeDefined();
    const afterPayableX2 = applySelected(
      twoCreditApplyState,
      "corp",
      payableX2!.actionId,
    );
    expect(afterPayableX2.corp.credits).toBe(0);
    expect(
      afterPayableX2.cardInstances.emergency_cost_wall?.counters?.kludge,
    ).toBe(2);

    const threeCredits = setup("pro019-emergency-three-credits", 3);
    const unaffordableActionId = emergencyActions(threeCredits).find(
      (action) => action.payload?.xValue === 3,
    )?.actionId;
    expect(unaffordableActionId).toBeDefined();
    const beforeForgedHash = hashState(twoCredits);
    const beforeForgedEvents = twoCredits.eventLog.length;
    const forged = applyAction(twoCredits, {
      matchId: twoCredits.matchId,
      side: "corp",
      actionId: unaffordableActionId!,
      clientKnownStateVersion: twoCredits.stateVersion,
      idempotencyKey: "emergency-rig-unaffordable-x",
    });
    expect(forged.ok).toBe(false);
    if (!forged.ok) expect(forged.error.code).toBe("ERR_UNKNOWN_ACTION");
    expect(hashState(forged.state)).toBe(beforeForgedHash);
    expect(forged.state.eventLog).toHaveLength(beforeForgedEvents);

    const selected = twoCreditActions.find(
      (action) => action.payload?.xValue === 2,
    );
    expect(selected).toBeDefined();
    const staleStateVersion = twoCredits.stateVersion;
    twoCredits = apply(
      twoCredits,
      "corp",
      (action) => action.type === "gain_credit",
    );
    const beforeStaleHash = hashState(twoCredits);
    const beforeStaleEvents = twoCredits.eventLog.length;
    const stale = applyAction(twoCredits, {
      matchId: twoCredits.matchId,
      side: "corp",
      actionId: selected!.actionId,
      clientKnownStateVersion: staleStateVersion,
      idempotencyKey: "emergency-rig-stale-x",
    });
    expect(stale.ok).toBe(false);
    if (!stale.ok) expect(stale.error.code).toBe("ERR_STALE_STATE");
    expect(hashState(stale.state)).toBe(beforeStaleHash);
    expect(stale.state.eventLog).toHaveLength(beforeStaleEvents);
  });

  it("removes Kludge counters at Corp turn start and trashes ICE on the last counter", () => {
    let state = corpActionState("pro019-emergency-lifecycle");
    addCorpHq(state, EMERGENCY_RIG, "emergency_lifecycle");
    const iceId = addCorpIce(state, WALL, "wall_kludge", "r1");

    state = apply(
      state,
      "corp",
      (action) =>
        action.type === "play_operation" &&
        action.payload?.cardId === "emergency_lifecycle" &&
        action.payload?.xValue === 1,
    );
    state = apply(state, "corp", (action) => action.type === "end_turn");
    state = apply(state, "runner", (action) => action.type === "end_turn");

    expect(state.cardInstances[iceId]?.zone.zone).toBe("archives");
    expect(state.corp.archives).toContain(iceId);
  });

  it("plays Rent-to-Own Contract and binds Term counters to target rez cost", () => {
    let state = corpActionState("pro019-rent");
    addCorpHq(state, RENT_TO_OWN, "rent_1");
    const iceId = addCorpIce(state, WALL, "wall_2", "r1");

    const selected = getLegalActions(state, "corp").find(
      (action) =>
        action.type === "play_operation" && action.payload?.cardId === "rent_1",
    );
    expect(selected?.payload?.targetCardId).toBe(iceId);
    expect(selected?.payload?.targetRezCost).toBe(3);
    state = applySelected(state, "corp", selected!.actionId);

    expect(state.cardInstances[iceId]?.rezzed).toBe(true);
    expect(state.cardInstances[iceId]?.counters?.term).toBe(3);
  });

  it("does not offer lifecycle-only free rezzes for ICE that requires a paid counter reserve", () => {
    // Synthetic predecessor: two actual installed targets and the two free-rez operations.
    let state = corpActionState("free-rez-paid-counter-reserve");
    const rent = addCorpHq(state, RENT_TO_OWN, "counter_reserve_rent");
    const emergency = addCorpHq(
      state,
      EMERGENCY_RIG,
      "counter_reserve_emergency",
    );
    const fixed = addCorpIce(state, WALL, "counter_reserve_fixed", "r1");
    const variable = addCorpIce(state, 1019, "counter_reserve_variable", "rd");
    // Keep the synthetic HQ within its ordinary limit; no discard detour.
    for (const id of state.corp.hq.slice(5)) {
      removeEverywhere(state, id);
      state.corp.rd.push(id);
      state.cardInstances[id]!.zone = { side: "corp", zone: "rd" };
    }
    const original = structuredClone(state);
    const operations = getLegalActions(state, "corp").filter(
      (a) =>
        a.type === "play_operation" && [rent, emergency].includes(a.source),
    );
    expect(
      operations.some(
        (a) => a.source === rent && a.payload?.targetCardId === fixed,
      ),
    ).toBe(true);
    expect(
      operations.some(
        (a) => a.source === emergency && a.payload?.targetCardId === fixed,
      ),
    ).toBe(true);
    expect(
      operations.filter((a) => a.payload?.targetCardId === variable),
    ).toEqual([]);
    const rentFixed = operations.find(
      (a) => a.source === rent && a.payload?.targetCardId === fixed,
    )!;
    state = applySelected(state, "corp", rentFixed.actionId);
    expect(state.cardInstances[fixed]!.rezzed).toBe(true);
    expect(state.cardInstances[fixed]!.counters?.term).toBe(3);
    expect(state.cardInstances[variable]!.rezzed).toBe(false);
    state = apply(state, "corp", (a) => a.type === "end_turn");
    const runOffer = getLegalActions(state, "runner").find(
      (a) => a.type === "start_run" && a.payload?.serverId === "rd",
    );
    if (!runOffer)
      throw Error(
        `Missing native run at ${state.timingPoint}, ${state.activeSide}: ${getLegalActions(
          state,
          "runner",
        )
          .map((a) => `${a.type}:${a.payload?.serverId ?? ""}`)
          .join(",")}`,
      );
    state = applySelected(state, "runner", runOffer.actionId);
    let paid = false;
    for (
      let i = 0;
      i < 10 &&
      !state.eventLog.some(
        (e) => e.publicPayload.counterReserveEncounterDefinitionId === 1019,
      );
      i++
    ) {
      const legal = [
        ...getLegalActions(state, "corp"),
        ...getLegalActions(state, "runner"),
      ];
      const rez = legal.find(
        (a) =>
          a.type === "rez_ice" &&
          a.source === variable &&
          a.payload?.variableRezKind === "x_counters" &&
          a.payload.variableRezValue === 2,
      );
      if (rez) {
        expect(rez.payload?.rezCostPaid).toBe(2);
        state = applySelected(state, "corp", rez.actionId);
        paid = true;
        expect(state.cardInstances[variable]!.variableIceState).toMatchObject({
          family: "x_counters",
          value: 2,
          additionalCostPaid: 2,
        });
      } else {
        const next = legal.find(
          (a) => a.type === "continue_run" || a.type === "decline_rez",
        );
        if (!next) throw Error("Missing native encounter transition");
        state = applySelected(state, next.side, next.actionId);
      }
    }
    expect(paid).toBe(true);
    const entry = state.eventLog.find(
      (e) => e.publicPayload.counterReserveEncounterDefinitionId === 1019,
    );
    expect(entry?.publicPayload.counterReserveDiceCount).toBe(2);
    expect(state.cardInstances[variable]!.variableIceState?.value).toBe(2);
    const replay = replayEvents(
      original,
      state.eventLog.slice(original.eventLog.length),
    );
    expect(replay.ok).toBe(true);
    expect(replay.actualFinalStateHash).toBe(hashState(state));
  });

  it("ticks Rent-to-Own Term counters according to Corp credits", () => {
    let payState = corpActionState("pro019-rent-pay");
    addCorpHq(payState, RENT_TO_OWN, "rent_pay");
    const payIce = addCorpIce(payState, WALL, "wall_term_pay", "r1");
    payState = apply(
      payState,
      "corp",
      (action) =>
        action.type === "play_operation" &&
        action.payload?.cardId === "rent_pay",
    );
    const startingTerm = payState.cardInstances[payIce]?.counters?.term ?? 0;
    payState.corp.credits = 2;
    payState = apply(payState, "corp", (action) => action.type === "end_turn");
    payState = apply(
      payState,
      "runner",
      (action) => action.type === "end_turn",
    );
    expect(payState.corp.credits).toBe(0);
    expect(payState.cardInstances[payIce]?.counters?.term).toBe(
      startingTerm - 1,
    );
    expect(payState.cardInstances[payIce]?.rezzed).toBe(true);

    let growState = corpActionState("pro019-rent-grow");
    addCorpHq(growState, RENT_TO_OWN, "rent_grow");
    const growIce = addCorpIce(growState, WALL, "wall_term_grow", "r1");
    growState = apply(
      growState,
      "corp",
      (action) =>
        action.type === "play_operation" &&
        action.payload?.cardId === "rent_grow",
    );
    const growStartingTerm =
      growState.cardInstances[growIce]?.counters?.term ?? 0;
    growState.corp.credits = 1;
    growState = apply(
      growState,
      "corp",
      (action) => action.type === "end_turn",
    );
    growState = apply(
      growState,
      "runner",
      (action) => action.type === "end_turn",
    );
    expect(growState.corp.credits).toBe(1);
    expect(growState.cardInstances[growIce]?.counters?.term).toBe(
      growStartingTerm + 1,
    );
  });

  it("offers Herman Revista only at start of run on its fort and reorders ICE privately", () => {
    let state = corpActionState("pro019-herman");
    state.activeSide = "runner";
    state.phase = "runner_action_phase";
    state.timingPoint = "runner_action.main";
    state.runner.clicks = 4;
    addCorpRoot(state, HERMAN, "herman_1", "r1", true);
    const outerIce = addCorpIce(state, WALL, "herman_outer", "r1", true);
    const innerIce = addCorpIce(
      state,
      CHIHUAHUA,
      "herman_inner",
      "r1",
      true,
    );

    state = apply(
      state,
      "runner",
      (action) =>
        action.type === "start_run" && action.payload?.serverId === "r1",
    );
    expect(state.pendingChoice?.source).toContain("corp.start_of_run_redirect");
    expect(
      state.pendingChoice?.options.some(
        (option) => option.id === "herman_herman_1",
      ),
    ).toBe(true);
    // A generic fort-utility window has no Siren redirect sources. Omit
    // that optional fact entirely rather than writing an undefined payload.
    const declined = applyChoice(state, "corp", "pass");
    expect(declined.eventLog.at(-1)?.privatePayload?.corp?.legalAction)
      .not.toHaveProperty("payload.redirectSourceDefinitionIds");
    expect(declined.eventLog.at(-1)?.publicPayload)
      .not.toHaveProperty("startOfRunRedirectDecision");
    expect(declined.run?.attackedServerId).toBe("r1");
    const declineReplay = replayEvents(state, declined.eventLog.slice(state.eventLog.length));
    expect(declineReplay.ok).toBe(true);
    expect(hashState(declineReplay.state)).toBe(hashState(declined));
    state = applyChoice(state, "corp", "herman_herman_1");
    expect(state.pendingChoice?.source).toContain("herman_reorder");
    state = applyChoices(state, "corp", [
      `card_${innerIce}`,
      `card_${outerIce}`,
    ]);
    expect(
      state.corp.servers.find((server) => server.id === "r1")?.ice,
    ).toEqual([innerIce, outerIce]);
    expect(state.eventLog.at(-1)?.publicPayload).toMatchObject({
      hiddenZoneBarrier: true,
      hiddenZoneAction: "herman_revista_reorder",
    });

    const wrongFort = corpActionState("pro019-herman-wrong-fort");
    wrongFort.activeSide = "runner";
    wrongFort.phase = "runner_action_phase";
    wrongFort.timingPoint = "runner_action.main";
    wrongFort.runner.clicks = 4;
    addCorpRoot(wrongFort, HERMAN, "herman_wrong", "r1", true);
    const hqRun = apply(
      wrongFort,
      "runner",
      (action) =>
        action.type === "start_run" && action.payload?.serverId === "hq",
    );
    expect(hqRun.pendingChoice?.source ?? "").not.toContain(
      "corp.start_of_run_redirect",
    );
  });

  it("gates Marcel DeSoleil on run timing and top-two-R&D costs", () => {
    let state = corpActionState("pro019-marcel");
    state.activeSide = "runner";
    state.phase = "runner_action_phase";
    state.timingPoint = "runner_action.main";
    state.runner.clicks = 4;
    const marcelId = addCorpRoot(state, MARCEL, "marcel_1", "r1", true);
    addCorpIce(state, WALL, "marcel_wall", "r1", true);
    addCorpRd(state, WALL, "marcel_rd_1");
    addCorpRd(state, CHIHUAHUA, "marcel_rd_2");

    expect(
      getLegalActions(state, "corp").some(
        (action) => action.source === marcelId,
      ),
    ).toBe(false);
    state = apply(
      state,
      "runner",
      (action) =>
        action.type === "start_run" && action.payload?.serverId === "r1",
    );
    if (state.pendingChoice?.side === "corp")
      state = applyChoice(state, "corp", "pass");
    state.timingPoint = "run.jack_out_window";
    const selected = mustAction(
      state,
      "corp",
      (action) =>
        action.type === "activated_card_ability" && action.source === marcelId,
    );
    const beforeRd = state.corp.rd.length;
    state = applySelected(state, "corp", selected.actionId);
    expect(state.corp.credits).toBe(18);
    expect(state.corp.rd.length).toBe(beforeRd - 2);
    expect(state.eventLog.at(-1)?.publicPayload).toMatchObject({
      hiddenZoneBarrier: true,
      hiddenZoneAction: "trash_top_corp_rd",
    });

    const shortRd = corpActionState("pro019-marcel-short-rd");
    shortRd.activeSide = "runner";
    shortRd.phase = "runner_action_phase";
    shortRd.timingPoint = "runner_action.main";
    shortRd.runner.clicks = 4;
    const shortMarcel = addCorpRoot(
      shortRd,
      MARCEL,
      "marcel_short",
      "r1",
      true,
    );
    addCorpIce(shortRd, WALL, "marcel_short_wall", "r1", true);
    const keptRd = shortRd.corp.rd.slice(0, 1);
    const movedRd = shortRd.corp.rd.slice(1);
    shortRd.corp.rd = keptRd;
    for (const cardId of movedRd) {
      shortRd.corp.archives.push(cardId);
      shortRd.cardInstances[cardId] = {
        ...shortRd.cardInstances[cardId]!,
        zone: { side: "corp", zone: "archives" },
      };
    }
    const shortRun = apply(
      shortRd,
      "runner",
      (action) =>
        action.type === "start_run" && action.payload?.serverId === "r1",
    );
    expect(
      getLegalActions(shortRun, "corp").some(
        (action) => action.source === shortMarcel,
      ),
    ).toBe(false);
  });

  it("opens Obfuscated Fortress spend declaration and applies run-end shortfall", () => {
    let state = corpActionState("pro019-obfuscated");
    state.activeSide = "runner";
    state.phase = "runner_action_phase";
    state.timingPoint = "runner_action.main";
    state.runner.clicks = 4;
    addCorpRoot(state, OBFUSCATED, "obfuscated_1", "r1", true);
    addCorpIce(state, WALL, "obfuscated_wall", "r1", true);
    state.runner.credits = 5;

    state = apply(
      state,
      "runner",
      (action) =>
        action.type === "start_run" && action.payload?.serverId === "r1",
    );
    expect(state.pendingChoice?.source).toContain("runner_spend_cap");
    const stateView = getPlayerView(state, "runner");
    for (const view of [stateView, buildMatchPlayerOffer(stateView)])
      expect(view.pendingChoice?.sourceCardDefinitionId).toBe(OBFUSCATED);
    expect(getPlayerView(state, "corp").pendingChoice).toBeUndefined();
    state = applyChoice(state, "runner", "spend_3");
    expect(state.run?.runCreditSpendCap?.announcedSpendCap).toBe(3);
    expect(state.run?.runCreditSpendCap?.spentDuringRun).toBe(0);
    state.timingPoint = "run.jack_out_window";
    state = apply(state, "runner", (action) => action.type === "jack_out");
    expect(state.runner.credits).toBe(2);
  });

  it("scopes Simon Francisco and Pavit Bharat install actions to legal forts", () => {
    let simonState = corpActionState("pro019-simon-install");
    addCorpHq(simonState, SIMON, "simon_install");
    const simonServers = getLegalActions(simonState, "corp")
      .filter(
        (action) =>
          action.type === "install_card" &&
          action.payload?.cardId === "simon_install",
      )
      .map((action) => action.payload?.serverId);
    expect(simonServers).toEqual(["hq", "rd"]);

    let pavitState = corpActionState("pro019-pavit-install");
    addCorpHq(pavitState, PAVIT, "pavit_install");
    const pavitServers = getLegalActions(pavitState, "corp")
      .filter(
        (action) =>
          action.type === "install_card" &&
          action.payload?.cardId === "pavit_install",
      )
      .map((action) => action.payload?.serverId);
    expect(pavitServers).toContain("new_remote");
    expect(pavitServers).not.toContain("hq");
    expect(pavitServers).not.toContain("rd");
  });

  it("accesses Simon from HQ and reduces one later HQ stored-card access only", () => {
    let state = corpActionState("pro019-simon-hq-access");
    state.activeSide = "runner";
    state.phase = "runner_action_phase";
    state.timingPoint = "runner_action.main";
    state.runner.clicks = 4;
    state.purgeableRunnerVirusCounters = { corp: { vienna: 1 } };
    addCorpRoot(state, SIMON, "simon_hq_root", "hq", true);
    addCorpHq(state, WALL, "simon_hq_stored_1");
    addCorpHq(state, CHIHUAHUA, "simon_hq_stored_2");

    state = apply(
      state,
      "runner",
      (action) =>
        action.type === "start_run" && action.payload?.serverId === "hq",
    );
    state = apply(state, "runner", (action) => action.type === "access_card");

    expect(state.run?.accessedCardId).toBe("simon_hq_root");
    const queue = state.run?.breach?.queue ?? [];
    expect(queue[0]).toMatchObject({
      cardInstanceId: "simon_hq_root",
      zone: "remote_root",
      status: "accessed",
    });
    expect(
      queue.filter(
        (entry) => entry.zone === "hq" && entry.status === "skipped",
      ),
    ).toHaveLength(1);
    expect(
      queue.filter(
        (entry) => entry.zone === "hq" && entry.status === "pending",
      ),
    ).toHaveLength(1);
    expect(state.eventLog.at(-1)?.publicPayload).toMatchObject({
      hiddenZoneBarrier: true,
      hiddenZoneAction: "reduce_current_access_queue",
    });
  });

  it("accesses Simon from R&D and is stable when no later stored-card access remains", () => {
    let state = corpActionState("pro019-simon-rd-access");
    state.activeSide = "runner";
    state.phase = "runner_action_phase";
    state.timingPoint = "runner_action.main";
    state.runner.clicks = 4;
    addCorpRoot(state, SIMON, "simon_rd_root", "rd", true);
    for (const cardId of state.corp.rd.slice()) {
      state.corp.rd = state.corp.rd.filter((id) => id !== cardId);
      state.corp.archives.push(cardId);
      state.cardInstances[cardId] = {
        ...state.cardInstances[cardId]!,
        zone: { side: "corp", zone: "archives" },
      };
    }

    const replayStart = structuredClone(state);
    const replayStartIndex = state.eventLog.length;
    state = apply(
      state,
      "runner",
      (action) =>
        action.type === "start_run" && action.payload?.serverId === "rd",
    );
    state = apply(state, "runner", (action) => action.type === "access_card");

    expect(state.run?.accessedCardId).toBe("simon_rd_root");
    expect(state.run?.breach?.queue).toHaveLength(1);
    expect(
      state.run?.breach?.queue.some((entry) => entry.status === "skipped"),
    ).toBe(false);
    expect(state.eventLog.at(-1)?.publicPayload).toMatchObject({
      hiddenZoneBarrier: true,
    });
    expect(hashState(state)).toMatch(/^fnv1a:/);
    expect(
      replayEvents(replayStart, state.eventLog.slice(replayStartIndex)).ok,
    ).toBe(true);
  });

  it("excludes a last-ICE rez from the Corp main phase while ordinary root cards remain payable", () => {
    const state = corpActionState("last-ice-rez-main-phase");
    const restricted = addCorpRoot(state, PAVIT, "restricted", "r1", false);
    const ordinary = addCorpRoot(state, SIMPLE_ASSET, "ordinary", "r1", false);
    addCorpIce(state, WALL, "fort_ice", "r1", true);
    addCorpHq(state, SIMPLE_UPGRADE, "replacement_root");
    addCorpHq(state, WALL, "replacement_ice");
    const offers = getLegalActions(state, "corp")
      .filter((action) => action.type === "rez_card")
      .map((action) => action.source);
    expect(offers).toContain(ordinary);
    expect(offers).not.toContain(restricted);
  });

  it("keeps a last-ICE card unrezzed after installation from Archives", () => {
    const state = corpActionState("last-ice-archives");
    const target = addCorpRoot(state, PAVIT, "restricted", "r1", false);
    openCorpArchivesRootRezChoice(state, {
      family: "corp_archives_root_install_rez",
      originActionId: "install",
      sourceCardInstanceId: addCorpRoot(state, SIMPLE_ASSET, "source", "r2"),
      sourceCardDefinitionId: SIMPLE_ASSET,
      sourceCapabilityKey: "install",
      targetCardInstanceId: target,
      targetCardDefinitionId: PAVIT,
      targetServerId: "r1",
      createdAtStateVersion: state.stateVersion,
    });
    expect(state.pendingChoice?.options.map((option) => option.value)).toEqual([
      "decline",
    ]);
  });

  it("offers Pavit only at server approach and replaces fort cards through a redacted HQ choice", () => {
    let beforeServer = corpActionState("pro019-pavit-before-server");
    addCorpRoot(beforeServer, PAVIT, "pavit_before", "r1", false);
    addCorpIce(beforeServer, WALL, "pavit_before_ice", "r1", true);
    beforeServer.run = {
      runId: 189855,
      attackedServerId: "r1",
      phase: "approach_ice",
      position: { kind: "ice", serverId: "r1", iceIndex: 0 },
      approachedIceId: "pavit_before_ice" as CardInstanceId,
      brokenSubroutineIndexes: [],
      resolvedSubroutineIndexes: [],
      successful: false,
      accessCount: 1,
    };
    beforeServer.phase = "run";
    beforeServer.timingPoint = "run.jack_out_window";
    expect(
      getLegalActions(beforeServer, "corp").some(
        (action) => action.payload?.cardId === "pavit_before",
      ),
    ).toBe(false);

    let wrongTiming = corpActionState("pro019-pavit-wrong-timing");
    addCorpIce(
      wrongTiming,
      WALL,
      "pavit_wrong_timing_old_ice",
      "r1",
      true,
    );
    const wrongTimingPavitId = addCorpRoot(
      wrongTiming,
      PAVIT,
      "pavit_wrong_timing_source",
      "r1",
      false,
    );
    addCorpHq(wrongTiming, WALL, "pavit_wrong_timing_new_ice");
    addCorpHq(wrongTiming, SIMPLE_UPGRADE, "pavit_wrong_timing_new_root");
    forceRunAtServer(wrongTiming, "r1");
    wrongTiming.timingPoint = "run.approach_ice";
    expect(
      getLegalActions(wrongTiming, "corp").some(
        (action) =>
          action.type === "rez_card" &&
          action.payload?.cardId === wrongTimingPavitId,
      ),
    ).toBe(false);

    let state = corpActionState("pro019-pavit-choice");
    const oldIce = addCorpIce(
      state,
      CHIHUAHUA,
      "pavit_old_ice",
      "r1",
      true,
    );
    const pavitId = addCorpRoot(
      state,
      PAVIT,
      "pavit_source",
      "r1",
      false,
    );
    const oldRoot = addCorpRoot(
      state,
      SIMPLE_ASSET,
      "pavit_old_root",
      "r1",
      false,
    );
    const newRoot = addCorpHq(state, SIMPLE_UPGRADE, "pavit_new_root");
    const newAsset = addCorpHq(state, SIMPLE_ASSET, "pavit_new_asset");
    addCorpHq(state, SIMPLE_UPGRADE, "pavit_extra_root");
    forceRunAtServer(state, "r1");

    const rezAction = mustAction(
      state,
      "corp",
      (action) =>
        action.type === "rez_card" && action.payload?.cardId === pavitId,
    );
    state = applySelected(state, "corp", rezAction.actionId);
    expect(state.pendingChoice).toMatchObject({
      side: "corp",
      visibility: "hidden_info_barrier",
      minSelections: 2,
      maxSelections: 2,
    });
    expect(state.timingPoint).toBe("run.movement_rez_window");
    const runnerViewWithPavitChoice = JSON.stringify(
      getPlayerView(state, "runner"),
    );
    expect(runnerViewWithPavitChoice).not.toContain(String(newAsset));
    expect(runnerViewWithPavitChoice).not.toContain(String(newRoot));
    expect(runnerViewWithPavitChoice).not.toContain("fortReplacementHqCardIds");
    expect(state.eventLog.at(-1)?.publicPayload).toMatchObject({
      hiddenZoneBarrier: true,
      hiddenZoneAction: "ordered_fort_rebuild_sequence",
    });
    expect(JSON.stringify(state.eventLog.at(-1)?.privatePayload)).not.toContain(
      "fortReplacementHqCardIds",
    );
    expect(JSON.stringify(state.eventLog.at(-1)?.publicPayload)).not.toContain(
      String(newAsset),
    );
    const invalid = applyAction(state, {
      matchId: state.matchId,
      side: "corp",
      actionId: mustAction(
        state,
        "corp",
        (action) => action.type === "resolve_choice",
      ).actionId,
      clientKnownStateVersion: state.stateVersion,
      selectedChoices: {
        choiceId: state.pendingChoice?.choiceId,
        selectedOptionIds: [`card_${newAsset}`, `card_${newAsset}`],
      },
      idempotencyKey: "pavit-invalid-duplicate",
    });
    expect(invalid.ok).toBe(false);
    expect(hashState(invalid.state)).toBe(hashState(state));
    expect(remoteServer(invalid.state, "r1").ice).toEqual([oldIce]);
    expect(remoteServer(invalid.state, "r1").root).toEqual([
      pavitId,
      oldRoot,
    ]);

    state = applyChoices(state, "corp", [
      `card_${newAsset}`,
      `card_${newRoot}`,
    ]);
    expect(state.eventLog.at(-1)?.publicPayload).toMatchObject({
      hiddenZoneBarrier: true,
      hiddenZoneAction: "ordered_fort_rebuild_sequence",
    });
    expect(JSON.stringify(state.eventLog.at(-1)?.publicPayload)).not.toContain(
      String(newAsset),
    );
    const server = remoteServer(state, "r1");
    expect(server.ice).toEqual([oldIce]);
    expect(server.root).toEqual(expect.arrayContaining([newAsset, newRoot]));
    expect(state.corp.hq).toEqual(expect.arrayContaining([oldRoot, pavitId]));
    expect(state.corp.hq).not.toContain(oldIce);
    expect(state.cardInstances[newAsset]?.zone).toMatchObject({
      zone: "serverRoot",
      serverId: "r1",
    });
    expect(state.cardInstances[newRoot]?.zone).toMatchObject({
      zone: "serverRoot",
      serverId: "r1",
    });
    expect(state.cardInstances[newAsset]?.rezzed).toBe(false);
    expect(state.cardInstances[newRoot]?.rezzed).toBe(false);
  });

  it("rejects stale Pavit replacement choices without mutating the fort", () => {
    let state = corpActionState("pro019-pavit-stale-choice");
    clearCorpHq(state);
    const oldIce = addCorpIce(
      state,
      CHIHUAHUA,
      "pavit_stale_old_ice",
      "r1",
      true,
    );
    const pavitId = addCorpRoot(
      state,
      PAVIT,
      "pavit_stale_source",
      "r1",
      false,
    );
    const oldRoot = addCorpRoot(
      state,
      SIMPLE_ASSET,
      "pavit_stale_old_root",
      "r1",
      false,
    );
    const newRoot = addCorpHq(state, SIMPLE_UPGRADE, "pavit_stale_new_root");
    const newAsset = addCorpHq(state, SIMPLE_ASSET, "pavit_stale_new_asset");
    addCorpHq(state, SIMPLE_UPGRADE, "pavit_stale_extra_root");
    forceRunAtServer(state, "r1");

    state = apply(
      state,
      "corp",
      (action) =>
        action.type === "rez_card" && action.payload?.cardId === pavitId,
    );
    state.run = {
      ...state.run!,
      position: { kind: "ice", serverId: "r1", iceIndex: 0 },
      approachedIceId: oldIce,
    };
    const beforeStaleHash = hashState(state);
    const beforeStaleEventCount = state.eventLog.length;

    const stale = applyAction(state, {
      matchId: state.matchId,
      side: "corp",
      actionId: mustAction(
        state,
        "corp",
        (action) => action.type === "resolve_choice",
      ).actionId,
      clientKnownStateVersion: state.stateVersion,
      selectedChoices: {
        choiceId: state.pendingChoice?.choiceId,
        selectedOptionIds: [`card_${newAsset}`, `card_${newRoot}`],
      },
      idempotencyKey: "pavit-stale-choice",
    });

    expect(stale.ok).toBe(false);
    if (stale.ok) throw new Error("Expected stale Pavit choice rejection.");
    expect(stale.error.message).not.toContain(String(newAsset));
    expect(stale.error.message).not.toContain(String(newRoot));
    expect(hashState(stale.state)).toBe(beforeStaleHash);
    expect(stale.state.eventLog).toHaveLength(beforeStaleEventCount);
    expect(remoteServer(stale.state, "r1").ice).toEqual([oldIce]);
    expect(remoteServer(stale.state, "r1").root).toEqual([
      pavitId,
      oldRoot,
    ]);
    expect(stale.state.corp.hq).toEqual(
      expect.arrayContaining([newAsset, newRoot]),
    );
  });

  it("rejects Pavit replacement choices after the after-last-ICE timing closes", () => {
    let state = corpActionState("pro019-pavit-stale-timing-choice");
    clearCorpHq(state);
    const oldIce = addCorpIce(
      state,
      CHIHUAHUA,
      "pavit_timing_old_ice",
      "r1",
      true,
    );
    const pavitId = addCorpRoot(
      state,
      PAVIT,
      "pavit_timing_source",
      "r1",
      false,
    );
    const oldRoot = addCorpRoot(
      state,
      SIMPLE_ASSET,
      "pavit_timing_old_root",
      "r1",
      false,
    );
    const newRoot = addCorpHq(state, SIMPLE_UPGRADE, "pavit_timing_new_root");
    const newAsset = addCorpHq(state, SIMPLE_ASSET, "pavit_timing_new_asset");
    addCorpHq(state, SIMPLE_UPGRADE, "pavit_timing_extra_root");
    forceRunAtServer(state, "r1");

    state = apply(
      state,
      "corp",
      (action) =>
        action.type === "rez_card" && action.payload?.cardId === pavitId,
    );
    state.timingPoint = "run.approach_ice";
    const beforeStaleHash = hashState(state);
    const beforeStaleEventCount = state.eventLog.length;

    const stale = applyAction(state, {
      matchId: state.matchId,
      side: "corp",
      actionId: mustAction(
        state,
        "corp",
        (action) => action.type === "resolve_choice",
      ).actionId,
      clientKnownStateVersion: state.stateVersion,
      selectedChoices: {
        choiceId: state.pendingChoice?.choiceId,
        selectedOptionIds: [`card_${newAsset}`, `card_${newRoot}`],
      },
      idempotencyKey: "pavit-stale-timing-choice",
    });

    expect(stale.ok).toBe(false);
    if (stale.ok) throw new Error("Expected stale Pavit timing rejection.");
    expect(stale.error.message).not.toContain(String(newAsset));
    expect(stale.error.message).not.toContain(String(newRoot));
    expect(hashState(stale.state)).toBe(beforeStaleHash);
    expect(stale.state.eventLog).toHaveLength(beforeStaleEventCount);
    expect(remoteServer(stale.state, "r1").ice).toEqual([oldIce]);
    expect(remoteServer(stale.state, "r1").root).toEqual([
      pavitId,
      oldRoot,
    ]);
    expect(stale.state.corp.hq).toEqual(
      expect.arrayContaining([newAsset, newRoot]),
    );
  });

  it("does not offer Pavit when only individually plausible HQ cards form no legal set", () => {
    const state = corpActionState("pro019-pavit-no-joint-set");
    clearCorpHq(state);
    addCorpIce(state, CHIHUAHUA, "pavit_blocked_old_ice", "r1", true);
    const pavitId = addCorpRoot(
      state,
      PAVIT,
      "pavit_blocked_source",
      "r1",
      false,
    );
    addCorpRoot(
      state,
      SIMPLE_UPGRADE,
      "pavit_blocked_old_root",
      "r1",
      false,
    );
    addCorpHq(state, SIMPLE_ASSET, "pavit_blocked_asset");
    addCorpHq(state, SIMPLE_AGENDA, "pavit_blocked_agenda");
    forceRunAtServer(state, "r1");

    expect(
      getLegalActions(state, "corp").some(
        (action) =>
          action.type === "rez_card" && action.payload?.cardId === pavitId,
      ),
    ).toBe(false);
  });

  it("preserves fort ICE while Pavit replaces only cards installed inside the fort", () => {
    let state = corpActionState("pro019-pavit-root-only");
    clearCorpHq(state);
    const oldIce = addCorpIce(
      state,
      CHIHUAHUA,
      "pavit_mix_old_ice",
      "r1",
      true,
    );
    const pavitId = addCorpRoot(
      state,
      PAVIT,
      "pavit_mix_source",
      "r1",
      false,
    );
    const newUpgrade = addCorpHq(
      state,
      SIMPLE_UPGRADE,
      "pavit_mix_new_upgrade",
    );
    forceRunAtServer(state, "r1");
    const replayStart = structuredClone(state);
    const replayStartIndex = state.eventLog.length;

    state = apply(
      state,
      "corp",
      (action) =>
        action.type === "rez_card" && action.payload?.cardId === pavitId,
    );

    const server = remoteServer(state, "r1");
    expect(server.ice).toEqual([oldIce]);
    expect(server.root).toEqual([newUpgrade]);
    expect(state.corp.hq).toContain(pavitId);
    expect(state.corp.hq).not.toContain(oldIce);
    expect(hashState(state)).toMatch(/^fnv1a:/);
    expect(
      replayEvents(replayStart, state.eventLog.slice(replayStartIndex)).ok,
    ).toBe(true);
  });

  it("rejects a Pavit choice that is individually plausible but jointly illegal without leaking HQ cards", () => {
    let state = corpActionState("pro019-pavit-invalid-joint-choice");
    clearCorpHq(state);
    addCorpIce(state, CHIHUAHUA, "pavit_invalid_old_ice", "r1", true);
    const pavitId = addCorpRoot(
      state,
      PAVIT,
      "pavit_invalid_source",
      "r1",
      false,
    );
    addCorpRoot(
      state,
      SIMPLE_UPGRADE,
      "pavit_invalid_old_root",
      "r1",
      false,
    );
    addCorpHq(state, WALL, "pavit_invalid_new_ice");
    addCorpHq(state, SIMPLE_UPGRADE, "pavit_invalid_upgrade");
    const assetId = addCorpHq(state, SIMPLE_ASSET, "pavit_invalid_asset");
    const agendaId = addCorpHq(state, SIMPLE_AGENDA, "pavit_invalid_agenda");
    forceRunAtServer(state, "r1");

    state = apply(
      state,
      "corp",
      (action) =>
        action.type === "rez_card" && action.payload?.cardId === pavitId,
    );
    const beforeInvalidHash = hashState(state);
    const beforeInvalidEventCount = state.eventLog.length;
    const invalid = applyAction(state, {
      matchId: state.matchId,
      side: "corp",
      actionId: mustAction(
        state,
        "corp",
        (action) => action.type === "resolve_choice",
      ).actionId,
      clientKnownStateVersion: state.stateVersion,
      selectedChoices: {
        choiceId: state.pendingChoice?.choiceId,
        selectedOptionIds: [`card_${assetId}`, `card_${agendaId}`],
      },
      idempotencyKey: "pavit-invalid-joint-set",
    });

    expect(invalid.ok).toBe(false);
    if (invalid.ok) throw new Error("Expected Pavit choice rejection.");
    expect(invalid.error.message).not.toContain(String(assetId));
    expect(invalid.error.message).not.toContain(String(agendaId));
    expect(invalid.error.message).not.toContain(SIMPLE_ASSET);
    expect(invalid.error.message).not.toContain(SIMPLE_AGENDA);
    expect(hashState(invalid.state)).toBe(beforeInvalidHash);
    expect(invalid.state.eventLog).toHaveLength(beforeInvalidEventCount);
    const runnerView = JSON.stringify(getPlayerView(invalid.state, "runner"));
    expect(runnerView).not.toContain(String(assetId));
    expect(runnerView).not.toContain(String(agendaId));
  });

  it("counts Obfuscated Fortress run cap across trace/link payments", () => {
    let state = corpActionState("pro019-obfuscated-trace-cap");
    const sourceIce = addCorpIce(
      state,
      WALL,
      "obfuscated_trace_source",
      "r1",
      true,
    );
    state.runner.credits = 5;
    state.run = {
      runId: 604039,
      attackedServerId: "r1",
      phase: "encounter_ice",
      position: { kind: "ice", serverId: "r1", iceIndex: 0 },
      approachedIceId: sourceIce,
      encounteredIceId: sourceIce,
      brokenSubroutineIndexes: [],
      resolvedSubroutineIndexes: [],
      successful: false,
      accessCount: 1,
      runCreditSpendCap: {
        sourceCardInstanceId: "obfuscated_trace" as CardInstanceId,
        sourceDefinitionId: OBFUSCATED as CardDefinitionId,
        announcedSpendCap: 1,
        spentDuringRun: 0,
      },
    };
    state.trace = {
      traceId: 1,
      sourceCardInstanceId: sourceIce,
      sourceDefinitionId: WALL as CardDefinitionId,
      traceLimit: 1,
      corpBidMax: 0,
      corpBid: 0,
      traceValue: 1,
      runnerLink: 0,
      status: "runner_bid",
      successEffect: { type: "add_tag", amount: 1 },
      returnPhase: state.phase,
      returnTimingPoint: state.timingPoint,
      returnActiveSide: state.activeSide,
    };
    state.pendingChoice = {
      choiceId: "1.runner.bid",
      side: "runner",
      source: "trace:1",
      prompt: "Runner Link-Bid wählen",
      kind: "bid_amount",
      options: [
        { id: "bid_0", label: "0 Credits", publicLabel: "0 Credits", value: 0 },
        { id: "bid_1", label: "1 Credit", publicLabel: "1 Credit", value: 1 },
        { id: "bid_2", label: "2 Credits", publicLabel: "2 Credits", value: 2 },
      ],
      minSelections: 1,
      maxSelections: 1,
      stateVersion: state.stateVersion,
      visibility: "public",
    };
    state.activeSide = "runner";
    const tooMuch = applyAction(state, {
      matchId: state.matchId,
      side: "runner",
      actionId: mustAction(
        state,
        "runner",
        (action) => action.type === "resolve_choice",
      ).actionId,
      clientKnownStateVersion: state.stateVersion,
      selectedChoices: {
        choiceId: state.pendingChoice?.choiceId,
        selectedOptionIds: ["bid_2"],
      },
      idempotencyKey: "obfuscated-trace-too-much",
    });
    expect(tooMuch.ok).toBe(false);
    state = applyChoice(state, "runner", "bid_1");
    expect(state.run?.runCreditSpendCap?.spentDuringRun).toBe(1);
  });

  it("plays Ice and Data Special Report for cost 3 and opens a private expose choice", () => {
    let state = corpActionState("pro019-ice-data");
    state.activeSide = "runner";
    state.phase = "runner_action_phase";
    state.timingPoint = "runner_action.main";
    state.runner.clicks = 4;
    addRunnerGrip(state, ICE_AND_DATA, "ice_data_1");
    addCorpIce(state, WALL, "wall_3", "r1");
    const replayStart = structuredClone(state);
    const replayStartIndex = state.eventLog.length;

    const selected = getLegalActions(state, "runner").find(
      (action) =>
        action.type === "play_event" && action.payload?.cardId === "ice_data_1",
    );
    expect(selected?.costs[0]?.credits).toBe(3);
    state = applySelected(state, "runner", selected!.actionId);

    expect(state.pendingChoice?.source).toContain(
      "expose_installed_cards_fort_select",
    );
    expect(state.pendingChoice?.maxSelections).toBe(1);
    state = applyChoice(state, "runner", "fort_r1");
    expect(state.pendingChoice?.source).toContain("single_data_fort:r1");
    expect(state.pendingChoice?.minSelections).toBe(0);
    expect(state.pendingChoice?.maxSelections).toBe(1);
    const exposedCardOptionId = state.pendingChoice?.options.find(
      (option) => option.value === "wall_3",
    )?.id;
    expect(exposedCardOptionId).toBeDefined();
    state = applyChoice(state, "runner", exposedCardOptionId!);
    expect(state.eventLog.at(-1)?.publicPayload).toMatchObject({
      hiddenZoneAction: "expose_installed_cards_single_fort",
      publicRevealKind: "expose",
      publicRevealDefinitionIds: String(WALL),
      exposedCardInstanceIds: state.cardInstances.wall_3!.publicInstallation,
      exposedServerLabels: "Remote 1 ICE 1",
    });
    expect(hashState(state)).toMatch(/^fnv1a:/);

    const replay = replayEvents(
      replayStart,
      state.eventLog.slice(replayStartIndex),
    );
    expect(replay.ok).toBe(true);
  });

  it("rejects Ice and Data selections across multiple forts and allows zero selections", () => {
    let state = corpActionState("pro019-ice-data-fort-scope");
    state.activeSide = "runner";
    state.phase = "runner_action_phase";
    state.timingPoint = "runner_action.main";
    state.runner.clicks = 4;
    addRunnerGrip(state, ICE_AND_DATA, "ice_data_scope");
    const remoteIce = addCorpIce(state, WALL, "ice_data_remote", "r1");
    const hqIce = addCorpIce(state, WALL, "ice_data_hq", "hq");

    state = apply(
      state,
      "runner",
      (action) =>
        action.type === "play_event" &&
        action.payload?.cardId === "ice_data_scope",
    );
    const invalid = applyAction(state, {
      matchId: state.matchId,
      side: "runner",
      actionId: mustAction(
        state,
        "runner",
        (action) => action.type === "resolve_choice",
      ).actionId,
      clientKnownStateVersion: state.stateVersion,
      selectedChoices: {
        choiceId: state.pendingChoice?.choiceId,
        selectedOptionIds: [`card_${remoteIce}`, `card_${hqIce}`],
      },
      idempotencyKey: "ice-data-cross-fort",
    });
    expect(invalid.ok).toBe(false);

    state = applyChoice(state, "runner", "fort_none");
    expect(state.pendingChoice).toBeUndefined();
    expect(hashState(state)).toMatch(/^fnv1a:/);
  });
});
