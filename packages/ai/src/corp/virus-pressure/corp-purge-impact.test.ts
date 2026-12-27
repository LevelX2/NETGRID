import { syntheticCardDefinitionId } from "@netgrid/engine/test-fixtures/synthetic-card-definition-id";
import {
  applyAction,
  createGame,
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
} from "@netgrid/engine";
import { buildActionSemanticCandidates } from "../../action-semantic-candidate";
import { RealEngineFixtureBuilder } from "../../evaluation/real-engine-fixture-builder";
import { scoreCorpAgendaForTest } from "../../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import { instantiatePlanProposal } from "../../plans/plan-instance";
import type { PlanSchedulerContext } from "../../plans/plan-scheduler";
import { createCorpVirusPressureModule } from "./virus-pressure-plan-module";
import { buildCorpVirusPressureSignals } from "./virus-pressure-signals";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";
import {
  ORIGINALSET_DEFAULT_DECKS,
  type AiDecisionInput,
  type CardInstanceId,
  type GameState,
  type LegalAction,
  type VisibleCard,
} from "@netgrid/shared";
import { describe, expect, it, vi } from "vitest";
import { createCorpPurgeImpactEvaluator } from "./corp-purge-impact";

describe("Corp purge impact", () => {
  it("reads installed ICE counters once and only for an offer that can remove them", () => {
    const input = inputWithRunnerVirusCounters({ tax: 2 });
    const ice = input.playerView.servers.find((server) => server.id === "rd")!
      .ice[0]!;
    const counters = vi.fn(() => ({ pattel: 2 }));
    Object.defineProperty(ice, "counters", { get: counters });
    const assess = createCorpPurgeImpactEvaluator(input);
    expect(assess(runnerVirusPurgeAction())?.activeCounterTotal).toBe(2);
    expect(counters).not.toHaveBeenCalled();
    expect(assess(purgeAction())?.activeCounterTotal).toBe(4);
    expect(assess(purgeAction())?.activeCounterTotal).toBe(4);
    expect(counters).toHaveBeenCalledTimes(1);
  });
  it("rejects spending the turn on one counter on dangerous ICE", () => {
    const impact = createCorpPurgeImpactEvaluator(inputWithVirusCounters(1))(
      purgeAction(),
    );
    expect(impact?.value).toBeLessThan(0);
    expect(impact).toMatchObject({
      totalCounters: 1,
      criticalIceCount: 1,
      clickCost: 3,
    });
  });

  it("allows multiple counters on critical ICE to create positive purge value", () => {
    const impact = createCorpPurgeImpactEvaluator(inputWithVirusCounters(2))(
      purgeAction(),
    );
    expect(impact?.value).toBeGreaterThan(0);
    expect(impact).toMatchObject({ totalCounters: 2, criticalIceCount: 1 });
  });

  it("rejects purge when no visible virus counter would be removed", () => {
    expect(
      createCorpPurgeImpactEvaluator(inputWithVirusCounters(0))(purgeAction())
        ?.value,
    ).toBeLessThanOrEqual(0);
  });

  it("rejects one inactive Highlighter plus one inactive Garbage counter", () => {
    const input = inputWithRunnerVirusCounters({ highlighter: 1, garbage: 1 });
    const impact = createCorpPurgeImpactEvaluator(input)(
      runnerVirusPurgeAction(),
    );
    expect(impact?.value).toBeLessThanOrEqual(0);
    expect(impact).toMatchObject({
      totalCounters: 2,
      activeCounterTotal: 0,
      activeRunnerCounterTypes: [],
    });
  });

  it("keeps two Highlighter counters as an active R&D multiaccess threat", () => {
    const input = inputWithRunnerVirusCounters({ highlighter: 2 });
    const impact = createCorpPurgeImpactEvaluator(input)(
      runnerVirusPurgeAction(),
    );
    expect(impact?.value).toBeGreaterThan(0);
    expect(impact).toMatchObject({
      activeCounterTotal: 2,
      activeRunnerCounterTypes: ["highlighter"],
    });
  });

  it("does not let the first Highlighter counter inflate an active Garbage threshold", () => {
    const input = inputWithRunnerVirusCounters({ highlighter: 1, garbage: 2 });
    const impact = createCorpPurgeImpactEvaluator(input)(
      runnerVirusPurgeAction(),
    );
    const garbageOnly = createCorpPurgeImpactEvaluator(inputWithRunnerVirusCounters({ highlighter: 0, garbage: 2 }))(runnerVirusPurgeAction());
    expect(impact!.value).toBeLessThanOrEqual(garbageOnly!.value);
    expect(impact).toMatchObject({
      activeCounterTotal: 2,
      activeRunnerCounterTypes: ["garbage"],
    });
  });

  it.each([1, 2])(
    "uses the same threshold for signal admission with %i Tax counters",
    (tax) => {
      const input = inputWithRunnerVirusCounters({ tax });
      expect(buildCorpVirusPressureSignals(input)[0]?.purgeUseful).toBe(
        tax === 2,
      );
    },
  );
});

