import { describe, expect, it } from "vitest";
import {
  applyAction,
  createGameAfterSetup,
  getLegalActions,
  getPlayerView,
  hashState,
  quoteCorpTurnCompletion,
  replayEvents,
} from "../../index";
import {
  ONR_V1_1_2K_CORP_DECK,
  ONR_V1_1_2K_RUNNER_DECK,
  apply,
  applyChoice,
  applyChoices,
  mustAction,
  toRunnerTurn,
  toCorpTurnFromRunnerMain,
} from "../../test-fixtures/mechanic-smoke-fixtures";
import {
  CURRENT_RULES_BASELINE,
  type CardDefinitionId,
  type CardInstanceId,
  type GameState,
  type ServerId,
  type Side,
} from "@netgrid/shared";
import { CARD_IMPLEMENTATIONS } from "../../card-implementations/registry";

const CYBERTECH = 113;
const DEPARTMENT = 114;
const GOVERNMENT_CONTRACT = 117;
const LDL = 119;
const PANIC_BUTTON = 125;
const STRATEGIC_PLANNING_GROUP = 29;
const RAYMOND = 129;
const SIREN = 132;
const SYD = 134;
const ROVING_SUBMARINE = 580;
const WALL = 491;
const MOUSE = 254;
const SCORCHED_EARTH = 514;

const PRO014_IDS = [
  CYBERTECH,
  DEPARTMENT,
  GOVERNMENT_CONTRACT,
  LDL,
  PANIC_BUTTON,
  RAYMOND,
  SIREN,
  SYD,
] as const;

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

function addRunnerGrip(state: GameState, id: string): void {
  const cardId = id as CardInstanceId;
  removeEverywhere(state, cardId);
  state.runner.grip.push(cardId);
  state.cardInstances[cardId] = {
    instanceId: cardId,
    definitionId: 213 as CardDefinitionId,
    owner: "runner",
    controller: "runner",
    zone: { side: "runner", zone: "grip" },
    faceup: true,
    rezzed: true,
    advancementCounters: 0,
    strengthModifier: 0,
  };
}

function removeEverywhere(state: GameState, cardId: CardInstanceId): void {
  state.corp.hq = state.corp.hq.filter((id) => id !== cardId);
  state.corp.rd = state.corp.rd.filter((id) => id !== cardId);
  state.corp.archives = state.corp.archives.filter((id) => id !== cardId);
  state.runner.grip = state.runner.grip.filter((id) => id !== cardId);
  state.runner.heap = state.runner.heap.filter((id) => id !== cardId);
  for (const server of state.corp.servers) {
    server.root = server.root.filter((id) => id !== cardId);
    server.ice = server.ice.filter((id) => id !== cardId);
  }
  delete state.cardInstances[cardId];
}

