import { publicInstallationOf } from "../state/public-installation";
import { ensureRunnerTurnFlags } from "../state/turn-flags-counters";
import { CARD_DEFINITIONS_BY_ID } from "../../card-definitions";
import { describe, expect, it, vi } from "vitest";

vi.mock("../../card-implementations/registry", async (importOriginal) => {
  const actual =
    await importOriginal<
      typeof import("../../card-implementations/registry")
    >();
  const mutableImplementations = {
    ...actual.CARD_IMPLEMENTATIONS_BY_DEFINITION_ID,
  };
  return {
    ...actual,
    CARD_IMPLEMENTATIONS_BY_DEFINITION_ID: mutableImplementations,
    cardImplementationForDefinitionId: (definitionId: number) =>
      mutableImplementations[definitionId],
  };
});
import {
  applyAction,
  createGameAfterSetup,
  DEMO_DECKS,
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
  validateGameState,
} from "../../index";
import {
  apply,
  moveCorpCardCopyToHq,
  moveCorpCardToArchives,
  moveCorpCardToHq,
  moveRunnerCardToGrip,
  MECHANIC_SMOKE_GAMES,
  ONR_V1_9_19_AGENDA_OVERADVANCE_CORP_DECK,
  ONR_V1_9_19_AGENDA_OVERADVANCE_RUNNER_DECK,
  originalsetReorderCounterRunlockGame,
  putCorpIceOnServer,
  putCorpRootInRemote,
  removeEverywhere,
  toRunnerTurn,
} from "../../test-fixtures/mechanic-smoke-fixtures";
import {
  addRezzedCorpRootForTest,
  passRootRezWindowBeforeAccessIfOpen,
} from "../../test-fixtures/index-test-helpers";
import { type CardInstanceId } from "@netgrid/shared";
import {
  CARD_IMPLEMENTATIONS_BY_DEFINITION_ID,
  cardImplementationForDefinitionId,
} from "../../card-implementations/registry";
import {
  overadvanceViewFields,
  visibleCorpCard,
  visibleFreeNetOrCoreDamagePreventionRemaining,
} from "./card-view";

const TEST_CARD_IMPLEMENTATIONS_BY_DEFINITION_ID =
  CARD_IMPLEMENTATIONS_BY_DEFINITION_ID as Partial<
    Record<
      string,
      NonNullable<ReturnType<typeof cardImplementationForDefinitionId>>
    >
  >;

it("keeps counter order, labels and hidden ICE views independent of previous reads", () => {
  const state = createGameAfterSetup({
    seed: "counter-display-isolation",
    runnerDeck: DEMO_DECKS.demo_runner_001,
    corpDeck: DEMO_DECKS.demo_corp_001,
  });
  const id = putCorpIceOnServer(state, "rd", 589);
  const instance = state.cardInstances[id]!;
  const hidden = () => visibleCorpCard(state, id, "runner", "ice");
  const known = () => visibleCorpCard(state, id, "corp", "ice");
  const initial = hidden();
  expect(initial.known).toBe(false);
  instance.counters = {
    mark: 2,
    rip: 1,
    remap: 0,
    quality: 3,
    puzzle: 1,
    shell: 2,
  };
  const first = known().counterDisplays!;
  expect(first.map((entry) => entry.id)).toEqual([
    "shell",
    "puzzle",
    "quality",
    "rip",
    "ice_mark_modifier",
  ]);
  expect(first[2]).toMatchObject({ amount: 3, usageHint: "spendable" });
  expect(first[3]).toMatchObject({ label: "RIP", ariaLabel: "1 RIP-Marker" });
  expect(hidden()).toStrictEqual(initial);

  first[0]!.label = "mutated";
  expect(known().counterDisplays![0]).toMatchObject({
    label: "Shell-Counter",
    amount: 2,
  });
  instance.counters = { shell: 4, bug: 1 };
  expect(
    known().counterDisplays?.map(({ id, amount }) => [id, amount]),
  ).toEqual([
    ["shell", 4],
    ["bug", 1],
  ]);
  expect(hidden().counterDisplays?.map((entry) => entry.id)).toEqual(["bug"]);
  instance.counters = {};
  expect(known().counterDisplays).toBeUndefined();
  expect(hidden()).toStrictEqual(initial);
});

describe("public next-turn basic run preparation", () => {
  it("projects a resolved public access destination for both sides without exposing either opposing hand", () => {
    let state = toRunnerTurn(
      createGameAfterSetup({ seed: "public-access-destination" }),
    );
    state = apply(
      state,
      "runner",
      (action) =>
        action.type === "start_run" && action.payload?.serverId === "hq",
    );
    expect(
      getPlayerView(state, "corp").run?.accessServerOverride,
    ).toBeUndefined();
    state.run!.accessServerOverride = "rd";
    const before = hashState(state);
    for (const side of ["runner", "corp"] as const) {
      const view = getPlayerView(state, side);
      expect(view.run).toMatchObject({
        attackedServerId: "hq",
        accessServerOverride: "rd",
      });
      expect(view.opponent).not.toHaveProperty("gripOrHq");
      const hiddenHand = side === "runner" ? state.corp.hq : state.runner.grip;
      const ownHand = side === "runner" ? state.runner.grip : state.corp.hq;
      expect(view.own.gripOrHq.map((card) => card.instanceId)).toEqual(ownHand);
      for (const id of hiddenHand)
        expect(JSON.stringify(view)).not.toContain(JSON.stringify(id));
    }
    expect(hashState(state)).toBe(before);
  });
  it("projects public unconditional and success-dependent followup runs without revealing grip", () => {
    let state = toRunnerTurn(
      createGameAfterSetup({ seed: "followup-run-opportunity" }),
    );
    state = apply(
      state,
      "runner",
      (a) => a.type === "start_run" && a.payload?.serverId === "hq",
    );
    expect(
      getPlayerView(state, "corp").run?.followupRunOpportunity,
    ).toBeUndefined();
    state.run!.grantBonusRunOnFinish = true;
    const before = hashState(state);
    expect(getPlayerView(state, "corp").run?.followupRunOpportunity).toBe(
      "after_run",
    );
    expect(hashState(state)).toBe(before);
    delete state.run!.grantBonusRunOnFinish;
    const id = "public-extra-run-source" as CardInstanceId;
    state.cardInstances[id] = {
      instanceId: id,
      definitionId: 335,
      owner: "runner",
      controller: "runner",
      zone: { side: "runner", zone: "rig" },
      faceup: true,
      rezzed: true,
      advancementCounters: 0,
      strengthModifier: 0,
    };
    state.runner.rig.hardware.push(id);
    expect(getPlayerView(state, "corp").run?.followupRunOpportunity).toBe(
      "after_successful_run",
    );
    ensureRunnerTurnFlags(state).successfulRunExtraRunUsedThisTurn = true;
    expect(
      getPlayerView(state, "corp").run?.followupRunOpportunity,
    ).toBeUndefined();
    expect(getPlayerView(state, "corp").opponent).not.toHaveProperty(
      "gripOrHq",
    );
    state.run!.activeSequence = {
      kind: "multi_server_success_sequence",
      sequence: "run_each_data_fort",
      sourceCardId: "public-sequence-source",
      sourceDefinitionId: 174,
      sourceTitle: "Pirate Broadcast",
      pendingServerIds: ["hq", "rd", "archives"],
      successfulServerIds: [],
      anyUnsuccessful: false,
      onAllSuccessful: "gain_runner_event_agenda_point",
      onAnyUnsuccessful: "forgo_next_action",
      advanceAfterEachRun: true,
      resolveAfterAllRuns: true,
    };
    ensureRunnerTurnFlags(state).pendingSequences = [state.run!.activeSequence];
    const sequenceBefore = hashState(state);
    expect(getPlayerView(state, "corp").run?.pendingSequenceRunCount).toBe(2);
    expect(hashState(state)).toBe(sequenceBefore);
  });

  it("reserves the run click and subtracts existing action debt without exposing grip", () => {
    const state = createGameAfterSetup({ seed: "next-run-preparation" });
    expect(getPlayerView(state, "corp")).toMatchObject({
      runnerNextTurnBasicClicks: 4,
      runnerNextTurnCreditClicks: 3,
    });
    ensureRunnerTurnFlags(state).forgoNextActionsPending = 2;
    const before = hashState(state);
    const view = getPlayerView(state, "corp");
    expect(view).toMatchObject({
      runnerNextTurnBasicClicks: 2,
      runnerNextTurnCreditClicks: 1,
    });
    expect(view.opponent).not.toHaveProperty("gripOrHq");
    expect(hashState(state)).toBe(before);
    state.runnerActionsPerTurnOverride = 3;
    expect(getPlayerView(state, "corp")).toMatchObject({
      runnerNextTurnBasicClicks: 1,
      runnerNextTurnCreditClicks: 0,
    });
    state.runnerActionsPerTurnOverride = 2;
    expect(getPlayerView(state, "corp")).toMatchObject({
      runnerNextTurnBasicClicks: 0,
      runnerNextTurnCreditClicks: 0,
    });
  });
});