it.each([0, 1, 2])(
  "binds each native purge independently with two ICE counters and %i Tax counters",
  (tax) => {
    const state = createGame({
      seed: "third-source-review-purge",
      setupMode: "completed",
    });
    state.activeSide = "corp";
    state.phase = "corp_action_phase";
    state.timingPoint = "corp_action.main";
    state.corp.clicks = 3;
    const iceId = [...state.corp.hq, ...state.corp.rd].find(
      (id) => state.cardInstances[id]?.definitionId === 449,
    );
    if (!iceId) throw new Error("Native Corp deck lacks Data Wall");
    state.corp.hq = state.corp.hq.filter((id) => id !== iceId);
    state.corp.rd = state.corp.rd.filter((id) => id !== iceId);
    const server = state.corp.servers.find(({ id }) => id === "rd")!;
    server.ice.push(iceId);
    const ice = state.cardInstances[iceId]!;
    ice.zone = { side: "corp", zone: "serverIce", serverId: "rd" };
    ice.rezzed = true;
    ice.faceup = true;
    ice.counters = { ...ice.counters, virus: 2 };
    if (tax > 0) state.purgeableRunnerVirusCounters = { corp: { tax } };
    const legalActions = getLegalActions(state, "corp");
    const input: AiDecisionInput = {
      matchId: state.matchId,
      side: "corp",
      legalActions,
      playerView: getPlayerView(state, "corp"),
      eventTail: [],
      variationKey: state.seed,
      decisionId: "native-purge-binding",
      actionNumber: state.stateVersion,
      difficulty: "normal",
      profileId: "corp-ai-v1.4.2-normal",
    };
    const signals = buildCorpVirusPressureSignals(input);
    const standardSignal = signals.find((signal) =>
      legalActions.some(
        (action) =>
          action.actionId === signal.actionId &&
          action.type === "purge_virus_counters",
      ),
    );
    expect(standardSignal).toMatchObject({
      virusCounters: 2 + (tax >= 2 ? tax : 0),
      purgeUseful: true,
    });
    const context: PlanSchedulerContext = {
      input,
      turnKey: "native-purge-binding",
      actionCandidates: buildActionSemanticCandidates({ legalActions }),
      domain: {
        virusPressure: signals,
        handManagement: [],
        ambushes: [],
        punishCampaigns: [],
      },
    };
    const owner = createCorpVirusPressureModule();
    const routes = owner.discover(context).map((proposal) => {
      const instance = instantiatePlanProposal(proposal, state.stateVersion);
      const materialized = owner.materialize(instance, {} as never, context);
      expect(materialized.candidates).toHaveLength(1);
      return materialized.candidates[0]!.candidate;
    });
    expect(routes.map(({ actionType }) => actionType).sort()).toEqual(
      tax >= 2
        ? ["purge_runner_virus_counters", "purge_virus_counters"]
        : ["purge_virus_counters"],
    );
    for (const route of routes) {
      const result = applyAction(state, {
        matchId: state.matchId,
        side: "corp",
        actionId: route.actionId,
        clientKnownStateVersion: state.stateVersion,
      });
      expect(result.ok).toBe(true);
      if (!result.ok) throw new Error(result.error.message);
      const basic = route.actionType === "purge_virus_counters";
      expect(result.state.cardInstances[iceId]?.counters?.virus ?? 0).toBe(
        basic ? 0 : 2,
      );
      expect(result.state.purgeableRunnerVirusCounters?.corp?.tax ?? 0).toBe(0);
      expect(result.event.publicPayload).toMatchObject(
        basic
          ? { purgedVirusCounters: 2 + tax }
          : { purgedRunnerVirusCounters: tax },
      );
      const expectedMutations = [
        ...(basic
          ? [
              expect.objectContaining({
                operation: "purge",
                counterType: "virus",
                scope: {
                  kind: "installed_corp_card",
                  serverId: "rd",
                  area: "ice",
                  positionKey: "ice:0",
                },
                before: 2,
                amount: 2,
                after: 0,
              }),
            ]
          : []),
        ...(tax > 0
          ? [
              expect.objectContaining({
                operation: "purge",
                counterType: "tax",
                scope: { kind: "side", side: "corp" },
                before: tax,
                amount: tax,
                after: 0,
              }),
            ]
          : []),
      ];
      expect(result.event.publicPayload.counterMutations).toHaveLength(
        expectedMutations.length,
      );
      expect(result.event.publicPayload.counterMutations).toEqual(
        expect.arrayContaining(expectedMutations),
      );
      expect(
        JSON.stringify(result.event.publicPayload.counterMutations),
      ).not.toContain(iceId);
    }
  },
);