function goCorpMain(state: GameState): GameState {
  let next = apply(state, "runner", (action) => action.type === "end_turn");
  if (next.timingPoint === "corp_draw.mandatory_draw")
    next = apply(next, "corp", (action) => action.type === "mandatory_draw");
  return next;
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

function openCorpTraceBidWindow(
  state: GameState,
  sourceCardId: CardInstanceId,
): void {
  state.trace = {
    traceId: 1,
    sourceCardInstanceId: sourceCardId,
    sourceDefinitionId: state.cardInstances[sourceCardId]!.definitionId,
    traceLimit: 5,
    corpBidMax: 5,
    status: "corp_bid",
    successEffect: { type: "none" },
    returnPhase: "corp_action_phase",
    returnTimingPoint: "corp_action.main",
    returnActiveSide: "corp",
  };
  state.pendingChoice = {
    choiceId: "1.corp.bid",
    side: "corp",
    source: "trace:1",
    prompt: "Corp Trace-Bid",
    kind: "bid_amount",
    options: Array.from({ length: 6 }, (_, amount) => ({
      id: `bid_${amount}`,
      label: `${amount} Credits`,
      publicLabel: `${amount} Credits`,
      value: amount,
    })),
    minSelections: 1,
    maxSelections: 1,
    stateVersion: state.stateVersion,
    visibility: "public",
  };
}

describe("Proteus PRO014 Corp asset/upgrade utility suite", () => {
  it("registers each of the eight PRO014 CardImplementation definitions exactly once", () => {
    expect(PRO014_IDS).toHaveLength(8);
    expect(new Set(PRO014_IDS).size).toBe(8);
    for (const cardDefinitionId of PRO014_IDS) {
      expect(
        CARD_IMPLEMENTATIONS.filter(
          (implementation) =>
            implementation.cardDefinitionId === cardDefinitionId,
        ),
        String(cardDefinitionId),
      ).toHaveLength(1);
    }
  });

  it("opens a corp Siren start-of-run window, supports pass and redirect, and rejects stale runner bypass", () => {
    const before = baseState("pro014-siren");
    const sirenId = addCorpRoot(before, SIREN, "siren_1", "r1", true);

    const runHq = mustAction(
      before,
      "runner",
      (action) =>
        action.type === "start_run" && action.payload?.serverId === "hq",
    );
    expect(
      getLegalActions(before, "runner").some(
        (action) => action.payload?.sirenRedirectSourceCardId === sirenId,
      ),
    ).toBe(false);

    let state = applyLegal(before, "runner", runHq.actionId);
    expect(state.pendingChoice?.source).toContain("corp.start_of_run_redirect");
    expect(getPlayerView(state, "corp").pendingChoice?.options).toContainEqual(
      expect.objectContaining({
        value: sirenId,
        metadata: expect.objectContaining({ creditCost: 1 }),
      }),
    );
    expect(state.run?.runStartInterventions).toEqual([
      {
        kind: "start_run_redirect_to_source_fort",
        originalServerId: "hq",
        sourceCardInstanceId: sirenId,
        sourceDefinitionId: SIREN,
        targetServerId: "r1",
        costCredits: 1,
      },
    ]);
    expect(getLegalActions(state, "runner")).toHaveLength(0);

    const stale = applyAction(state, {
      matchId: state.matchId,
      side: "runner",
      actionId: runHq.actionId,
      clientKnownStateVersion: state.stateVersion,
      idempotencyKey: "stale-siren-bypass",
    });
    expect(stale.ok).toBe(false);

    state = applyChoice(state, "corp", "pass");
    expect(state.eventLog.at(-1)?.privatePayload?.corp?.legalAction).toHaveProperty(
      "payload.redirectSourceDefinitionIds", String(SIREN),
    );
    expect(state.eventLog.at(-1)?.publicPayload).toMatchObject({
      startOfRunRedirectDecision: "pass", redirectSourceDefinitionIds: String(SIREN),
    });
    expect(state.run?.attackedServerId).toBe("hq");
    expect(state.run?.runStartInterventions).toBeUndefined();
    expect(
      getLegalActions(state, "runner").some(
        (action) => action.type === "access_card",
      ),
    ).toBe(true);

    const redirectedBefore = baseState("pro014-siren-redirect");
    addCorpRoot(redirectedBefore, SIREN, "siren_2", "r1", true);
    let redirected = apply(
      redirectedBefore,
      "runner",
      (action) =>
        action.type === "start_run" && action.payload?.serverId === "hq",
    );
    redirected = applyChoice(redirected, "corp", "redirect_siren_2");
    expect(redirected.run?.attackedServerId).toBe("r1");
    expect(redirected.run?.position).toEqual({
      kind: "server",
      serverId: "r1",
    });
    redirected = apply(
      redirected,
      "runner",
      (action) => action.type === "access_card",
    );
    expect(redirected.run?.accessedCardId).toBe("siren_2");
    expect(redirected.corp.credits).toBe(19);
    expectReplayStable(redirectedBefore, redirected);
  });

  it("approaches the destination fort’s outermost ICE after a Siren redirect", () => {
    const before = baseState("pro014-siren-protected-destination");
    const siren = addCorpRoot(before, SIREN, "siren_protected", "r1");
    addCorpIce(before, WALL, "inner_wall", "r1", false);
    const outer = addCorpIce(before, WALL, "outer_wall", "r1", false);
    let state = apply(
      before,
      "runner",
      (action) =>
        action.type === "start_run" && action.payload?.serverId === "hq",
    );
    state = applyChoice(state, "corp", `redirect_${siren}`);
    expect(state.run?.position).toEqual({
      kind: "ice",
      serverId: "r1",
      iceIndex: 1,
    });
    expect(state.run?.approachedIceId).toBe(outer);
    state = apply(
      state,
      "corp",
      (action) => action.type === "rez_ice" && action.source === outer,
    );
    expect(state.run?.encounteredIceId).toBe(outer);
    expectReplayStable(before, state);
  });

  it("does not offer Siren redirect to an otherwise illegal source fort", () => {
    const before = baseState("pro014-siren-roving-blocked");
    addCorpRoot(before, SIREN, "siren_roving", "r1", true);
    addCorpRoot(
      before,
      ROVING_SUBMARINE,
      "roving_blocks_r1",
      "r1",
      true,
    );

    const state = apply(
      before,
      "runner",
      (action) =>
        action.type === "start_run" && action.payload?.serverId === "hq",
    );

    expect(state.pendingChoice?.source ?? "").not.toContain(
      "corp.start_of_run_redirect",
    );
    expect(state.run?.runStartInterventions).toBeUndefined();
  });

  it("opens Department of Misinformation expose prevention and keeps pass/use explicit", () => {
    const before = baseState("pro014-department");
    const targetId = addCorpRoot(
      before,
      GOVERNMENT_CONTRACT,
      "target_asset",
      "r1",
      false,
    );
    addCorpRoot(before, DEPARTMENT, "department_1", "r1", false);
    addRunnerProgram(before, MOUSE, "mouse_1");

    let state = apply(
      before,
      "runner",
      (action) =>
        action.type === "activated_card_ability" &&
        action.payload?.cardId === "mouse_1",
    );
    expect(state.pendingChoice?.source).toContain(
      "p3_36.expose_installed_card",
    );
    const targetOptionId = state.pendingChoice?.options.find(
      (option) => option.value === targetId,
    )?.id;
    expect(targetOptionId).toBe("card_hr1.r0");
    state = applyChoice(state, "runner", targetOptionId ?? "");
    expect(state.pendingChoice?.source).toContain("corp.expose_prevention");
    expect(state.cardInstances[targetId]?.faceup).toBe(false);

    const passState = applyChoice(state, "corp", "pass");
    expect(passState.cardInstances[targetId]?.faceup).toBe(false);
    expect(passState.pendingChoice).toMatchObject({
      side: "runner",
      source: expect.stringContaining("p3_36.expose_installed_card_review:"),
      prompt: "Karte ansehen",
      kind: "select_option",
      options: [{ id: "done", label: "Ansehen beenden", value: "done" }],
    });
    expect(
      getPlayerView(passState, "runner")
        .servers.flatMap((server) => server.root)
        .some(
          (card) => card.known && card.definitionId === GOVERNMENT_CONTRACT,
        ),
    ).toBe(true);
    const passFinished = applyChoice(passState, "runner", "done");
    expect(passFinished.pendingChoice).toBeUndefined();

    const useBefore = baseState("pro014-department-use");
    const useTarget = addCorpRoot(
      useBefore,
      GOVERNMENT_CONTRACT,
      "target_asset_2",
      "r1",
      false,
    );
    addCorpRoot(useBefore, DEPARTMENT, "department_2", "r1", false);
    addRunnerProgram(useBefore, MOUSE, "mouse_2");
    state = apply(
      useBefore,
      "runner",
      (action) =>
        action.type === "activated_card_ability" &&
        action.payload?.cardId === "mouse_2",
    );
    const useTargetOptionId = state.pendingChoice?.options.find(
      (option) => option.value === useTarget,
    )?.id;
    expect(useTargetOptionId).toBe("card_hr1.r0");
    state = applyChoice(state, "runner", useTargetOptionId ?? "");
    state = applyChoice(state, "corp", "department_department_2");
    expect(state.cardInstances["department_2" as CardInstanceId]?.rezzed).toBe(
      true,
    );
    expect(state.corp.credits).toBe(20);
    expect(state.pendingChoice).toMatchObject({
      side: "corp",
      source: expect.stringContaining("corp.expose_prevention"),
    });
    state = applyChoice(state, "corp", "department_department_2");
    expect(state.cardInstances[useTarget]?.faceup).toBe(false);
    expect(state.cardInstances["department_2" as CardInstanceId]?.rezzed).toBe(
      true,
    );
    expect(state.corp.credits).toBe(19);
    expect(state.pendingChoice).toBeUndefined();
    expectReplayStable(useBefore, state);

    const rezThenPassBefore = baseState("pro014-department-rez-then-pass");
    const rezThenPassTarget = addCorpRoot(
      rezThenPassBefore,
      GOVERNMENT_CONTRACT,
      "target_asset_3",
      "r1",
      false,
    );
    addCorpRoot(
      rezThenPassBefore,
      DEPARTMENT,
      "department_3",
      "r1",
      false,
    );
    addRunnerProgram(rezThenPassBefore, MOUSE, "mouse_3");
    state = apply(
      rezThenPassBefore,
      "runner",
      (action) =>
        action.type === "activated_card_ability" &&
        action.payload?.cardId === "mouse_3",
    );
    const rezThenPassTargetOptionId = state.pendingChoice?.options.find(
      (option) => option.value === rezThenPassTarget,
    )?.id;
    state = applyChoice(state, "runner", rezThenPassTargetOptionId ?? "");
    state = applyChoice(state, "corp", "department_department_3");
    state = applyChoice(state, "corp", "pass");
    expect(state.cardInstances["department_3" as CardInstanceId]?.rezzed).toBe(
      true,
    );
    expect(state.pendingChoice?.side).toBe("runner");
    expect(
      getPlayerView(state, "runner")
        .servers.flatMap((server) => server.root)
        .some(
          (card) => card.known && card.definitionId === GOVERNMENT_CONTRACT,
        ),
    ).toBe(true);

    const rezzedBefore = baseState("pro014-department-already-rezzed");
    const rezzedTarget = addCorpRoot(
      rezzedBefore,
      GOVERNMENT_CONTRACT,
      "target_asset_4",
      "r1",
      false,
    );
    addCorpRoot(rezzedBefore, DEPARTMENT, "department_4", "r1", true);
    addRunnerProgram(rezzedBefore, MOUSE, "mouse_4");
    state = apply(
      rezzedBefore,
      "runner",
      (action) =>
        action.type === "activated_card_ability" &&
        action.payload?.cardId === "mouse_4",
    );
    const rezzedTargetOptionId = state.pendingChoice?.options.find(
      (option) => option.value === rezzedTarget,
    )?.id;
    state = applyChoice(state, "runner", rezzedTargetOptionId ?? "");
    state = applyChoice(state, "corp", "department_department_4");
    expect(state.corp.credits).toBe(19);
    expect(state.cardInstances[rezzedTarget]?.faceup).toBe(false);
    expect(state.pendingChoice).toBeUndefined();

    const unaffordableBefore = baseState("pro014-department-unaffordable");
    unaffordableBefore.corp.credits = 0;
    const unaffordableTarget = addCorpRoot(
      unaffordableBefore,
      GOVERNMENT_CONTRACT,
      "target_asset_5",
      "r1",
      false,
    );
    addCorpRoot(
      unaffordableBefore,
      DEPARTMENT,
      "department_5",
      "r1",
      true,
    );
    addRunnerProgram(unaffordableBefore, MOUSE, "mouse_5");
    state = apply(
      unaffordableBefore,
      "runner",
      (action) =>
        action.type === "activated_card_ability" &&
        action.payload?.cardId === "mouse_5",
    );
    const unaffordableTargetOptionId = state.pendingChoice?.options.find(
      (option) => option.value === unaffordableTarget,
    )?.id;
    state = applyChoice(state, "runner", unaffordableTargetOptionId ?? "");
    expect(state.pendingChoice).toMatchObject({
      side: "runner",
      source: expect.stringContaining("expose_installed_card_review"),
    });
    expect(
      getPlayerView(state, "runner")
        .servers.flatMap((server) => server.root)
        .some(
          (card) => card.known && card.definitionId === GOVERNMENT_CONTRACT,
        ),
    ).toBe(true);
  });

  it("offers Cybertech as a corp meat-damage boost without auto-consuming counters", () => {
    let state = toCorpTurnFromRunnerMain(baseState("pro014-cybertech"));
    const cybertechId = addCorpRoot(
      state,
      CYBERTECH,
      "cybertech_1",
      "r1",
      true,
    );
    state.cardInstances[cybertechId]!.advancementCounters = 1;
    addCorpHq(state, SCORCHED_EARTH, "scorched_1");
    addRunnerGrip(state, "grip_1");
    addRunnerGrip(state, "grip_2");
    addRunnerGrip(state, "grip_3");
    addRunnerGrip(state, "grip_4");
    state.runner.tags = 1;

    state = apply(state, "corp", (action) => action.type === "play_operation");
    expect(state.pendingChoice?.source).toContain(
      "v120.event_modification.increase",
    );
    expect(state.cardInstances[cybertechId]?.advancementCounters).toBe(1);

    const passState = applyChoice(state, "corp", "pass");
    expect(passState.eventLog.at(-1)?.publicPayload.damageAmount).toBe(4);

    state = toCorpTurnFromRunnerMain(baseState("pro014-cybertech-use"));
    const useCybertech = addCorpRoot(
      state,
      CYBERTECH,
      "cybertech_2",
      "r1",
      true,
    );
    state.cardInstances[useCybertech]!.advancementCounters = 1;
    addCorpHq(state, SCORCHED_EARTH, "scorched_2");
    for (let index = 0; index < 5; index += 1)
      addRunnerGrip(state, `grip_use_${index}`);
    state.runner.tags = 1;
    state = apply(state, "corp", (action) => action.type === "play_operation");
    state = applyChoice(
      state,
      "corp",
      "cybertech_meat_damage_boost_cybertech_2",
    );
    expect(state.cardInstances[useCybertech]?.advancementCounters).toBe(0);
    expect(state.eventLog.at(-1)?.publicPayload.damageAmount).toBe(5);
  });

  it.each([
    [0, false, 1, 0],
    [0, true, 1, 0],
    [1, false, 1, 1],
    [1, true, 1, 1],
    [1, true, 2, 0],
    [3, true, 2, 2],
  ] as const)(
    "settles only free credits at turn end with Government Contract (free %i, payout %s, due %i, paid %i)",
    (free, payout, due, paid) => {
      const initial = baseState("government-obligation");
      const source = addCorpRoot(
        initial,
        GOVERNMENT_CONTRACT,
        "government",
        "r1",
      );
      initial.cardInstances[source]!.advancementCounters = 1;
      const before = goCorpMain(initial);
      for (const id of before.corp.hq.slice()) removeEverywhere(before, id);
      before.corp.credits = free;
      before.corp.clicks = 0;
      before.activeObligationDebtCount = due;
      const state = payout
        ? apply(
            before,
            "corp",
            (a) => a.type === "activated_card_ability" && a.source === source,
          )
        : before;
      const total = free + (payout ? 3 : 0);
      expect(state.corp.credits).toBe(total);
      const end = mustAction(state, "corp", (a) => a.type === "end_turn");
      const hash = hashState(state);
      const preview = quoteCorpTurnCompletion(state, end);
      expect(hashState(state)).toBe(hash);
      expect(preview).toMatchObject({
        transition: paid ? "runner_turn_start" : "obligation_debt_unpaid",
        creditsPaid: paid,
      });
      const after = apply(state, "corp", (a) => a.actionId === end.actionId);
      expect(after.eventLog.at(-1)?.publicPayload).toMatchObject({
        obligationDebtPaymentDue: due,
        obligationDebtPaymentPaid: paid,
        corpCreditsBefore: total,
        corpCreditsAfter: total - paid,
      });
      if (paid) {
        expect(after.winner).toBeNull();
        expect(after.activeSide).toBe("runner");
        expect(after.corp.credits).toBe(free - paid);
        expect(after.corpTemporaryInstallRezCredits).toBeUndefined();
      } else {
        expect(after.winner).toBe("runner");
        expect(after.gameEndReason).toBe("obligation_debt_unpaid");
        expect(after.corp.credits).toBe(total);
        expect(
          after.eventLog.at(-1)?.publicPayload.obligationDebtPaymentFailed,
        ).toBe(true);
      }
      expectReplayStable(before, after);
    },
  );

  it("restricts Government Contract temporary credits to install and rez costs", () => {
    let state = baseState("pro014-government");
    const governmentId = addCorpRoot(
      state,
      GOVERNMENT_CONTRACT,
      "government_1",
      "r1",
      true,
    );
    state.cardInstances[governmentId]!.advancementCounters = 1;
    state = goCorpMain(state);
    state.corp.credits = 0;

    state = apply(
      state,
      "corp",
      (action) =>
        action.type === "activated_card_ability" &&
        action.source === governmentId,
    );
    expect(state.corp.credits).toBe(3);
    expect(state.corpTemporaryInstallRezCredits?.remaining).toBe(3);
    expect(
      getLegalActions(state, "corp").some(
        (action) => action.type === "advance_card",
      ),
    ).toBe(false);
    const mixedPoolState = structuredClone(state);
    mixedPoolState.corp.credits += 1;
    const advancedWithGeneralCredit = apply(
      mixedPoolState,
      "corp",
      (action) =>
        action.type === "advance_card" && action.source === governmentId,
    );
    expect(advancedWithGeneralCredit.corp.credits).toBe(3);
    expect(
      advancedWithGeneralCredit.corpTemporaryInstallRezCredits?.remaining,
    ).toBe(3);
    expect(
      getLegalActions(advancedWithGeneralCredit, "corp").some(
        (action) => action.type === "advance_card",
      ),
    ).toBe(false);
    expect(
      state.eventLog.at(-1)?.publicPayload.cardImplementationAbilityTiming,
    ).toBe("corp_paid");

    addCorpRoot(state, SIREN, "siren_temp_only", "r1", true);
    for (const cardId of state.corp.hq.slice()) removeEverywhere(state, cardId);
    state = apply(state, "corp", (action) => action.type === "end_turn");
    expect(state.corp.credits).toBe(0);

    const runnerState = state;
    const hqRun = apply(
      runnerState,
      "runner",
      (action) =>
        action.type === "start_run" && action.payload?.serverId === "hq",
    );
    expect(hqRun.pendingChoice?.source ?? "").not.toContain(
      "corp.start_of_run_redirect",
    );

    let installState = baseState("pro014-government-install");
    const govInstall = addCorpRoot(
      installState,
      GOVERNMENT_CONTRACT,
      "government_2",
      "r1",
      true,
    );
    installState.cardInstances[govInstall]!.advancementCounters = 1;
    addCorpIce(installState, WALL, "existing_ice", "hq", false);
    addCorpHq(installState, WALL, "wall_to_install");
    installState = goCorpMain(installState);
    installState.corp.credits = 0;
    installState = apply(
      installState,
      "corp",
      (action) =>
        action.type === "activated_card_ability" &&
        action.source === govInstall,
    );
    installState = apply(
      installState,
      "corp",
      (action) =>
        action.type === "install_card" &&
        action.payload?.cardId === "wall_to_install" &&
        action.payload?.serverId === "hq",
    );
    expect(installState.corpTemporaryInstallRezCredits?.remaining).toBe(2);
    expect(installState.corp.credits).toBe(2);

    const paidWindowState = baseState("pro014-government-paid-window");
    const paidWindowGovernment = addCorpRoot(
      paidWindowState,
      GOVERNMENT_CONTRACT,
      "government_paid_window",
      "r1",
      true,
    );
    paidWindowState.cardInstances[paidWindowGovernment]!.advancementCounters =
      1;
    paidWindowState.activeSide = "runner";
    paidWindowState.phase = "runner_action_phase";
    paidWindowState.timingPoint = "runner_action.main";
    expect(
      getLegalActions(paidWindowState, "corp").some(
        (action) =>
          action.source === paidWindowGovernment &&
          action.payload?.cardImplementationAbilityTiming === "corp_paid",
      ),
    ).toBe(true);
  });

  it("grants LDL credits to the Corp pool and returns the unspent amount when the trace ends", () => {
    let state = baseState("pro014-ldl");
    const ldlId = addCorpRoot(state, LDL, "ldl_1", "r1", true);
    state.cardInstances[ldlId]!.advancementCounters = 1;
    openCorpTraceBidWindow(state, ldlId);
    state.corp.credits = 0;

    expect(
      getLegalActions(state, "corp").some(
        (action) => action.type === "rez_card" && action.source === ldlId,
      ),
    ).toBe(false);

    state = apply(
      state,
      "corp",
      (action) =>
        action.type === "activated_card_ability" && action.source === ldlId,
    );
    expect(state.cardInstances[ldlId]?.advancementCounters).toBe(0);
    expect(state.trace?.corpTemporaryTraceCredits?.remaining).toBe(5);
    expect(state.corp.credits).toBe(5);

    state = applyChoice(state, "corp", "bid_2");
    expect(state.trace?.corpBid).toBe(2);
    expect(state.trace?.corpTemporaryTraceCredits?.remaining).toBe(3);
    expect(state.corp.credits).toBe(3);

    state = applyChoice(state, "runner", "bid_0");
    expect(state.trace).toBeUndefined();
    expect(state.corp.credits).toBe(0);
    expect(state.eventLog.at(-1)?.publicPayload).toMatchObject({
      temporaryTraceCreditsReturned: 3,
      corpCreditsAfter: 0,
    });

    const noTrace = baseState("pro014-ldl-no-trace");
    const noTraceLdl = addCorpRoot(noTrace, LDL, "ldl_2", "r1", false);
    noTrace.cardInstances[noTraceLdl]!.advancementCounters = 1;
    expect(
      getLegalActions(noTrace, "corp").some(
        (action) =>
          action.source === noTraceLdl &&
          action.payload?.traceWindowSelfRez === true,
      ),
    ).toBe(false);
  });

  it("rezzes LDL through a canonical trace-window LegalAction before using its ability", () => {
    const before = baseState("pro014-ldl-self-rez");
    const ldlId = addCorpRoot(before, LDL, "ldl_self_rez", "r1", false);
    before.cardInstances[ldlId]!.advancementCounters = 1;
    before.corp.credits = 0;
    openCorpTraceBidWindow(before, ldlId);

    const rezAction = mustAction(
      before,
      "corp",
      (action) => action.type === "rez_card" && action.source === ldlId,
    );
    expect(rezAction.payload).toMatchObject({
      cardId: ldlId,
      rootRez: true,
      traceWindowSelfRez: true,
    });

    let state = applyLegal(before, "corp", rezAction.actionId);
    expect(state.cardInstances[ldlId]?.rezzed).toBe(true);
    expect(state.trace?.traceId).toBe(1);
    expect(state.pendingChoice?.source).toBe("trace:1");
    expectReplayStable(before, state);

    const stale = applyAction(state, {
      matchId: state.matchId,
      side: "corp",
      actionId: rezAction.actionId,
      clientKnownStateVersion: rezAction.expiresAtStateVersion,
      idempotencyKey: "ldl-stale-self-rez",
    });
    expect(stale.ok).toBe(false);

    state = apply(
      state,
      "corp",
      (action) =>
        action.type === "activated_card_ability" && action.source === ldlId,
    );
    expect(state.cardInstances[ldlId]?.advancementCounters).toBe(0);
    expect(state.trace?.corpTemporaryTraceCredits?.remaining).toBe(5);
  });

  it("keeps Panic Button in HQ and usable only during HQ runs", () => {
    let state = baseState("pro014-panic-install");
    addCorpHq(state, PANIC_BUTTON, "panic_install");
    state = goCorpMain(state);
    const panicInstallActions = getLegalActions(state, "corp").filter(
      (action) =>
        action.type === "install_card" &&
        action.payload?.cardId === "panic_install",
    );
    expect(
      panicInstallActions.map((action) => action.payload?.serverId),
    ).toEqual(["hq"]);

    let hqRun = baseState("pro014-panic-run-hq");
    const panicId = addCorpRoot(hqRun, PANIC_BUTTON, "panic_1", "hq", true);
    addCorpRoot(hqRun, STRATEGIC_PLANNING_GROUP, "panic_spg", "r1", true);
    addCorpRd(hqRun, WALL, "rd_draw");
    addCorpRd(hqRun, 596, "rd_spg_extra");
    hqRun = apply(
      hqRun,
      "runner",
      (action) =>
        action.type === "start_run" && action.payload?.serverId === "hq",
    );
    hqRun.timingPoint = "run.jack_out_window";
    const hqAction = mustAction(
      hqRun,
      "corp",
      (action) =>
        action.type === "activated_card_ability" && action.source === panicId,
    );
    const beforeHq = hqRun.corp.hq.length;
    hqRun = applyLegal(hqRun, "corp", hqAction.actionId);
    expect(hqRun.corp.credits).toBe(19);
    expect(hqRun.corp.hq.length).toBe(beforeHq);
    expect(hqRun.pendingChoice?.options).toHaveLength(2);
    hqRun = applyChoice(
      hqRun,
      "corp",
      String(hqRun.pendingChoice?.options[0]?.id),
    );
    expect(hqRun.corp.hq.length).toBe(beforeHq + 1);

    let rdRun = baseState("pro014-panic-run-rd");
    const rdPanic = addCorpRoot(rdRun, PANIC_BUTTON, "panic_2", "hq", true);
    rdRun = apply(
      rdRun,
      "runner",
      (action) =>
        action.type === "start_run" && action.payload?.serverId === "rd",
    );
    rdRun.timingPoint = "run.jack_out_window";
    expect(
      getLegalActions(rdRun, "corp").some(
        (action) => action.source === rdPanic,
      ),
    ).toBe(false);
  });

  it.each([0, 1, 2])(
    "removes exactly %i selected counters from the source fort",
    (amount) => {
      let state = baseState("raymond-subset-" + amount);
      const source = addCorpRoot(state, RAYMOND, "ray_subset", "r1", true);
      const ice = addCorpIce(state, WALL, "ray_ice", "r1", true);
      const other = addCorpIce(state, WALL, "ray_other", "hq", true);
      const root = addCorpRoot(state, PANIC_BUTTON, "ray_root", "r1", true);
      for (const id of [ice, other, root])
        state.cardInstances[id]!.advancementCounters = 2;
      state = apply(
        state,
        "runner",
        (a) => a.type === "start_run" && a.payload?.serverId === "hq",
      );
      state.timingPoint = "run.jack_out_window";
      const pending = apply(
        state,
        "corp",
        (a) => a.type === "activated_card_ability" && a.source === source,
      );
      expect(pending.corp.archives).toContain(source);
      expect(pending.corp.credits).toBe(state.corp.credits);
      expect(pending.pendingChoice?.options).toHaveLength(4);
      const ids = pending
        .pendingChoice!.options.filter((o) => o.value === ice)
        .slice(0, amount)
        .map((o) => o.id);
      const drift = structuredClone(pending);
      drift.cardInstances[ice]!.advancementCounters = 1;
      expect(() => applyChoices(drift, "corp", ids)).toThrow();
      const done = applyChoices(pending, "corp", ids);
      expect(done.cardInstances[ice]!.advancementCounters).toBe(2 - amount);
      expect(done.cardInstances[root]!.advancementCounters).toBe(2);
      expect(done.cardInstances[other]!.advancementCounters).toBe(2);
      expect(done.corp.credits).toBe(state.corp.credits + 3 * amount);
      expect(done.run?.corpRunTemporaryCredits?.remaining ?? 0).toBe(
        3 * amount,
      );
      expect(done.corp.archives.filter((id) => id === source)).toHaveLength(1);
      expect(
        replayEvents(state, done.eventLog.slice(state.eventLog.length)),
      ).toMatchObject({
        ok: true,
        actualFinalStateHash: hashState(done),
      });
    },
  );

  it("uses Raymond Ellison only in remote forts and converts same-fort counters into run-bound credits", () => {
    let installState = baseState("pro014-raymond-install");
    installState.corp.servers.push({
      id: "r9",
      kind: "remote",
      label: "Remote 9",
      ice: [],
      root: [],
    });
    addCorpHq(installState, RAYMOND, "raymond_install");
    installState = goCorpMain(installState);
    const raymondInstallServers = getLegalActions(installState, "corp")
      .filter(
        (action) =>
          action.type === "install_card" &&
          action.payload?.cardId === "raymond_install",
      )
      .map((action) => action.payload?.serverId);
    expect(raymondInstallServers).toContain("r9");
    expect(raymondInstallServers).not.toContain("hq");

    let state = baseState("pro014-raymond-run");
    const raymondId = addCorpRoot(
      state,
      RAYMOND,
      "raymond_1",
      "r1",
      true,
    );
    const sameFortIce = addCorpIce(
      state,
      WALL,
      "raymond_wall_same",
      "r1",
      true,
    );
    const otherFortIce = addCorpIce(
      state,
      WALL,
      "raymond_wall_other",
      "hq",
      true,
    );
    state.cardInstances[sameFortIce]!.advancementCounters = 2;
    state.cardInstances[otherFortIce]!.advancementCounters = 1;
    state = apply(
      state,
      "runner",
      (action) =>
        action.type === "start_run" && action.payload?.serverId === "r1",
    );
    state.timingPoint = "run.jack_out_window";
    state = apply(
      state,
      "corp",
      (action) =>
        action.type === "activated_card_ability" && action.source === raymondId,
    );
    state = applyChoices(
      state,
      "corp",
      state.pendingChoice!.options.map((option) => option.id),
    );
    expect(state.cardInstances[sameFortIce]?.advancementCounters).toBe(0);
    expect(state.cardInstances[otherFortIce]?.advancementCounters).toBe(1);
    expect(state.corp.archives).toContain(raymondId);
    expect(state.run?.corpRunTemporaryCredits?.remaining).toBe(6);
    expect(state.corp.credits).toBe(26);
  });

  it("spends Raymond Ellison credits only through explicit current-run corp costs", () => {
    let state = baseState("pro014-raymond-spend");
    const raymondId = addCorpRoot(
      state,
      RAYMOND,
      "raymond_spend",
      "r1",
      true,
    );
    const sameFortIce = addCorpIce(
      state,
      WALL,
      "raymond_spend_wall",
      "r1",
      true,
    );
    const panicId = addCorpRoot(
      state,
      PANIC_BUTTON,
      "raymond_spend_panic",
      "hq",
      true,
    );
    addCorpRd(state, WALL, "raymond_spend_draw");
    state.cardInstances[sameFortIce]!.advancementCounters = 2;
    state = apply(
      state,
      "runner",
      (action) =>
        action.type === "start_run" && action.payload?.serverId === "hq",
    );
    state.timingPoint = "run.jack_out_window";
    state = apply(
      state,
      "corp",
      (action) =>
        action.type === "activated_card_ability" && action.source === raymondId,
    );
    state = applyChoices(
      state,
      "corp",
      state.pendingChoice!.options.map((option) => option.id),
    );
    expect(state.eventLog.at(-1)?.publicPayload).toMatchObject({
      amounts: {
        temporaryRunCredits: 6,
        temporaryRunCreditsRemaining: 6,
      },
    });
    expect(state.corp.archives).toContain(raymondId);

    const panic = mustAction(
      state,
      "corp",
      (action) =>
        action.type === "activated_card_ability" && action.source === panicId,
    );
    const beforeSpend = state;
    state = applyLegal(state, "corp", panic.actionId);
    expect(state.run?.corpRunTemporaryCredits?.remaining).toBe(5);
    expect(state.corp.credits).toBe(25);
    expectReplayStable(beforeSpend, state);

    const stale = applyAction(state, {
      matchId: state.matchId,
      side: "corp",
      actionId: panic.actionId,
      clientKnownStateVersion: beforeSpend.stateVersion,
      idempotencyKey: "stale-raymond-panic",
    });
    expect(stale.ok).toBe(false);
  });

  it("returns unused Raymond Ellison credits at run end and removes the pool", () => {
    let state = baseState("pro014-raymond-cleanup");
    const raymondId = addCorpRoot(
      state,
      RAYMOND,
      "raymond_cleanup",
      "r1",
      true,
    );
    const sameFortIce = addCorpIce(
      state,
      WALL,
      "raymond_cleanup_wall",
      "r1",
      true,
    );
    state.cardInstances[sameFortIce]!.advancementCounters = 2;
    state = apply(
      state,
      "runner",
      (action) =>
        action.type === "start_run" && action.payload?.serverId === "r1",
    );
    state.timingPoint = "run.jack_out_window";
    state = apply(
      state,
      "corp",
      (action) =>
        action.type === "activated_card_ability" && action.source === raymondId,
    );
    state = applyChoices(
      state,
      "corp",
      state.pendingChoice!.options.map((option) => option.id),
    );
    expect(state.corp.credits).toBe(26);
    expect(state.corp.archives).toContain(raymondId);

    state = apply(state, "runner", (action) => action.type === "jack_out");
    expect(state.run).toBeUndefined();
    expect(state.corp.credits).toBe(20);
  });

  it("does not offer or spend Raymond Ellison credits outside a run", () => {
    let state = baseState("pro014-raymond-outside-run");
    const raymondId = addCorpRoot(
      state,
      RAYMOND,
      "raymond_outside",
      "r1",
      true,
    );
    const sameFortIce = addCorpIce(
      state,
      WALL,
      "raymond_outside_wall",
      "r1",
      true,
    );
    state.cardInstances[sameFortIce]!.advancementCounters = 1;
    expect(
      getLegalActions(state, "corp").some(
        (action) =>
          action.type === "activated_card_ability" &&
          action.source === raymondId,
      ),
    ).toBe(false);

    state.corp.credits = 4;
    state.run = {
      runId: 922087,
      attackedServerId: "hq",
      phase: "movement",
      position: { kind: "server", serverId: "hq" },
      brokenSubroutineIndexes: [],
      resolvedSubroutineIndexes: [],
      successful: false,
      corpRunTemporaryCredits: {
        sourceCardInstanceId: raymondId,
        sourceDefinitionId: RAYMOND as CardDefinitionId,
        remaining: 3,
        usableFor: "corp_costs_during_this_run",
        returnUnusedAtRunEnd: true,
      },
    };
    const unrezzedIce = addCorpIce(
      state,
      WALL,
      "raymond_unintended_wall",
      "hq",
      false,
    );
    state.pendingChoice = {
      choiceId: "raymond_unintended_fao",
      side: "corp",
      source: `card_implementation.corp_choice_rez_or_trash_ice_decision:${unrezzedIce}:${state.stateVersion}`,
      prompt: "Rez-oder-Trash-Entscheidung: ICE rezzen oder trashen.",
      kind: "select_option",
      options: [
        {
          id: "rez_ice",
          label: "Rez ICE",
          publicLabel: "Rez ICE",
          value: "rez_ice",
        },
        {
          id: "trash_ice",
          label: "Trash ICE",
          publicLabel: "Trash ICE",
          value: "trash_ice",
        },
      ],
      minSelections: 1,
      maxSelections: 1,
      stateVersion: state.stateVersion,
      visibility: "public",
    };
    state = applyChoice(state, "corp", "rez_ice");
    expect(state.run?.corpRunTemporaryCredits?.remaining).toBe(3);
    expect(state.corp.credits).toBe(1);
    expect(state.cardInstances[unrezzedIce]?.rezzed).toBe(true);
  });

  it("lets Syd Meyer Superstores trash only own rezzed ICE for credits", () => {
    let state = baseState("pro014-syd");
    const sydId = addCorpRoot(state, SYD, "syd_1", "r1", true);
    const rezzedIce = addCorpIce(state, WALL, "syd_wall_rezzed", "hq", true);
    const hostedCard = addCorpRoot(
      state,
      DEPARTMENT,
      "syd_hosted_card",
      "r1",
      true,
    );
    state.cardInstances[hostedCard] = {
      ...state.cardInstances[hostedCard]!,
      hostedOn: rezzedIce,
    };
    const unrezzedIce = addCorpIce(
      state,
      WALL,
      "syd_wall_unrezzed",
      "rd",
      false,
    );
    state = goCorpMain(state);
    const sydActions = getLegalActions(state, "corp").filter(
      (action) =>
        action.type === "activated_card_ability" && action.source === sydId,
    );
    expect(sydActions.map((action) => action.payload?.targetCardId)).toEqual([
      rezzedIce,
    ]);
    expect(
      sydActions.some((action) => action.payload?.targetCardId === unrezzedIce),
    ).toBe(false);

    state = applyLegal(state, "corp", sydActions[0]!.actionId);
    expect(state.corp.credits).toBe(24);
    expect(state.corp.archives).toContain(rezzedIce);
    expect(state.corp.archives).toContain(hostedCard);
    expect(state.cardInstances[rezzedIce]?.zone).toEqual({
      side: "corp",
      zone: "archives",
    });
    expect(state.cardInstances[hostedCard]?.hostedOn).toBeUndefined();
  });
});
