import { describe, expect, it } from "vitest";
import {
  addCorpCardToHqForTest,
  addInstalledRunnerProgramForTest,
  addRezzedCorpIceForTest,
  addRezzedCorpRootForTest,
} from "../../test-fixtures/index-test-helpers";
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
  applyChoice,
  mustAction,
  sourceDefinition,
  toRunnerTurn,
  toRunnerTurnFromCorpMain,
  toCorpTurnFromRunnerMain,
} from "../../test-fixtures/mechanic-smoke-fixtures";
import {
  CURRENT_RULES_BASELINE,
  type CardDefinitionId,
  type CardInstanceId,
  type GameState,
  type LegalAction,
  type ServerId,
  type Side,
} from "@netgrid/shared";

const CORPORATE_HEADHUNTERS = 61;
const FETAL_AI = 62;
const MARKED_ACCOUNTS = 63;
const PROJECT_ZURICH = 66;
const WORLD_DOMINATION = 68;
const FALL_GUY = 373;
const BLACKMAIL = 160;
const PIRATE_BROADCAST = 174;
const PREARRANGED_DROP = 176;
const PROMISES_PROMISES = 177;
const NON_AGENDA_ASSET = 521;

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
  state.runner.credits = 30;
  state.runner.clicks = 4;
  state.corp.credits = 30;
  state.corp.clicks = 4;
  return state;
}

function applyLegal(
  state: GameState,
  side: Side,
  action: LegalAction,
  idempotencyKey = `${side}-${state.stateVersion}-${action.actionId}`,
) {
  return applyAction(state, {
    matchId: state.matchId,
    side,
    actionId: action.actionId,
    clientKnownStateVersion: state.stateVersion,
    idempotencyKey,
  });
}

function addCorpCard(
  state: GameState,
  definitionId: number,
  id: string,
  zone: "hq" | "rd" | "archives" | "r1",
): CardInstanceId {
  const cardId = id as CardInstanceId;
  removeEverywhereForTest(state, cardId);
  if (zone === "hq") state.corp.hq.unshift(cardId);
  else if (zone === "rd") state.corp.rd.unshift(cardId);
  else if (zone === "archives") state.corp.archives.unshift(cardId);
  else {
    let server = state.corp.servers.find((candidate) => candidate.id === zone);
    if (!server) {
      server = {
        id: zone,
        kind: "remote",
        label: "Remote 1",
        ice: [],
        root: [],
      };
      state.corp.servers.push(server);
    }
    server.root.unshift(cardId);
  }
  state.cardInstances[cardId] = {
    instanceId: cardId,
    id: cardId,
    definitionId: definitionId as CardDefinitionId,
    owner: "corp",
    controller: "corp",
    zone:
      zone === "r1"
        ? { side: "corp", zone: "serverRoot", serverId: zone }
        : { side: "corp", zone },
    faceup: false,
    rezzed: false,
    advancementCounters: 0,
    strengthModifier: 0,
  } as GameState["cardInstances"][CardInstanceId];
  return cardId;
}

function addRunnerGripCard(
  state: GameState,
  definitionId: number,
  id: string,
): CardInstanceId {
  const cardId = id as CardInstanceId;
  removeEverywhereForTest(state, cardId);
  state.runner.grip.unshift(cardId);
  state.cardInstances[cardId] = {
    instanceId: cardId,
    id: cardId,
    definitionId: definitionId as CardDefinitionId,
    owner: "runner",
    controller: "runner",
    zone: { side: "runner", zone: "grip" },
    faceup: true,
    rezzed: true,
    advancementCounters: 0,
    strengthModifier: 0,
  } as GameState["cardInstances"][CardInstanceId];
  return cardId;
}

function installRunnerPreventionCard(
  state: GameState,
  definitionId: number,
  id: string,
  type: "hardware" | "resource",
  faceup = true,
): CardInstanceId {
  const cardId = addRunnerGripCard(state, definitionId, id);
  state.runner.grip = state.runner.grip.filter(
    (candidate) => candidate !== cardId,
  );
  state.runner.rig[type === "hardware" ? "hardware" : "resources"].push(cardId);
  state.cardInstances[cardId] = {
    ...state.cardInstances[cardId]!,
    zone: { side: "runner", zone: "rig" },
    faceup,
    rezzed: faceup,
  };
  return cardId;
}

function scoreCorpAgenda(
  state: GameState,
  definitionId: number,
  id: string,
  advancementCounters = 0,
): CardInstanceId {
  const cardId = addCorpCard(state, definitionId, id, "hq");
  removeEverywhereForTest(state, cardId);
  state.corp.scoreArea.push(cardId);
  state.cardInstances[cardId] = {
    ...state.cardInstances[cardId]!,
    zone: { side: "corp", zone: "scoreArea" },
    faceup: true,
    rezzed: true,
    advancementCounters,
  };
  return cardId;
}

function removeEverywhereForTest(
  state: GameState,
  cardId: CardInstanceId,
): void {
  state.corp.hq = state.corp.hq.filter((id) => id !== cardId);
  state.corp.rd = state.corp.rd.filter((id) => id !== cardId);
  state.corp.archives = state.corp.archives.filter((id) => id !== cardId);
  state.runner.grip = state.runner.grip.filter((id) => id !== cardId);
  state.runner.heap = state.runner.heap.filter((id) => id !== cardId);
  state.runner.scoreArea = state.runner.scoreArea.filter((id) => id !== cardId);
  state.corp.scoreArea = state.corp.scoreArea.filter((id) => id !== cardId);
  for (const server of state.corp.servers) {
    server.root = server.root.filter((id) => id !== cardId);
    server.ice = server.ice.filter((id) => id !== cardId);
  }
}

function clearCorpCentralZone(
  state: GameState,
  zone: "hq" | "rd" | "archives",
): void {
  for (const cardId of state.corp[zone]) delete state.cardInstances[cardId];
  state.corp[zone] = [];
}

function clearRunnerGrip(state: GameState): void {
  for (const cardId of state.runner.grip) delete state.cardInstances[cardId];
  state.runner.grip = [];
}