describe("PlayerView projection", () => {
  it("projects the actual restricted Corp payout in both entitled views from the same amount", () => {
    let state = createGameAfterSetup({
      seed: "restricted-corp-credit-view",
      corpDeck: {
        ...DEMO_DECKS.demo_corp_001,
        cards: [...DEMO_DECKS.demo_corp_001.cards, { id: 117, quantity: 1 }],
      },
    });
    state = apply(state, "corp", (action) => action.type === "mandatory_draw");
    const source = putCorpRootInRemote(state, 117);
    Object.assign(state.cardInstances[source]!, {
      rezzed: true,
      faceup: true,
      advancementCounters: 1,
    });
    expect(
      getPlayerView(state, "corp").own.installRezOnlyCredits,
    ).toBeUndefined();
    state = apply(
      state,
      "corp",
      (action) =>
        action.source === source &&
        action.payload?.restrictedCreditGainComplete === true,
    );
    expect(state.corpTemporaryInstallRezCredits?.remaining).toBe(3);
    const before = hashState(state);
    const corp = getPlayerView(state, "corp"),
      runner = getPlayerView(state, "runner");
    expect(corp.own.installRezOnlyCredits).toBe(3);
    expect(runner.opponent.installRezOnlyCredits).toBe(3);
    expect(corp.own.credits).toBe(runner.opponent.credits);
    expect(runner.own.installRezOnlyCredits).toBeUndefined();
    expect(corp.opponent.installRezOnlyCredits).toBeUndefined();
    expect(runner.opponent).not.toHaveProperty("gripOrHq");
    expect(hashState(state)).toBe(before);
  });

  it("quotes current required Corp draws from the state without modifying either side", () => {
    const state = createGameAfterSetup({
      seed: "corp-mandatory-base-draw-view",
    });
    expect(getPlayerView(state, "corp").corpMandatoryBaseDrawQuote).toEqual({
      baseCount: 1,
      virusDrawCount: 0,
    });
    state.purgeableRunnerVirusCounters = { corp: { skivviss: 2 } };
    const before = hashState(state);
    expect(getPlayerView(state, "corp").corpMandatoryBaseDrawQuote).toEqual({
      baseCount: 3,
      virusDrawCount: 2,
    });
    expect(getPlayerView(state, "runner")).not.toHaveProperty(
      "corpMandatoryBaseDrawQuote",
    );
    expect(hashState(state)).toBe(before);
  });

  it("projects the public resolved encounter tax for both sides without exposing hands", () => {
    const state = createGameAfterSetup({ seed: "resolved-encounter-tax-view" });
    state.run = {
      runId: 942408,
      attackedServerId: "hq",
      phase: "movement",
      position: { kind: "ice", serverId: "hq", iceIndex: 0 },
      brokenSubroutineIndexes: [],
      resolvedSubroutineIndexes: [],
      successful: false,
      encounterTaxForFutureIce: 4,
      encounterTaxSourceDefinitionId: 434,
    };
    const before = hashState(state);
    for (const side of ["runner", "corp"] as const) {
      const view = getPlayerView(state, side);
      expect(view.run?.encounterTaxForFutureIce).toBe(4);
      expect(view.opponent).not.toHaveProperty("gripOrHq");
    }
    expect(hashState(state)).toBe(before);
    delete state.run.encounterTaxForFutureIce;
    expect(getPlayerView(state, "runner").run).not.toHaveProperty(
      "encounterTaxForFutureIce",
    );
  });
  it("quotes the encounter reset separately from retained turn strength without mutating state", () => {
    const state = createGameAfterSetup({ seed: "encounter-strength-view" });
    state.turnSerial = 0;
    const id = "visible-krash" as CardInstanceId;
    state.cardInstances[id] = {
      instanceId: id,
      definitionId: 251,
      owner: "runner",
      controller: "runner",
      zone: { side: "runner", zone: "rig" },
      faceup: true,
      rezzed: true,
      advancementCounters: 0,
      strengthModifier: 4,
    };
    state.runner.rig.programs.push(id);
    const before = hashState(state);
    expect(
      getPlayerView(state, "runner").own.rig!.find((c) => c.instanceId === id),
    ).toMatchObject({ strength: 4, strengthAfterEncounter: 0 });
    expect(hashState(state)).toBe(before);
    state.temporaryBreakerStrengthModifiersUntilEndOfTurn = [
      {
        sourceCardInstanceId: id,
        sourceDefinitionId: 251,
        targetBreakerId: id,
        amount: 3,
        turnSerial: state.turnSerial,
        expires: "turn_end",
      },
    ];
    expect(
      getPlayerView(state, "runner").own.rig!.find((c) => c.instanceId === id),
    ).toMatchObject({ strength: 7, strengthAfterEncounter: 3 });
    state.cardInstances[id]!.strengthModifier = 0;
    const unchanged = getPlayerView(state, "runner").own.rig!.find(
      (c) => c.instanceId === id,
    )!;
    expect(unchanged.strength).toBe(3);
    expect(unchanged).not.toHaveProperty("strengthAfterEncounter");
    expect(getPlayerView(state, "corp").opponent).not.toHaveProperty(
      "gripOrHq",
    );
  });
  it("projects only side-safe specialized opponent Trace capacity", () => {
    const state = createGameAfterSetup({
      seed: "visible-opponent-trace-capacity",
      traceRulesProfile: "classic_blind",
    });
    state.runner.credits = 3;
    state.corp.credits = 3;
    const phoneFreakId = "visible_phone_freak" as CardInstanceId;
    const hiddenSupportId = "hidden_chiba" as CardInstanceId;
    state.cardInstances[phoneFreakId] = {
      instanceId: phoneFreakId,
      definitionId: 58,
      owner: "runner",
      controller: "runner",
      zone: { side: "runner", zone: "rig" },
      faceup: true,
      rezzed: true,
      advancementCounters: 0,
      strengthModifier: 0,
      counters: { bit: 3 },
    };
    state.cardInstances[hiddenSupportId] = {
      instanceId: hiddenSupportId,
      definitionId: 191,
      owner: "runner",
      controller: "runner",
      zone: { side: "runner", zone: "rig" },
      faceup: false,
      rezzed: false,
      advancementCounters: 0,
      strengthModifier: 0,
    };
    state.runner.rig.resources.push(phoneFreakId, hiddenSupportId);
    state.trace = {
      traceId: 1,
      sourceCardInstanceId: state.corp.identity,
      sourceDefinitionId:
        state.cardInstances[state.corp.identity]!.definitionId,
      traceRulesProfile: "classic_blind",
      traceLimit: 5,
      effectiveTraceLimit: 5,
      corpBidMax: 5,
      status: "corp_bid",
      successEffect: { type: "add_tag", amount: 1 },
      bidsRevealed: false,
    };

    expect(getPlayerView(state, "corp").trace).toMatchObject({
      visibleOpponentBidCapacity: 6,
    });
    expect(getPlayerView(state, "runner").trace).toMatchObject({
      visibleOpponentBidCapacity: 5,
    });

    const safeCorpView = getPlayerView(state, "corp");
    expect(JSON.stringify(safeCorpView)).not.toContain(JSON.stringify(hiddenSupportId));
    expect(JSON.stringify(safeCorpView)).not.toContain("Chiba Bank Account");
    expect(
      getPlayerView(state, "runner").own.rig!.find(
        (card) => card.instanceId === hiddenSupportId,
      ),
    ).toMatchObject({ known: true, definitionId: 191 });

    state.cardInstances[phoneFreakId]!.counters = { bit: 1 };
    expect(getPlayerView(state, "corp").trace?.visibleOpponentBidCapacity).toBe(
      4,
    );
  });

  it("keeps an unrevealed Blind Corp bid out of the Runner PlayerView", () => {
    const state = createGameAfterSetup({
      seed: "blind-trace-player-view",
      traceRulesProfile: "classic_blind",
    });
    state.trace = {
      traceId: 1,
      sourceCardInstanceId: state.corp.identity,
      sourceDefinitionId:
        state.cardInstances[state.corp.identity]!.definitionId,
      traceRulesProfile: "classic_blind",
      traceLimit: 3,
      effectiveTraceLimit: 4,
      corpBidMax: 3,
      rabbitTraceLimitReduction: 1,
      status: "runner_bid",
      successEffect: { type: "add_tag", amount: 1 },
      corpBid: 2,
      traceValue: 2,
      runnerLink: 1,
      bidsRevealed: false,
    };

    const corpView = getPlayerView(state, "corp");
    const runnerView = getPlayerView(state, "runner");

    expect(corpView.trace).toMatchObject({
      profile: "classic_blind",
      corpBid: 2,
      corpStrength: 2,
      bidsRevealed: false,
    });
    expect(runnerView.trace).toMatchObject({
      profile: "classic_blind",
      printedTrace: 3,
      effectiveTraceLimit: 2,
      runnerLink: 1,
      bidsRevealed: false,
      visibleOpponentBidCapacity: 3,
    });
    expect(runnerView.trace).not.toHaveProperty("corpBid");
    expect(runnerView.trace).not.toHaveProperty("corpStrength");
    expect(runnerView.trace).not.toHaveProperty("corpBidMax");
    expect(corpView.trace?.effectiveTraceLimit).toBe(4);

    const alternateBid = structuredClone(state);
    alternateBid.trace!.corpBid = 1;
    alternateBid.trace!.traceValue = 1;
    const alternateRunnerView = getPlayerView(alternateBid, "runner");
    expect(alternateRunnerView).toEqual(runnerView);
    expect(getPlayerView(alternateBid, "corp").trace).toMatchObject({
      corpBid: 1,
      corpStrength: 1,
    });

    state.trace = {
      ...state.trace,
      runnerBid: 1,
      runnerStrength: 2,
      bidsRevealed: true,
    };
    expect(getPlayerView(state, "runner").trace).toMatchObject({
      corpBid: 2,
      corpStrength: 2,
      runnerBid: 1,
      runnerStrength: 2,
      bidsRevealed: true,
    });
  });

  it("keeps a transient Blind Runner payment commitment private", () => {
    const state = createGameAfterSetup({
      seed: "blind-runner-payment-commitment-view",
      traceRulesProfile: "classic_blind",
    });
    state.runner.credits = 8;
    state.trace = {
      traceId: 1,
      sourceCardInstanceId: state.corp.identity,
      sourceDefinitionId:
        state.cardInstances[state.corp.identity]!.definitionId,
      traceRulesProfile: "classic_blind",
      traceLimit: 3,
      effectiveTraceLimit: 3,
      corpBidMax: 3,
      status: "runner_bid",
      successEffect: { type: "add_tag", amount: 1 },
      corpBid: 1,
      traceValue: 1,
      runnerLink: 0,
      runnerBid: 3,
      bidsRevealed: false,
      runnerBidPaymentCommitment: {
        side: "runner",
        purpose: "runner_trace_bid",
        amount: 3,
        canPay: true,
        breakdown: [{ kind: "runner_credits", amount: 3 }],
        traceLinkCreditsToPay: 0,
        bonusTraceLinkCreditsToPay: 0,
        normalCreditsToPay: 3,
        sourceDefinitionIds: [],
      },
    };

    const corpView = getPlayerView(state, "corp");
    const runnerView = getPlayerView(state, "runner");

    expect(corpView.opponent.credits).toBe(8);
    expect(corpView.trace).not.toHaveProperty("runnerBid");
    expect(corpView.trace).not.toHaveProperty("ownCommittedPayment");
    expect(runnerView.trace).toMatchObject({
      runnerBid: 3,
      ownCommittedPayment: {
        amount: 3,
        sources: [{ kind: "runner_credits", amount: 3 }],
      },
    });
    const alternative = structuredClone(state);
    alternative.trace!.runnerBid = 2;
    const commitment = alternative.trace!.runnerBidPaymentCommitment!;
    commitment.amount = 2;
    commitment.breakdown = [{ kind: "runner_credits", amount: 2 }];
    commitment.normalCreditsToPay = 2;
    const alternateCorpView = getPlayerView(alternative, "corp");
    expect(alternateCorpView).toEqual(corpView);
    expect(getPlayerView(alternative, "runner").trace).toMatchObject({
      runnerBid: 2,
      ownCommittedPayment: {
        amount: 2,
        sources: [{ kind: "runner_credits", amount: 2 }],
      },
    });
  });

  it("matches free prevention runtime capacity including use and cancellation", () => {
    const state = toRunnerTurn(
      createGameAfterSetup({ seed: "free-prevention-view-capacity" }),
    );
    const sourceId = "free-prevention-source" as CardInstanceId;
    state.cardInstances[sourceId] = {
      ...state.cardInstances[state.runner.identity]!,
      definitionId: 51,
      owner: "runner",
      controller: "runner",
    };
    state.runner.rig.hardware.push(sourceId);
    state.cardInstances[sourceId] = {
      ...state.cardInstances[sourceId]!,
      zone: { side: "runner", zone: "rig" },
    };
    state.runnerTurnFlags = {
      ...(state.runnerTurnFlags ?? {}),
      stoleAgendaThisTurn: state.runnerTurnFlags?.stoleAgendaThisTurn ?? false,
      stoleAgendaLastTurn: state.runnerTurnFlags?.stoleAgendaLastTurn ?? false,
      damagePreventionUsage: { [sourceId]: 1 },
    };

    expect(visibleFreeNetOrCoreDamagePreventionRemaining(state)).toBe(0);

    state.runnerTurnFlags = {
      ...state.runnerTurnFlags,
      damagePreventionUsage: {
        ...state.runnerTurnFlags.damagePreventionUsage,
        [sourceId]: 0,
      },
    };
    state.cancelledDamagePreventionSourceIdsUntilEndOfTurn = [sourceId];
    expect(visibleFreeNetOrCoreDamagePreventionRemaining(state)).toBe(0);
  });
  it("projects an authoritative effective run quote for known rezzed ICE", () => {
    const state = toRunnerTurn(
      createGameAfterSetup({
        seed: "known-rezzed-ice-run-quote",
        runnerDeck: DEMO_DECKS.demo_runner_001,
        corpDeck: DEMO_DECKS.demo_corp_001,
      }),
    );
    const iceId = putCorpIceOnServer(state, "rd", 589);
    state.cardInstances[iceId]!.faceup = true;
    state.cardInstances[iceId]!.rezzed = true;

    const ice = getPlayerView(state, "runner")
      .servers.find((server) => server.id === "rd")
      ?.ice.find((card) => card.instanceId === publicInstallationOf(state, iceId));

    expect(ice?.effectiveRunQuote).toMatchObject({
      iceInstanceId: publicInstallationOf(state, iceId),
      iceDefinitionId: 589,
      effectiveStrength: expect.any(Number),
      subroutines: expect.any(Array),
    });
    expect(ice?.effectiveRunQuote?.subroutines[0]).toMatchObject({
      sourceDefinitionId: 589,
      sourceTitle: "Simple Barrier ICE",
    });
    expect(
      getPlayerView(state, "runner").own.runnerTraceSupportQuote,
    ).toMatchObject({
      traceCreditPool: 0,
      baseLinkOptions: expect.arrayContaining([
        expect.objectContaining({ activationCost: 0, safeForAccess: true }),
      ]),
    });
  });

  it("projects the effective run quote for a public set-aside encounter", () => {
    const state = toRunnerTurn(
      createGameAfterSetup({
        seed: "set-aside-encounter-run-quote",
        runnerDeck: DEMO_DECKS.demo_runner_001,
        corpDeck: DEMO_DECKS.demo_corp_001,
      }),
    );
    const iceId = putCorpIceOnServer(state, "rd", 589);
    state.cardInstances[iceId]!.definitionId = 73;
    removeEverywhere(state, iceId);
    state.cardInstances[iceId]!.zone = {
      side: "special",
      zone: "set_aside",
      visibility: "public",
    };
    state.cardInstances[iceId]!.faceup = true;
    state.cardInstances[iceId]!.rezzed = false;
    state.specialZones ??= { setAside: [], removedFromGame: [] };
    state.specialZones.setAside.push(iceId);
    const source = addRezzedCorpRootForTest(state, 570, "hq", "dreff");
    state.timingPoint = "run.encounter_ice";
    state.run = {
      runId: 777965,
      attackedServerId: "hq",
      phase: "encounter_ice",
      position: { kind: "ice", serverId: "hq", iceIndex: 0 },
      encounteredIceId: iceId,
      brokenSubroutineIndexes: [],
      resolvedSubroutineIndexes: [],
      successful: false,
      badPublicityCredits: 0,
    };

    expect(
      getPlayerView(state, "corp").run?.encounteredIce?.effectiveRunQuote,
    ).toBeUndefined();
    state.run.delayedSuccessfulRun = {
      originalServerId: "hq",
      interventionSourceId: source,
      pendingMode: "temporary_hq_ice_encounter",
      temporaryIceId: iceId,
    };
    expect(getPlayerView(state, "corp").run?.encounteredIce).toMatchObject({
      instanceId: iceId,
      definitionId: 73,
      rezzed: false,
      effectiveRunQuote: {
        iceInstanceId: iceId,
        iceDefinitionId: 73,
        iceGeometry: { kind: "temporary" },
        subroutines: [
          expect.objectContaining({
            id: "0",
            type: "trash_installed_program",
          }),
          expect.objectContaining({
            id: "1",
            type: "trash_installed_program",
          }),
          expect.objectContaining({
            id: "2",
            type: "trash_installed_program",
          }),
          expect.objectContaining({ type: "end_the_run" }),
          expect.objectContaining({ type: "end_the_run" }),
        ],
      },
    });
  });

  it("projects the public damage type of a visible effective ICE subroutine", () => {
    const state = toRunnerTurn(
      createGameAfterSetup({
        seed: "known-rezzed-damage-ice-run-quote",
        runnerDeck: DEMO_DECKS.demo_runner_001,
        corpDeck: DEMO_DECKS.demo_corp_001,
      }),
    );
    const iceId = putCorpIceOnServer(state, "rd", 589);
    state.cardInstances[iceId]!.definitionId = 11;
    state.cardInstances[iceId]!.faceup = true;
    state.cardInstances[iceId]!.rezzed = true;

    const ice = getPlayerView(state, "runner")
      .servers.find((server) => server.id === "rd")
      ?.ice.find((card) => card.instanceId === publicInstallationOf(state, iceId));

    expect(ice?.effectiveRunQuote?.subroutines).toEqual([
      expect.objectContaining({
        type: "random_damage",
        amount: 3,
        damageType: "core",
      }),
    ]);
  });

  it("projects a Corp-private state-bound post-rez run quote for fixed ICE", () => {
    const state = toRunnerTurn(
      createGameAfterSetup({
        seed: "fixed-ice-post-rez-run-quote",
        runnerDeck: DEMO_DECKS.demo_runner_001,
        corpDeck: DEMO_DECKS.demo_corp_001,
      }),
    );
    const iceId = putCorpIceOnServer(state, "rd", 589);

    const corpIce = getPlayerView(state, "corp")
      .servers.find((server) => server.id === "rd")
      ?.ice.find((card) => card.instanceId === iceId);
    const safeRunnerView = getPlayerView(state, "runner");
    const runnerIce = safeRunnerView.servers.find((server) => server.id === "rd")
      ?.ice[0];
    expect(runnerIce).toMatchObject({ known: false });
    expect(runnerIce?.instanceId).not.toBe(iceId);
    expect(JSON.stringify(safeRunnerView)).not.toContain(JSON.stringify(iceId));
    expect(JSON.stringify(safeRunnerView)).not.toContain("Simple Barrier ICE");
    expect(JSON.stringify(safeRunnerView)).not.toContain("effectivePostRezRunQuote");

    expect(corpIce?.effectiveRunQuote).toBeUndefined();
    expect(corpIce?.effectivePostRezRunQuote).toMatchObject({
      context: "installed_post_rez",
      cardId: iceId,
      iceDefinitionId: 589,
      targetServerId: "rd",
      projectedServerId: "rd",
      expiresAtStateVersion: state.stateVersion,
      complete: true,
      effectiveRunQuote: {
        iceInstanceId: iceId,
        iceDefinitionId: 589,
        subroutines: expect.arrayContaining([
          expect.objectContaining({ type: "end_the_run" }),
        ]),
      },
    });
    expect(runnerIce?.effectivePostRezRunQuote).toBeUndefined();
  });

  it("projects action-bound breaker exchanges for alternate ICE subtypes", () => {
    let state = toRunnerTurn(
      createGameAfterSetup({ seed: "alternate-subtype-rez-action-quotes" }),
    );
    state.corp.credits = 14;
    state.runner.credits = 9;
    const iceId = "alternate-subtype-credit-blocks" as CardInstanceId;
    state.cardInstances[iceId] = {
      instanceId: iceId,
      definitionId: 75,
      owner: "corp",
      controller: "corp",
      zone: { side: "corp", zone: "serverIce", serverId: "rd" },
      faceup: false,
      rezzed: false,
      advancementCounters: 0,
      strengthModifier: 0,
    };
    state.corp.servers.find((server) => server.id === "rd")!.ice.push(iceId);
    for (const [index, definitionId] of [252, 226].entries()) {
      const cardId = `alternate-subtype-breaker-${index}` as CardInstanceId;
      state.cardInstances[cardId] = {
        instanceId: cardId,
        definitionId,
        owner: "runner",
        controller: "runner",
        zone: { side: "runner", zone: "rig" },
        faceup: true,
        rezzed: true,
        advancementCounters: 0,
        strengthModifier: 0,
      };
      state.runner.rig.programs.push(cardId);
    }
    state = apply(
      state,
      "runner",
      (action) =>
        action.type === "start_run" && action.payload?.serverId === "rd",
    );

    const legalRezActions = getLegalActions(state, "corp").filter(
      (action) => action.type === "rez_ice" && action.source === iceId,
    );
    const corpIce = getPlayerView(state, "corp")
      .servers.find((server) => server.id === "rd")
      ?.ice.find((ice) => ice.instanceId === iceId);
    const wallAction = legalRezActions.find(
      (action) => action.payload?.selectedSubtypesAfterRez === "wall",
    );
    const sentryAction = legalRezActions.find(
      (action) => action.payload?.selectedSubtypesAfterRez === "sentry",
    );

    expect(wallAction).toBeDefined();
    expect(sentryAction).toBeDefined();
    expect(
      corpIce?.effectiveRezActionResourceExchangeQuotes?.find(
        (entry) => entry.actionId === wallAction?.actionId,
      ),
    ).toMatchObject({
      quote: {
        complete: true,
        runnerBreakUnavailable: {
          reason: "no_visible_eligible_breaker",
        },
      },
    });
    expect(
      corpIce?.effectiveRezActionResourceExchangeQuotes?.find(
        (entry) => entry.actionId === sentryAction?.actionId,
      ),
    ).toMatchObject({
      quote: {
        complete: true,
        runnerBreak: {
          breakerDefinitionId: 252,
        },
      },
    });
    const exchangeRunnerView = getPlayerView(state, "runner");
    const concealedIce = exchangeRunnerView.servers.find((server) => server.id === "rd")
      ?.ice.find((ice) => !ice.known);
    expect(concealedIce).toMatchObject({ known: false });
    expect(concealedIce).not.toHaveProperty("effectiveRezActionResourceExchangeQuotes");
    const serialized = JSON.stringify(exchangeRunnerView);
    expect(serialized).not.toContain(JSON.stringify(iceId));
    expect(serialized).not.toContain("effectiveRezActionResourceExchangeQuotes");
    expect(serialized).not.toContain(JSON.stringify(wallAction!.actionId));
    expect(serialized).not.toContain(JSON.stringify(sentryAction!.actionId));
  });

  it("matches a deterministic rez with rezzed-only strength and subroutine modifiers", () => {
    let state = toRunnerTurn(
      createGameAfterSetup({
        seed: "fixed-ice-post-rez-state-parity",
        runnerDeck: DEMO_DECKS.demo_runner_001,
        corpDeck: DEMO_DECKS.demo_corp_001,
      }),
    );
    state.corp.credits = 20;
    const iceId = putCorpIceOnServer(state, "rd", 589);
    const antiquatedId = "post-rez-antiquated" as CardInstanceId;
    const tesseractId = "post-rez-tesseract" as CardInstanceId;
    const identity = state.cardInstances[state.corp.identity]!;
    state.cardInstances[antiquatedId] = {
      ...identity,
      definitionId: 562,
      owner: "corp",
      controller: "corp",
      faceup: true,
      rezzed: true,
      zone: { side: "corp", zone: "serverRoot", serverId: "rd" },
    };
    state.cardInstances[tesseractId] = {
      ...identity,
      definitionId: 582,
      owner: "corp",
      controller: "corp",
      faceup: true,
      rezzed: true,
      zone: { side: "corp", zone: "serverRoot", serverId: "rd" },
    };
    state.corp.servers
      .find((server) => server.id === "rd")!
      .root.push(antiquatedId, tesseractId);

    const projectedQuote = getPlayerView(state, "corp")
      .servers.find((server) => server.id === "rd")
      ?.ice.find((card) => card.instanceId === iceId)?.effectivePostRezRunQuote;

    expect(state.cardInstances[iceId]?.rezzed).toBe(false);
    expect(projectedQuote).toMatchObject({
      complete: true,
      effectiveRunQuote: {
        subroutines: expect.arrayContaining([
          expect.objectContaining({
            sourceDefinitionId: 582,
            type: "end_the_run_unless_runner_pays",
          }),
        ]),
      },
    });

    state = apply(
      state,
      "runner",
      (action) =>
        action.type === "start_run" && action.payload?.serverId === "rd",
    );
    state = apply(
      state,
      "corp",
      (action) => action.type === "rez_ice" && action.payload?.cardId === iceId,
    );
    const actuallyRezzedQuote = getPlayerView(state, "corp")
      .servers.find((server) => server.id === "rd")
      ?.ice.find((card) => card.instanceId === iceId)?.effectiveRunQuote;

    expect(state.cardInstances[iceId]?.rezzed).toBe(true);
    expect(
      projectedQuote?.complete && projectedQuote.effectiveRunQuote,
    ).toEqual(actuallyRezzedQuote);
  });

  it("keeps a choice-dependent credit replacement incomplete even during mandatory draw", () => {
    const state = createGameAfterSetup({ seed: "post-rez-credit-replacement" });
    const iceId = "post-rez-financial-snowbank" as CardInstanceId;
    state.cardInstances[iceId] = {
      ...state.cardInstances[state.corp.identity]!,
      instanceId: iceId,
      definitionId: 96,
      owner: "corp",
      controller: "corp",
      faceup: false,
      rezzed: false,
      zone: { side: "corp", zone: "serverIce", serverId: "rd" },
    };
    state.corp.servers.find((server) => server.id === "rd")!.ice.push(iceId);
    const firmId = "post-rez-investment-firm" as CardInstanceId;
    state.cardInstances[firmId] = {
      ...state.cardInstances[state.corp.identity]!,
      instanceId: firmId,
      definitionId: 541,
      owner: "corp",
      controller: "corp",
      faceup: true,
      rezzed: true,
      zone: { side: "corp", zone: "serverRoot", serverId: "rd" },
    };
    state.corp.servers.find((server) => server.id === "rd")!.root.push(firmId);
    const before = structuredClone(state);
    const quote = getPlayerView(state, "corp")
      .servers.find((server) => server.id === "rd")!
      .ice.find((ice) => ice.instanceId === iceId)!.effectivePostRezRunQuote;
    expect(quote).toMatchObject({
      complete: false,
      reason: "on_rez_lifecycle_projection_required",
    });
    expect(state).toEqual(before);
  });

  it("projects gain interception on an isolated debt object", () => {
    const state = toRunnerTurn(
      createGameAfterSetup({ seed: "post-rez-credit-debt" }),
    );
    const iceId = "post-rez-financial-snowbank" as CardInstanceId;
    state.cardInstances[iceId] = {
      ...state.cardInstances[state.corp.identity]!,
      instanceId: iceId,
      definitionId: 96,
      owner: "corp",
      controller: "corp",
      faceup: false,
      rezzed: false,
      zone: { side: "corp", zone: "serverIce", serverId: "rd" },
    };
    state.corp.servers.find((server) => server.id === "rd")!.ice.push(iceId);
    state.actionEconomy ??= {};
    state.actionEconomy.corpCreditForfeitDebt = { remaining: 2 } as NonNullable<
      NonNullable<typeof state.actionEconomy>["corpCreditForfeitDebt"]
    >;
    const before = structuredClone(state);
    expect(
      getPlayerView(state, "corp")
        .servers.find((server) => server.id === "rd")!
        .ice.find((ice) => ice.instanceId === iceId)!.effectivePostRezRunQuote,
    ).toMatchObject({
      complete: true,
      creditGainOnRez: {
        creditsBefore: state.corp.credits,
        creditGain: 1,
        creditsAfter: state.corp.credits + 1,
      },
    });
    expect(state).toEqual(before);
    expect(state.actionEconomy.corpCreditForfeitDebt?.remaining).toBe(2);
  });
  it.each([
    [72, 2],
    [74, 3],
    [90, 3],
    [96, 3],
    [103, 3],
  ])(
    "projects %s public credit lifecycle without changing the current state",
    (definitionId, gain) => {
      let state = toRunnerTurn(
        createGameAfterSetup({ seed: "on-rez-lifecycle-post-rez-quote" }),
      );
      state.corp.credits = 10;
      const iceId = "post-rez-snowbank" as CardInstanceId;
      state.cardInstances[iceId] = {
        ...state.cardInstances[state.corp.identity]!,
        instanceId: iceId,
        definitionId,
        owner: "corp",
        controller: "corp",
        faceup: false,
        rezzed: false,
        zone: { side: "corp", zone: "serverIce", serverId: "rd" },
      };
      state.corp.servers.find((server) => server.id === "rd")!.ice.push(iceId);
      const stateBeforeProjection = structuredClone(state);

      const corpIce = getPlayerView(state, "corp")
        .servers.find((server) => server.id === "rd")
        ?.ice.find((ice) => ice.instanceId === iceId);
      const lifecycleRunnerView = getPlayerView(state, "runner");
      const runnerIce = lifecycleRunnerView.servers.find((server) => server.id === "rd")
        ?.ice[0];
      expect(runnerIce).toMatchObject({ known: false });
      expect(JSON.stringify(lifecycleRunnerView)).not.toContain(JSON.stringify(iceId));
      expect(JSON.stringify(lifecycleRunnerView)).not.toContain("effectivePostRezRunQuote");

      expect(corpIce?.effectivePostRezRunQuote).toMatchObject({
        context: "installed_post_rez",
        cardId: iceId,
        iceDefinitionId: definitionId,
        targetServerId: "rd",
        projectedServerId: "rd",
        expiresAtStateVersion: state.stateVersion,
        complete: true,
        creditGainOnRez: {
          creditsBefore: 10,
          creditGain: Number(gain),
          creditsAfter: 10 + Number(gain),
        },
      });
      expect(runnerIce?.effectivePostRezRunQuote).toBeUndefined();
      expect(state).toEqual(stateBeforeProjection);

      const corpCreditsBeforeRez = state.corp.credits;
      state = apply(
        state,
        "runner",
        (action) =>
          action.type === "start_run" && action.payload?.serverId === "rd",
      );
      const rezAction = getLegalActions(state, "corp").find(
        (action) =>
          action.type === "rez_ice" && action.payload?.cardId === iceId,
      );
      if (!rezAction) throw new Error("Expected Snowbank rez action");
      const rezCreditCost = rezAction.costs.reduce(
        (sum, cost) => sum + Math.max(0, cost.credits ?? 0),
        0,
      );
      state = apply(
        state,
        "corp",
        (action) => action.actionId === rezAction.actionId,
      );

      expect(state.cardInstances[iceId]?.rezzed).toBe(true);
      const actualQuote = getPlayerView(state, "corp")
        .servers.find((server) => server.id === "rd")
        ?.ice.find((ice) => ice.instanceId === iceId)?.effectiveRunQuote;
      const projected = corpIce?.effectivePostRezRunQuote;
      expect(projected?.complete && projected.effectiveRunQuote).toEqual(
        actualQuote,
      );
      expect(state.corp.credits).toBe(
        corpCreditsBeforeRez - rezCreditCost + Number(gain),
      );
      const afterRunnerView = getPlayerView(state, "runner");
      expect(afterRunnerView.opponent.credits).toBe(state.corp.credits);
      expect(
        afterRunnerView.servers.find((server) => server.id === "rd")
          ?.ice.find((ice) => ice.instanceId === publicInstallationOf(state, iceId)),
      ).toMatchObject({ known: true, definitionId, effectiveRunQuote: { ...actualQuote, iceInstanceId: publicInstallationOf(state, iceId) } });

    },
  );

  it("keeps variable projections incomplete and quotes the exact approached fixed ICE", () => {
    let state = toRunnerTurn(
      createGameAfterSetup({
        seed: "incomplete-post-rez-run-quotes",
        runnerDeck: DEMO_DECKS.demo_runner_001,
        corpDeck: DEMO_DECKS.demo_corp_001,
      }),
    );
    const variableIceId = "variable-post-rez-ice" as CardInstanceId;
    state.cardInstances[variableIceId] = {
      ...state.cardInstances[state.corp.identity]!,
      definitionId: 83,
      owner: "corp",
      controller: "corp",
      faceup: false,
      rezzed: false,
      zone: { side: "corp", zone: "serverIce", serverId: "hq" },
    };
    state.corp.servers
      .find((server) => server.id === "hq")!
      .ice.push(variableIceId);
    const fixedIceId = putCorpIceOnServer(state, "rd", 589);

    expect(
      getPlayerView(state, "corp")
        .servers.find((server) => server.id === "hq")
        ?.ice.find((card) => card.instanceId === variableIceId)
        ?.effectivePostRezRunQuote,
    ).toMatchObject({
      complete: false,
      reason: "variable_rez_choice_required",
    });

    state = apply(
      state,
      "runner",
      (action) =>
        action.type === "start_run" && action.payload?.serverId === "rd",
    );
    expect(
      getPlayerView(state, "corp")
        .servers.find((server) => server.id === "rd")
        ?.ice.find((card) => card.instanceId === fixedIceId)
        ?.effectivePostRezRunQuote,
    ).toMatchObject({
      complete: true,
      cardId: fixedIceId,
      targetServerId: "rd",
      projectedServerId: "rd",
      expiresAtStateVersion: state.stateVersion,
      effectiveRunQuote: {
        iceInstanceId: fixedIceId,
        iceDefinitionId: 589,
      },
    });
  });

  it("projects structured post-bid link and trace-success-cancel support", () => {
    const state = toRunnerTurn(
      createGameAfterSetup({ seed: "runner-trace-window-support" }),
    );
    const source = state.cardInstances[state.runner.identity]!;
    const postBidSourceId = "trace-post-bid-source" as CardInstanceId;
    const cancelSourceId = "trace-cancel-source" as CardInstanceId;
    const repeatableSourceId = "trace-repeatable-source" as CardInstanceId;
    const rewardSourceId = "trace-reward-source" as CardInstanceId;
    const onceSourceId = "trace-once-source" as CardInstanceId;
    state.cardInstances[postBidSourceId] = {
      ...source,
      definitionId: 212,
      owner: "runner",
      controller: "runner",
      zone: { side: "runner", zone: "rig" },
    };
    state.cardInstances[cancelSourceId] = {
      ...source,
      definitionId: 187,
      owner: "runner",
      controller: "runner",
      zone: { side: "runner", zone: "rig" },
    };
    state.cardInstances[repeatableSourceId] = {
      ...source,
      definitionId: 215,
      owner: "runner",
      controller: "runner",
      zone: { side: "runner", zone: "rig" },
    };
    state.cardInstances[rewardSourceId] = {
      ...source,
      definitionId: 206,
      owner: "runner",
      controller: "runner",
      zone: { side: "runner", zone: "rig" },
    };
    state.cardInstances[onceSourceId] = {
      ...source,
      definitionId: 275,
      owner: "runner",
      controller: "runner",
      zone: { side: "runner", zone: "rig" },
    };
    state.runner.rig.resources.push(
      postBidSourceId,
      cancelSourceId,
      rewardSourceId,
    );
    state.runner.rig.programs.push(repeatableSourceId, onceSourceId);

    const traceSupport = getPlayerView(state, "runner").own
      .runnerTraceSupportQuote;

    expect(traceSupport?.postBidLinkOptions).toContainEqual(
      expect.objectContaining({
        sourceCardInstanceId: postBidSourceId,
        linkDelta: 3,
        activationCost: 0,
        trashSource: true,
        safeForAccess: true,
        useLimit: { kind: "once_per_trace" },
      }),
    );
    expect(traceSupport?.postBidLinkOptions).toContainEqual(
      expect.objectContaining({
        sourceCardInstanceId: repeatableSourceId,
        linkDelta: 1,
        activationCost: 1,
        useLimit: { kind: "repeatable_while_legal" },
      }),
    );
    expect(traceSupport?.postBidLinkOptions).toContainEqual(
      expect.objectContaining({
        sourceCardInstanceId: rewardSourceId,
        rewardCreditsOnAvoidTrace: 1,
        useLimit: { kind: "repeatable_while_legal" },
      }),
    );
    expect(traceSupport?.baseLinkOptions).toContainEqual(
      expect.objectContaining({
        sourceDefinitionId: 206,
        rewardCreditsOnAvoidTrace: 1,
      }),
    );
    expect(traceSupport?.postBidLinkOptions).toContainEqual(
      expect.objectContaining({
        sourceCardInstanceId: onceSourceId,
        useLimit: { kind: "once_per_trace" },
      }),
    );
    expect(traceSupport?.traceSuccessCancelOptions).toContainEqual(
      expect.objectContaining({
        sourceCardInstanceId: cancelSourceId,
        activationCost: 3,
        trashSource: true,
      }),
    );

    state.trace = {
      traceId: 1,
      sourceCardInstanceId: state.corp.identity,
      sourceDefinitionId:
        state.cardInstances[state.corp.identity]!.definitionId,
      traceLimit: 2,
      status: "post_bid_link",
      successEffect: { type: "add_tag", amount: 1 },
      postBidLinkSourceIds: [onceSourceId],
    };
    expect(
      getPlayerView(state, "runner").own.runnerTraceSupportQuote
        ?.postBidLinkOptions,
    ).not.toContainEqual(
      expect.objectContaining({ sourceCardInstanceId: onceSourceId }),
    );
  });

  it("projects Hell's Run trace credits from its restricted-credit contract", () => {
    const state = toRunnerTurn(
      createGameAfterSetup({ seed: "hells-run-structured-trace-credit" }),
    );
    const sourceId = "hells-run-trace-credit" as CardInstanceId;
    state.cardInstances[sourceId] = {
      ...state.cardInstances[state.runner.identity]!,
      definitionId: 376,
      owner: "runner",
      controller: "runner",
      zone: { side: "runner", zone: "rig" },
      counters: { bit: 1 },
    };
    state.runner.rig.resources.push(sourceId);

    expect(
      getPlayerView(state, "runner").own.runnerTraceSupportQuote
        ?.traceCreditSources,
    ).toContainEqual({
      sourceCardInstanceId: sourceId,
      sourceDefinitionId: 376,
      amount: 1,
      isStealth: false,
    });
  });

  it("ignores installed non-trace abilities while projecting trace support", () => {
    const state = toRunnerTurn(
      createGameAfterSetup({ seed: "non-trace-ability-trace-quote" }),
    );
    const sourceId = "crash-space-trace-quote" as CardInstanceId;
    state.cardInstances[sourceId] = {
      ...state.cardInstances[state.runner.identity]!,
      definitionId: 48,
      owner: "runner",
      controller: "runner",
      zone: { side: "runner", zone: "rig" },
    };
    state.runner.rig.resources.push(sourceId);

    expect(() => getPlayerView(state, "runner")).not.toThrow();
    const traceSupport = getPlayerView(state, "runner").own
      .runnerTraceSupportQuote;
    expect(traceSupport?.postBidLinkOptions).not.toContainEqual(
      expect.objectContaining({ sourceCardInstanceId: sourceId }),
    );
    expect(traceSupport?.traceSuccessCancelOptions).not.toContainEqual(
      expect.objectContaining({ sourceCardInstanceId: sourceId }),
    );
  });

  it("fails loudly for a trace-window ability with an invalid trace cost", () => {
    const state = toRunnerTurn(
      createGameAfterSetup({ seed: "invalid-trace-window-cost" }),
    );
    const sourceId = "invalid-trace-window-source" as CardInstanceId;
    state.cardInstances[sourceId] = {
      ...state.cardInstances[state.runner.identity]!,
      definitionId: 48,
      owner: "runner",
      controller: "runner",
      zone: { side: "runner", zone: "rig" },
    };
    state.runner.rig.resources.push(sourceId);

    const definitionId = 48;
    const originalImplementation =
      TEST_CARD_IMPLEMENTATIONS_BY_DEFINITION_ID[definitionId];
    if (!originalImplementation)
      throw new Error("Missing Crash Space implementation");
    TEST_CARD_IMPLEMENTATIONS_BY_DEFINITION_ID[definitionId] = {
      ...originalImplementation,
      abilities: [
        {
          kind: "activated",
          timing: "trace_post_bid_link_window",
          costs: [{ kind: "action", amount: 1 }],
          label: "Invalid trace-window cost",
          effects: [
            {
              kind: "increase_trace_link",
              amount: 1,
              visibility: "public",
            },
          ],
        },
      ],
    };
    try {
      expect(() => getPlayerView(state, "runner")).toThrow(
        "Trace CardImplementation ability supports nonnegative credit and optional source costs.",
      );
    } finally {
      TEST_CARD_IMPLEMENTATIONS_BY_DEFINITION_ID[definitionId] =
        originalImplementation;
    }
  });

  it("projects public during-run ICE rez support as a server status", () => {
    const state = toRunnerTurn(
      createGameAfterSetup({ seed: "during-run-ice-rez-support-status" }),
    );
    const sourceId = "olivia-salazar" as CardInstanceId;
    const source = state.cardInstances[state.runner.identity]!;
    const rd = state.corp.servers.find((server) => server.id === "rd");
    if (!rd) throw new Error("Missing R&D server");
    state.cardInstances[sourceId] = {
      ...source,
      definitionId: 575,
      owner: "corp",
      controller: "corp",
      zone: { side: "corp", zone: "serverRoot", serverId: "rd" },
      faceup: true,
      rezzed: true,
    };
    rd.root.push(sourceId);

    const statuses = getPlayerView(state, "runner").servers.find(
      (server) => server.id === "rd",
    )?.statuses;

    expect(statuses).toContainEqual(
      expect.objectContaining({
        kind: "during_run_ice_rez_support",
        sourceCardInstanceId: publicInstallationOf(state, sourceId),
        costModel: "half_rez_cost_rounded_down",
        target: "unrezzed_ice_on_this_fort",
      }),
    );
  });

  it("projects an authoritative quote with explicit trace bases for every playable ICE", () => {
    const state = toRunnerTurn(
      createGameAfterSetup({ seed: "all-playable-ice-run-quotes" }),
    );
    const server = state.corp.servers.find(
      (candidate) => candidate.id === "rd",
    );
    const sourceInstance = Object.values(state.cardInstances)[0];
    if (!server || !sourceInstance)
      throw new Error("Missing audit fixture state");
    const playableIce = Object.values(CARD_DEFINITIONS_BY_ID).filter(
      (definition) =>
        definition.implementationStatus === "playable_mvp" &&
        definition.type === "ice",
    );

    expect(playableIce.length).toBeGreaterThan(0);
    for (const definition of playableIce) {
      const iceId = `authoritative-quote-${definition.id}` as CardInstanceId;
      state.cardInstances[iceId] = {
        ...sourceInstance,
        instanceId: iceId,
        definitionId: definition.id,
        owner: "corp",
        controller: "corp",
        zone: { side: "corp", zone: "serverIce", serverId: "rd" },
        faceup: true,
        rezzed: true,
      };
      server.ice = [iceId];

      const ice = getPlayerView(state, "runner")
        .servers.find((candidate) => candidate.id === "rd")
        ?.ice.find((card) => card.instanceId === publicInstallationOf(state, iceId));
      const quote = ice?.effectiveRunQuote;

      expect(
        quote,
        `${definition.title}: fehlender authoritative Quote`,
      ).toBeDefined();
      expect(quote?.effectiveStrength).toBeTypeOf("number");
      for (const subroutine of quote?.subroutines ?? []) {
        expect(
          subroutine.sourceDefinitionId,
          `${definition.title}: fehlende Subroutinenquelle`,
        ).toBeDefined();
        expect(
          subroutine.sourceTitle,
          `${definition.title}: fehlender Subroutinentitel`,
        ).toBeDefined();
        if (subroutine.type === "initiate_trace") {
          expect(
            subroutine.traceLimit,
            `${definition.title}: fehlende explizite Trace-Basis`,
          ).toBeTypeOf("number");
        }
      }
    }
  });

  it("projects Vapor Ops counter-bank evidence only to the Corp", () => {
    const state = originalsetReorderCounterRunlockGame(
      "vapor-counter-bank-projection",
    );
    const vaporId = moveCorpCardToHq(state, 559);

    const hqVapor = getPlayerView(state, "corp").own.gripOrHq.find(
      (card) => card.instanceId === vaporId,
    );
    expect(hqVapor?.counterBankPreparationQuote).toEqual({
      schemaVersion: "corp-counter-bank-preparation-quote-v1",
      context: "corp_counter_bank_preparation",
      sourceCardId: vaporId,
      expiresAtStateVersion: state.stateVersion,
      location: { kind: "corp_hq" },
      advancementCounters: 0,
      advanceableBeforeRez: true,
      activatedAbilitiesRequireRez: true,
      cashout: {
        advancementCounterCost: 1,
        creditGain: 1,
        actionCost: 0,
      },
      transfer: {
        actionCost: 1,
        minimumSourceCounters: 1,
        source: "source_card",
        target: "chosen_installed_advanceable_card",
        maximum: "all",
      },
    });

    putCorpRootInRemote(state, 559);
    state.cardInstances[vaporId]!.advancementCounters = 3;
    const rootVapor = getPlayerView(state, "corp")
      .servers.find((server) => server.id === "r1")
      ?.root.find((card) => card.instanceId === vaporId);
    expect(rootVapor?.counterBankPreparationQuote).toMatchObject({
      sourceCardId: vaporId,
      location: { kind: "installed_root", serverId: "r1" },
      advancementCounters: 3,
    });
    expect(JSON.stringify(getPlayerView(state, "runner"))).not.toContain(
      "counterBankPreparationQuote",
    );
  });

  it("certifies next-turn agenda cash after using surplus unrestricted Corp clicks", () => {
    const state = toRunnerTurn(
      createGameAfterSetup({
        seed: "corp-score-continuation-quote",
        runnerDeck: DEMO_DECKS.demo_runner_001,
        corpDeck: DEMO_DECKS.demo_corp_001,
      }),
    );
    const agendaId = putCorpRootInRemote(state, 588);
    state.cardInstances[agendaId]!.advancementCounters = 2;

    const corpAgenda = getPlayerView(state, "corp")
      .servers.flatMap((server) => server.root)
      .find((card) => card.instanceId === agendaId);
    const runnerView = getPlayerView(state, "runner");

    expect(corpAgenda?.scoreContinuationQuote).toEqual({
      context: "installed_agenda",
      agendaCardId: agendaId,
      serverId: "r1",
      expiresAtStateVersion: state.stateVersion,
      complete: true,
      remainingAdvancementCounters: 1,
      advancementCreditCostPerCounter: 1,
      advancementClickCostPerCounter: 1,
      scoreActionCreditCost: 0,
      scoreActionClickCost: 0,
      nextCorpTurnGuaranteedFlexibleClicks: 3,
      freeCreditClicksAfterAdvancement: 2,
      certifiedCreditGainFromFreeClicks: 2,
      creditsRequiredBeforeNextCorpTurn: 0,
      terminalScore: false,
    });
    expect(JSON.stringify(runnerView)).not.toContain("scoreContinuationQuote");

    for (const [remaining, net, reserve] of [
      [1, 1, 0],
      [2, 0, 1],
      [3, 0, 1],
    ] as const) {
      state.actionEconomy = {
        ...state.actionEconomy,
        corpCreditForfeitDebt: { remaining },
      };
      const view = getPlayerView(state, "corp");
      expect(view.own.corpCreditGainDebt).toBe(remaining);
      expect(
        view.servers
          .flatMap((server) => server.root)
          .find((card) => card.instanceId === agendaId)?.scoreContinuationQuote,
      ).toMatchObject({
        complete: true,
        freeCreditClicksAfterAdvancement: 2,
        certifiedCreditGainFromFreeClicks: net,
        creditsRequiredBeforeNextCorpTurn: reserve,
      });
      expect(JSON.stringify(getPlayerView(state, "runner"))).not.toContain(
        "scoreContinuationQuote",
      );
    }
  });

  it("projects a side-safe temporary return marker only while the program remains installed", () => {
    const state = toRunnerTurn(
      createGameAfterSetup({
        seed: "temporary-return-view-marker",
        runnerDeck: DEMO_DECKS.demo_runner_001,
        corpDeck: DEMO_DECKS.demo_corp_001,
      }),
    );
    const programId = moveRunnerCardToGrip(state, 591);
    removeEverywhere(state, programId);
    state.runner.rig.programs.push(programId);
    state.cardInstances[programId]!.zone = {
      side: "runner",
      zone: "rig",
    };
    state.temporaryProgramInstallReturns = [
      {
        cardId: programId,
        sourceCardDefinitionId: 322,
      },
    ];

    const runnerProgram = getPlayerView(state, "runner").own.rig?.find(
      (card) => card.instanceId === programId,
    );
    const corpProgram = getPlayerView(state, "corp").opponent.rig?.find(
      (card) => card.instanceId === publicInstallationOf(state, programId),
    );
    expect(runnerProgram?.lifecycleMarkers).toEqual([
      {
        kind: "temporary_return_to_grip",
        label: "Sneak Preview",
        detail: "Am Runner-Zugende zurück auf die Hand, falls noch installiert",
      },
    ]);
    expect(corpProgram).not.toHaveProperty("lifecycleMarkers");

    removeEverywhere(state, programId);
    state.runner.heap.push(programId);
    state.cardInstances[programId]!.zone = {
      side: "runner",
      zone: "heap",
    };
    const trashedProgram = getPlayerView(
      state,
      "runner",
    ).own.heapOrArchives.find((card) => card.instanceId === programId);
    expect(trashedProgram).not.toHaveProperty("lifecycleMarkers");

    removeEverywhere(state, programId);
    state.runner.grip.push(programId);
    state.cardInstances[programId]!.zone = {
      side: "runner",
      zone: "grip",
    };
    const returnedProgram = getPlayerView(state, "runner").own.gripOrHq.find(
      (card) => card.instanceId === programId,
    );
    expect(returnedProgram).not.toHaveProperty("lifecycleMarkers");

    removeEverywhere(state, programId);
    state.runner.rig.programs.push(programId);
    state.cardInstances[programId]!.zone = {
      side: "runner",
      zone: "rig",
    };
    state.temporaryProgramInstallReturns = [];
    const clearedProgram = getPlayerView(state, "runner").own.rig?.find(
      (card) => card.instanceId === programId,
    );
    expect(clearedProgram).not.toHaveProperty("lifecycleMarkers");
  });

  it("projects a public delayed ICE-trash marker while the known installed source is pending", () => {
    const state = toRunnerTurn(
      createGameAfterSetup({
        seed: "delayed-corp-ice-trash-view-marker",
        runnerDeck: DEMO_DECKS.demo_runner_001,
        corpDeck: DEMO_DECKS.demo_corp_001,
      }),
    );
    const iceId = putCorpIceOnServer(state, "rd", 589);
    state.cardInstances[iceId]!.rezzed = true;
    state.runnerTurnFlags = {
      ...(state.runnerTurnFlags ?? {
        stoleAgendaThisTurn: false,
        stoleAgendaLastTurn: false,
      }),
      delayedCorpInstalledCardTrashAtTurnEndIds: [iceId],
    };

    const runnerIce = getPlayerView(state, "runner")
      .servers.find((server) => server.id === "rd")
      ?.ice.find((card) => card.instanceId === publicInstallationOf(state, iceId));
    const corpIce = getPlayerView(state, "corp")
      .servers.find((server) => server.id === "rd")
      ?.ice.find((card) => card.instanceId === iceId);
    expect(runnerIce?.lifecycleMarkers).toEqual([
      {
        kind: "scheduled_trash_at_runner_turn_end",
        label: "Verzögerter Trash",
        detail: "Am Ende dieses Runner-Zugs trashen",
      },
    ]);
    expect(corpIce?.lifecycleMarkers).toEqual(runnerIce?.lifecycleMarkers);

    state.runnerTurnFlags.delayedCorpInstalledCardTrashAtTurnEndIds = [];
    expect(
      getPlayerView(state, "runner")
        .servers.find((server) => server.id === "rd")
        ?.ice.find((card) => card.instanceId === publicInstallationOf(state, iceId)),
    ).not.toHaveProperty("lifecycleMarkers");
  });

  it("keeps the Corp's two Archives lists distinct and the Runner's pile filtered", () => {
    const state = createGameAfterSetup({
      seed: "archives-list",
      runnerDeck: DEMO_DECKS.demo_runner_001,
      corpDeck: DEMO_DECKS.demo_corp_001,
    });
    const agenda = moveCorpCardToArchives(state, 588, true);
    const hidden = moveCorpCardToArchives(state, 596, false);
    const before = hashState(state);
    const corp = getPlayerView(state, "corp");
    const pile = corp.servers.find((fort) => fort.id === "archives")!.root;
    expect(pile).toEqual(
      [hidden, agenda].map((id) => visibleCorpCard(state, id, "corp", "root")),
    );
    expect(corp.own.heapOrArchives).toEqual(pile);
    expect(corp.own.heapOrArchives).not.toBe(pile);
    expect(corp.own.heapOrArchives[0]).not.toBe(pile[0]);
    const runner = getPlayerView(state, "runner");
    expect(runner.servers.find((fort) => fort.id === "archives")!.root).toEqual([
      expect.objectContaining({
        definitionId: 588,
        effectiveStealCostQuote: expect.objectContaining({ serverId: "archives" }),
      }),
    ]);
    expect(hashState(state)).toBe(before);
  });

  it("does not leak hidden Corp card titles into the Runner view or public events", () => {
    let state = toRunnerTurn(
      createGameAfterSetup({
        seed: "visibility",
        runnerDeck: DEMO_DECKS.demo_runner_001,
        corpDeck: DEMO_DECKS.demo_corp_001,
      }),
    );
    moveRunnerCardToGrip(state, 600);
    moveCorpCardToHq(state, 588);
    moveCorpCardToArchives(state, 596);
    putCorpIceOnServer(state, "rd", 589);
    putCorpRootInRemote(state, 594);
    const advancedAgendaId = putCorpRootInRemote(state, 588);
    if (!state.cardInstances[advancedAgendaId])
      throw new Error("Missing advanced hidden agenda fixture");
    state.cardInstances[advancedAgendaId].advancementCounters = 5;

    const stateHashBeforeViews = hashState(state);
    const runnerView = getPlayerView(state, "runner");
    const corpView = getPlayerView(state, "corp");
    const serialized = JSON.stringify(runnerView);
    const knownRunnerCard = runnerView.own.gripOrHq.find(
      (card) => card.definitionId === 600,
    );

    expect(knownRunnerCard?.rulesText).toBe(
      CARD_DEFINITIONS_BY_ID[600]!.rulesText,
    );
    for (const id of [588, 589, 594] as const) {
      const hidden = CARD_DEFINITIONS_BY_ID[id]!;
      expect(serialized).not.toContain(hidden.title);
      expect(serialized).not.toContain(hidden.rulesText);
    }
    const hiddenIds = [
      ...state.corp.hq,
      ...state.corp.servers.flatMap((server) => [...server.ice, ...server.root]),
    ].filter((id) => !state.cardInstances[id]!.faceup);
    expect(hiddenIds).toContain(advancedAgendaId);
    for (const hiddenId of hiddenIds) {
      expect(serialized).not.toContain(JSON.stringify(hiddenId));
      expect(JSON.stringify(runnerView.publicEvents)).not.toContain(
        JSON.stringify(hiddenId),
      );
    }
    expect(corpView.own.gripOrHq.map((card) => card.instanceId)).toEqual(
      state.corp.hq,
    );
    const runnerHiddenAdvancedRoot = runnerView.servers
      .flatMap((server) => server.root)
      .find((card) => card.advancementCounters === 5);
    expect(runnerHiddenAdvancedRoot).toMatchObject({
      known: false,
      rezzed: false,
      advancementCounters: 5,
      counterDisplays: [
        {
          id: "advancement",
          amount: 5,
          displayKind: "advancement",
          label: "Entwicklung",
          ariaLabel: "5 öffentliche Advancement-Counter",
          usageHint: "score_modifier",
        },
      ],
    });
    expect(runnerHiddenAdvancedRoot).not.toHaveProperty("title");
    expect(runnerHiddenAdvancedRoot).not.toHaveProperty("definitionId");
    expect(runnerHiddenAdvancedRoot).not.toHaveProperty("type");
    expect(runnerHiddenAdvancedRoot).not.toHaveProperty(
      "advancementRequirement",
    );
    expect(runnerHiddenAdvancedRoot).not.toHaveProperty("agendaPoints");
    const corpAdvancedRoot = corpView.servers
      .flatMap((server) => server.root)
      .find((card) => card.instanceId === advancedAgendaId);
    expect(corpAdvancedRoot).toMatchObject({
      known: true,
      title: "Simple Agenda",
      advancementCounters: 5,
      advancementRequirement: 3,
      agendaPoints: 2,
      counterDisplays: [
        {
          id: "advancement",
          amount: 5,
          displayKind: "advancement",
          label: "Entwicklung",
          ariaLabel: "5 öffentliche Advancement-Counter",
          usageHint: "score_modifier",
        },
      ],
    });
    expect(hashState(state)).toBe(stateHashBeforeViews);
    expect(runnerView.opponent.handCount).toBe(state.corp.hq.length);
    expect(runnerView.opponent.deckCount).toBe(state.corp.rd.length);
    expect(runnerView.opponent.discardCount).toBe(state.corp.archives.length);
    expect(
      runnerView.servers.some((server) =>
        server.ice.some((card) => !card.known),
      ),
    ).toBe(true);
    expect(JSON.stringify(runnerView.publicEvents)).not.toContain(
      "Simple Agenda",
    );
  });

  it("projects a source-bound run restriction on the affected server", () => {
    const state = createGameAfterSetup({
      seed: "roving-submarine-run-lock-view",
      runnerDeck: ONR_V1_9_19_AGENDA_OVERADVANCE_RUNNER_DECK,
      corpDeck: ONR_V1_9_19_AGENDA_OVERADVANCE_CORP_DECK,
    });
    const rovingId = putCorpRootInRemote(state, 580);
    const roving = state.cardInstances[rovingId]!;
    roving.rezzed = true;
    roving.faceup = true;
    roving.counters = {};

    const lockedRunnerServer = getPlayerView(state, "runner").servers.find(
      (server) => server.id === "r1",
    );
    const lockedCorpServer = getPlayerView(state, "corp").servers.find(
      (server) => server.id === "r1",
    );
    expect(lockedRunnerServer?.statuses).toEqual([
      {
        id: `server_status:r1:run_prohibited:${publicInstallationOf(state, rovingId)}:fort_activity_gate`,
        kind: "run_prohibited",
        scope: "target_server",
        reason: "required_corp_activity_during_latest_corp_turn_missing",
        targetServerId: "r1",
        sourceCardInstanceId: publicInstallationOf(state, rovingId),
        sourceAbilityId: "fort_activity_gate",
        sourceTitle: "Roving Submarine",
        sourceSide: "corp",
      },
    ]);
    expect(lockedCorpServer?.statuses).toEqual([{
      ...lockedRunnerServer!.statuses![0],
      id: `server_status:r1:run_prohibited:${rovingId}:fort_activity_gate`,
      sourceCardInstanceId: rovingId,
    }]);

    state.corpTurnFlags = {
      ...state.corpTurnFlags!,
      scoredBlackOpsAgendaThisTurn: false,
      scoredBlackOpsAgendaLastTurn: false,
      fortActivityServerIdsSinceCorpTurnStart: ["r1"],
    };
    const allowedRunnerServer = getPlayerView(state, "runner").servers.find(
      (server) => server.id === "r1",
    );
    expect(allowedRunnerServer?.statuses).toBeUndefined();

    roving.rezzed = false;
    roving.faceup = false;
    roving.counters = {};
    const hiddenRunnerCard = getPlayerView(state, "runner")
      .servers.find((server) => server.id === "r1")
      ?.root.at(0);
    expect(hiddenRunnerCard).toMatchObject({ known: false, rezzed: false });
    expect(hiddenRunnerCard).not.toHaveProperty("title");
    expect(
      getPlayerView(state, "runner").servers.find(
        (server) => server.id === "r1",
      )?.statuses,
    ).toBeUndefined();
  });

  it("projects a server-bound stealth-payment restriction from a rezzed root", () => {
    const state = toRunnerTurn(
      MECHANIC_SMOKE_GAMES.assetNodeEffects("v1918-stealth-block"),
    );
    const surveillanceId = putCorpRootInRemote(state, 585);
    state.cardInstances[surveillanceId]!.rezzed = true;
    state.cardInstances[surveillanceId]!.faceup = true;

    const server = getPlayerView(state, "runner").servers.find(
      (candidate) => candidate.id === "r1",
    );

    expect(server?.statuses).toContainEqual(
      expect.objectContaining({
        kind: "run_payment_restriction",
        restriction: "runner_stealth_bit_payment_sources",
        sourceCardInstanceId: publicInstallationOf(state, surveillanceId),
      }),
    );
  });

  it.each([
    [426, 2, "agenda_points"],
    [65, 3, "start_of_corp_turn_actions"],
    [66, 2, "start_of_corp_turn_credits"],
  ] as const)(
    "projects the authoritative overadvance contract for %s",
    (definitionId, threshold, reward) => {
      expect(
        overadvanceViewFields(cardImplementationForDefinitionId(definitionId)),
      ).toEqual({
        overadvanceThreshold: threshold,
        overadvanceReward: reward,
      });
    },
  );

  it("identifies public exposure of an unrezzed remote root in both player views", () => {
    const state = createGameAfterSetup({
      seed: "public-remote-root-exposure",
      runnerDeck: DEMO_DECKS.demo_runner_004,
      corpDeck: DEMO_DECKS.demo_corp_004,
    });
    const id = putCorpRootInRemote(state, 606);
    const instance = state.cardInstances[id]!;
    const rootCard = (side: "corp" | "runner") =>
      getPlayerView(state, side).servers.find((server) => server.id === "r1")!
        .root[0]!;
    const exposure = () =>
      (["corp", "runner"] as const).map(
        (side) => rootCard(side).publiclyExposedInRoot,
      );
    const hiddenRunnerView = () => getPlayerView(state, "runner");
    expect(rootCard("corp")).toMatchObject({ known: true, instanceId: id, definitionId: 606 });
    expect(rootCard("runner").known).toBe(false);
    expect(JSON.stringify(hiddenRunnerView())).not.toContain(JSON.stringify(id));
    expect(exposure()).toEqual([undefined, undefined]);

    instance.faceup = true;
    expect(exposure()).toEqual([true, true]);
    expect(rootCard("runner")).toMatchObject({ known: true, instanceId: publicInstallationOf(state, id), definitionId: 606 });
    instance.faceup = false;
    state.spyCountersByServer = { r1: 1 };
    expect(exposure()).toEqual([true, true]);
    expect(rootCard("runner")).toMatchObject({ known: true, instanceId: publicInstallationOf(state, id), definitionId: 606 });
    state.spyCountersByServer = {};
    expect(exposure()).toEqual([undefined, undefined]);
    expect(rootCard("runner").known).toBe(false);
    expect(JSON.stringify(hiddenRunnerView())).not.toContain(JSON.stringify(id));
  });

  it("keeps mixed remote root order accessible without leaking hidden root types before access", () => {
    let state = toRunnerTurn(
      createGameAfterSetup({
        seed: "remote-root-hidden-order",
        runnerDeck: DEMO_DECKS.demo_runner_004,
        corpDeck: DEMO_DECKS.demo_corp_004,
      }),
    );
    state.runner.credits = 20;
    const firstUpgradeId = moveCorpCardToHq(state, 606);
    const secondUpgradeId = moveCorpCardCopyToHq(state, 606);
    const rezzedNodeId = moveCorpCardToHq(state, 594);
    let remote = state.corp.servers.find((server) => server.id === "r1");
    if (!remote) {
      remote = {
        id: "r1",
        kind: "remote",
        label: "Remote 1",
        ice: [],
        root: [],
      };
      state.corp.servers.push(remote);
    }
    const remoteServer = remote;
    const installRoot = (cardId: CardInstanceId, rezzed: boolean) => {
      removeEverywhere(state, cardId);
      remoteServer.root.push(cardId);
      state.cardInstances[cardId] = {
        ...state.cardInstances[cardId]!,
        zone: { side: "corp", zone: "serverRoot", serverId: "r1" },
        faceup: rezzed,
        rezzed,
      };
    };
    installRoot(firstUpgradeId, false);
    installRoot(rezzedNodeId, true);
    installRoot(secondUpgradeId, false);
    const initial = structuredClone(state);
    const replayStart = state.eventLog.length;

    const hiddenBeforeView = getPlayerView(state, "runner");
    const runnerRemoteBefore = hiddenBeforeView.servers.find(
      (server) => server.id === "r1",
    );
    for (const hidden of [firstUpgradeId, secondUpgradeId]) {
      expect(JSON.stringify(hiddenBeforeView)).not.toContain(JSON.stringify(hidden));
      expect(JSON.stringify(hiddenBeforeView.publicEvents)).not.toContain(
        JSON.stringify(hidden),
      );
    }
    const corpRootBefore = getPlayerView(state, "corp").servers.find(
      (server) => server.id === "r1",
    )?.root;
    expect(corpRootBefore?.map((card) => card.instanceId)).toEqual([
      firstUpgradeId, rezzedNodeId, secondUpgradeId,
    ]);
    expect(runnerRemoteBefore?.root).toHaveLength(3);
    expect(runnerRemoteBefore?.root[0]).toMatchObject({
      known: false,
      rezzed: false,
    });
    expect(runnerRemoteBefore?.root[0]).not.toHaveProperty("definitionId");
    expect(runnerRemoteBefore?.root[0]).not.toHaveProperty("type");
    expect(runnerRemoteBefore?.root[1]).toMatchObject({
      known: true,
      definitionId: 594,
      type: "asset",
      rezzed: true,
    });
    expect(runnerRemoteBefore?.root[2]).toMatchObject({
      known: false,
      rezzed: false,
    });
    expect(runnerRemoteBefore?.root[2]).not.toHaveProperty("definitionId");
    expect(runnerRemoteBefore?.root[2]).not.toHaveProperty("type");
    expect(
      JSON.stringify(getPlayerView(state, "runner").publicEvents),
    ).not.toContain(606);

    state = apply(
      state,
      "runner",
      (action) =>
        action.type === "start_run" && action.payload?.serverId === "r1",
    );
    expect(getPlayerView(state, "runner").run?.runId).toBe(state.run?.runId);
    expect(getPlayerView(state, "corp").run?.runId).toBe(state.run?.runId);
    state = passRootRezWindowBeforeAccessIfOpen(state);

    expect(
      state.run?.breach?.queue.map((entry) => entry.cardInstanceId),
    ).toEqual([firstUpgradeId, rezzedNodeId, secondUpgradeId]);
    expect(
      JSON.stringify(getPlayerView(state, "runner").publicEvents),
    ).not.toContain(606);

    state = apply(state, "runner", (action) => action.type === "access_card");
    expect(
      getPlayerView(state, "runner").servers.find(
        (server) => server.id === "r1",
      )?.root[0],
    ).toMatchObject({
      instanceId: publicInstallationOf(state, firstUpgradeId),
      known: true,
      definitionId: 606,
      rezzed: false,
    });
    expect(state.cardInstances[firstUpgradeId]?.faceup).toBe(false);
    state = apply(state, "runner", (action) => action.type === "decline_trash");
    const runnerRemoteBetweenAccesses = getPlayerView(
      state,
      "runner",
    ).servers.find((server) => server.id === "r1");
    expect(runnerRemoteBetweenAccesses?.root[0]).toMatchObject({
      instanceId: publicInstallationOf(state, firstUpgradeId),
      known: true,
      definitionId: 606,
      rezzed: false,
    });
    expect(runnerRemoteBetweenAccesses?.root[0]).not.toHaveProperty(
      "publiclyExposedInRoot",
    );
    expect(runnerRemoteBetweenAccesses?.root[2]).toMatchObject({
      known: false,
      rezzed: false,
    });
    expect(JSON.stringify(getPlayerView(state, "runner"))).not.toContain(
      JSON.stringify(secondUpgradeId),
    );
    const betweenAccessActions = getLegalActions(state, "runner");
    expect(betweenAccessActions.map((action) => action.type)).toEqual([
      "access_card",
    ]);
    expect(getLegalActions(state, "corp")).toEqual([]);
    const staleAccess = applyAction(state, {
      matchId: state.matchId,
      side: "runner",
      actionId: betweenAccessActions[0]!.actionId,
      clientKnownStateVersion: state.stateVersion - 1,
      idempotencyKey: "remote-root-between-access-stale",
    });
    expect(staleAccess.ok).toBe(false);
    state = apply(state, "runner", (action) => action.type === "access_card");
    state = apply(state, "runner", (action) => action.type === "decline_trash");
    state = apply(state, "runner", (action) => action.type === "access_card");
    state = apply(state, "runner", (action) => action.type === "decline_trash");

    expect(state.run).toBeUndefined();
    const runnerRemoteAfter = getPlayerView(state, "runner").servers.find(
      (server) => server.id === "r1",
    );
    expect(runnerRemoteAfter?.root[0]).toMatchObject({
      known: false,
      rezzed: false,
    });
    expect(runnerRemoteAfter?.root[2]).toMatchObject({
      known: false,
      rezzed: false,
    });
    expect(runnerRemoteAfter?.root[0]?.instanceId).not.toBe(firstUpgradeId);
    expect(runnerRemoteAfter?.root[2]?.instanceId).not.toBe(secondUpgradeId);
    expect(state.cardInstances[firstUpgradeId]?.faceup).toBe(false);
    expect(state.cardInstances[secondUpgradeId]?.faceup).toBe(false);
    const accessEvents = state.eventLog
      .slice(replayStart)
      .filter((event) => event.publicPayload.actionType === "access_card");
    expect(
      accessEvents.map((event) => event.publicPayload.cardDefinitionId),
    ).toEqual([606, 594, 606]);
    const replay = replayEvents(initial, state.eventLog.slice(replayStart));
    expect(replay.ok).toBe(true);
    expect(replay.actualFinalStateHash).toBe(hashState(state));
    expect(validateGameState(state).ok).toBe(true);
  });
});