it("binds the standard purge's full counter scope and Proteus Purge's narrower scope", () => {
  const state = createGame({
    seed: "purge-separate-server-pools",
    setupMode: "completed",
  });
  state.activeSide = "corp";
  state.phase = "corp_action_phase";
  state.timingPoint = "corp_action.main";
  state.corp.clicks = 3;
  state.poxCountersByServer = { hq: 2 };
  state.serverAgendaCostCountersByServer = { rd: 2 };
  state.purgeableRunnerVirusCounters = { corp: { tax: 2 } };
  const legalActions = getLegalActions(state, "corp");
  const input: AiDecisionInput = {
    matchId: state.matchId,
    side: "corp",
    legalActions,
    playerView: getPlayerView(state, "corp"),
    eventTail: [],
    variationKey: state.seed,
    decisionId: "separate-purge-pools",
    actionNumber: state.stateVersion,
    difficulty: "normal",
    profileId: "corp-ai-v1.4.2-normal",
  };
  const standard = legalActions.find(
    (action) => action.type === "purge_virus_counters",
  )!;
  const proteus = legalActions.find(
    (action) => action.type === "purge_runner_virus_counters",
  )!;
  const assessPurge = createCorpPurgeImpactEvaluator(input);
  const standardImpact = assessPurge(standard);
  expect(standardImpact).toMatchObject({
    totalCounters: 6,
    activeCounterTotal: 6,
    recurringActionLoss: 0,
  });
  expect(standardImpact?.value).toBeGreaterThan(0);
  expect(assessPurge(proteus)).toMatchObject({
    totalCounters: 2,
    activeRunnerCounterTypes: ["tax"],
  });
  const apply = (action: LegalAction) => {
    const result = applyAction(state, {
      matchId: state.matchId,
      side: "corp",
      actionId: action.actionId,
      clientKnownStateVersion: state.stateVersion,
    });
    if (!result.ok) throw new Error(result.error.message);
    return result;
  };
  const standardResult = apply(standard);
  expect(standardResult.state.poxCountersByServer?.hq ?? 0).toBe(0);
  expect(standardResult.state.serverAgendaCostCountersByServer?.rd ?? 0).toBe(0);
  expect(standardResult.state.purgeableRunnerVirusCounters?.corp?.tax ?? 0).toBe(0);
  expect(standardResult.event.publicPayload).toMatchObject({
    purgedVirusCounters: 6,
    counterMutations: expect.arrayContaining([
      expect.objectContaining({
        operation: "purge",
        counterType: "virus",
        scope: { kind: "server", serverId: "hq" },
        before: 2,
        amount: 2,
        after: 0,
      }),
      expect.objectContaining({
        operation: "purge",
        counterType: "virus",
        scope: { kind: "server", serverId: "rd" },
        before: 2,
        amount: 2,
        after: 0,
      }),
      expect.objectContaining({
        operation: "purge",
        counterType: "tax",
        scope: { kind: "side", side: "corp" },
        before: 2,
        amount: 2,
        after: 0,
      }),
    ]),
  });
  expect(standardResult.event.publicPayload.counterMutations).toHaveLength(3);
  const proteusResult = apply(proteus);
  expect(proteusResult.state.poxCountersByServer?.hq).toBe(2);
  expect(proteusResult.state.serverAgendaCostCountersByServer?.rd).toBe(2);
  expect(proteusResult.event.publicPayload.counterMutations).toEqual([
    expect.objectContaining({
      operation: "purge",
      counterType: "tax",
      scope: { kind: "side", side: "corp" },
      before: 2,
      amount: 2,
      after: 0,
    }),
  ]);
});

