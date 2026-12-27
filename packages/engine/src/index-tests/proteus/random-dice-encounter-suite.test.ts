import { describe, expect, it } from "vitest";
import { publicInstallationOf } from "../../game/state/public-installation";
import {
  applyAction,
  createGameAfterSetup,
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
} from "../../index";
import {
  ONR_V1_1_2K_CORP_DECK,
  ONR_V1_1_2K_RUNNER_DECK,
  apply,
  mustAction,
  toRunnerTurn,
} from "../../test-fixtures/mechanic-smoke-fixtures";
import {
  CURRENT_RULES_BASELINE,
  type CardDefinitionId,
  type CardInstanceId,
  type GameState,
  type ServerId,
  type Side,
} from "@netgrid/shared";

const ROADBLOCK = 93;
const EXECUTIVE_BOOT_CAMP = 116;
const LISA_BLIGHT = 121;
const FORWARDS_LEGACY = 145;
const SIMPLE_TAG_ICE = 603;
const WALL = 491;
const SCORCHED_EARTH = 514;

function baseState(seed: string): GameState {
  const state = toRunnerTurn(
    createGameAfterSetup({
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
    }),
  );
  state.runner.credits = 20;
  state.runner.clicks = 4;
  state.corp.credits = 20;
  state.corp.clicks = 4;
  return state;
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
      label: "Remote",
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

function addCorpIce(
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
      label: "Remote",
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

function addRunnerProgram(
  state: GameState,
  definitionId: number,
  id: string,
): CardInstanceId {
  const cardId = id as CardInstanceId;
  removeEverywhere(state, cardId);
  state.runner.rig.programs.push(cardId);
  state.cardInstances[cardId] = {
    instanceId: cardId,
    definitionId: definitionId as CardDefinitionId,
    owner: "runner",
    controller: "runner",
    zone: { side: "runner", zone: "rig" },
    faceup: true,
    rezzed: true,
    advancementCounters: 0,
    strengthModifier: 0,
  };
  return cardId;
}

function removeEverywhere(state: GameState, cardId: CardInstanceId): void {
  state.corp.hq = state.corp.hq.filter((id) => id !== cardId);
  state.corp.rd = state.corp.rd.filter((id) => id !== cardId);
  state.corp.archives = state.corp.archives.filter((id) => id !== cardId);
  state.runner.rig.programs = state.runner.rig.programs.filter(
    (id) => id !== cardId,
  );
  for (const server of state.corp.servers) {
    server.root = server.root.filter((id) => id !== cardId);
    server.ice = server.ice.filter((id) => id !== cardId);
  }
  delete state.cardInstances[cardId];
}

function applyLegal(state: GameState, side: Side, actionId: string): GameState {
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

function expectReplayStable(before: GameState, after: GameState): void {
  const replay = replayEvents(
    before,
    after.eventLog.slice(before.eventLog.length),
  );
  expect(replay.ok).toBe(true);
  expect(hashState(replay.state)).toBe(hashState(after));
}

function passCorpRunWindows(state: GameState): GameState {
  for (let pass = 0; pass < 4; pass++) {
    if (
      !getLegalActions(state, "corp").some(
        (action) => action.type === "decline_rez",
      )
    )
      return state;
    state = apply(state, "corp", (action) => action.type === "decline_rez");
  }
  throw new Error("Corp run windows did not close after four native passes");
}

function jackOut(state: GameState): GameState {
  state = passCorpRunWindows(state);
  return apply(state, "runner", (action) => action.type === "jack_out");
}

function payloadNumber(payload: unknown, key: string): number | undefined {
  const amounts = (payload as { amounts?: Record<string, unknown> } | undefined)
    ?.amounts;
  const value = amounts?.[key];
  return typeof value === "number" ? value : undefined;
}

function encounterIce(
  state: GameState,
  serverId: Exclude<ServerId, "new_remote">,
  iceId: CardInstanceId,
): GameState {
  state = apply(
    state,
    "runner",
    (action) =>
      action.type === "start_run" && action.payload?.serverId === serverId,
  );
  while (state.run?.encounteredIceId !== iceId && state.run) {
    if (
      state.eventLog.some(
        (event) => event.publicPayload.autoPassedEncounteredIce === true,
      )
    )
      break;
    if (
      !getLegalActions(state, "runner").some(
        (action) => action.type === "continue_run",
      )
    )
      break;
    state = apply(state, "runner", (action) => action.type === "continue_run");
  }
  return state;
}

describe("Proteus PRO016 random dice encounter suite", () => {
  it("rolls Forward's Legacy strength at run start and replays stably", () => {
    let state = baseState("pro016-forwards-legacy");
    const legacy = addRunnerProgram(state, FORWARDS_LEGACY, "legacy_1");
    const before = state;
    state = apply(
      state,
      "runner",
      (action) =>
        action.type === "start_run" && action.payload?.serverId === "hq",
    );
    const runStrength = state.run?.runStartRandomStrengthByBreaker?.[legacy];
    expect(runStrength).toBeGreaterThanOrEqual(1);
    expect(runStrength).toBeLessThanOrEqual(6);
    const draws = state.randomDrawRecords.slice(before.randomDrawRecords.length);
    // An unprotected HQ also preselects its access card on entry, independently.
    expect(draws).toHaveLength(2);
    expect(state.randomCounter).toBe(before.randomCounter + draws.length);
    const [draw, accessDraw] = draws;
    expect(accessDraw!.purpose).toEqual([10, state.run!.runId, 0]);
    expect(accessDraw!.counter).toBe(before.randomCounter + 1);
    expect(draw!.counter).toBe(before.randomCounter);
    expect(draw!.purpose).toEqual([29, FORWARDS_LEGACY]);
    expect(runStrength).toBe(Math.floor(draw!.value * 6) + 1);
    expect(state.eventLog.at(-1)?.publicPayload).toMatchObject({
      actionType: "start_run",
      resolvedEffects: [{
        kind: "icebreaker_strength_change",
        reason: "run_start_random_strength_bonus",
        visibility: "public",
        sourceDefinitionId: FORWARDS_LEGACY,
        runId: state.run!.runId,
        serverId: "hq",
        dieRoll: runStrength,
        amount: runStrength,
        randomPurpose: 29,
        randomCounterAfter: draw!.counter + 1,
      }],
    });
    expectReplayStable(before, state);
  });

  it("adds Roadblock encounter strength on a 1-5 roll", () => {
    let state = baseState("pro016-roadblock-strength");
    const roadblock = addCorpIce(
      state,
      ROADBLOCK,
      "roadblock_strength",
      "r1",
      true,
    );
    expect(
      getPlayerView(state, "runner")
        .servers.find((server) => server.id === "r1")
        ?.ice.find((ice) => ice.instanceId === publicInstallationOf(state, roadblock) && ice.definitionId === ROADBLOCK)?.effectiveRunQuote,
    ).toMatchObject({
      conditionalEncounterEffects: [
        {
          kind: "random_strength_or_derez_auto_pass",
          dieFaces: 6,
          autoPassResult: 6,
          maxStrengthBonus: 5,
        },
      ],
    });
    const before = structuredClone(state);
    state = encounterIce(state, "r1", roadblock);
    const payload = state.eventLog.at(-1)?.publicPayload;
    const dieRoll = payloadNumber(payload, "dieRoll");
    expect(dieRoll).toBeGreaterThanOrEqual(1);
    expect(dieRoll).toBeLessThanOrEqual(5);
    expect(state.randomCounter).toBe(before.randomCounter + 1);
    expect(dieRoll).toBe(Math.floor(state.randomDrawRecords.at(-1)!.value * 6) + 1);
    expect(
      state.run?.encounterTemporaryIceStrengthModifiers?.[0],
    ).toMatchObject({
      sourceIceId: roadblock,
      sourceDefinitionId: ROADBLOCK,
      amount: dieRoll,
    });
    expectReplayStable(before, state);
  });

  it("derezzes Roadblock and automatically passes on a 6", () => {
    let state: GameState | undefined;
    let before: GameState | undefined;
    let roadblock: CardInstanceId | undefined;
    for (let index = 0; index < 40; index += 1) {
      const candidate = baseState(`pro016-roadblock-six-${index}`);
      const candidateRoadblock = addCorpIce(
        candidate,
        ROADBLOCK,
        `roadblock_six_${index}`,
        "r1",
        true,
      );
      const candidateBefore = structuredClone(candidate);
      const next = encounterIce(candidate, "r1", candidateRoadblock);
      const roadblockPayload = next.eventLog
        .slice()
        .reverse()
        .find(
          (event) =>
            event.publicPayload.sourceDefinitionId === ROADBLOCK &&
            payloadNumber(event.publicPayload, "dieRoll") !== undefined,
        )?.publicPayload;
      if (payloadNumber(roadblockPayload, "dieRoll") === 6) {
        state = next;
        before = candidateBefore;
        roadblock = candidateRoadblock;
        break;
      }
    }
    expect(state).toBeDefined();
    expect(roadblock).toBeDefined();
    const dice = state!.randomDrawRecords
      .slice(before!.randomDrawRecords.length)
      .filter((draw) => draw.purpose[0] === 15 && draw.purpose[1] === ROADBLOCK);
    expect(dice).toHaveLength(1);
    expect(Math.floor(dice[0]!.value * 6) + 1).toBe(6);
    expect(state!.cardInstances[roadblock!]!.rezzed).toBe(false);
    if (state!.run) {
      expect(state!.run?.phase).toBe("movement");
      expect(state!.timingPoint).toBe("run.jack_out_window");
    } else {
      expect(state!.phase).toBe("runner_action_phase");
      expect(state!.timingPoint).toBe("runner_action.main");
    }
    expect(getLegalActions(state!, "runner").length).toBeGreaterThan(0);
    expectReplayStable(before!, state!);
  });

  it("uses Executive Boot Camp only during runs with side-safe random HQ discard", () => {
    let state = baseState("pro016-boot-camp");
    const bootCamp = addCorpRoot(
      state,
      EXECUTIVE_BOOT_CAMP,
      "boot_camp_1",
      "r1",
      true,
    );
    addCorpHq(state, SCORCHED_EARTH, "boot_hq_1");
    expect(
      getLegalActions(state, "corp").some(
        (action) =>
          action.type === "activated_card_ability" &&
          action.source === bootCamp,
      ),
    ).toBe(false);
    state = apply(
      state,
      "runner",
      (action) =>
        action.type === "start_run" && action.payload?.serverId === "r1",
    );
    state.timingPoint = "run.jack_out_window";
    const action = mustAction(
      state,
      "corp",
      (candidate) =>
        candidate.type === "activated_card_ability" &&
        candidate.source === bootCamp,
    );
    const before = state;
    state = applyLegal(state, "corp", action.actionId);
    expect(state.randomCounter).toBe(before.randomCounter + 1);
    const draw = state.randomDrawRecords.at(-1)!;
    expect(draw.counter).toBe(before.randomCounter);
    const discardedId = before.corp.hq[Math.floor(draw.value * before.corp.hq.length)]!;
    expect(state.corp.hq).toEqual(before.corp.hq.filter((id) => id !== discardedId));
    expect(state.corp.archives).toEqual([...before.corp.archives, discardedId]);
    expect(state.cardInstances[discardedId]!.zone).toEqual({
      side: "corp",
      zone: "archives",
    });
    expect(JSON.stringify(state.eventLog.at(-1)?.publicPayload)).not.toContain(discardedId);
    expect(JSON.stringify(getPlayerView(state, "runner"))).not.toContain(discardedId);
    expect(state.run?.corpRunTemporaryCredits?.remaining).toBe(2);
    expect(JSON.stringify(state.eventLog.at(-1)?.publicPayload)).not.toContain(
      SCORCHED_EARTH,
    );
    expect(JSON.stringify(getPlayerView(state, "runner"))).not.toContain(
      SCORCHED_EARTH,
    );
    expectReplayStable(before, state);
  });

  it("spends Executive Boot Camp credits on Korp costs during the run and returns unused credits at run end", () => {
    let state = baseState("pro016-boot-camp-spend-cleanup");
    const bootCamp = addCorpRoot(
      state,
      EXECUTIVE_BOOT_CAMP,
      "boot_camp_2",
      "r1",
      true,
    );
    const lisa = addCorpRoot(state, LISA_BLIGHT, "boot_lisa", "r1", true);
    const wall = addCorpIce(state, WALL, "boot_wall", "r1", true);
    addCorpHq(state, SCORCHED_EARTH, "boot_spend_hq_1");
    addCorpHq(state, SCORCHED_EARTH, "boot_spend_hq_2");
    state = encounterIce(state, "r1", wall);
    state.timingPoint = "run.jack_out_window";
    const bootAction = mustAction(
      state,
      "corp",
      (candidate) =>
        candidate.type === "activated_card_ability" &&
        candidate.source === bootCamp,
    );
    state = applyLegal(state, "corp", bootAction.actionId);
    expect(state.corp.credits).toBe(22);
    expect(state.run?.corpRunTemporaryCredits?.remaining).toBe(2);
    const lisaAction = mustAction(
      state,
      "corp",
      (candidate) =>
        candidate.type === "activated_card_ability" &&
        candidate.source === lisa &&
        candidate.payload?.targetCardId === wall,
    );
    state = applyLegal(state, "corp", lisaAction.actionId);
    expect(state.corp.credits).toBe(21);
    expect(state.run?.corpRunTemporaryCredits?.remaining).toBe(1);
    const beforeCleanup = state;
    state = jackOut(state);
    expect(state.run).toBeUndefined();
    expect(state.corp.credits).toBe(20);
    expectReplayStable(beforeCleanup, state);
  });

  it.each([1, 3])(
    "spends the run-credit pool once on native ICE rez after %i grants",
    (grants) => {
      let state = baseState(`pro016-boot-rez-${grants}`);
      const boot = addCorpRoot(
        state,
        EXECUTIVE_BOOT_CAMP,
        "boot_rez",
        "r1",
        true,
      );
      const wall = addCorpIce(state, WALL, "boot_rez_wall", "r1", false);
      addCorpHq(state, SCORCHED_EARTH, "boot_rez_hq");
      state = apply(
        state,
        "runner",
        (action) =>
          action.type === "start_run" &&
          action.payload?.serverId === "r1",
      );
      const before = state;
      for (let i = 0; i < grants; i++)
        state = apply(
          state,
          "corp",
          (action) =>
            action.type === "activated_card_ability" && action.source === boot,
        );
      const rez = mustAction(
        state,
        "corp",
        (action) => action.type === "rez_ice" && action.source === wall,
      );
      const cost = rez.costs.reduce((sum, c) => sum + (c.credits ?? 0), 0);
      expect(cost).toBe(3);
      state = applyLegal(state, "corp", rez.actionId);
      expect(state.corp.credits).toBe(20 + grants * 2 - cost);
      expect(state.run?.corpRunTemporaryCredits?.remaining).toBe(
        Math.max(0, grants * 2 - cost),
      );
      expectReplayStable(before, state);
      state.timingPoint = "run.jack_out_window";
      const beforeCleanup = state;
      state = jackOut(state);
      expect(state.corp.credits).toBe(20 - Math.max(0, cost - grants * 2));
      expect(state.run).toBeUndefined();
      expectReplayStable(beforeCleanup, state);
    },
  );

  it("removes unspent Executive Boot Camp credits at run end without leaving a post-run pool", () => {
    let state = baseState("pro016-boot-camp-unspent-cleanup");
    const bootCamp = addCorpRoot(
      state,
      EXECUTIVE_BOOT_CAMP,
      "boot_camp_3",
      "r1",
      true,
    );
    addCorpHq(state, SCORCHED_EARTH, "boot_unspent_hq_1");
    state = apply(
      state,
      "runner",
      (action) =>
        action.type === "start_run" && action.payload?.serverId === "r1",
    );
    state.timingPoint = "run.jack_out_window";
    state = applyLegal(
      state,
      "corp",
      mustAction(
        state,
        "corp",
        (candidate) =>
          candidate.type === "activated_card_ability" &&
          candidate.source === bootCamp,
      ).actionId,
    );
    expect(state.corp.credits).toBe(22);
    state = jackOut(state);
    expect(state.run).toBeUndefined();
    expect(state.corp.credits).toBe(20);
    expect(
      getLegalActions(state, "corp").some(
        (action) =>
          action.type === "activated_card_ability" &&
          action.source === bootCamp,
      ),
    ).toBe(false);
  });

  it("copies a same-fort subroutine directly after the original with Lisa Blight and rejects empty-HQ costs", () => {
    let state = baseState("pro016-lisa");
    const lisa = addCorpRoot(state, LISA_BLIGHT, "lisa_1", "r1", true);
    const wall = addCorpIce(state, WALL, "lisa_wall", "r1", true);
    addCorpHq(state, SCORCHED_EARTH, "lisa_hq_1");
    state = encounterIce(state, "r1", wall);
    state.timingPoint = "run.jack_out_window";
    const action = mustAction(
      state,
      "corp",
      (candidate) =>
        candidate.type === "activated_card_ability" &&
        candidate.source === lisa &&
        candidate.payload?.targetCardId === wall &&
        candidate.payload?.subroutineIndex === 0,
    );
    const before = state;
    state = applyLegal(state, "corp", action.actionId);
    expect(state.corp.credits).toBe(before.corp.credits - 1);
    expect(state.corp.hq).toHaveLength(before.corp.hq.length - 1);
    expect(state.run?.encounterAdditionalSubroutines?.[0]).toMatchObject({
      targetIceId: wall,
      sourceDefinitionId: LISA_BLIGHT,
      subroutineKind: "end_the_run",
    });
    expectReplayStable(before, state);
    state.timingPoint = "run.encounter_ice";
    state.run!.phase = "encounter_ice";
    const subroutines =
      getPlayerView(state, "runner")
        .servers.find((server) => server.id === "r1")
        ?.ice.find((ice) => ice.instanceId === publicInstallationOf(state, wall) && ice.definitionId === WALL)?.effectiveRunQuote
        ?.subroutines ?? [];
    const originalIndex = subroutines.findIndex(
      (subroutine) => subroutine.id === action.payload?.subroutineId,
    );
    expect(originalIndex).toBeGreaterThanOrEqual(0);
    expect(subroutines[originalIndex + 1]?.id).toBe((originalIndex + 1).toString(36));
    expect(subroutines[originalIndex + 1]?.dynamicSourceKind).toBe("additional_subroutine");

    let emptyHq = baseState("pro016-lisa-empty");
    addCorpRoot(emptyHq, LISA_BLIGHT, "lisa_empty", "r1", true);
    const emptyWall = addCorpIce(
      emptyHq,
      WALL,
      "lisa_empty_wall",
      "r1",
      true,
    );
    for (const cardId of emptyHq.corp.hq) delete emptyHq.cardInstances[cardId];
    emptyHq.corp.hq = [];
    emptyHq = encounterIce(emptyHq, "r1", emptyWall);
    emptyHq.timingPoint = "run.jack_out_window";
    expect(
      getLegalActions(emptyHq, "corp").some(
        (candidate) => candidate.type === "activated_card_ability",
      ),
    ).toBe(false);
  });

  it("copies a current non-ETR subroutine into both the quote and encounter resolution", () => {
    let state = baseState("pro016-lisa-current-subroutine");
    const lisa = addCorpRoot(
      state,
      LISA_BLIGHT,
      "lisa_current",
      "r1",
      true,
    );
    const tagIce = addCorpIce(
      state,
      SIMPLE_TAG_ICE,
      "lisa_tag_ice",
      "r1",
      true,
    );
    addCorpHq(state, SCORCHED_EARTH, "lisa_current_hq_1");
    state = encounterIce(state, "r1", tagIce);
    state.timingPoint = "run.jack_out_window";
    const action = mustAction(
      state,
      "corp",
      (candidate) =>
        candidate.type === "activated_card_ability" &&
        candidate.source === lisa &&
        candidate.payload?.targetCardId === tagIce &&
        candidate.payload?.subroutineIndex === 0,
    );
    expect(action.payload?.subroutineId).toBe("0");
    state = applyLegal(state, "corp", action.actionId);
    expect(state.activeSide).toBe("corp");
    state = passCorpRunWindows(state);
    expect(state.activeSide).toBe("runner");
    // This isolated encounter fixture must bind the same installed ICE as
    // both the run position and the current encounter, just like entry does.
    state.run!.phase = "encounter_ice";
    state.run!.encounteredIceId = tagIce;
    state.timingPoint = "run.encounter_ice";

    const effectiveSubroutines =
      getPlayerView(state, "runner")
        .servers.find((server) => server.id === "r1")
        ?.ice.find((ice) => ice.instanceId === publicInstallationOf(state, tagIce) && ice.definitionId === SIMPLE_TAG_ICE)?.effectiveRunQuote
        ?.subroutines ?? [];
    expect(
      effectiveSubroutines.slice(0, 3).map((subroutine) => subroutine.type),
    ).toEqual(["give_runner_tag", "give_runner_tag", "end_the_run"]);
    const continueAction = mustAction(
      state,
      "runner",
      (candidate) => candidate.type === "continue_run",
    );
    expect(
      String(continueAction.encounterSubroutineIds).split(","),
    ).toEqual(effectiveSubroutines.map((subroutine) => subroutine.id));
    const beforeResolution = structuredClone(state);
    state = applyLegal(state, "runner", continueAction.actionId);
    expect(state.runner.tags).toBe(beforeResolution.runner.tags + 2);
    expect(state.run).toBeUndefined();
    expectReplayStable(beforeResolution, state);
  });

  it("keeps copy targets bound when earlier copies shift their final slots", () => {
    let state = baseState("lisa-slot-provenance");
    const firstLisa = addCorpRoot(state, LISA_BLIGHT, "lisa_slot_first", "r1", true);
    const secondLisa = addCorpRoot(state, LISA_BLIGHT, "lisa_slot_second", "r1", true);
    const iceId = addCorpIce(state, SIMPLE_TAG_ICE, "lisa_slot_ice", "r1", true);
    addCorpHq(state, SCORCHED_EARTH, "lisa_slot_hq_first");
    addCorpHq(state, SCORCHED_EARTH, "lisa_slot_hq_second");
    state = encounterIce(state, "r1", iceId);
    state.timingPoint = "run.jack_out_window";
    const oldSecondTarget = mustAction(state, "corp", (action) =>
      action.source === secondLisa && action.payload?.targetCardId === iceId &&
      action.payload?.subroutineIndex === 1,
    );
    expect(oldSecondTarget.payload?.subroutineId).toBe("1");
    const firstTarget = mustAction(state, "corp", (action) =>
      action.source === firstLisa && action.payload?.targetCardId === iceId &&
      action.payload?.subroutineIndex === 0,
    );
    const before = structuredClone(state);
    state = applyLegal(state, "corp", firstTarget.actionId);
    const shiftedTarget = mustAction(state, "corp", (action) =>
      action.source === secondLisa && action.payload?.targetCardId === iceId &&
      action.payload?.subroutineIndex === 2,
    );
    expect(shiftedTarget.payload?.subroutineId).toBe("2");
    const beforeStale = structuredClone(state);
    const stale = applyAction(state, {
      matchId: state.matchId,
      side: "corp",
      actionId: oldSecondTarget.actionId,
      clientKnownStateVersion: before.stateVersion,
    });
    expect(stale.ok).toBe(false);
    expect(state).toEqual(beforeStale);
    expect(stale.state).toEqual(beforeStale);
    state = applyLegal(state, "corp", shiftedTarget.actionId);
    expect(state.run!.encounterAdditionalSubroutines!.map(
      (record) => record.originalSubroutineProvenance,
    )).toEqual([["p", SIMPLE_TAG_ICE, 0], ["p", SIMPLE_TAG_ICE, 1]]);
    expectReplayStable(before, state);
    state = passCorpRunWindows(state);
    state.run!.phase = "encounter_ice";
    state.run!.encounteredIceId = iceId;
    state.timingPoint = "run.encounter_ice";
    const quote = () => getPlayerView(state, "runner").servers
      .find((server) => server.id === "r1")!.ice
      .find((card) => card.instanceId === publicInstallationOf(state, iceId) && card.definitionId === SIMPLE_TAG_ICE)!.effectiveRunQuote!.subroutines;
    expect(quote().map((routine) => routine.id)).toEqual(["0", "1", "2", "3"]);
    expect(quote().map((routine) => routine.type)).toEqual([
      "give_runner_tag", "give_runner_tag", "end_the_run", "end_the_run",
    ]);
    const beforeQuote = hashState(state);
    const firstQuote = quote();
    expect(quote()).toEqual(firstQuote);
    expect(hashState(state)).toBe(beforeQuote);
    expect(JSON.stringify(quote())).not.toContain("provenance");
    // The first tag has already resolved in this authored encounter continuation.
    state.run!.resolvedSubroutineIndexes = [0];
    const continuation = mustAction(state, "runner", (action) => action.type === "continue_run");
    expect(continuation.encounterRemainingSubroutineIds).toEqual(["1","2","3"]);
    const tagsBefore = state.runner.tags;
    state = applyLegal(state, "runner", continuation.actionId);
    expect(state.runner.tags).toBe(tagsBefore + 1);
    expect(state.run).toBeUndefined();
  });

  it("keeps Lisa Blight subroutine copies run-scoped and rejects stale duplicate targets", () => {
    let state = baseState("pro016-lisa-duplicate");
    const lisa = addCorpRoot(
      state,
      LISA_BLIGHT,
      "lisa_duplicate",
      "r1",
      true,
    );
    const wall = addCorpIce(
      state,
      WALL,
      "lisa_duplicate_wall",
      "r1",
      true,
    );
    addCorpHq(state, SCORCHED_EARTH, "lisa_duplicate_hq_1");
    addCorpHq(state, SCORCHED_EARTH, "lisa_duplicate_hq_2");
    state = encounterIce(state, "r1", wall);
    state.timingPoint = "run.jack_out_window";
    const firstAction = mustAction(
      state,
      "corp",
      (candidate) =>
        candidate.type === "activated_card_ability" &&
        candidate.source === lisa &&
        candidate.payload?.targetCardId === wall &&
        candidate.payload?.subroutineIndex === 0,
    );
    const staleState = structuredClone(state) as GameState;
    staleState.run!.encounterAdditionalSubroutines = [
      ...(staleState.run!.encounterAdditionalSubroutines ?? []),
      {
        sourceCardInstanceId: lisa,
        sourceDefinitionId: LISA_BLIGHT,
        sourceTitle: "Lisa Blight",
        targetIceId: wall,
        originalSubroutineProvenance: ["p", WALL, 0],
        subroutineKind: "end_the_run",
        copiedSubroutine: {
          id: String(firstAction.payload?.subroutineId ?? ""),
          provenance: ["p", WALL, 0],
          type: "end_the_run",
        },
      },
    ];
    const beforeStale = structuredClone(staleState);
    const staleResult = applyAction(staleState, {
      matchId: staleState.matchId,
      side: "corp",
      actionId: firstAction.actionId,
      clientKnownStateVersion: staleState.stateVersion,
      idempotencyKey: "corp-stale-lisa-duplicate",
    });
    expect(staleResult.ok).toBe(false);
    expect(staleState).toEqual(beforeStale);
    expect(staleResult.state).toEqual(beforeStale);

    state = applyLegal(state, "corp", firstAction.actionId);
    expect(
      getLegalActions(state, "corp").some(
        (candidate) =>
          candidate.type === "activated_card_ability" &&
          candidate.source === lisa &&
          candidate.payload?.targetCardId === wall &&
          candidate.payload?.subroutineIndex === 0,
      ),
    ).toBe(false);
    state = jackOut(state);
    expect(state.run).toBeUndefined();
    state = apply(
      state,
      "runner",
      (action) =>
        action.type === "start_run" && action.payload?.serverId === "r1",
    );
    expect(state.run?.encounterAdditionalSubroutines).toBeUndefined();
  });

  it("keeps Lisa Blight illegal for other forts", () => {
    let state = baseState("pro016-lisa-wrong-fort");
    const lisa = addCorpRoot(
      state,
      LISA_BLIGHT,
      "lisa_wrong_fort",
      "r2",
      true,
    );
    const wall = addCorpIce(state, WALL, "lisa_wrong_wall", "r1", true);
    addCorpHq(state, SCORCHED_EARTH, "lisa_wrong_hq_1");
    state = encounterIce(state, "r1", wall);
    state.timingPoint = "run.jack_out_window";
    expect(
      getLegalActions(state, "corp").some(
        (candidate) =>
          candidate.type === "activated_card_ability" &&
          candidate.source === lisa,
      ),
    ).toBe(false);
  });
});
