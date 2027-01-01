import { describe, expect, it } from "vitest";
import type {
  CardInstanceId,
  DeckDefinition,
  GameState,
  PublicResolvedGameEffect,
} from "@netgrid/shared";
import {
  applyAction,
  buildMatchPlayerOffer,
  createGameAfterSetup,
  getPlayerView,
  hashState,
  replayEvents,
  validateGameState,
  visibleCorpMandatoryDrawCount,
} from "../../index";
import { cardImplementationCoverageForDefinitionId } from "../../card-implementations/coverage";
import { cardImplementationForDefinitionId } from "../../card-implementations/registry";
import { executeEffectCommands } from "../../game/engine-runtime-internal/runtime-port-bindings";
import { drawCorpCards } from "../../game/state/draw-random";
import { resolveStrategicPlanningGroupDrawChoice } from "../../game/choices/strategic-planning-group-draw-choice";
import {
  addCorpCardToHqForTest,
  addInstalledRunnerProgramForTest,
  addRezzedCorpIceForTest,
  addRezzedCorpRootForTest,
  enterEncounterFromMovementWindow,
  passRootRezWindowBeforeAccessIfOpen,
} from "../../test-fixtures/index-test-helpers";
import {
  apply,
  applyChoice,
  applyChoices,
  drawRunnerCardsForTest,
  emptyRunnerGripForTest,
  installRunnerHardwareForTest,
  installRunnerProgramForTest,
  installRunnerResourceForTest,
  moveRunnerCardCopyToGrip,
  mustAction,
  putCorpCardOnTopOfRd,
  toRunnerTurnFromCorpMain,
} from "../../test-fixtures/mechanic-smoke-fixtures";

const IRT = 23;
const LONDON_CITY_GRID = 24;
const SATELLITE_MONITORS = 25;
const SELF_DESTRUCT = 26;
const SHOCK_TREATMENT = 27;
const STERDROID = 28;
const STRATEGIC_PLANNING_GROUP = 29;
const CORPORATE_SHUFFLE = 21;
const DAY_SHIFT = 500;
const UNLISTED_RESEARCH_LAB = 7;
const EMPLOYEE_EMPOWERMENT = 411;
const SKIVVISS = 276;
const STREET_ENFORCER = 30;
const FALL_GUY = 373;

const CLASSIC_08_IDS = [
  IRT,
  LONDON_CITY_GRID,
  SATELLITE_MONITORS,
  SELF_DESTRUCT,
  SHOCK_TREATMENT,
  STERDROID,
  STRATEGIC_PLANNING_GROUP,
  STREET_ENFORCER,
] as const;

const CLASSIC_08_CORP_DECK: DeckDefinition = {
  id: "classic_08_corp_assets_upgrades_smoke_corp",
  name: "Classic 08 Corp Assets Upgrades Smoke Corp",
  side: "corp",
  identity: 3,
  cards: [
    { id: 588, quantity: 8 },
    { id: 589, quantity: 2 },
    { id: 449, quantity: 2 },
    { id: 444, quantity: 2 },
    { id: 606, quantity: 2 },
    { id: 594, quantity: 2 },
    { id: 596, quantity: 12 },
  ],
};

const CLASSIC_08_RUNNER_DECK: DeckDefinition = {
  id: "classic_08_corp_assets_upgrades_smoke_runner",
  name: "Classic 08 Corp Assets Upgrades Smoke Runner",
  side: "runner",
  identity: 587,
  cards: [
    { id: 602, quantity: 3 },
    { id: 597, quantity: 3 },
    { id: 591, quantity: 2 },
    { id: 233, quantity: 2 },
    { id: 243, quantity: 2 },
    { id: 595, quantity: 12 },
    { id: 600, quantity: 8 },
  ],
};

function classic08Game(seed: string): GameState {
  return createGameAfterSetup({
    seed,
    corpDeck: CLASSIC_08_CORP_DECK,
    runnerDeck: CLASSIC_08_RUNNER_DECK,
    agendaPointsToWin: 99,
  });
}

function corpMainClassic08Game(seed: string): GameState {
  const state = apply(
    classic08Game(seed),
    "corp",
    (action) => action.type === "mandatory_draw",
  );
  state.corp.credits = 80;
  state.corp.clicks = 30;
  state.corp.maxHandSize = 100;
  state.runner.credits = 40;
  state.runner.clicks = 4;
  state.runner.memoryLimit = 8;
  return state;
}

function corpMainClassic08FallGuyGame(seed: string): GameState {
  const state = apply(
    createGameAfterSetup({
      seed,
      corpDeck: CLASSIC_08_CORP_DECK,
      runnerDeck: {
        ...CLASSIC_08_RUNNER_DECK,
        id: `${CLASSIC_08_RUNNER_DECK.id}_fall_guy`,
        cards: [...CLASSIC_08_RUNNER_DECK.cards, { id: FALL_GUY, quantity: 1 }],
      },
      agendaPointsToWin: 99,
    }),
    "corp",
    (action) => action.type === "mandatory_draw",
  );
  state.corp.credits = 80;
  state.corp.clicks = 30;
  state.corp.maxHandSize = 100;
  state.runner.credits = 40;
  state.runner.clicks = 4;
  state.runner.memoryLimit = 8;
  return state;
}

function addScoredCorpAgendaForTest(
  state: GameState,
  definitionId: number,
  suffix: string,
): CardInstanceId {
  const cardId = addCorpCardToHqForTest(state, definitionId, suffix);
  state.corp.hq = state.corp.hq.filter((candidate) => candidate !== cardId);
  state.corp.scoreArea.push(cardId);
  state.cardInstances[cardId] = {
    ...state.cardInstances[cardId]!,
    zone: { side: "corp", zone: "scoreArea" },
    faceup: true,
    rezzed: true,
  };
  return cardId;
}

function toRunnerClassic08Game(seed: string): GameState {
  const state = toRunnerTurnFromCorpMain(corpMainClassic08Game(seed));
  state.runner.credits = 40;
  state.runner.clicks = 4;
  state.runner.memoryLimit = 8;
  return state;
}

function latestPayload(
  state: GameState,
  predicate: (payload: Record<string, unknown>) => boolean,
): Record<string, unknown> | undefined {
  return state.eventLog
    .slice()
    .reverse()
    .map((entry) => entry.publicPayload)
    .find((payload): payload is Record<string, unknown> => {
      return Boolean(
        payload &&
        typeof payload === "object" &&
        predicate(payload as Record<string, unknown>),
      );
    });
}

function latestResolvedEffect(
  state: GameState,
  predicate: (effect: PublicResolvedGameEffect) => boolean,
): PublicResolvedGameEffect | undefined {
  for (const entry of state.eventLog.slice().reverse()) {
    const effects = entry.publicPayload?.resolvedEffects;
    if (!Array.isArray(effects)) continue;
    const match = effects
      .slice()
      .reverse()
      .find((effect) => predicate(effect));
    if (match) return match;
  }
  return undefined;
}

function expectValid(state: GameState): void {
  expect(validateGameState(state).ok).toBe(true);
}