it.each([
  { remaining: 1, useful: false },
  { remaining: 4, useful: true },
])(
  "binds the standard purge's actual recurring Pipe loss over $remaining remaining draws",
  ({ remaining, useful }) => {
    const state = createGame({
      seed: "standard-purge-pipe",
      setupMode: "completed",
    });
    state.activeSide = "corp";
    state.phase = "corp_action_phase";
    state.timingPoint = "corp_action.main";
    state.corp.clicks = 3;
    state.poxCountersByServer = { hq: 1 };
    state.purgeableRunnerVirusCounters = { corp: { pipe: 1 } };
    const removed = state.corp.rd.splice(remaining);
    state.corp.archives.push(...removed);
    for (const id of removed)
      state.cardInstances[id]!.zone = { side: "corp", zone: "archives" };
    const input = nativeCorpInput(state);
    const action = input.legalActions.find(
      ({ type }) => type === "purge_virus_counters",
    )!;
    expect(action).toBeDefined();
    const impact = createCorpPurgeImpactEvaluator(input)(action);
    expect(impact).toMatchObject({
      activeCounterTotal: 1,
      recurringActionLoss: 1,
      clickCost: 3,
    });
    expect(impact!.value > 0).toBe(useful);
    const signal = buildCorpVirusPressureSignals(input).find(
      ({ actionId }) => actionId === action.actionId,
    )!;
    expect(signal).toMatchObject({
      actionId: action.actionId,
      stateVersion: state.stateVersion,
      virusCounters: 1,
      purgeUseful: useful,
      critical: true,
    });
    const context: PlanSchedulerContext = {
      input,
      turnKey: "standard-purge-pipe",
      actionCandidates: buildActionSemanticCandidates({
        legalActions: input.legalActions,
      }),
      domain: {
        virusPressure: [signal],
        handManagement: [],
        ambushes: [],
        punishCampaigns: [],
      },
    };
    const owner = createCorpVirusPressureModule();
    const proposals = owner.discover(context);
    expect(proposals).toHaveLength(useful ? 1 : 0);
    if (!useful) return;
    const plan = instantiatePlanProposal(proposals[0]!, state.stateVersion);
    const route = owner.materialize(plan, {} as never, context);
    expect(plan.moduleId).toBe("corp.respond_to_virus_pressure");
    expect(route.step.capability.capabilityId).toBe("purge_visible_runner_viruses");
    expect(route.candidates.map(({ candidate }) => candidate.actionId)).toEqual(
      [action.actionId],
    );
    const result = applyAction(state, {
      matchId: state.matchId,
      side: "corp",
      actionId: action.actionId,
      clientKnownStateVersion: state.stateVersion,
    });
    if (!result.ok) throw new Error(result.error.message);
    expect(result.state.corp.clicks).toBe(0);
    expect(result.state.purgeableRunnerVirusCounters?.corp?.pipe ?? 0).toBe(0);
    expect(result.state.poxCountersByServer?.hq ?? 0).toBe(0);
    expect(result.event.publicPayload).toMatchObject({
      purgedVirusCounters: 2,
      counterMutations: expect.arrayContaining([
        expect.objectContaining({
          operation: "purge",
          counterType: "virus",
          scope: { kind: "server", serverId: "hq" },
          before: 1,
          amount: 1,
          after: 0,
        }),
        expect.objectContaining({
          operation: "purge",
          counterType: "pipe",
          scope: { kind: "side", side: "corp" },
          before: 1,
          amount: 1,
          after: 0,
        }),
      ]),
    });
    const replay = replayEvents(state, [result.event]);
    expect(replay.ok).toBe(true);
    expect(hashState(replay.state)).toBe(hashState(result.state));
  },
);