function openAccess(
  state: GameState,
  serverId: Exclude<ServerId, "new_remote">,
): void {
  state.activeSide = "runner";
  state.phase = "run";
  state.timingPoint = "access.resolve_card";
  state.run = {
    runId: state.stateVersion + 1,
    attackedServerId: serverId,
    phase: "access",
    position: { kind: "server", serverId },
    brokenSubroutineIndexes: [],
    resolvedSubroutineIndexes: [],
    bartmossUsedBreakerIdsThisEncounter: [],
    blinkUsedSubroutinesByBreakerThisEncounter: {},
    successful: true,
    accessCount: 1,
  };
}

function accessTopCard(
  state: GameState,
  serverId: Exclude<ServerId, "new_remote">,
): GameState {
  openAccess(state, serverId);
  return apply(state, "runner", (action) => action.type === "access_card");
}

function expectReplayStable(before: GameState, after: GameState): void {
  const replay = replayEvents(
    before,
    after.eventLog.slice(before.eventLog.length),
  );
  expect(replay.ok).toBe(true);
  expect(hashState(replay.state)).toBe(hashState(after));
}

describe("Proteus PRO013 agenda suite behavior", () => {
  it.each([
    [1, 0],
    [1, 1],
    [2, 0],
    [2, 1],
    [2, 2],
  ] as const)(
    "settles Corporate Headhunters once for %i damage with %i replaced by PDCA",
    (incoming, replace) => {
      const start = toCorpTurnFromRunnerMain(
        baseState(`headhunter-pdca-${incoming}-${replace}`),
      );
      const agenda = scoreCorpAgenda(
        start,
        CORPORATE_HEADHUNTERS,
        "headhunter",
      );
      const pdca = scoreCorpAgenda(start, 64, "pdca");
      start.runner.tags = 1;
      addRunnerGripCard(start, 222, "damage");
      if (incoming === 2) {
        // Three scored agendas are worth eight points before the activation.
        start.agendaPointsToWin = 10;
        scoreCorpAgenda(start, 402, "bioweapons");
        addRunnerGripCard(start, 222, "second");
      }
      const hits = incoming - replace;
      const reduction = hits > 0 ? 1 : 0;
      const opened = apply(
        start,
        "corp",
        (a) => a.source === agenda && a.type === "activated_card_ability",
      );
      expect(opened.pendingChoice?.source).toContain("damage_replacement");
      expect(opened.runner.maxHandSize).toBe(start.runner.maxHandSize);
      const done = applyChoice(opened, "corp", `replace_${pdca}_${replace}`);
      expect(done.runner.maxHandSize).toBe(
        start.runner.maxHandSize - reduction,
      );
      expect(done.corp.clicks).toBe(start.corp.clicks - 1);
      expect(done.runner.heap.length).toBe(
        start.runner.heap.length + hits,
      );
      expect(opened.eventLog.at(-1)?.publicPayload).not.toHaveProperty(
        "damageResolved",
      );
      expect(done.eventLog.at(-1)?.publicPayload).toMatchObject({
        damageResolved: true,
        cardsTrashed: hits,
        handSizeReduction: reduction,
        runnerMaxHandSizeAfter: done.runner.maxHandSize,
      });
      expectReplayStable(start, done);
    },
  );

  it.each([true, false])(
    "settles Corporate Headhunters after Runner prevention (prevent %s)",
    (prevent) => {
      const start = toCorpTurnFromRunnerMain(
        baseState("headhunter-fridge-" + prevent),
      );
      const agenda = scoreCorpAgenda(
        start,
        CORPORATE_HEADHUNTERS,
        "headhunter",
      );
      const fridge = installRunnerPreventionCard(
        start,
        333,
        "fridge",
        "hardware",
      );
      start.cardInstances[fridge]!.counters = { ablative: 7 };
      start.runner.tags = 1;
      const opened = apply(
        start,
        "corp",
        (a) => a.source === agenda && a.type === "activated_card_ability",
      );
      expect(opened.pendingChoice?.source).toBe(
        "v120.event_modification.prevent",
      );
      const done = applyChoice(
        opened,
        "runner",
        prevent
          ? opened.pendingChoice!.options.find((o) => o.id !== "pass")!.id
          : "pass",
      );
      expect(done.runner.maxHandSize).toBe(
        start.runner.maxHandSize - (prevent ? 0 : 1),
      );
      expect(done.corp.clicks).toBe(start.corp.clicks - 1);
      expect(done.eventLog.at(-1)?.publicPayload).toMatchObject({
        handSizeReduction: prevent ? 0 : 1,
        handSizeReductionSourceDefinitionId: CORPORATE_HEADHUNTERS,
      });
      expectReplayStable(start, done);
    },
  );

  it("Corporate Headhunters requires a scored agenda and tag, costs one click, and reduces hand size only after successful meat damage", () => {
    let state = baseState("pro013-headhunters");
    state = toCorpTurnFromRunnerMain(state);
    const sourceId = scoreCorpAgenda(
      state,
      CORPORATE_HEADHUNTERS,
      "pro013_headhunters",
    );
    state.runner.tags = 0;
    expect(
      getLegalActions(state, "corp").some(
        (action) => action.payload?.cardId === sourceId,
      ),
    ).toBe(false);

    state.runner.tags = 1;
    addRunnerGripCard(state, 222, "pro013_damage_card");
    const heapBefore = state.runner.heap.length;
    const action = mustAction(
      state,
      "corp",
      (candidate) =>
        candidate.payload?.cardImplementationPrimitiveKind ===
        "tagged_runner_meat_damage_reduce_hand_size_on_success",
    );
    expect(action.costs).toEqual([{ clicks: 1 }]);
    const before = structuredClone(state);
    state = apply(
      state,
      "corp",
      (candidate) => candidate.actionId === action.actionId,
    );
    expect(state.corp.clicks).toBe(before.corp.clicks - 1);
    expect(state.runner.heap).toHaveLength(heapBefore + 1);
    expect(state.runner.maxHandSize).toBe(4);
    expect(state.eventLog.at(-1)?.publicPayload).toMatchObject({
      damageType: "meat",
      damageAmount: 1,
      cardsTrashed: 1,
    });
    expectReplayStable(before, state);

    let prevented = baseState("pro013-headhunters-prevented");
    prevented = toCorpTurnFromRunnerMain(prevented);
    scoreCorpAgenda(prevented, CORPORATE_HEADHUNTERS, "pro013_headhunters_2");
    prevented.runner.tags = 1;
    clearRunnerGrip(prevented);
    const preventedAction = mustAction(
      prevented,
      "corp",
      (candidate) =>
        candidate.payload?.cardImplementationPrimitiveKind ===
        "tagged_runner_meat_damage_reduce_hand_size_on_success",
    );
    prevented = apply(
      prevented,
      "corp",
      (candidate) => candidate.actionId === preventedAction.actionId,
    );
    expect(prevented.runner.maxHandSize).toBe(5);
    expect(prevented.eventLog.at(-1)?.publicPayload).toMatchObject({
      cardsTrashed: 0,
    });

    let lethal = structuredClone(before);
    clearRunnerGrip(lethal);
    addRunnerGripCard(lethal, 222, "pro013_last_grip_card");
    scoreCorpAgenda(lethal, 402, "pro013_bioweapons_engineering");
    lethal = apply(
      lethal,
      "corp",
      (candidate) =>
        candidate.payload?.cardImplementationPrimitiveKind ===
        "tagged_runner_meat_damage_reduce_hand_size_on_success",
    );
    expect(lethal.gameEndReason).toBe("flatline");
    expect(lethal.runner.maxHandSize).toBe(before.runner.maxHandSize);
    expect(lethal.eventLog.at(-1)?.publicPayload).toMatchObject({
      damageAmount: 2,
      cardsTrashed: 1,
      flatline: true,
    });
  });

  it("keeps Fetal AI damage out of Archives while charging its steal cost, applies Marked Accounts there, and keeps R&D reveal scoped", () => {
    let fetal = baseState("pro013-fetal");
    addCorpCard(fetal, MARKED_ACCOUNTS, "pro013_marked_hidden_rd", "rd");
    const fetalId = addCorpCard(fetal, FETAL_AI, "pro013_fetal_rd", "rd");
    addRunnerGripCard(fetal, 222, "pro013_net_1");
    addRunnerGripCard(fetal, 223, "pro013_net_2");
    const heapBefore = fetal.runner.heap.length;
    openAccess(fetal, "rd");
    const before = structuredClone(fetal);
    fetal = apply(fetal, "runner", (action) => action.type === "access_card");
    expect(fetal.run?.accessedCardId).toBe(fetalId);
    expect(fetal.runner.heap).toHaveLength(heapBefore + 2);
    expect(fetal.cardInstances[fetalId]?.faceup).toBe(false);
    expect(getPlayerView(fetal, "runner").run?.accessedCard).toMatchObject({
      instanceId: "current-access",
      known: true,
      definitionId: FETAL_AI,
    });
    expect(fetal.cardInstances["pro013_marked_hidden_rd"]?.faceup).toBe(false);
    expect(fetal.eventLog.at(-1)?.publicPayload).toMatchObject({
      damageType: "net",
      damageAmount: 2,
      publicRevealDefinitionId: FETAL_AI,
    });
    const steal = mustAction(
      fetal,
      "runner",
      (action) => action.type === "steal_agenda",
    );
    const declineSteal = mustAction(
      fetal,
      "runner",
      (action) => action.type === "decline_trash",
    );
    expect(steal.costs).toEqual([{ credits: 2 }]);
    expect(declineSteal).toMatchObject({
      label: "Fetal AI nicht stehlen",
      costs: [],
      payload: {
        cardId: fetalId,
        stealCost: 2,
        stealAdditionalCost: 2,
        stealCostSourceDefinitionIds: String(FETAL_AI),
      },
    });
    const declinedFetal = apply(
      structuredClone(fetal),
      "runner",
      (action) => action.actionId === declineSteal.actionId,
    );
    expect(declinedFetal.runner.credits).toBe(fetal.runner.credits);
    expect(declinedFetal.corp.rd).toContain(fetalId);
    expect(declinedFetal.runner.scoreArea).not.toContain(fetalId);
    expect(declinedFetal.run).toBeUndefined();
    expectReplayStable(before, declinedFetal);
    const brokeRunner = structuredClone(fetal);
    brokeRunner.runner.credits = 1;
    expect(applyLegal(brokeRunner, "runner", steal, "fetal-cost").ok).toBe(
      false,
    );
    fetal = apply(
      fetal,
      "runner",
      (action) => action.actionId === steal.actionId,
    );
    expect(fetal.runner.credits).toBe(28);
    expect(fetal.runner.scoreArea).toContain(fetalId);
    expectReplayStable(before, fetal);

    let archives = baseState("pro013-fetal-archives");
    addCorpCard(archives, FETAL_AI, "pro013_fetal_archives", "archives");
    addRunnerGripCard(archives, 222, "pro013_archives_grip");
    archives = accessTopCard(archives, "archives");
    expect(archives.runner.heap).not.toContain("pro013_archives_grip");
    expect(
      mustAction(archives, "runner", (action) => action.type === "steal_agenda")
        .costs,
    ).toEqual([{ credits: 2 }]);

    let marked = baseState("pro013-marked");
    addCorpCard(marked, FETAL_AI, "pro013_fetal_hidden_rd", "rd");
    const markedId = addCorpCard(
      marked,
      MARKED_ACCOUNTS,
      "pro013_marked_rd",
      "rd",
    );
    marked = accessTopCard(marked, "rd");
    expect(marked.run?.accessedCardId).toBe(markedId);
    expect(marked.runner.tags).toBe(1);
    expect(marked.cardInstances[markedId]?.faceup).toBe(false);
    expect(getPlayerView(marked, "runner").run?.accessedCard).toMatchObject({
      instanceId: "current-access",
      known: true,
      definitionId: MARKED_ACCOUNTS,
    });
    expect(marked.cardInstances["pro013_fetal_hidden_rd"]?.faceup).toBe(false);
    expect(marked.eventLog.at(-1)?.publicPayload).toMatchObject({
      tagsAdded: 1,
      publicRevealDefinitionId: MARKED_ACCOUNTS,
    });
    let markedArchives = baseState("pro013-marked-archives");
    addCorpCard(
      markedArchives,
      MARKED_ACCOUNTS,
      "pro013_marked_archives",
      "archives",
    );
    markedArchives = accessTopCard(markedArchives, "archives");
    expect(markedArchives.runner.tags).toBe(1);
  });

  it("activates non-rezzable agenda on-access effects while installed", () => {
    let fetal = baseState("pro013-fetal-installed");
    const fetalId = addCorpCard(
      fetal,
      FETAL_AI,
      "pro013_fetal_installed",
      "r1",
    );
    addRunnerGripCard(fetal, 222, "pro013_fetal_installed_1");
    addRunnerGripCard(fetal, 223, "pro013_fetal_installed_2");
    const heapBefore = fetal.runner.heap.length;
    openAccess(fetal, "r1");
    fetal = apply(fetal, "runner", (action) => action.type === "access_card");
    expect(fetal.run?.accessedCardId).toBe(fetalId);
    expect(fetal.runner.heap).toHaveLength(heapBefore + 2);

    let marked = baseState("pro013-marked-installed");
    const markedId = addCorpCard(
      marked,
      MARKED_ACCOUNTS,
      "pro013_marked_installed",
      "r1",
    );
    openAccess(marked, "r1");
    marked = apply(marked, "runner", (action) => action.type === "access_card");
    expect(marked.run?.accessedCardId).toBe(markedId);
    expect(marked.runner.tags).toBe(1);
  });

  it("stops delayed agenda-access rewards after a lethal on-access effect", () => {
    let state = baseState("pro013-fetal-lethal-prearranged-drop");
    clearRunnerGrip(state);
    const dropId = addRunnerGripCard(
      state,
      PREARRANGED_DROP,
      "pro013_lethal_prearranged_drop",
    );
    state = apply(
      state,
      "runner",
      (action) =>
        action.type === "play_event" && action.payload?.cardId === dropId,
    );
    addRunnerGripCard(
      state,
      298,
      "pro013_lethal_only_grip_card",
    );
    addCorpCard(state, FETAL_AI, "pro013_lethal_fetal_installed", "r1");
    const creditsBeforeAccess = state.runner.credits;
    openAccess(state, "r1");

    state = apply(state, "runner", (action) => action.type === "access_card");

    expect(state.winner).toBe("corp");
    expect(state.gameEndReason).toBe("flatline");
    expect(state.run).toBeUndefined();
    expect(state.runner.credits).toBe(creditsBeforeAccess);
    expect(state.runnerDelayedEffectInstances).toContainEqual(
      expect.objectContaining({
        kind: "next_agenda_access_credit_gain",
        consumed: false,
      }),
    );
  });

  it("quotes combined self and server steal costs atomically and allows declining them", () => {
    let state = baseState("pro013-combined-steal-cost");
    state.runner.credits = 7;
    const redHerringsId = addCorpCard(
      state,
      578,
      "pro013_combined_red_herrings",
      "r1",
    );
    state.cardInstances[redHerringsId] = {
      ...state.cardInstances[redHerringsId]!,
      faceup: true,
      rezzed: true,
    };
    const fetalId = addCorpCard(
      state,
      FETAL_AI,
      "pro013_combined_fetal_ai",
      "r1",
    );
    addRunnerGripCard(state, 222, "pro013_combined_net_1");
    addRunnerGripCard(state, 223, "pro013_combined_net_2");
    openAccess(state, "r1");
    const before = structuredClone(state);

    state = apply(state, "runner", (action) => action.type === "access_card");
    const actions = getLegalActions(state, "runner");
    expect(
      actions.map((action) => ({
        type: action.type,
        costs: action.costs,
        payload: action.payload,
      })),
    ).toMatchObject([
      {
        type: "steal_agenda",
        costs: [{ credits: 7 }],
        payload: {
          stealCost: 7,
          stealAdditionalCost: 7,
          stealCostSourceDefinitionIds: `${FETAL_AI},578`,
        },
      },
      {
        type: "decline_trash",
        costs: [],
        payload: {
          stealCost: 7,
          stealAdditionalCost: 7,
          stealCostSourceDefinitionIds: `${FETAL_AI},578`,
        },
      },
    ]);

    state = apply(state, "runner", (action) => action.type === "decline_trash");
    expect(state.runner.credits).toBe(7);
    expect(state.runner.scoreArea).not.toContain(fetalId);
    expect(
      state.corp.servers.find((server) => server.id === "r1")?.root,
    ).toContain(fetalId);
    expect(state.run).toBeUndefined();
    expectReplayStable(before, state);
  });

  it("keeps Marked Accounts access context when Fall Guy avoids the tag", () => {
    let state = baseState("pro013-marked-fall-guy");
    const fallGuyId = addRunnerGripCard(state, FALL_GUY, "pro013_fall_guy");
    state = apply(
      state,
      "runner",
      (action) =>
        action.type === "install_card" && action.payload?.cardId === fallGuyId,
    );
    addCorpCard(state, FETAL_AI, "pro013_fetal_stays_hidden_rd", "rd");
    const markedId = addCorpCard(
      state,
      MARKED_ACCOUNTS,
      "pro013_marked_fall_guy_rd",
      "rd",
    );

    openAccess(state, "rd");
    const before = structuredClone(state);
    state = apply(state, "runner", (action) => action.type === "access_card");

    expect(state.run?.accessedCardId).toBe(markedId);
    expect(state.runner.tags).toBe(0);
    expect(state.pendingChoice?.source).toContain("event_modification");
    expect(state.cardInstances[markedId]?.faceup).toBe(false);
    expect(getPlayerView(state, "runner").run?.accessedCard).toMatchObject({
      instanceId: "current-access",
      known: true,
      definitionId: MARKED_ACCOUNTS,
    });
    expect(state.cardInstances["pro013_fetal_stays_hidden_rd"]?.faceup).toBe(
      false,
    );
    expect(state.eventLog.at(-1)?.publicPayload).toMatchObject({
      actionType: "access_card",
      eventModificationWindowOpened: true,
      publicRevealDefinitionId: MARKED_ACCOUNTS,
      ambushDefinitionId: MARKED_ACCOUNTS,
      hiddenZoneBarrier: true,
      hiddenZoneAction: "v1917_access_ambush",
    });

    const fallGuyOption = state.pendingChoice?.options.find((option) =>
      option.id.includes("avoid_tag"),
    )?.id;
    expect(fallGuyOption).toBeDefined();
    if (!fallGuyOption) throw new Error("Missing Fall Guy tag-avoid option");

    const passState = applyChoice(structuredClone(state), "runner", "pass");
    expect(passState.runner.tags).toBe(1);
    expect(passState.runner.rig.resources).toContain(fallGuyId);
    expect(passState.pendingAddTagContinuation).toBeUndefined();
    expect(
      passState.cardInstances["pro013_fetal_stays_hidden_rd"]?.faceup,
    ).toBe(false);
    expect(passState.eventLog.at(-1)?.publicPayload).toMatchObject({
      eventModificationDecision: "pass",
      tagsAdded: 1,
      ambushDefinitionId: MARKED_ACCOUNTS,
      accessEffectSourceDefinitionId: MARKED_ACCOUNTS,
    });
    expectReplayStable(before, passState);

    state = applyChoice(state, "runner", fallGuyOption);

    expect(state.runner.tags).toBe(0);
    expect(state.runner.heap).toContain(fallGuyId);
    expect(state.cardInstances["pro013_fetal_stays_hidden_rd"]?.faceup).toBe(
      false,
    );
    const resolvePayload = state.eventLog.at(-1)?.publicPayload;
    expect(resolvePayload).toMatchObject({
      actionType: "resolve_choice",
      eventModificationDecision: "apply",
      eventModificationOutcome: "avoided",
      imminentEventType: "add_tag",
      originalAmount: 1,
      preventedTags: 1,
      finalAmount: 0,
      tagsAdded: 0,
      runnerTagsAfter: 0,
      sourceDefinitionId: FALL_GUY,
      sourceTrashed: true,
      trashedCardDefinitionId: FALL_GUY,
      ambushDefinitionId: MARKED_ACCOUNTS,
      accessEffectSourceDefinitionId: MARKED_ACCOUNTS,
      accessedFromZone: "rd",
      hiddenZoneBarrier: true,
      hiddenZoneAction: "v1917_access_ambush",
    });
    expect(resolvePayload).not.toHaveProperty("publicRevealDefinitionId");
    expect(JSON.stringify(resolvePayload)).not.toContain(
      "pro013_fetal_stays_hidden_rd",
    );
    expectReplayStable(before, state);
  });

  it("revalidates all seven public tag-avoid sources on a non-trace access continuation", () => {
    const sources = [
      {
        definitionId: 347,
        type: "hardware",
        creditCost: 3,
        trashes: false,
      },
      {
        definitionId: FALL_GUY,
        type: "resource",
        creditCost: 0,
        trashes: true,
      },
      {
        definitionId: 379,
        type: "resource",
        creditCost: 0,
        trashes: true,
      },
      {
        definitionId: 382,
        type: "resource",
        creditCost: 0,
        trashes: true,
      },
      {
        definitionId: 399,
        type: "resource",
        creditCost: 0,
        trashes: true,
      },
      {
        definitionId: 198,
        type: "resource",
        creditCost: 1,
        trashes: true,
        faceup: false,
      },
      {
        definitionId: 55,
        type: "hardware",
        creditCost: 1,
        trashes: false,
        forgoesAction: true,
      },
    ] as const;

    for (const [index, source] of sources.entries()) {
      let state = baseState(`pro013-seven-avoid-sources-${index}`);
      state.runner.credits = 10;
      const sourceId = installRunnerPreventionCard(
        state,
        source.definitionId,
        `pro013_avoid_source_${index}`,
        source.type,
        "faceup" in source ? source.faceup : true,
      );
      addCorpCard(
        state,
        MARKED_ACCOUNTS,
        `pro013_marked_source_${index}`,
        "rd",
      );
      openAccess(state, "rd");
      const initial = structuredClone(state);
      state = apply(state, "runner", (action) => action.type === "access_card");
      const avoidOption = state.pendingChoice?.options.find((option) =>
        option.id.includes(String(sourceId)),
      )?.id;
      expect(avoidOption, String(source.definitionId)).toBeDefined();
      expect(getPlayerView(state, "corp").pendingChoice).toBeUndefined();

      const drift = structuredClone(state);
      drift.runner.rig.hardware = drift.runner.rig.hardware.filter(
        (cardId) => cardId !== sourceId,
      );
      drift.runner.rig.resources = drift.runner.rig.resources.filter(
        (cardId) => cardId !== sourceId,
      );
      drift.runner.heap.push(sourceId);
      drift.cardInstances[sourceId] = {
        ...drift.cardInstances[sourceId]!,
        zone: { side: "runner", zone: "heap" },
        faceup: true,
      };
      const driftAction = getLegalActions(drift, "runner").find(
        (action) => action.type === "resolve_choice",
      );
      if (!driftAction || !drift.pendingChoice)
        throw new Error("Missing drift resolution action");
      const driftResult = applyAction(drift, {
        matchId: drift.matchId,
        side: "runner",
        actionId: driftAction.actionId,
        clientKnownStateVersion: drift.stateVersion,
        selectedChoices: {
          choiceId: drift.pendingChoice.choiceId,
          selectedOptionIds: [String(avoidOption)],
        },
      });
      expect(driftResult.ok, String(source.definitionId)).toBe(false);

      const creditsBefore = state.runner.credits;
      state = applyChoice(state, "runner", String(avoidOption));
      expect(state.runner.tags, String(source.definitionId)).toBe(0);
      expect(state.runner.credits, String(source.definitionId)).toBe(
        creditsBefore - source.creditCost,
      );
      if (source.trashes) expect(state.runner.heap).toContain(sourceId);
      else
        expect([
          ...state.runner.rig.hardware,
          ...state.runner.rig.resources,
        ]).toContain(sourceId);
      if ("forgoesAction" in source && source.forgoesAction)
        expect(state.runnerTurnFlags?.forgoNextActionsPending).toBe(1);
      expectReplayStable(initial, state);
    }
  });

  it("Project Zurich stores source-bound overadvance credits and World Domination awards fixed points through score authority", () => {
    let zurich = baseState("pro013-zurich");
    zurich = toCorpTurnFromRunnerMain(zurich);
    const zurichId = addCorpCard(
      zurich,
      PROJECT_ZURICH,
      "pro013_zurich",
      "r1",
    );
    zurich.cardInstances[zurichId]!.advancementCounters = 7;
    const before = structuredClone(zurich);
    zurich = apply(
      zurich,
      "corp",
      (action) =>
        action.type === "score_agenda" && action.payload?.cardId === zurichId,
    );
    expect(zurich.corp.scoreArea).toContain(zurichId);
    expect(zurich.cardInstances[zurichId]?.counters?.mark).toBe(2);
    const zurichView = getPlayerView(zurich, "corp").own.scoreArea.find(
      (visibleCard) => visibleCard.instanceId === zurichId,
    );
    expect(zurichView?.counterDisplays).toContainEqual({
      id: "project_zurich_credits_per_turn",
      amount: 2,
      displayKind: "generic_counter",
      label: "Credit/Zug",
      ariaLabel: "2 Project Zurich zusätzlicher Credit pro Corp-Zug",
      counterType: "mark",
      usageHint: "status_marker",
    });
    const creditsBefore = zurich.corp.credits;
    zurich = toRunnerTurnFromCorpMain(zurich);
    zurich = apply(zurich, "runner", (action) => action.type === "end_turn");
    expect(zurich.corp.credits).toBe(creditsBefore + 2);
    expectReplayStable(before, zurich);

    let world = baseState("pro013-world-domination");
    world = toCorpTurnFromRunnerMain(world);
    const worldId = addCorpCard(
      world,
      WORLD_DOMINATION,
      "pro013_world",
      "r1",
    );
    world.cardInstances[worldId]!.advancementCounters = 12;
    world = apply(
      world,
      "corp",
      (action) =>
        action.type === "score_agenda" && action.payload?.cardId === worldId,
    );
    expect(world.corp.scoreArea).toContain(worldId);
    expect(world.winner).toBe("corp");
    expect(world.eventLog.at(-1)?.publicPayload).toMatchObject({
      totalAgendaPoints: 7,
    });
  });

  it("Blackmail replaces successful HQ access with exactly one Runner agenda point and has no unsuccessful reward", () => {
    let state = baseState("pro013-blackmail");
    const blackmailId = addRunnerGripCard(state, BLACKMAIL, "pro013_blackmail");
    const hqAgenda = addCorpCard(state, FETAL_AI, "pro013_hq_agenda", "hq");
    const before = structuredClone(state);
    const play = mustAction(
      state,
      "runner",
      (action) =>
        action.type === "play_event" &&
        action.payload?.cardId === blackmailId &&
        action.payload?.serverId === "hq",
    );
    expect(play.costs).toEqual([{ clicks: 1, credits: 12 }]);
    state = apply(
      state,
      "runner",
      (action) => action.actionId === play.actionId,
    );
    expect(state.runner.scoreArea).not.toContain(hqAgenda);
    expect(state.runner.scoreArea).toContain(blackmailId);
    expect(state.cardInstances[blackmailId]?.counters?.agenda).toBe(1);
    expect(state.run).toBeUndefined();
    expect(state.eventLog.at(-1)?.publicPayload).toMatchObject({
      accessReplacement: "runner_gain_agenda_point",
      gainedAgendaPoints: 1,
    });
    expectReplayStable(before, state);

    const wrongServer = baseState("pro013-blackmail-wrong-server");
    const wrongServerBlackmail = addRunnerGripCard(
      wrongServer,
      BLACKMAIL,
      "pro013_blackmail_wrong_server",
    );
    const remotePlay = getLegalActions(wrongServer, "runner").find(
      (action) =>
        action.type === "play_event" &&
        action.payload?.cardId === wrongServerBlackmail &&
        action.payload?.serverId !== "hq",
    );
    expect(remotePlay).toBeUndefined();
  });

  it("keeps the Pirate Broadcast result when the Corp lets Dropp finish its paid break", () => {
    const before = baseState("pirate-paid-break");
    before.traceRulesProfile = "modern_open";
    const pirate = addRunnerGripCard(before, PIRATE_BROADCAST, "pirate");
    addCorpCardToHqForTest(before, 1037, "spike");
    addRezzedCorpRootForTest(before, 567, "hq", "crystal");
    addRezzedCorpIceForTest(before, 451, "hq", "ice");
    const breaker = addInstalledRunnerProgramForTest(before, 231, "dropp");
    const start = apply(before, "runner", a => a.type === "play_event" && a.source === pirate);
    const paid = apply(start, "runner", a => a.type === "break_subroutine" && a.source === breaker);
    expect(paid.pendingChoice?.presentationKey).toBe("paid_break_countertrace");
    const after = applyChoice(paid, "corp", "decline");
    expect(after.run).toBeUndefined();
    expect(after.runnerTurnFlags?.pendingSequences?.[0]?.anyUnsuccessful).toBe(true);
    const replay = replayEvents(before, after.eventLog.slice(before.eventLog.length));
    expect(replay.ok).toBe(true);
    expect(hashState(replay.state)).toBe(hashState(after));
    expect(replay.state.eventLog.at(-1)!.publicPayload.fortSequenceResult).toEqual(
      after.eventLog.at(-1)!.publicPayload.fortSequenceResult,
    );
    for (const side of ["runner", "corp"] as const) {
      const events = getPlayerView(after, side).publicEvents;
      expect(events.at(-2)!.publicPayload.fortSequenceResult).toBeUndefined();
      expect(events.at(-1)!.publicPayload.fortSequenceResult).toEqual({
        sourceDefinitionId: PIRATE_BROADCAST, runId: start.run!.runId,
        attemptedServerId: "hq", attackedServerId: "hq", runSuccessful: false,
        stage: "pending", nextServerId: "rd", remaining: 2, anyUnsuccessful: true,
      });
    }
  });

  it("Pirate Broadcast scores its own point without replacing the final stolen agenda", () => {
    const before = baseState("pirate-stolen-agenda");
    for (const zone of ["hq", "rd", "archives"] as const) clearCorpCentralZone(before, zone);
    const pirate = addRunnerGripCard(before, PIRATE_BROADCAST, "private_event_key");
    const agenda = addCorpCard(before, MARKED_ACCOUNTS, "private_agenda_key", "r1");
    let state = apply(before, "runner", a => a.type === "play_event" && a.source === pirate);
    for (const fort of ["rd", "archives", "r1"]) {
      state = apply(state, "runner", a => a.type === "start_run" && a.payload?.serverId === fort);
    }
    state = apply(state, "runner", a => a.type === "access_card");
    const after = apply(state, "runner", a => a.type === "steal_agenda");
    expectReplayStable(before, after);
    expect(after.runner.scoreArea).toEqual(expect.arrayContaining([agenda, pirate]));
    expect(after.cardInstances[pirate]!.counters?.agenda).toBe(1);
    for (const side of ["runner", "corp"] as const) {
      const events = getPlayerView(after, side).publicEvents.slice(-6);
      expect(events.at(-2)!.publicPayload.fortSequenceResult).toBeUndefined();
      const result = events.at(-1)!.publicPayload;
      expect(result.cardDefinitionId).toBe(MARKED_ACCOUNTS);
      expect(result.title).toBe("Marked Accounts");
      expect(result.fortSequenceResult).toEqual({
        sourceDefinitionId: PIRATE_BROADCAST, attemptedServerId: "r1", attackedServerId: "r1",
        runId: state.run!.runId, runSuccessful: true, stage: "scored", agendaPoints: 1,
      });
      expect(events.flatMap(e => e.publicPayload.fortSequenceStart ?? [])).toEqual(
        ["hq", "rd", "archives", "r1"].map((fort, index) => ({
          sourceDefinitionId: PIRATE_BROADCAST, attemptedServerId: fort, runId: events[index]!.stateVersionAfter,
          first: index === 0, remaining: 3 - index,
        })),
      );
      expect(events[0]!.publicPayload.runnerEventRun).toBe(true);
      expect(events[0]!.publicPayload.resolvedEffects).toContainEqual(expect.objectContaining({
        kind: "start_run", serverId: "hq", endedRun: true, runId: events[0]!.stateVersionAfter,
      }));
      for (let i = 0; i < 3; i++)
        expect(events[i]!.publicPayload.fortSequenceResult).toMatchObject({
          stage: "pending", remaining: 3 - i, nextServerId: ["rd", "archives", "r1"][i],
          anyUnsuccessful: false, runSuccessful: true,
        });
      expect(JSON.stringify(events.map(e => e.publicPayload))).not.toMatch(/private_(event|agenda)_key/u);
    }
  });

  it("Pirate Broadcast starts a deterministic data-fort sequence, forces follow-up runs, awards one point on completion, and defers action debt on failure", () => {
    let state = baseState("pro013-pirate");
    clearCorpCentralZone(state, "hq");
    clearCorpCentralZone(state, "rd");
    clearCorpCentralZone(state, "archives");
    const pirateId = addRunnerGripCard(
      state,
      PIRATE_BROADCAST,
      "pro013_pirate",
    );
    const before = structuredClone(state);
    const play = mustAction(
      state,
      "runner",
      (action) =>
        action.type === "play_event" && action.payload?.cardId === pirateId,
    );
    expect(play.costs).toEqual([{ clicks: 1, credits: 1 }]);
    state = apply(
      state,
      "runner",
      (action) => action.actionId === play.actionId,
    );
    expect(state.runner.credits).toBe(29);
    expect(state.runnerTurnFlags?.pendingSequences?.[0]).toMatchObject({
      kind: "multi_server_success_sequence",
      sequence: "run_each_data_fort",
      pendingServerIds: ["rd", "archives"],
      successfulServerIds: ["hq"],
    });

    for (const expectedNext of ["rd", "archives"] as const) {
      const legal = getLegalActions(state, "runner");
      expect(legal).toHaveLength(1);
      expect(legal[0]).toMatchObject({
        type: "start_run",
        payload: {
          serverId: expectedNext,
          multiServerSuccessSequenceRun: true,
          bonusRunNoClick: true,
        },
      });
      state = apply(
        state,
        "runner",
        (action) => action.actionId === legal[0]!.actionId,
      );
      if (state.run)
        state = apply(
          state,
          "runner",
          (action) => action.type === "access_card",
        );
    }
    expect(state.runner.scoreArea).toContain(pirateId);
    expect(state.cardInstances[pirateId]?.counters?.agenda).toBe(1);
    expect(state.runnerTurnFlags?.pendingSequences).toBeUndefined();
    expect(state.runnerTurnFlags?.forgoNextActionsPending ?? 0).toBe(0);
    expectReplayStable(before, state);

    let failed = baseState("pro013-pirate-failed");
    failed.runnerTurnFlags ??= {
      stoleAgendaThisTurn: false,
      stoleAgendaLastTurn: false,
    };
    failed.runnerTurnFlags.pendingSequences = [
      {
        kind: "multi_server_success_sequence",
        sequence: "run_each_data_fort",
        sourceCardId: "pro013_pirate_failed" as CardInstanceId,
        sourceDefinitionId: PIRATE_BROADCAST,
        sourceTitle: "Pirate Broadcast",
        pendingServerIds: ["r99"],
        successfulServerIds: ["hq"],
        anyUnsuccessful: false,
        onAllSuccessful: "gain_runner_event_agenda_point",
        onAnyUnsuccessful: "forgo_next_action",
        advanceAfterEachRun: true,
        resolveAfterAllRuns: true,
      },
    ];
    failed.runnerTurnFlags.forgoNextActionsPending = 0;
    const clicksBefore = failed.runner.clicks;
    failed = apply(
      failed,
      "runner",
      (action) =>
        action.payload?.runnerAbility ===
        "multi_server_success_sequence_failed",
    );
    expect(failed.runnerTurnFlags?.pendingSequences).toBeUndefined();
    expect(failed.runnerTurnFlags?.forgoNextActionsPending).toBe(1);
    expect(failed.runner.clicks).toBe(clicksBefore);
    expect(failed.eventLog.at(-1)?.publicPayload).toMatchObject({
      abilityId: "multi_server_success_sequence_failed",
      amounts: { actionDebtAdded: 1 },
      fortSequenceResult: {
        sourceDefinitionId: PIRATE_BROADCAST, attemptedServerId: "r99",
        stage: "unavailable", actionDebtAdded: 1,
      },
    });
  });

  it.each(["rd", "r1"] as const)(
    "preserves Promises bonuses when stealing from %s",
    (serverId) => {
      let state = baseState("promises-zone-" + serverId);
      const agendaId = addCorpCard(
        state,
        MARKED_ACCOUNTS,
        "promised_agenda",
        serverId,
      );
      for (let i = 0; i < 2; i++) {
        const id = addRunnerGripCard(state, PROMISES_PROMISES, "promise_" + i);
        state = apply(
          state,
          "runner",
          (action) =>
            action.type === "play_event" && action.payload?.cardId === id,
        );
      }
      state = accessTopCard(state, serverId);
      const before = structuredClone(state);
      state = apply(
        state,
        "runner",
        (action) => action.type === "steal_agenda",
      );
      expect(state.cardInstances[agendaId]?.counters?.agenda).toBe(2);
      expect(state.eventLog.at(-1)?.publicPayload).toMatchObject({
        agendaPointBonus: 2,
        totalAgendaPoints: 4,
      });
      expectReplayStable(before, state);
    },
  );

  it.each([0, 3])(
    "clears old installed counters before awarding steal bonuses and paying %s point debt",
    (debt) => {
      let state = baseState("promises-debt-" + debt);
      const agendaId = addCorpCard(
        state,
        MARKED_ACCOUNTS,
        "promised_debt_agenda",
        "r1",
      );
      state.cardInstances[agendaId]!.counters = { agenda: 7 };
      state.runnerAgendaPointsToForfeit = debt;
      for (let i = 0; i < 2; i++) {
        const id = addRunnerGripCard(
          state,
          PROMISES_PROMISES,
          "debt_promise_" + i,
        );
        state = apply(
          state,
          "runner",
          (action) =>
            action.type === "play_event" && action.payload?.cardId === id,
        );
      }
      state = accessTopCard(state, "r1");
      const before = structuredClone(state);
      state = apply(
        state,
        "runner",
        (action) => action.type === "steal_agenda",
      );
      expect(state.cardInstances[agendaId]?.counters?.agenda).toBe(2);
      expect(state.cardInstances[agendaId]?.agendaPointsSpent ?? 0).toBe(debt);
      expect(state.runnerAgendaPointsToForfeit ?? 0).toBe(0);
      expect(state.eventLog.at(-1)?.publicPayload).toMatchObject({
        totalAgendaPoints: 4 - debt,
      });
      expectReplayStable(before, state);
    },
  );

  it("Promises, Promises marks the next agenda access only, survives non-agenda access, expires at turn end, and adds exactly one steal point", () => {
    let state = baseState("pro013-promises");
    const promisesId = addRunnerGripCard(
      state,
      PROMISES_PROMISES,
      "pro013_promises",
    );
    const secondPromisesId = addRunnerGripCard(
      state,
      PROMISES_PROMISES,
      "pro013_promises_second",
    );
    const assetId = addCorpCard(
      state,
      NON_AGENDA_ASSET,
      "pro013_non_agenda",
      "r1",
    );
    const agendaId = addCorpCard(
      state,
      MARKED_ACCOUNTS,
      "pro013_promised_agenda",
      "rd",
    );
    const before = structuredClone(state);
    state = apply(
      state,
      "runner",
      (action) =>
        action.type === "play_event" && action.payload?.cardId === promisesId,
    );
    state = apply(
      state,
      "runner",
      (action) =>
        action.type === "play_event" &&
        action.payload?.cardId === secondPromisesId,
    );
    expectReplayStable(before, state);
    expect(state.runner.credits).toBe(26);
    expect(state.runnerDelayedEffectInstances).toHaveLength(2);
    expect(
      state.runnerDelayedEffectInstances?.every(
        (effect) =>
          effect.kind === "next_agenda_access_agenda_point" &&
          effect.amount === 1 &&
          effect.consumed === false,
      ),
    ).toBe(true);

    state = accessTopCard(state, "r1");
    expect(state.run?.accessedCardId).toBe(assetId);
    expect(
      state.runnerDelayedEffectInstances?.every(
        (effect) => effect.consumed === false,
      ),
    ).toBe(true);
    state = apply(state, "runner", (action) => action.type === "decline_trash");

    state = accessTopCard(state, "rd");
    expect(state.run?.accessedCardId).toBe(agendaId);
    expect(
      state.runnerDelayedEffectInstances?.every(
        (effect) =>
          effect.consumed === true && effect.consumedByCardId === agendaId,
      ),
    ).toBe(true);
    expect(state.run?.nextAgendaAccessAgendaPointBonus).toMatchObject({
      amount: 2,
      cardId: agendaId,
    });
    state = apply(state, "runner", (action) => action.type === "steal_agenda");
    expect(state.runner.scoreArea).toContain(agendaId);
    expect(state.cardInstances[agendaId]?.counters?.agenda).toBe(2);
    expect(state.eventLog.at(-1)?.publicPayload).toMatchObject({
      agendaPointBonus: 2,
      totalAgendaPoints: 4,
    });

    let expires = baseState("pro013-promises-expires");
    const expiringPromises = addRunnerGripCard(
      expires,
      PROMISES_PROMISES,
      "pro013_promises_expires",
    );
    expires = apply(
      expires,
      "runner",
      (action) =>
        action.type === "play_event" &&
        action.payload?.cardId === expiringPromises,
    );
    expires = apply(expires, "runner", (action) => action.type === "end_turn");
    expires = toRunnerTurn(expires);
    expect(expires.runnerDelayedEffectInstances).toBeUndefined();
  });
});