describe("Classic Corp Asset and Upgrade Implementation Smokes", () => {
  it("registers CLASSIC-08 corp assets and upgrades with declarative implementations", () => {
    expect(
      cardImplementationForDefinitionId(IRT)?.successfulRunFollowups?.[0],
    ).toMatchObject({
      kind: "corp_optional_shuffle_runner_grip_into_stack_then_draw_same_count",
    });
    expect(
      cardImplementationForDefinitionId(LONDON_CITY_GRID)?.modifiers?.[0],
    ).toMatchObject({
      kind: "break_ability_use_cost",
      amount: 1,
      appliesToRunner: { cardType: "program", subtype: "noisy" },
      sameServerAsSource: true,
    });
    expect(
      cardImplementationForDefinitionId(SATELLITE_MONITORS)?.corpUtility,
    ).toMatchObject({
      kind: "corp_start_turn_tag_roll_per_runner_run_last_turn",
      dieFaces: 6,
      tagOn: 1,
    });
    expect(
      cardImplementationForDefinitionId(SELF_DESTRUCT)?.accessEffects?.[0]
        ?.effects[0],
    ).toMatchObject({
      kind: "trash_other_corp_installed_cards_in_source_server_and_damage_runner",
    });
    expect(
      cardImplementationForDefinitionId(SHOCK_TREATMENT)?.accessEffects?.[0],
    ).toMatchObject({
      condition: { kind: "runner_tags_at_least", amount: 4 },
    });
    expect(
      cardImplementationForDefinitionId(STERDROID)?.abilities?.[0]?.effects[0],
    ).toMatchObject({
      kind: "double_chosen_ice_strength_until_end_of_turn",
      maxStrength: 10,
    });
    expect(
      cardImplementationForDefinitionId(STRATEGIC_PLANNING_GROUP)?.corpUtility,
    ).toMatchObject({
      kind: "corp_draw_extra_then_bottom_one",
      extraDraw: 1,
    });
    expect(
      cardImplementationForDefinitionId(STREET_ENFORCER)?.corpUtility,
    ).toEqual({
      kind: "run_start_lose_runner_credits_per_tag",
      visibility: "public",
      capabilityKey: "run_start_lose_runner_credits_per_tag",
      addressability: ["plan", "action", "quote", "debug"],
    });

    for (const definitionId of CLASSIC_08_IDS) {
      expect(
        cardImplementationCoverageForDefinitionId(definitionId)?.status,
        String(definitionId),
      ).toBe("implemented");
    }
  });

  it("makes the Runner lose credits at run start for Street Enforcer tags without making the run unaffordable", () => {
    let state = toRunnerClassic08Game("classic-08-street-enforcer");
    state.runner.tags = 3;
    state.runner.credits = 2;
    addRezzedCorpRootForTest(state, STREET_ENFORCER, "r1", "street");

    const legal = mustAction(
      state,
      "runner",
      (action) =>
        action.type === "start_run" && action.payload?.serverId === "r1",
    );
    expect(legal.costs[0]?.credits).toBeUndefined();
    expect(legal.payload).toMatchObject({
      runStartLossCredits: 3,
      runStartLossSourceDefinitionIds: String(STREET_ENFORCER),
    });

    state = apply(
      state,
      "runner",
      (action) => action.actionId === legal.actionId,
    );

    expect(state.runner.credits).toBe(0);
    expect(state.eventLog.at(-1)?.publicPayload).toMatchObject({
      actionType: "start_run",
      runStartLossCredits: 3,
      runStartLossSourceDefinitionIds: String(STREET_ENFORCER),
      runStartLossApplied: 2,
      runnerCreditsAfter: 0,
    });
    expectValid(state);
  });

  it("adds London City Grid's extra cost once to each noisy breaker ability use on its fort", () => {
    let state = toRunnerClassic08Game("classic-08-london-city-grid");
    addRezzedCorpRootForTest(state, LONDON_CITY_GRID, "r1", "london");
    const dataWallId = addRezzedCorpIceForTest(
      state,
      449,
      "r1",
      "wall",
    );
    const hammerId = addInstalledRunnerProgramForTest(
      state,
      243,
      "hammer",
    );
    state.cardInstances[hammerId] = {
      ...state.cardInstances[hammerId]!,
      strengthModifier: 10,
    };

    state = apply(
      state,
      "runner",
      (action) =>
        action.type === "start_run" && action.payload?.serverId === "r1",
    );
    state = enterEncounterFromMovementWindow(state);
    expect(state.run?.encounteredIceId).toBe(dataWallId);

    const breakAction = mustAction(
      state,
      "runner",
      (action) =>
        action.type === "break_subroutine" &&
        action.payload?.breakerId === hammerId &&
        action.payload?.subroutineIndex === 0,
    );

    expect(breakAction.costs[0]?.credits).toBe(2);
    expect(breakAction.payload).toMatchObject({
      breakSubroutineBaseCost: 1,
      breakSubroutineAdditionalCost: 1,
      breakSubroutineTotalCost: 2,
    });

    state = apply(
      state,
      "runner",
      (action) => action.actionId === breakAction.actionId,
    );

    expect(state.run?.brokenSubroutineIndexes).toContain(0);
    expect(state.runner.credits).toBe(38);
    expectValid(state);
  });

  it("charges London City Grid once when a noisy breaker breaks multiple subroutines", () => {
    let state = toRunnerClassic08Game(
      "classic-08-london-city-grid-multi-break",
    );
    addRezzedCorpRootForTest(state, LONDON_CITY_GRID, "r1", "london");
    const laserWireId = addRezzedCorpIceForTest(
      state,
      465,
      "r1",
      "laser_wire",
    );
    const pileDriverId = addInstalledRunnerProgramForTest(
      state,
      259,
      "pile_driver",
    );
    state.cardInstances[pileDriverId] = {
      ...state.cardInstances[pileDriverId]!,
      strengthModifier: 10,
    };

    state = apply(
      state,
      "runner",
      (action) =>
        action.type === "start_run" && action.payload?.serverId === "r1",
    );
    state = enterEncounterFromMovementWindow(state);
    expect(state.run?.encounteredIceId).toBe(laserWireId);

    const breakAction = mustAction(
      state,
      "runner",
      (action) =>
        action.type === "break_subroutine" &&
        action.payload?.breakerId === pileDriverId &&
        action.payload?.multiBreakSubroutines === true &&
        action.payload?.breakSubroutineCount === 2,
    );
    expect(breakAction.costs[0]?.credits).toBe(4);
    expect(breakAction.payload).toMatchObject({
      breakSubroutineBaseCost: 3,
      breakSubroutineAdditionalCost: 1,
      breakSubroutineTotalCost: 4,
      breakAbilityUseAdditionalCost: 1,
      breakAbilityUseCostSourceDefinitionIds: String(LONDON_CITY_GRID),
    });

    state = apply(
      state,
      "runner",
      (action) => action.actionId === breakAction.actionId,
    );
    expect(state.run?.brokenSubroutineIndexes).toEqual(
      expect.arrayContaining([0, 1]),
    );
    expect(state.runner.credits).toBe(36);
    expectValid(state);
  });

  it("lets the Corp use Satellite Monitors once per source before rolling for Runner run attempts", () => {
    let state = corpMainClassic08Game("classic-08-satellite-monitors");
    addRezzedCorpRootForTest(
      state,
      SATELLITE_MONITORS,
      "r1",
      "satellite",
    );
    state = toRunnerTurnFromCorpMain(state);
    state.runnerTurnFlags = {
      ...state.runnerTurnFlags!,
      runAttemptsThisTurn: 4,
    };
    const randomBefore = state.randomDrawRecords.length;
    const initial = structuredClone(state);

    state = apply(state, "runner", (action) => action.type === "end_turn");
    expect(state.pendingChoice).toMatchObject({
      side: "corp",
      source: "corp.start_turn_tag_roll",
      continuation: { family: "corp_start_turn_tag_roll", runAttempts: 4, dieFaces: 6, tagOn: 1 },
    });
    expect(state.randomDrawRecords).toHaveLength(randomBefore);
    expect(state.eventLog.at(-1)?.publicPayload).toMatchObject({
      turnStartTagRollOpened: {
        sourceDefinitionId: SATELLITE_MONITORS, turnSerial: state.turnSerial,
        originStateVersion: state.pendingChoice!.continuation!.createdAtStateVersion,
        sourceOrdinal: state.pendingAddTagContinuation?.kind === "corp_start_turn_satellite_choice"
          ? state.pendingAddTagContinuation.nextRootCardIndex : undefined,
        runAttempts: 4, dieFaces: 6, tagOn: 1,
      },
    });
    const opened = state.eventLog.at(-1)!.publicPayload.turnStartTagRollOpened!;
    expect(state.eventLog.at(-1)!.publicPayload.chronicleParts).toContainEqual({
      originStateVersion: opened.originStateVersion, startId: 5, step: 0, owner: "corp",
      sourceDefinitionId: SATELLITE_MONITORS, status: "open", receipt: { kind: "turnStartTagRoll", phase: "opened" },
    });
    for (const side of ["corp", "runner"] as const)
      expect(getPlayerView(state, side).publicEvents.at(-1)?.publicPayload.turnStartTagRollOpened).toEqual(opened);
    const declined = applyChoice(structuredClone(state), "corp", "decline");
    expect(declined.randomDrawRecords).toHaveLength(randomBefore);
    expect(declined.randomCounter).toBe(state.randomCounter);
    expect(declined.runner.tags).toBe(state.runner.tags);
    expect(declined.eventLog.at(-1)?.publicPayload.turnStartTagRollDecision).toEqual({ ...opened, decision: "decline" });
    expect(declined.eventLog.at(-1)?.publicPayload.resolvedEffects?.some(effect => effect.turnStartTagRoll)).not.toBe(true);
    const restored = applyChoice(JSON.parse(JSON.stringify(state)), "corp", "use");
    state = applyChoice(state, "corp", "use");
    expect(hashState(restored)).toBe(hashState(state));
    expect(state.eventLog.at(-1)?.publicPayload.turnStartTagRollDecision).toEqual({ ...opened, decision: "use", pending: false });

    const payload = latestResolvedEffect(
      state,
      (candidate) =>
        candidate.sourceDefinitionId === SATELLITE_MONITORS &&
        candidate.runAttemptsLastTurn === 4,
    );
    expect(payload).toMatchObject({
      sourceDefinitionId: SATELLITE_MONITORS,
      runAttemptsLastTurn: 4,
      dieSize: 6,
      turnStartTagRoll: opened,
    });
    const dieRolls = String(payload?.dieRolls ?? "")
      .split(",")
      .filter(Boolean)
      .map(Number);
    expect(dieRolls).toHaveLength(4);
    expect(state.randomDrawRecords).toHaveLength(randomBefore + 4);
    expect(payload?.tagsAdded).toBe(
      dieRolls.filter((roll) => roll === 1).length,
    );
    expect(state.runner.tags).toBe(Number(payload?.tagsAdded ?? 0));
    for (const branch of [declined, state]) {
      const replay = replayEvents(initial, branch.eventLog.slice(initial.eventLog.length));
      expect(replay.ok).toBe(true);
      expect(hashState(replay.state)).toBe(hashState(branch));
      expectValid(branch);
    }

    // Same definition/count in two actual successive choices: decline then
    // use, and use then decline. Cursor identity, not title/count, separates them.
    let duplicate = corpMainClassic08Game("classic-08-satellite-duplicates");
    const firstId = addRezzedCorpRootForTest(duplicate, SATELLITE_MONITORS, "r1", "satellite-first");
    const secondId = addRezzedCorpRootForTest(duplicate, SATELLITE_MONITORS, "r2", "satellite-second");
    duplicate = toRunnerTurnFromCorpMain(duplicate);
    duplicate.runnerTurnFlags = { ...duplicate.runnerTurnFlags!, runAttemptsThisTurn: 4 };
    const duplicateInitial = structuredClone(duplicate);
    duplicate = apply(duplicate, "runner", a => a.type === "end_turn");
    const first = duplicate.eventLog.at(-1)!.publicPayload.turnStartTagRollOpened!;
    const duplicateRandom = duplicate.randomDrawRecords.length;
    for (const selected of ["decline", "use"] as const) {
      const answered = applyChoice(structuredClone(duplicate), "corp", selected);
      const event = answered.eventLog.at(-1)!.publicPayload;
      const second = event.turnStartTagRollOpened!;
      expect(event.turnStartTagRollDecision).toMatchObject({ ...first, decision: selected });
      expect(second).toEqual({ ...first, originStateVersion: answered.stateVersion, sourceOrdinal: first.sourceOrdinal + 1 });
      expect(answered.randomDrawRecords).toHaveLength(duplicateRandom + (selected === "use" ? 4 : 0));
      if (selected === "use")
        expect(event.resolvedEffects).toContainEqual(expect.objectContaining({ turnStartTagRoll: first }));
      else expect(event.resolvedEffects?.some(effect => effect.turnStartTagRoll)).not.toBe(true);
      const done = applyChoice(answered, "corp", selected === "use" ? "decline" : "use");
      expect(done.eventLog.at(-1)?.publicPayload.turnStartTagRollDecision).toMatchObject({
        ...second, decision: selected === "use" ? "decline" : "use",
      });
      expect(done.randomDrawRecords).toHaveLength(duplicateRandom + 4);
      expect(done.pendingChoice?.source).not.toBe("corp.start_turn_tag_roll");
      expect(JSON.stringify([first, second, event.turnStartTagRollDecision])).not.toContain(firstId);
      expect(JSON.stringify([first, second, event.turnStartTagRollDecision])).not.toContain(secondId);
      const replay = replayEvents(duplicateInitial, done.eventLog.slice(duplicateInitial.eventLog.length));
      expect(replay.ok).toBe(true);
      expect(hashState(replay.state)).toBe(hashState(done));
    }

    // Deliberately controlled seeds/counter for the real zero-hit branch.
    let zero: GameState | undefined;
    for (let i = 0; i < 10 && !zero; i++) {
      let candidate = corpMainClassic08Game(`classic-08-satellite-zero-${i}`);
      addRezzedCorpRootForTest(candidate, SATELLITE_MONITORS, "r1", "satellite-zero");
      candidate = toRunnerTurnFromCorpMain(candidate);
      candidate.runnerTurnFlags = { ...candidate.runnerTurnFlags!, runAttemptsThisTurn: 1 };
      candidate = apply(candidate, "runner", a => a.type === "end_turn");
      candidate = applyChoice(candidate, "corp", "use");
      if (candidate.eventLog.at(-1)?.publicPayload.resolvedEffects?.some(effect => effect.turnStartTagRoll && effect.tagsAdded === 0))
        zero = candidate;
    }
    expect(zero).toBeDefined();
    expect(zero!.eventLog.at(-1)?.publicPayload.resolvedEffects).toContainEqual(expect.objectContaining({
      kind: "counter_change", amount: 0, tagsAdded: 0, turnStartTagRoll: expect.objectContaining({ runAttempts: 1 }),
    }));
    expect(zero!.runner.tags).toBe(0);
    for (const hidden of [false, true]) {
      let ineligible = corpMainClassic08Game("classic-08-satellite-ineligible");
      const source = addRezzedCorpRootForTest(ineligible, SATELLITE_MONITORS, "r1", "satellite-ineligible");
      if (hidden) {
        ineligible.cardInstances[source]!.rezzed = false;
        ineligible.cardInstances[source]!.faceup = false;
      }
      ineligible = toRunnerTurnFromCorpMain(ineligible);
      ineligible.runnerTurnFlags = { ...ineligible.runnerTurnFlags!, runAttemptsThisTurn: hidden ? 4 : 0 };
      const count = ineligible.randomDrawRecords.length;
      ineligible = apply(ineligible, "runner", a => a.type === "end_turn");
      expect(ineligible.pendingChoice?.source).not.toBe("corp.start_turn_tag_roll");
      expect(ineligible.eventLog.at(-1)?.publicPayload.turnStartTagRollOpened).toBeUndefined();
      expect(ineligible.randomDrawRecords).toHaveLength(count);
    }
  });

  it.each(["decline", "use"] as const)("rejects damaged Satellite Monitors offer before %s", selected => {
    let state = toRunnerTurnFromCorpMain(corpMainClassic08Game("classic-08-satellite-invalid-offer"));
    addRezzedCorpRootForTest(state, SATELLITE_MONITORS, "r1", "satellite-invalid");
    state.runnerTurnFlags = { ...state.runnerTurnFlags!, runAttemptsThisTurn: 4 };
    state = apply(state, "runner", a => a.type === "end_turn");
    expect(state.pendingChoice?.source).toBe("corp.start_turn_tag_roll");
    const action = mustAction(state, "corp", a => a.type === "resolve_choice");
    const damaged = JSON.parse(JSON.stringify(state)) as GameState;
    damaged.pendingChoice!.sourceCardDefinitionId = LONDON_CITY_GRID;
    const before = structuredClone(damaged);
    const rejected = applyAction(damaged, {
      matchId: damaged.matchId, side: "corp", actionId: action.actionId,
      clientKnownStateVersion: damaged.stateVersion,
      selectedChoices: { choiceId: damaged.pendingChoice!.choiceId, selectedOptionIds: [selected] },
    });
    expect(rejected).toMatchObject({ ok: false, error: { code: "ERR_INVALID_TARGET" } });
    expect(rejected.state).toEqual(before);
    expect(damaged).toEqual(before);
  });

  it("rejects damaged Satellite Monitors series before the native paid shield response", () => {
    let used: GameState | undefined;
    for (let i = 0; i < 32 && !used; i++) {
      let state = apply(createGameAfterSetup({
        seed: `classic-08-satellite-shield-invalid-${i}`,
        corpDeck: CLASSIC_08_CORP_DECK,
        runnerDeck: { ...CLASSIC_08_RUNNER_DECK,
          cards: [...CLASSIC_08_RUNNER_DECK.cards, { id: 1054, quantity: 1 }, { id: FALL_GUY, quantity: 1 }] },
        agendaPointsToWin: 99,
      }), "corp", a => a.type === "mandatory_draw");
      state.corp.credits = 80;
      state.corp.maxHandSize = 100;
      state.runner.credits = 40;
      addRezzedCorpRootForTest(state, SATELLITE_MONITORS, "r1", "satellite-shield");
      state = toRunnerTurnFromCorpMain(state);
      const shield = moveRunnerCardCopyToGrip(state, 1054);
      state = apply(state, "runner", a => a.type === "install_card" && a.source === shield);
      const fallGuy = moveRunnerCardCopyToGrip(state, FALL_GUY);
      state = apply(state, "runner", a => a.type === "install_card" && a.source === fallGuy);
      state.runnerTurnFlags = { ...state.runnerTurnFlags!, runAttemptsThisTurn: 6 };
      state = apply(state, "runner", a => a.type === "end_turn");
      state = applyChoice(state, "corp", "use");
      if (state.pendingChoice?.side === "corp" && state.pendingChoice.options.some(o => o.id === "buy_through_1"))
        used = state;
    }
    if (!used) throw Error("missing native paid shield response");
    // The undamaged sibling really pays and opens the independent Runner window.
    const paid = applyChoice(structuredClone(used), "corp", "buy_through_1");
    expect(paid.corp.credits).toBe(used.corp.credits - 1);
    expect(paid.pendingChoice?.side).toBe("runner");
    expect(paid.pendingAddTagContinuation?.kind).toBe("corp_start_turn");
    for (const [current, side, options] of [
      [used, "corp", ["buy_through_0", "buy_through_1"]],
      [paid, "runner", paid.pendingChoice!.options.map(o => o.id)],
    ] as const) {
      const action = mustAction(current, side, a => a.type === "resolve_choice");
      for (const selected of options) {
        for (const corruption of ["die", "origin"] as const) {
          const damaged = JSON.parse(JSON.stringify(current)) as GameState;
          const continuation = damaged.pendingAddTagContinuation;
          if (continuation?.kind !== "corp_start_turn") throw Error("missing roll continuation");
          if (corruption === "die") continuation.dieRolls[0] = 0;
          else delete continuation.turnStartTagRollChronicle;
          const before = structuredClone(damaged);
          const rejected = applyAction(damaged, {
            matchId: damaged.matchId, side, actionId: action.actionId,
            clientKnownStateVersion: damaged.stateVersion,
            selectedChoices: { choiceId: damaged.pendingChoice!.choiceId, selectedOptionIds: [selected] },
          });
          expect(rejected).toMatchObject({ ok: false, error: { code: "ERR_INVALID_TARGET" } });
          expect(rejected.state).toEqual(before);
          expect(damaged).toEqual(before);
        }
      }
    }
  });

  it("suspends Satellite Monitors tags and preserves its single roll set after avoid or pass", () => {
    let opened:
      | {
          initial: GameState;
          replayStart: number;
          state: GameState;
          fallGuyId: string;
        }
      | undefined;
    for (let seedIndex = 0; seedIndex < 40 && !opened; seedIndex += 1) {
      let candidate = corpMainClassic08FallGuyGame(
        `classic-08-satellite-continuation-${seedIndex}`,
      );
      addRezzedCorpRootForTest(
        candidate,
        SATELLITE_MONITORS,
        "r1",
        "satellite",
      );
      candidate = toRunnerTurnFromCorpMain(candidate);
      const fallGuyId = installRunnerResourceForTest(candidate, FALL_GUY);
      candidate.runnerTurnFlags = {
        ...candidate.runnerTurnFlags!,
        runAttemptsThisTurn: 6,
      };
      const initial = structuredClone(candidate);
      const replayStart = candidate.eventLog.length;
      candidate = apply(
        candidate,
        "runner",
        (action) => action.type === "end_turn",
      );
      candidate = applyChoice(candidate, "corp", "use");
      if (candidate.pendingAddTagContinuation?.kind === "corp_start_turn") {
        opened = { initial, replayStart, state: candidate, fallGuyId };
      }
    }
    if (!opened) throw new Error("Satellite Monitors produced no tag window");

    const { initial, replayStart, fallGuyId } = opened;
    const state = opened.state;
    const randomDrawCount = state.randomDrawRecords.length;
    expect(state.runner.tags).toBe(0);
    expect(state.pendingChoice).toMatchObject({
      side: "runner",
      source: expect.stringContaining("event_modification"),
    });
    expect(state.pendingAddTagContinuation).toMatchObject({
      kind: "corp_start_turn",
      sourceDefinitionId: SATELLITE_MONITORS,
    });
    expect(getPlayerView(state, "corp").pendingChoice).toBeUndefined();
    const openReceipt = state.eventLog[replayStart]!.publicPayload.turnStartTagRollOpened!;
    const answer = state.eventLog.at(-1)!.publicPayload.turnStartTagRollDecision!;
    const persisted = state.pendingAddTagContinuation;
    if (persisted?.kind !== "corp_start_turn") throw Error("missing roll continuation");
    expect(answer).toEqual({ ...openReceipt, decision: "use", pending: true, rolls: persisted.dieRolls });
    expect(state.eventLog.at(-1)!.publicPayload.chronicleParts).toContainEqual({
      originStateVersion: openReceipt.originStateVersion, startId: 5, step: 1, owner: "corp",
      sourceDefinitionId: SATELLITE_MONITORS, status: "open", receipt: { kind: "turnStartTagRoll", phase: "pending" },
    });
    expect(state.eventLog.at(-1)?.publicPayload.resolvedEffects?.some(effect => effect.turnStartTagRoll)).not.toBe(true);
    for (const side of ["corp", "runner"] as const)
      expect(getPlayerView(state, side).publicEvents.at(-1)?.publicPayload.turnStartTagRollDecision).toEqual(answer);

    const restored = applyChoice(JSON.parse(JSON.stringify(state)), "runner", "pass");
    const passState = applyChoice(structuredClone(state), "runner", "pass");
    expect(hashState(restored)).toBe(hashState(passState));
    expect(passState.runner.tags).toBeGreaterThan(0);
    expect(passState.runner.rig.resources).toContain(fallGuyId);
    expect(passState.randomDrawRecords).toHaveLength(randomDrawCount);
    expect(passState.pendingAddTagContinuation).toBeUndefined();

    const fallGuyOption = state.pendingChoice?.options.find((option) =>
      option.id.includes(fallGuyId),
    )?.id;
    const avoidState = applyChoice(state, "runner", String(fallGuyOption));
    expect(avoidState.runner.tags).toBe(Math.max(0, passState.runner.tags - 1));
    expect(avoidState.runner.heap).toContain(fallGuyId);
    expect(avoidState.randomDrawRecords).toHaveLength(randomDrawCount);
    expect(avoidState.pendingAddTagContinuation).toBeUndefined();

    for (const branch of [passState, avoidState]) {
      const effect = latestResolvedEffect(branch, candidate => !!candidate.turnStartTagRoll);
      expect(branch.eventLog.at(-1)!.publicPayload.chronicleParts).toContainEqual({
        originStateVersion: openReceipt.originStateVersion, startId: 5, step: 2, owner: "corp",
        sourceDefinitionId: SATELLITE_MONITORS, status: "completed", receipt: { kind: "turnStartTagRoll", phase: "result", effectId: effect!.effectId },
      });
      expect(effect).toMatchObject({
        turnStartTagRoll: openReceipt, dieRolls: persisted.dieRolls.join(","),
        tagsAdded: branch.runner.tags, amount: branch.runner.tags,
      });
      const replay = replayEvents(initial, branch.eventLog.slice(replayStart));
      expect(replay.ok).toBe(true);
      expect(hashState(replay.state)).toBe(hashState(branch));
      // Public-only receipt addition: a historical-shaped journal without the
      // new fields must retain each original action state hash on replay.
      const legacy = structuredClone(branch.eventLog.slice(replayStart));
      for (const event of legacy) {
        Reflect.deleteProperty(event.publicPayload, "turnStartTagRollOpened");
        Reflect.deleteProperty(event.publicPayload, "turnStartTagRollDecision");
        if (event.publicPayload.chronicleParts) {
          const otherParts = event.publicPayload.chronicleParts.filter(p => p.receipt.kind !== "turnStartTagRoll");
          if (otherParts.length) Reflect.set(event.publicPayload, "chronicleParts", otherParts);
          else Reflect.deleteProperty(event.publicPayload, "chronicleParts");
        }
        for (const receipt of event.publicPayload.resolvedEffects ?? []) delete receipt.turnStartTagRoll;
      }
      const previousShape = replayEvents(initial, legacy);
      expect(previousShape.ok).toBe(true);
      expect(hashState(previousShape.state)).toBe(hashState(branch));
    }
  });

  it("uses Self-Destruct on access to trash other installed root cards and deal net damage", () => {
    let state = toRunnerClassic08Game("classic-08-self-destruct");
    const selfId = addRezzedCorpRootForTest(
      state,
      SELF_DESTRUCT,
      "r1",
      "self",
    );
    const otherRootId = addRezzedCorpRootForTest(
      state,
      606,
      "r1",
      "other",
    );
    const remote = state.corp.servers.find(
      (server) => server.id === "r1",
    );
    if (!remote) throw new Error("Missing r1");
    remote.root = [selfId, otherRootId];
    const gripBefore = state.runner.grip.length;

    state = apply(
      state,
      "runner",
      (action) =>
        action.type === "start_run" && action.payload?.serverId === "r1",
    );
    state = passRootRezWindowBeforeAccessIfOpen(state);
    state = apply(state, "runner", (action) => action.type === "access_card");
    expect(state.pendingChoice).toMatchObject({
      side: "corp",
      source: expect.stringContaining("p3_35.access_activation"),
    });
    state = applyChoice(state, "corp", "use");

    expect(state.corp.archives).toContain(otherRootId);
    expect(state.corp.archives).toContain(selfId);
    expect(state.cardInstances[selfId]?.tapped).not.toBe(true);
    expect(state.runner.grip.length).toBe(gripBefore - 1);
    expect(state.eventLog.at(-1)?.publicPayload).toMatchObject({
      hiddenZoneAction: "classic_self_destruct_access",
      selfDestructTrashedCount: 1,
      damageAmount: 1,
    });
    expectValid(state);
  });

  it("uses Shock Treatment on access only when the Runner has four or more tags", () => {
    let state = toRunnerClassic08Game("classic-08-shock-treatment");
    state.runner.tags = 4;
    const hardwareId = installRunnerHardwareForTest(
      state,
      602,
    );
    const firstProgramId = installRunnerProgramForTest(state, 597);
    const secondProgramId = installRunnerProgramForTest(
      state,
      591,
    );
    addRezzedCorpRootForTest(state, SHOCK_TREATMENT, "r1", "shock");
    let belowThreshold = structuredClone(state);
    belowThreshold.runner.tags = 3;
    belowThreshold = apply(belowThreshold, "runner", (a) => a.type === "start_run" && a.payload?.serverId === "r1");
    belowThreshold = passRootRezWindowBeforeAccessIfOpen(belowThreshold);
    belowThreshold = apply(belowThreshold, "runner", (a) => a.type === "access_card");
    expect(belowThreshold.runner.rig.hardware).toContain(hardwareId);
    expect(belowThreshold.runner.rig.programs).toEqual(expect.arrayContaining([firstProgramId, secondProgramId]));

    state = apply(
      state,
      "runner",
      (action) =>
        action.type === "start_run" && action.payload?.serverId === "r1",
    );
    state = passRootRezWindowBeforeAccessIfOpen(state);
    state = apply(state, "runner", (action) => action.type === "access_card");

    expect(state.runner.rig.hardware).not.toContain(hardwareId);
    expect(state.runner.rig.programs).not.toContain(firstProgramId);
    expect(state.runner.rig.programs).not.toContain(secondProgramId);
    expect(state.runner.heap).toEqual(
      expect.arrayContaining([hardwareId, firstProgramId, secondProgramId]),
    );
    expect(state.eventLog.at(-1)?.publicPayload).toMatchObject({
      hiddenZoneAction: "classic_shock_treatment_access_trash",
      cardDefinitionId: SHOCK_TREATMENT,
      hardwareTrashCount: 1,
      programTrashCount: 2,
    });
    expectValid(state);
  });

  it("lets the Corp choose exactly two Shock Treatment program targets when more are installed", () => {
    let state = toRunnerClassic08Game("classic-08-shock-treatment-choice");
    state.runner.tags = 4;
    const firstProgramId = installRunnerProgramForTest(state, 597);
    const secondProgramId = installRunnerProgramForTest(
      state,
      591,
    );
    const thirdProgramId = moveRunnerCardCopyToGrip(state, 597);
    state.runner.grip = state.runner.grip.filter(
      (cardId) => cardId !== thirdProgramId,
    );
    state.runner.rig.programs.push(thirdProgramId);
    state.runner.memoryUsed += 1;
    state.cardInstances[thirdProgramId] = {
      ...state.cardInstances[thirdProgramId]!,
      zone: { side: "runner", zone: "rig" },
      faceup: true,
      rezzed: true,
    };
    addRezzedCorpRootForTest(state, SHOCK_TREATMENT, "r1", "shock");

    state = apply(
      state,
      "runner",
      (action) =>
        action.type === "start_run" && action.payload?.serverId === "r1",
    );
    state = passRootRezWindowBeforeAccessIfOpen(state);
    state = apply(state, "runner", (action) => action.type === "access_card");

    expect(state.pendingChoice).toMatchObject({
      side: "corp",
      source: expect.stringContaining("classic.shock_treatment_programs"),
      minSelections: 2,
      maxSelections: 2,
    });
    const optionFor = (cardId: string) =>
      state.pendingChoice?.options.find((option) => option.value === cardId)
        ?.id;
    state = applyChoices(state, "corp", [
      String(optionFor(firstProgramId)),
      String(optionFor(thirdProgramId)),
    ]);

    expect(state.runner.heap).toEqual(
      expect.arrayContaining([firstProgramId, thirdProgramId]),
    );
    expect(state.runner.rig.programs).toContain(secondProgramId);
    expectValid(state);
  });

  it("doubles chosen ICE strength with Sterdroid until the current turn ends", () => {
    let state = corpMainClassic08Game("classic-08-sterdroid");
    const sterdroidId = addRezzedCorpRootForTest(
      state,
      STERDROID,
      "r1",
      "sterdroid",
    );
    const iceId = addRezzedCorpIceForTest(
      state,
      444,
      "rd",
      "crystal",
    );
    const legal = mustAction(
      state,
      "corp",
      (action) =>
        action.type === "activated_card_ability" &&
        action.payload?.cardId === sterdroidId &&
        action.payload?.targetCardId === iceId,
    );

    state = apply(
      state,
      "corp",
      (action) => action.actionId === legal.actionId,
    );

    expect(state.cardInstances[iceId]?.strengthModifier).toBeGreaterThan(0);
    expect(state.corp.archives).toContain(sterdroidId);
    expect(state.temporaryIceStrengthModifiersUntilEndOfTurn).toEqual([
      expect.objectContaining({
        sourceCardInstanceId: sterdroidId,
        sourceDefinitionId: STERDROID,
        targetIceId: iceId,
      }),
    ]);
    expect(state.eventLog.at(-1)?.publicPayload).toMatchObject({
      actionType: "activated_card_ability",
      cardDefinitionId: STERDROID,
      targetCardDefinitionId: 444,
      iceStrengthBonusApplied: expect.any(Number),
      iceStrengthBonusExpires: "turn_end",
    });

    state = apply(state, "corp", (action) => action.type === "end_turn");

    expect(state.cardInstances[iceId]?.strengthModifier ?? 0).toBe(0);
    expect(
      state.temporaryIceStrengthModifiersUntilEndOfTurn ?? [],
    ).toHaveLength(0);
    expectValid(state);
  });

  it("publishes a capped turn-strength pulse without inventing a modifier", () => {
    let state = corpMainClassic08Game("classic-08-sterdroid-cap");
    const source = addRezzedCorpRootForTest(state, STERDROID, "r1", "pulse");
    const target = addRezzedCorpIceForTest(state, 444, "rd", "crystal");
    state.cardInstances[target]!.strengthModifier = 10;
    const initial = structuredClone(state);
    state = apply(state, "corp", (action) =>
      action.type === "activated_card_ability" &&
      action.payload?.cardId === source &&
      action.payload?.targetCardId === target,
    );
    expect(state.corp.archives).toContain(source);
    expect(state.cardInstances[target]!.strengthModifier).toBe(10);
    expect(state.temporaryIceStrengthModifiersUntilEndOfTurn ?? []).toHaveLength(0);
    expect(state.eventLog.at(-1)?.publicPayload).toMatchObject({
      iceStrengthBonusApplied: 0,
      iceStrengthBonusExpires: "turn_end",
      targetCardDefinitionId: 444,
    });
    const replay = replayEvents(initial, state.eventLog.slice(initial.eventLog.length));
    expect(replay.ok).toBe(true);
    expect(hashState(replay.state)).toBe(hashState(state));
    expectValid(state);
  });

  it("lets the Corp choose either card drawn with Strategic Planning Group", () => {
    let state = corpMainClassic08Game("classic-08-strategic-planning-group");
    addRezzedCorpRootForTest(
      state,
      STRATEGIC_PLANNING_GROUP,
      "r1",
      "strategic",
    );
    const baseDrawId = putCorpCardOnTopOfRd(state, 588);
    const extraDrawId = putCorpCardOnTopOfRd(state, 596);
    const hqBefore = state.corp.hq.length;
    const rdBefore = state.corp.rd.length;
    const initial = structuredClone(state);
    const replayStart = state.eventLog.length;

    state = apply(state, "corp", (action) => action.type === "draw_card");

    expect(state.pendingChoice).toMatchObject({
      side: "corp",
      kind: "select_cards",
      minSelections: 1,
      maxSelections: 1,
      visibility: "hidden_info_barrier",
      sourceCardDefinitionId: STRATEGIC_PLANNING_GROUP,
    });
    expect(
      state.pendingChoice?.options.map((option) => option.value).sort(),
    ).toEqual([baseDrawId, extraDrawId].sort());
    const corpView = getPlayerView(state, "corp");
    expect(corpView.pendingChoice).toMatchObject({
      presentationKey: "corp_draw_extra_then_bottom_one",
      sourceCardDefinitionId: STRATEGIC_PLANNING_GROUP,
    });
    expect(buildMatchPlayerOffer(corpView).pendingChoice).toMatchObject({
      presentationKey: "corp_draw_extra_then_bottom_one",
      sourceCardDefinitionId: STRATEGIC_PLANNING_GROUP,
      choiceId: expect.any(Number),
    });
    expect(
      corpView.pendingChoice?.options.every(
        (option) => option.card?.known === true,
      ),
    ).toBe(true);
    expect(getPlayerView(state, "runner").pendingChoice).toBeUndefined();
    expect(state.corp.hq).not.toContain(baseDrawId);
    expect(state.corp.hq).not.toContain(extraDrawId);
    expect(state.corp.hq.length).toBe(hqBefore);
    expect(state.corp.rd.length).toBe(rdBefore - 2);
    expect(state.specialZones?.setAside).toEqual(
      expect.arrayContaining([baseDrawId, extraDrawId]),
    );
    expect(state.pendingCorpDraw).toMatchObject({
      baseDrawCount: 1,
      replacementDrawCount: 1,
      drawnCardIds: expect.arrayContaining([baseDrawId, extraDrawId]),
    });
    expect(
      getPlayerView(state, "corp").specialZones?.setAside.every(
        (card) => card.known === true,
      ),
    ).toBe(true);
    expect(
      getPlayerView(state, "runner").specialZones?.setAside.every(
        (card) => card.known === false,
      ),
    ).toBe(true);

    const baseOptionId = state.pendingChoice?.options.find(
      (option) => option.value === baseDrawId,
    )?.id;
    const extraOptionId = state.pendingChoice?.options.find(
      (option) => option.value === extraDrawId,
    )?.id;
    expect(baseOptionId).toBeDefined();
    expect(extraOptionId).toBeDefined();

    const bottomBase = applyChoice(
      structuredClone(state),
      "corp",
      String(baseOptionId),
    );
    // The existing selectedOptionIds path and the three legacy aliases
    // must reach the same native draw/replacement transaction.
    const bound = mustAction(state, "corp", (a) => a.type === "resolve_choice");
    const selection = {
      matchId: state.matchId,
      side: "corp" as const,
      actionId: bound.actionId,
      clientKnownStateVersion: state.stateVersion,
    };
    for (const key of ["optionIds", "options", "selectedOptions"] as const) {
      const completed = applyAction(state, {
        ...selection,
        selectedChoices: {
          choiceId: state.pendingChoice!.choiceId,
          [key]: [String(baseOptionId)],
        },
      });
      expect(completed.ok).toBe(true);
      if (!completed.ok) throw Error(completed.error.message);
      expect(hashState(completed.state)).toBe(hashState(bottomBase));
      expect(completed.event.publicPayload).toMatchObject({
        strategicPlanningGroupChoiceResolved: true,
        strategicPlanningGroupNetDrawCount: 1,
        bottomedCardCount: 1,
        destinationZone: "rd_bottom",
      });
    }
    const beforeChoiceHash = hashState(state);
    for (const invalid of [
      {
        selectedOptionIds: [String(baseOptionId)],
        optionIds: [String(extraOptionId)],
      },
      { selectedOptionIds: [String(baseOptionId), String(baseOptionId)] },
      { selectedOptionIds: [String(baseOptionId)], selectedOptionAmounts: [1] },
    ]) {
      const rejected = applyAction(state, {
        ...selection,
        selectedChoices: { choiceId: state.pendingChoice!.choiceId, ...invalid },
      });
      expect(rejected.ok).toBe(false);
      if (!rejected.ok) expect(rejected.error.code).toBe("ERR_INVALID_CHOICE");
      expect(hashState(rejected.state)).toBe(beforeChoiceHash);
      expect(hashState(state)).toBe(beforeChoiceHash);
    }
    // Current native action: unrelated card/option and stale state are not
    // valid merely because the same draw resolver remains registered.
    for (const [optionId, version, side] of [
      ["bottom_unrelated_hq_card", state.stateVersion, "corp"],
      [String(baseOptionId), state.stateVersion - 1, "corp"],
      [String(baseOptionId), state.stateVersion, "runner"],
    ] as const) {
      const wrong = applyAction(state, {
        ...selection, side, clientKnownStateVersion: version,
        selectedChoices: { choiceId: state.pendingChoice!.choiceId, selectedOptionIds: [optionId] },
      });
      expect(wrong.ok).toBe(false);
      expect(hashState(wrong.state)).toBe(beforeChoiceHash);
      expect(hashState(state)).toBe(beforeChoiceHash);
    }
    // Synthetic invalid transaction/zone bindings: no mutation even when
    // invoking the local owner directly after the outer validator.
    const direct = (invalid: GameState, message: string) => {
      const unchanged = structuredClone(invalid), action = structuredClone(bound);
      expect(() => resolveStrategicPlanningGroupDrawChoice(invalid, action, {
        ...selection,
        selectedChoices: { choiceId: state.pendingChoice!.choiceId, selectedOptionIds: [String(baseOptionId)] },
      })).toThrow(message);
      expect(invalid).toEqual(unchanged);
      expect(action).toEqual(bound);
    };
    const changed = structuredClone(state);
    changed.pendingCorpDraw!.transactionId += 1;
    direct(changed, "Strategic Planning Group ist nicht mehr aktiv.");
    const duplicated = structuredClone(state);
    duplicated.pendingCorpDraw!.drawnCardIds.push(baseDrawId);
    direct(duplicated, "Der Strategic-Planning-Group-Draw enthält Duplikate.");
    const missing = structuredClone(state);
    missing.specialZones!.setAside = missing.specialZones!.setAside.filter(id => id !== extraDrawId);
    direct(missing, "Nicht alle gezogenen Karten sind beiseitegelegt.");
    const wrongSource = structuredClone(state);
    wrongSource.pendingCorpDraw!.drawnCardIds = [extraDrawId];
    direct(wrongSource, "Die gewählte Karte wurde nicht in diesem Draw gezogen.");
    expect(bottomBase.corp.hq).toContain(extraDrawId);
    expect(bottomBase.corp.hq).not.toContain(baseDrawId);
    expect(bottomBase.corp.rd.at(-1)).toBe(baseDrawId);
    expect(bottomBase.corp.hq.length).toBe(hqBefore + 1);
    expect(bottomBase.corp.rd.length).toBe(rdBefore - 1);
    expect(bottomBase.eventLog.at(-1)?.publicPayload).toMatchObject({
      actionType: "resolve_choice",
      drawReplacementSourceDefinitionId: STRATEGIC_PLANNING_GROUP,
      strategicPlanningGroupChoiceResolved: true,
      strategicPlanningGroupBaseDrawCount: 1,
      strategicPlanningGroupAdditionalDrawCount: 1,
      strategicPlanningGroupDrawnCardCount: 2,
      strategicPlanningGroupNetDrawCount: 1,
      bottomedCardCount: 1,
      destinationZone: "rd_bottom",
    });
    expect(
      JSON.stringify(bottomBase.eventLog.at(-1)?.publicPayload),
    ).not.toContain(baseDrawId);

    const bottomExtra = applyChoice(state, "corp", String(extraOptionId));
    expect(bottomExtra.corp.hq).toContain(baseDrawId);
    expect(bottomExtra.corp.hq).not.toContain(extraDrawId);
    expect(bottomExtra.corp.rd.at(-1)).toBe(extraDrawId);
    const replay = replayEvents(
      initial,
      bottomExtra.eventLog.slice(replayStart),
    );
    expect(replay.ok).toBe(true);
    expect(hashState(replay.state)).toBe(hashState(bottomExtra));
    expectValid(bottomBase);
    expectValid(bottomExtra);
  });

  it("opens the same private Strategic Planning Group choice for the Corp mandatory draw", () => {
    let state = corpMainClassic08Game("classic-08-strategic-mandatory-draw");
    addRezzedCorpRootForTest(
      state,
      STRATEGIC_PLANNING_GROUP,
      "r1",
      "strategic",
    );
    state = toRunnerTurnFromCorpMain(state);
    const firstDrawId = putCorpCardOnTopOfRd(state, 588);
    const secondDrawId = putCorpCardOnTopOfRd(
      state,
      596,
    );
    state = apply(state, "runner", (action) => action.type === "end_turn");

    state = apply(state, "corp", (action) => action.type === "mandatory_draw");

    expect(state.timingPoint).toBe("corp_draw.mandatory_draw");
    expect(
      state.pendingChoice?.options.map((option) => option.value).sort(),
    ).toEqual([firstDrawId, secondDrawId].sort());
    expect(getPlayerView(state, "runner").pendingChoice).toBeUndefined();
    const selectedOptionId = state.pendingChoice?.options.find(
      (option) => option.value === firstDrawId,
    )?.id;
    state = applyChoice(state, "corp", String(selectedOptionId));
    expect(state.corp.rd.at(-1)).toBe(firstDrawId);
    expect(state.corp.hq).toContain(secondDrawId);
    expect(state.pendingChoice).toBeUndefined();
    expect(state.timingPoint).toBe("corp_action.main");
    expectValid(state);
  });

  it.each(["draw", "skip"])(
    "quotes the earlier optional %s commitment at the second agenda",
    (selectedOption) => {
      let state = corpMainClassic08Game(
        `classic-08-two-employee-${selectedOption}`,
      );
      const first = addScoredCorpAgendaForTest(
        state,
        EMPLOYEE_EMPOWERMENT,
        "employee_first",
      );
      addScoredCorpAgendaForTest(
        state,
        EMPLOYEE_EMPOWERMENT,
        "employee_second",
      );
      state = toRunnerTurnFromCorpMain(state);
      state = apply(state, "runner", (action) => action.type === "end_turn");
      expect(state.pendingChoice?.source).toContain("corp_start.order:");
      const firstOption = state.pendingChoice!.options.find(
        (option) => option.value === first,
      )!;
      state = applyChoice(state, "corp", firstOption.id);
      expect(state.pendingChoice?.corpStartDrawQuote).toMatchObject({
        committedDrawCount: 1,
        mandatoryDrawCount: 1,
      });
      state = applyChoice(state, "corp", selectedOption);
      expect(
        getPlayerView(state, "corp").pendingChoice?.corpStartDrawQuote,
      ).toMatchObject({
        observedAtStateVersion: state.stateVersion,
        additionalDrawCount: 1,
        committedDrawCount: selectedOption === "draw" ? 2 : 1,
        mandatoryDrawCount: 1,
      });
      expectValid(state);
    },
  );

  it("aggregates mandatory, scored-agenda, selected optional and Skivviss draws before SPG", () => {
    let state = corpMainClassic08Game("classic-08-strategic-aggregate-start");
    addRezzedCorpRootForTest(
      state,
      STRATEGIC_PLANNING_GROUP,
      "r1",
      "strategic_aggregate_start",
    );
    addScoredCorpAgendaForTest(
      state,
      UNLISTED_RESEARCH_LAB,
      "unlisted_aggregate_start",
    );
    const employeeId = addScoredCorpAgendaForTest(
      state,
      EMPLOYEE_EMPOWERMENT,
      "employee_aggregate_start",
    );
    addInstalledRunnerProgramForTest(
      state,
      SKIVVISS,
      "skivviss_aggregate_start",
    );
    state.purgeableRunnerVirusCounters = { corp: { skivviss: 2 } };
    expect(visibleCorpMandatoryDrawCount(getPlayerView(state, "corp"))).toBe(4);
    expect(
      visibleCorpMandatoryDrawCount(getPlayerView(state, "runner")),
    ).toBeUndefined();
    state = toRunnerTurnFromCorpMain(state);
    for (const definitionId of [
      588,
      589,
      449,
      444,
      606,
      594,
    ])
      putCorpCardOnTopOfRd(state, definitionId);
    const hqBeforeMandatoryDraw = state.corp.hq.length;
    const startState = apply(
      state,
      "runner",
      (action) => action.type === "end_turn",
    );

    expect(startState.pendingChoice?.source).toContain(
      "scored_agenda.start_draw_choice",
    );
    expect(startState.corp.hq.length).toBe(hqBeforeMandatoryDraw);
    expect(
      getPlayerView(startState, "corp").pendingChoice?.corpStartDrawQuote,
    ).toEqual({
      sourceCardInstanceId: employeeId,
      observedAtStateVersion: startState.stateVersion,
      additionalDrawCount: 1,
      committedDrawCount: 4,
      mandatoryDrawCount: 4,
    });

    let selected = applyChoice(structuredClone(startState), "corp", "draw");
    expect(selected.corp.hq.length).toBe(hqBeforeMandatoryDraw);
    selected = apply(
      selected,
      "corp",
      (action) => action.type === "mandatory_draw",
    );
    expect(selected.pendingCorpDraw).toMatchObject({
      baseDrawCount: 5,
      replacementDrawCount: 1,
      continuation: {
        kind: "corp_mandatory_draw",
        mandatoryCardCount: 1,
        mandatoryAgendaCardCount: 1,
        optionalAgendaCardCount: 1,
        skivvissCardCount: 2,
        additionalCardCount: 4,
        totalBaseDrawCount: 5,
      },
    });
    expect(selected.pendingChoice?.options).toHaveLength(6);
    expect(selected.timingPoint).toBe("corp_draw.mandatory_draw");
    selected = applyChoice(
      selected,
      "corp",
      String(selected.pendingChoice?.options[0]?.id),
    );
    expect(selected.corp.hq.length).toBe(hqBeforeMandatoryDraw + 5);
    expect(selected.timingPoint).toBe("corp_action.main");
    expect(selected.eventLog.at(-1)?.publicPayload).toMatchObject({
      actionType: "resolve_choice",
      corpMandatoryDrawCompleted: true,
      corpMandatoryCardCount: 1,
      corpMandatoryAdditionalCardCount: 4,
      corpMandatoryTotalBaseDrawCount: 5,
      corpMandatoryAgendaCardCount: 1,
      corpMandatoryOptionalAgendaCardCount: 1,
      corpMandatorySkivvissCardCount: 2,
      strategicPlanningGroupDrawnCardCount: 6,
      strategicPlanningGroupNetDrawCount: 5,
    });

    let skipped = applyChoice(structuredClone(startState), "corp", "skip");
    skipped = apply(
      skipped,
      "corp",
      (action) => action.type === "mandatory_draw",
    );
    expect(skipped.pendingCorpDraw).toMatchObject({
      baseDrawCount: 4,
      replacementDrawCount: 1,
      continuation: {
        kind: "corp_mandatory_draw",
        optionalAgendaCardCount: 0,
        totalBaseDrawCount: 4,
      },
    });
    expect(skipped.pendingChoice?.options).toHaveLength(5);
    skipped = applyChoice(
      skipped,
      "corp",
      String(skipped.pendingChoice?.options[0]?.id),
    );
    expect(skipped.corp.hq.length).toBe(hqBeforeMandatoryDraw + 4);
    expect(skipped.timingPoint).toBe("corp_action.main");

    let deckout = applyChoice(structuredClone(startState), "corp", "draw");
    const removedFromRd = deckout.corp.rd.slice(4);
    deckout.corp.rd = deckout.corp.rd.slice(0, 4);
    deckout.corp.archives.push(...removedFromRd);
    for (const cardId of removedFromRd)
      deckout.cardInstances[cardId] = {
        ...deckout.cardInstances[cardId]!,
        zone: { side: "corp", zone: "archives" },
      };
    deckout = apply(
      deckout,
      "corp",
      (action) => action.type === "mandatory_draw",
    );
    expect(deckout.winner).toBe("runner");
    expect(deckout.gameEndReason).toBe("corp_deck_empty");
    expect(deckout.pendingCorpDraw).toBeUndefined();
    expect(deckout.pendingChoice).toBeUndefined();
    expectValid(selected);
    expectValid(skipped);
    expectValid(deckout);
  });

  it("treats a multi-card Corp draw as one Strategic Planning Group transaction", () => {
    let state = corpMainClassic08Game("classic-08-strategic-multi-draw");
    addRezzedCorpRootForTest(
      state,
      STRATEGIC_PLANNING_GROUP,
      "r1",
      "strategic",
    );
    const drawnIds = [
      putCorpCardOnTopOfRd(state, 588),
      putCorpCardOnTopOfRd(state, 596),
      putCorpCardOnTopOfRd(state, 589),
    ];
    const hqBefore = state.corp.hq.length;

    drawCorpCards(state, 3);

    expect(state.pendingCorpDraw).toMatchObject({
      baseDrawCount: 3,
      replacementDrawCount: 1,
    });
    expect(state.pendingCorpDraw?.drawnCardIds).toHaveLength(4);
    expect(state.pendingChoice?.options).toHaveLength(4);
    expect(state.corp.hq).toHaveLength(hqBefore);
    expect(state.specialZones?.setAside).toEqual(
      expect.arrayContaining(drawnIds),
    );

    state.stateVersion = state.pendingChoice!.stateVersion;
    const selectedOptionId = state.pendingChoice?.options[0]?.id;
    state = applyChoice(state, "corp", String(selectedOptionId));

    expect(state.pendingCorpDraw).toBeUndefined();
    expect(state.specialZones?.setAside).toEqual([]);
    expect(state.corp.hq).toHaveLength(hqBefore + 3);
    expect(state.eventLog.at(-1)?.publicPayload).toMatchObject({
      strategicPlanningGroupBaseDrawCount: 3,
      strategicPlanningGroupAdditionalDrawCount: 1,
      strategicPlanningGroupDrawnCardCount: 4,
      strategicPlanningGroupNetDrawCount: 3,
      bottomedCardCount: 1,
    });
    expectValid(state);
  });

  it.each([
    {
      title: "Annual Reviews",
      definitionId: 494,
      sourceZone: "hq",
      drawCount: 3,
    },
    {
      title: "Night Shift",
      definitionId: 507,
      sourceZone: "hq",
      drawCount: 1,
    },
    {
      title: "Employee Empowerment",
      definitionId: EMPLOYEE_EMPOWERMENT,
      sourceZone: "scoreArea",
      drawCount: 2,
    },
    {
      title: "ESA Contract",
      definitionId: 533,
      sourceZone: "serverRoot",
      drawCount: 2,
    },
    {
      title: "Euromarket Consortium",
      definitionId: 534,
      sourceZone: "serverRoot",
      drawCount: 2,
    },
  ] as const)(
    "batches $title into one complete Strategic Planning Group choice",
    ({ definitionId, sourceZone, drawCount }) => {
      let state = corpMainClassic08Game(
        `classic-08-strategic-card-matrix-${definitionId}`,
      );
      addRezzedCorpRootForTest(
        state,
        STRATEGIC_PLANNING_GROUP,
        "r1",
        `spg_matrix_${definitionId}`,
      );
      const sourceId =
        sourceZone === "hq"
          ? addCorpCardToHqForTest(
              state,
              definitionId,
              `matrix_${definitionId}`,
            )
          : sourceZone === "scoreArea"
            ? addScoredCorpAgendaForTest(
                state,
                definitionId,
                `matrix_${definitionId}`,
              )
            : addRezzedCorpRootForTest(
                state,
                definitionId,
                "r2",
                `matrix_${definitionId}`,
              );
      const hqBefore = state.corp.hq.length;

      state = apply(
        state,
        "corp",
        (action) =>
          (sourceZone === "hq"
            ? action.type === "play_operation"
            : action.type === "activated_card_ability") &&
          action.source === sourceId,
      );

      expect(state.pendingCorpDraw).toMatchObject({
        baseDrawCount: drawCount,
        replacementDrawCount: 1,
      });
      expect(state.pendingChoice?.options).toHaveLength(drawCount + 1);
      expect(getPlayerView(state, "corp").pendingChoice?.options).toHaveLength(
        drawCount + 1,
      );
      expect(getPlayerView(state, "runner").pendingChoice).toBeUndefined();

      state = applyChoice(
        state,
        "corp",
        String(state.pendingChoice?.options[0]?.id),
      );
      expect(state.corp.hq.length).toBe(
        hqBefore + drawCount - (sourceZone === "hq" ? 1 : 0),
      );
      expect(state.eventLog.at(-1)?.publicPayload).toMatchObject({
        strategicPlanningGroupBaseDrawCount: drawCount,
        strategicPlanningGroupAdditionalDrawCount: 1,
        strategicPlanningGroupDrawnCardCount: drawCount + 1,
        strategicPlanningGroupNetDrawCount: drawCount,
        bottomedCardCount: 1,
      });
      expectValid(state);
    },
  );

  it("continues Corporate Shuffle only after the Strategic Planning Group choice", () => {
    let state = corpMainClassic08Game("classic-08-strategic-corporate-shuffle");
    addRezzedCorpRootForTest(
      state,
      STRATEGIC_PLANNING_GROUP,
      "r1",
      "spg_corporate_shuffle",
    );
    const operationId = addCorpCardToHqForTest(
      state,
      CORPORATE_SHUFFLE,
      "corporate_shuffle",
    );
    for (const definitionId of [
      588,
      589,
      449,
      444,
      606,
      594,
    ])
      putCorpCardOnTopOfRd(state, definitionId);
    const hqBeforePlay = state.corp.hq.length;

    state = apply(
      state,
      "corp",
      (action) =>
        action.type === "play_operation" && action.source === operationId,
    );

    expect(state.pendingCorpDraw?.continuation).toMatchObject({
      kind: "public_draw_result",
      afterDraw: "shuffle_hq_into_rd",
      sourceCardId: operationId,
      sourceDefinitionId: CORPORATE_SHUFFLE,
      drawnCount: 6,
      transactionId: state.pendingCorpDraw?.transactionId,
    });
    expect(state.pendingChoice?.source).toContain(
      "card_implementation.strategic_planning_group_draw:",
    );
    expect(state.pendingChoice?.options).toHaveLength(6);
    expect(state.corp.hq.length).toBe(hqBeforePlay - 1);

    state = applyChoice(
      state,
      "corp",
      String(state.pendingChoice?.options[0]?.id),
    );

    expect(state.pendingCorpDraw).toBeUndefined();
    expect(state.corp.hq.length).toBe(hqBeforePlay - 1 + 5);
    expect(state.pendingChoice?.source).toContain(
      "classic.corporate_shuffle_hq_to_rd:",
    );
    expect(state.pendingChoice?.options).toHaveLength(state.corp.hq.length);
    expectValid(state);
  });

  it("batches EffectCommand draw amounts and resumes remaining commands after SPG", () => {
    let state = corpMainClassic08Game("classic-08-strategic-effect-commands");
    addRezzedCorpRootForTest(
      state,
      STRATEGIC_PLANNING_GROUP,
      "r1",
      "spg_effect_commands",
    );
    for (const definitionId of [
      588,
      589,
      606,
    ])
      putCorpCardOnTopOfRd(state, definitionId);
    const creditsBefore = state.corp.credits;

    executeEffectCommands(state, [
      { type: "draw_card", side: "corp", amount: 2 },
      { type: "gain_credits", side: "corp", amount: 3 },
    ]);

    expect(state.pendingCorpDraw).toMatchObject({
      baseDrawCount: 2,
      replacementDrawCount: 1,
      continuation: {
        kind: "effect_commands",
        remainingCommands: [{ type: "gain_credits", side: "corp", amount: 3 }],
      },
    });
    expect(state.pendingChoice?.options).toHaveLength(3);
    expect(state.corp.credits).toBe(creditsBefore);

    state.stateVersion = state.pendingChoice!.stateVersion;
    state = applyChoice(
      state,
      "corp",
      String(state.pendingChoice?.options[0]?.id),
    );

    expect(state.pendingChoice).toBeUndefined();
    expect(state.corp.credits).toBe(creditsBefore + 3);
    expectValid(state);
  });

  it("resumes Day Shift's credit gain after its complete Strategic Planning Group draw", () => {
    let state = corpMainClassic08Game("classic-08-strategic-day-shift");
    addRezzedCorpRootForTest(
      state,
      STRATEGIC_PLANNING_GROUP,
      "r1",
      "spg_day_shift",
    );
    const operationId = addCorpCardToHqForTest(state, DAY_SHIFT, "day_shift");
    for (const definitionId of [
      588,
      589,
      606,
    ])
      putCorpCardOnTopOfRd(state, definitionId);
    const hqBeforePlay = state.corp.hq.length;

    state = apply(
      state,
      "corp",
      (action) =>
        action.type === "play_operation" && action.source === operationId,
    );

    const creditsBeforeChoice = state.corp.credits;
    expect(state.pendingCorpDraw?.continuation).toMatchObject({
      kind: "card_effect_on_play",
      sourceCardId: operationId,
      sourceDefinitionId: DAY_SHIFT,
      drawEffectIndex: 0,
      nextEffectIndex: 1,
    });
    expect(state.corp.hq.length).toBe(hqBeforePlay - 1);

    state = applyChoice(
      state,
      "corp",
      String(state.pendingChoice?.options[0]?.id),
    );

    expect(state.corp.credits).toBe(creditsBeforeChoice + 1);
    expect(state.corp.hq.length).toBe(hqBeforePlay - 1 + 2);
    expect(state.pendingChoice).toBeUndefined();
    expect(state.eventLog.at(-1)?.publicPayload).toMatchObject({
      actionType: "resolve_choice",
      strategicPlanningGroupChoiceResolved: true,
      gainedCredits: 1,
    });
    expectValid(state);
  });

  it("ends the game without an orphaned draw transaction when the SPG extra draw decks out", () => {
    const state = corpMainClassic08Game("classic-08-strategic-extra-deckout");
    addRezzedCorpRootForTest(
      state,
      STRATEGIC_PLANNING_GROUP,
      "r1",
      "strategic",
    );
    const onlyCardId = putCorpCardOnTopOfRd(state, 588);
    const movedToArchives = state.corp.rd.filter(
      (cardId) => cardId !== onlyCardId,
    );
    state.corp.rd = [onlyCardId];
    state.corp.archives.push(...movedToArchives);
    for (const cardId of movedToArchives) {
      state.cardInstances[cardId] = {
        ...state.cardInstances[cardId]!,
        zone: { side: "corp", zone: "archives" },
      };
    }

    const nativeInitial = structuredClone(state);
    const native = apply(nativeInitial, "corp", (action) => action.type === "draw_card");
    expect(native.winner).toBe("runner");
    expect(native.gameEndReason).toBe("corp_deck_empty");
    expect(native.pendingCorpDraw).toBeUndefined();
    expect(native.pendingChoice).toBeUndefined();
    expect(native.corp.hq).toContain(onlyCardId);
    const nativeReplay = replayEvents(nativeInitial, native.eventLog.slice(nativeInitial.eventLog.length));
    expect(nativeReplay.ok).toBe(true);
    expect(hashState(nativeReplay.state)).toBe(hashState(native));

    drawCorpCards(state, 1);

    expect(state.winner).toBe("runner");
    expect(state.gameEndReason).toBe("corp_deck_empty");
    expect(state.pendingCorpDraw).toBeUndefined();
    expect(state.pendingChoice).toBeUndefined();
    expect(state.specialZones?.setAside).toEqual([]);
    expect(state.corp.hq).toContain(onlyCardId);
    expectValid(state);
  });

  it("offers each Indiscriminate Response Team source as an optional Corp post-run choice", () => {
    let state = toRunnerClassic08Game(
      "classic-08-indiscriminate-response-team",
    );
    const sourceCardId = addRezzedCorpRootForTest(state, IRT, "r1", "irt");
    emptyRunnerGripForTest(state);
    moveRunnerCardCopyToGrip(state, 595);
    moveRunnerCardCopyToGrip(state, 600);
    putCorpCardOnTopOfRd(state, 596);
    const gripBefore = state.runner.grip.length;
    const randomBefore = state.randomDrawRecords.length;

    state = apply(
      state,
      "runner",
      (action) =>
        action.type === "start_run" && action.payload?.serverId === "rd",
    );

    expect(state.pendingChoice).toMatchObject({
      side: "corp",
      source: expect.stringContaining("classic.indiscriminate_response_team:"),
      sourceCardInstanceId: sourceCardId,
      sourceCardDefinitionId: IRT,
    });
    expect(getPlayerView(state, "corp").pendingChoice).toMatchObject({
      sourceCardInstanceId: sourceCardId,
      sourceCardDefinitionId: IRT,
    });
    const runnerGripCardId = state.runner.grip[0];
    if (!runnerGripCardId) throw new Error("Runner-Grip-Testkarte fehlt.");
    expect(JSON.stringify(getPlayerView(state, "corp"))).not.toContain(
      runnerGripCardId,
    );
    expect(state.randomDrawRecords.length).toBe(randomBefore);

    state = applyChoice(state, "corp", "shuffle_grip");
    const payload = latestPayload(
      state,
      (candidate) => candidate.classicIndiscriminateResponseTeam === true,
    );
    expect(payload).toMatchObject({
      classicIndiscriminateResponseTeam: true,
      interventionDecision: "apply",
      runnerGripShuffledIntoStackCount: gripBefore,
      runnerCardsDrawnAfterGripShuffle: gripBefore,
      runnerGripAfter: gripBefore,
      sourceDefinitionId: IRT,
    });
    expect(state.runner.grip.length).toBe(gripBefore);
    expect(state.randomDrawRecords.length).toBeGreaterThan(randomBefore);
    expectValid(state);
  });

  it.each([
    { decision: "pay_credit", credits: 5, tags: 0, rigTrashed: false },
    { decision: "take_tag", credits: 0, tags: 5, rigTrashed: true },
  ])(
    "resolves IRT redraw taxes before Shock Treatment access: $decision",
    ({ decision, credits, tags, rigTrashed }) => {
      let state = toRunnerClassic08Game(`classic-irt-city-shock-${decision}`);
      emptyRunnerGripForTest(state);
      state.runner.credits = credits;
      state.runner.tags = 0;
      const hardwareId = installRunnerHardwareForTest(state, 602);
      const firstProgramId = installRunnerProgramForTest(state, 597);
      const secondProgramId = installRunnerProgramForTest(state, 591);
      drawRunnerCardsForTest(state, 5);
      addRezzedCorpRootForTest(state, IRT, "r1", "irt_city_team");
      addRezzedCorpRootForTest(state, 525, "r2", "irt_city_surveillance");
      addRezzedCorpRootForTest(state, SHOCK_TREATMENT, "r3", "irt_city_shock");
      expectValid(state);
      const initial = structuredClone(state);
      const replayStart = state.eventLog.length;

      state = apply(
        state,
        "runner",
        (action) =>
          action.type === "start_run" && action.payload?.serverId === "r3",
      );
      expect(state.pendingChoice?.source).toContain(
        "classic.indiscriminate_response_team:",
      );
      state = applyChoice(state, "corp", "shuffle_grip");

      for (let index = 0; index < 5; index += 1) {
        expect(state.pendingChoice?.source).toContain("runner_draw.draw_tax:");
        state = applyChoice(state, "runner", decision);
      }
      expect(state.runnerDrawSequence).toBeUndefined();
      expect(state.runner.grip).toHaveLength(5);
      expect(state.runner.credits).toBe(0);
      expect(state.runner.tags).toBe(tags);
      expect(state.runner.rig.hardware).toContain(hardwareId);
      expect(state.runner.rig.programs).toEqual(
        expect.arrayContaining([firstProgramId, secondProgramId]),
      );

      state = passRootRezWindowBeforeAccessIfOpen(state);
      state = apply(state, "runner", (action) => action.type === "access_card");
      for (const cardId of [hardwareId, firstProgramId, secondProgramId])
        expect(state.runner.heap.includes(cardId)).toBe(rigTrashed);
      if (!rigTrashed) {
        expect(state.runner.rig.hardware).toContain(hardwareId);
        expect(state.runner.rig.programs).toEqual(
          expect.arrayContaining([firstProgramId, secondProgramId]),
        );
      }
      expectValid(state);
      const replay = replayEvents(initial, state.eventLog.slice(replayStart));
      expect(replay.ok).toBe(true);
      expect(hashState(replay.state)).toBe(hashState(state));
    },
  );

  it("publishes an explicit decline of the optional grip shuffle", () => {
    let state = toRunnerClassic08Game("classic-08-irt-declined");
    addRezzedCorpRootForTest(state, IRT, "r1", "irt_declined");
    const gripBefore = [...state.runner.grip];
    const randomBefore = state.randomDrawRecords.length;
    state = apply(
      state,
      "runner",
      (action) =>
        action.type === "start_run" && action.payload?.serverId === "rd",
    );
    state = applyChoice(state, "corp", "decline");
    expect(
      latestPayload(
        state,
        (payload) => payload.classicIndiscriminateResponseTeam === true,
      ),
    ).toMatchObject({
      interventionDecision: "decline",
      sourceDefinitionId: IRT,
    });
    expect(state.runner.grip).toEqual(gripBefore);
    expect(state.randomDrawRecords.length).toBe(randomBefore);
    expectValid(state);
  });
});