it.each([1, 2])(
  "quotes the standard purge's real mandatory draw relief with %i R&D cards",
  (remaining) => {
    const state = createGame({
      seed: "standard-purge-draw-relief",
      setupMode: "completed",
    });
    state.activeSide = "corp";
    state.phase = "corp_action_phase";
    state.timingPoint = "corp_action.main";
    state.corp.clicks = 3;
    state.poxCountersByServer = { hq: 1 };
    state.purgeableRunnerVirusCounters = { corp: { skivviss: 1 } };
    const removed = state.corp.rd.splice(remaining);
    state.corp.archives.push(...removed);
    for (const id of removed)
      state.cardInstances[id]!.zone = { side: "corp", zone: "archives" };
    const input = nativeCorpInput(state);
    const action = input.legalActions.find(
      ({ type }) => type === "purge_virus_counters",
    )!;
    expect(action).toBeDefined();
    expect(input.playerView.corpMandatoryBaseDrawQuote).toMatchObject({
      baseCount: 2,
      virusDrawCount: 1,
    });
    expect(createCorpPurgeImpactEvaluator(input)(action)).toMatchObject({
      activeCounterTotal: 1,
      removesMandatoryDrawShortfall: remaining === 1,
    });
    const result = applyAction(state, {
      matchId: state.matchId,
      side: "corp",
      actionId: action.actionId,
      clientKnownStateVersion: state.stateVersion,
    });
    if (!result.ok) throw new Error(result.error.message);
    expect(
      getPlayerView(result.state, "corp").corpMandatoryBaseDrawQuote,
    ).toMatchObject({ baseCount: 1, virusDrawCount: 0 });
    expect(result.state.corp.clicks).toBe(0);
    expect(result.state.corpActionDebt).toBeUndefined();
  },
);

it.each([
  { archives: 0, rd: 0, installed: true, active: 0 },
  { archives: 1, rd: 0, installed: true, active: 0 },
  { archives: 1, rd: 1, installed: false, active: 0 },
  { archives: 1, rd: 1, installed: true, active: 3 },
] as const)(
  "uses all central pools and the public source for socket conversion ($archives Archives, $rd R&D, source $installed)",
  ({ archives, rd, installed, active }) => {
    const state = createGame({ seed: "socket-purge", setupMode: "completed" });
    state.activeSide = "corp";
    state.phase = "corp_action_phase";
    state.timingPoint = "corp_action.main";
    state.corp.clicks = 3;
    if (installed) {
      const source = "viral_pipeline_1" as CardInstanceId;
      state.runner.rig.programs.push(source);
      state.cardInstances[source] = {
        instanceId: source,
        definitionId: 157,
        owner: "runner",
        controller: "runner",
        zone: { side: "runner", zone: "rig" },
        faceup: true,
        rezzed: true,
        advancementCounters: 0,
        strengthModifier: 0,
      };
    }
    state.purgeableRunnerVirusCounters = {
      servers: {
        hq: { socket_hq: 2 },
        ...(archives ? { archives: { socket_archives: archives } } : {}),
        ...(rd ? { rd: { socket_rd: rd } } : {}),
      },
    };
    const legalActions = getLegalActions(state, "corp");
    const input: AiDecisionInput = {
      ...inputWithVirusCounters(0),
      matchId: state.matchId,
      variationKey: state.seed,
      legalActions,
      playerView: getPlayerView(state, "corp"),
    };
    const purge = legalActions.find(
      ({ type }) => type === "purge_runner_virus_counters",
    );
    if (!purge) throw new Error("Missing runner-virus purge LegalAction");
    const [signal] = buildCorpVirusPressureSignals(input);
    expect(signal).toMatchObject({
      actionId: purge.actionId,
      stateVersion: state.stateVersion,
      actionCost: 3,
      virusCounters: active,
      purgeUseful: active > 0,
    });
    const context: PlanSchedulerContext = {
      input,
      turnKey: "socket-purge-binding",
      actionCandidates: buildActionSemanticCandidates({ legalActions }),
      domain: {
        virusPressure: [signal!],
        handManagement: [],
        ambushes: [],
        punishCampaigns: [],
      },
    };
    const owner = createCorpVirusPressureModule();
    const proposals = owner.discover(context);
    expect(proposals).toHaveLength(active > 0 ? 1 : 0);
    if (proposals.length > 0) {
      const plan = instantiatePlanProposal(proposals[0]!, state.stateVersion);
      const route = owner.materialize(plan, {} as never, context);
      expect(route.step.capability.capabilityId).toBe("purge_visible_runner_viruses");
      expect(
        route.candidates.map(({ candidate }) => candidate.actionId),
      ).toEqual([purge.actionId]);
    }
  },
);
function nativeCorpInput(state: GameState) {
  const deck = ORIGINALSET_DEFAULT_DECKS.corp;
  return buildAiDecisionInput(state, "corp", {
    difficulty: "hard",
    ownDeckSnapshot: {
      deckSnapshotId: deck.id,
      side: "corp",
      cards: deck.cards.map(({ id, quantity }) => ({ cardId: id, quantity })),
    },
  });
}

function inputWithVirusCounters(amount: number): AiDecisionInput {
  const bugZapper: VisibleCard = {
    instanceId: "bug-zapper",
    definitionId: 70,
    title: "Bug Zapper",
    type: "ice",
    known: true,
    rezzed: true,
    effectiveRunQuote: {
      iceInstanceId: "bug-zapper",
      iceDefinitionId: 70,
      effectiveStrength: 3,
      subroutines: [{ id: "stop", type: "end_the_run" }],
    },
    counters: amount > 0 ? { virus: amount } : {},
  } as VisibleCard;
  return {
    side: "corp",
    legalActions: [purgeAction()],
    eventTail: [],
    playerView: {
      side: "corp",
      own: {
        identity: { instanceId: "corp-id", known: true },
        credits: 8,
        clicks: 3,
        agendaPoints: 0,
        gripOrHq: [],
        heapOrArchives: [],
        scoreArea: [],
        maxHandSize: 5,
        tags: 0,
      },
      opponent: {
        identity: { instanceId: "runner-id", known: true },
        credits: 4,
        clicks: 4,
        agendaPoints: 4,
        rig: [],
        scoreArea: [],
        handCount: 4,
        maxHandSize: 5,
        deckCount: 20,
        discardCount: 0,
        tags: 0,
      },
      servers: [
        { id: "hq", label: "HQ", ice: [], root: [] },
        { id: "rd", label: "R&D", ice: [bugZapper], root: [] },
        { id: "archives", label: "Archives", ice: [], root: [] },
      ],
      publicEvents: [],
      legalActions: [purgeAction()],
      agendaPointsToWin: 7,
    },
  } as unknown as AiDecisionInput;
}

function purgeAction(): LegalAction {
  return {
    actionId: "cl",
    side: "corp",
    type: "purge_virus_counters",
    source: "game_rule",
    costs: [{ clicks: 3 }],
    payload: {},
  } as LegalAction;
}

function runnerVirusPurgeAction(): LegalAction {
  return {
    ...purgeAction(),
    actionId: "ck",
    type: "purge_runner_virus_counters",
  } as LegalAction;
}

function inputWithRunnerVirusCounters(
  counters: Partial<Record<"highlighter" | "garbage" | "tax", number>>,
): AiDecisionInput {
  const input = inputWithVirusCounters(0);
  const counterEntries = Object.entries(counters) as Array<
    ["highlighter" | "garbage" | "tax", number | undefined]
  >;
  input.playerView.own.identity.counterDisplays = counterEntries.map(
    ([counterType, amount]) => ({
      id: `runner-virus-${counterType}`,
      amount: amount ?? 0,
      displayKind: "virus" as const,
      label: `${counterType} counter`,
      ariaLabel: `${amount ?? 0} ${counterType} counter`,
      counterType,
      usageHint: "status_marker" as const,
    }),
  );
  input.legalActions = [runnerVirusPurgeAction()];
  input.playerView.legalActions = [runnerVirusPurgeAction()];
  input.playerView.opponent.credits = 4;
  input.playerView.opponent.rig = Object.keys(counters).map((counterType) =>
    counterType === "highlighter"
      ? ({
          instanceId: "highlighter",
          definitionId: 148,
          title: "Highlighter",
          type: "program",
          known: true,
          rulesText:
            "Each Highlighter counter after the first allows you to access an additional card from R&D.",
        } as VisibleCard)
      : counterType === "garbage"
        ? ({
            instanceId: "garbage-in",
            definitionId: 147,
            title: "Garbage In",
            type: "program",
            known: true,
            rulesText:
              "Two or more Garbage counters allow you to trash at no cost cards accessed from R&D.",
          } as VisibleCard)
        : ({
            instanceId: "generic-virus-pressure",
            definitionId: syntheticCardDefinitionId(
              "test_generic_virus_pressure",
            ),
            title: "Generic Virus Pressure",
            type: "program",
            known: true,
            rulesText:
              "Each visible counter creates a recurring Corp-side cost.",
          } as VisibleCard),
  );
  input.playerView.publicEvents = [
    {
      eventId: 3,
      type: "action_resolved",
      stateVersionBefore: 1,
      stateVersionAfter: 2,
      publicPayload: {
        actor: "runner",
        actionType: "start_run",
        serverId: "rd",
      },
    },
  ];
  input.eventTail = input.playerView.publicEvents;
  return input;
}

it("saves the next matchpoint score turn when the only virus pressure needs a closed public R&D route", () => {
  const highlighter = 148;
  const corrosion = 141;
  const codecracker = 226;
  const krash = 251;
  const keeper = 464;
  const razorWire = 474;
  const corticalScrub = 443;
  const runnerCards = [highlighter, corrosion, codecracker, krash];
  const scoredAgendas = [407, 65, 426];
  const corpCards = [keeper, razorWire, corticalScrub, ...scoredAgendas];
  const state = createGame({
    seed: "defer-purge-before-next-matchpoint-score",
    setupMode: "completed",
    traceRulesProfile: "modern_open",
    runnerDeck: {
      ...ORIGINALSET_DEFAULT_DECKS.runner,
      cards: [
        ...ORIGINALSET_DEFAULT_DECKS.runner.cards.filter(
          ({ id }) => !runnerCards.includes(id),
        ),
        ...runnerCards.map((id) => ({ id, quantity: 1 })),
      ],
    },
    corpDeck: {
      ...ORIGINALSET_DEFAULT_DECKS.corp,
      cards: [
        ...ORIGINALSET_DEFAULT_DECKS.corp.cards.filter(
          ({ id }) => !corpCards.includes(id),
        ),
        ...corpCards.map((id) => ({
          id,
          quantity: scoredAgendas.includes(id) ? 2 : 1,
        })),
      ],
    },
  });
  state.activeSide = "corp";
  state.phase = "corp_action_phase";
  state.timingPoint = "corp_action.main";
  state.corp.clicks = 1;
  for (const agenda of scoredAgendas) {
    scoreCorpAgendaForTest(state, agenda);
    const stolen = scoreCorpAgendaForTest(state, agenda);
    state.corp.scoreArea.pop();
    state.runner.scoreArea.push(stolen);
    const card = state.cardInstances[stolen]!;
    card.controller = "runner";
    card.zone = { side: "runner", zone: "scoreArea" };
  }
  state.purgeableRunnerVirusCounters = { corp: { highlighter: 2 } };
  RealEngineFixtureBuilder.forState(state)
    .withCorpCredits(5)
    .withRunnerCredits(4)
    .withRunnerProgramInstalled(highlighter)
    .withRunnerProgramInstalled(corrosion)
    .withRunnerProgramInstalled(codecracker)
    .withRunnerProgramInstalled(krash)
    .withRezzedCorpIceOnServer("rd", keeper)
    .withRezzedCorpIceOnServer("rd", razorWire)
    .withRezzedCorpIceOnServer("rd", corticalScrub);
  const discarded = state.corp.rd.splice(2);
  state.corp.archives.push(...discarded);
  for (const cardId of discarded) {
    const card = state.cardInstances[cardId]!;
    card.zone = { side: "corp", zone: "archives" };
    card.faceup = false;
  }
  const signals = () =>
    buildCorpVirusPressureSignals({
      ...inputWithVirusCounters(0),
      matchId: state.matchId,
      variationKey: state.seed,
      playerView: getPlayerView(state, "corp"),
      legalActions: getLegalActions(state, "corp"),
    });
  const currentPurgeSignal = () => {
    const purge = getLegalActions(state, "corp").find(
      ({ type }) => type === "purge_runner_virus_counters",
    );
    if (!purge) throw new Error("Missing current Runner-virus purge offer");
    return signals().find(({ actionId }) => actionId === purge.actionId);
  };
  expect(currentPurgeSignal()).toMatchObject({
    virusCounters: 2,
    purgeUseful: false,
  });

  state.runner.credits = 30;
  expect(currentPurgeSignal()).toMatchObject({
    virusCounters: 2,
    purgeUseful: true,
  });
});

it.each([
  { rd: 2, clicks: 1, target: "r1", mixed: false, useful: false },
  { rd: 3, clicks: 1, target: "r1", mixed: false, useful: true },
  { rd: 2, clicks: 3, target: "r1", mixed: false, useful: true },
  { rd: 2, clicks: 1, target: "new_remote", mixed: false, useful: true },
  { rd: 2, clicks: 1, target: "r1", mixed: true, useful: true },
] as const)(
  "values a Thought purge with $rd cards, $clicks clicks, target $target and mixed pressure $mixed",
  ({ rd, clicks, target, mixed, useful }) => {
    const input = inputWithRunnerVirusCounters(mixed ? { highlighter: 2 } : {});
    const view = input.playerView;
    view.own.stackOrRdCount = rd;
    view.own.clicks = clicks;
    view.own.agendaPoints = 5;
    view.opponent.agendaPoints = 6;
    view.corpMandatoryBaseDrawQuote = { baseCount: 1, virusDrawCount: 0 };
    const agenda: VisibleCard = {
      instanceId: "winning-agenda",
      title: "Employee Empowerment",
      definitionId: 411,
      type: "agenda",
      advancementRequirement: 4,
      agendaPoints: 3,
      known: true,
    };
    view.own.gripOrHq = [agenda];
    view.own.identity.counterDisplays = [
      ...(view.own.identity.counterDisplays ?? []),
      {
        id: "runner-virus-thought",
        amount: 4,
        displayKind: "virus",
        label: "Thought counter",
        ariaLabel: "4 Thought counters",
        counterType: "thought",
        usageHint: "status_marker",
      },
    ];
    const purge = {
      ...runnerVirusPurgeAction(),
      timingPoint: view.timingPoint,
      expiresAtStateVersion: view.stateVersion,
      costs: [],
      payload: { purgeModel: "future_action_debt", actionDebtAdded: 3 },
    } satisfies LegalAction;
    const install = {
      ...purge,
      actionId: "install-winning-agenda",
      type: "install_card",
      costs: [{ clicks: 1 }],
      payload: {
        cardId: agenda.instanceId,
        serverId: target,
        placement: "root",
      },
    } satisfies LegalAction;
    input.legalActions = view.legalActions = [purge, install];

    expect(buildCorpVirusPressureSignals(input)).toEqual([
      expect.objectContaining({
        actionId: purge.actionId,
        purgeUseful: useful,
      }),
    ]);
  },
);

it.each([
  { cards: 1, clicks: 3, useful: true },
  { cards: 2, clicks: 3, useful: false },
  { cards: 0, clicks: 3, useful: false },
  { cards: 1, clicks: 2, useful: true },
  { cards: 1, clicks: 1, useful: true },
] as const)(
  "clears a mandatory draw shortfall with one Skivviss counter ($cards cards, $clicks clicks)",
  ({ cards, clicks, useful }) => {
    const state = createGame({
      seed: "purge-mandatory-draw-shortfall",
      setupMode: "completed",
    });
    state.activeSide = "corp";
    state.phase = "corp_action_phase";
    state.timingPoint = "corp_action.main";
    state.corp.clicks = clicks;
    state.purgeableRunnerVirusCounters = { corp: { skivviss: 1 } };
    const discarded = state.corp.rd.splice(cards);
    state.corp.archives.push(...discarded);
    for (const cardId of discarded) {
      const card = state.cardInstances[cardId]!;
      card.zone = { side: "corp", zone: "archives" };
      card.faceup = false;
    }
    const input: AiDecisionInput = {
      ...inputWithVirusCounters(0),
      matchId: state.matchId,
      variationKey: state.seed,
      legalActions: getLegalActions(state, "corp"),
      playerView: getPlayerView(state, "corp"),
    };
    expect(input.playerView.corpMandatoryBaseDrawQuote).toMatchObject({
      baseCount: 2,
      virusDrawCount: 1,
    });
    const purge = input.legalActions.find(
      ({ type }) => type === "purge_runner_virus_counters",
    );
    if (!purge) throw new Error("Missing Runner-virus purge LegalAction");
    const signal = buildCorpVirusPressureSignals(input).find(
      ({ actionId }) => actionId === purge.actionId,
    );
    expect(signal).toMatchObject({
      virusCounters: 1,
      actionCost: 3,
      minimumClicks: 1,
      purgeUseful: useful,
      critical: useful,
    });
    if (!useful) return;
    expect(signal?.evidenceCode).toBe("purge_removes_mandatory_draw_shortfall");
    const purged = applyAction(state, {
      matchId: state.matchId,
      side: "corp",
      actionId: purge.actionId,
      clientKnownStateVersion: state.stateVersion,
    });
    if (!purged.ok) throw new Error(purged.error.message);
    expect(
      getPlayerView(purged.state, "corp").corpMandatoryBaseDrawQuote,
    ).toMatchObject({
      baseCount: 1,
      virusDrawCount: 0,
    });
  },
);
