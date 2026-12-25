import { publicInstallationOf } from "../../engine/src/game/state/public-installation";
import { syntheticCardDefinitionId } from "@netgrid/engine/test-fixtures/synthetic-card-definition-id";
import { afterEach, describe, expect, it } from "vitest";

import type {
  AiDecisionInput,
  CardInstanceId,
  GameState,
  LegalAction,
  PlayerView,
  Side,
  TraceSuccessEffect,
  VisibleCard,
} from "@netgrid/shared";
import { withEffectiveRunQuote } from "./effective-run-quote.test-support";
import { bindSyntheticAgendaStealQuotes } from "./agenda-steal-quotes.test-support";
import {
  createGameAfterSetup,
  getLegalActions,
  getPlayerView,
} from "@netgrid/engine";
import { buildAiDecisionInputDto } from "./input-dto";
import { chooseRunnerAction } from "./index";
import { evaluateRunnerRunTargets } from "./runner-run-target-evaluation";

const originalSemanticRuntime = process.env.NETGRID_SEMANTIC_AI_RUNTIME;

afterEach(() => {
  if (originalSemanticRuntime === undefined) {
    delete process.env.NETGRID_SEMANTIC_AI_RUNTIME;
  } else {
    process.env.NETGRID_SEMANTIC_AI_RUNTIME = originalSemanticRuntime;
  }
});

describe("known visible ICE run risk", () => {
  it("preserves rezzed Hunter trace fields through Engine PlayerView DTO into runner AI [legacy_compare]", () => {
    process.env.NETGRID_SEMANTIC_AI_RUNTIME = "semantic";
    const state = engineRunnerTurnWithRezzedIce(
      "known-ice-run-risk-engine-dto",
      461,
    );
    const playerView = getPlayerView(state, "runner");
    const playerViewHunter = playerView.servers.find(
      (serverView) => serverView.id === "rd",
    )?.ice[0];

    const nativeHunter = state.corp.servers.find(
      (server) => server.id === "rd",
    )!.ice[0]!;
    const hunterRef = publicInstallationOf(state, nativeHunter);
    expect(hunterRef).not.toBe(nativeHunter);
    expect(playerViewHunter).toMatchObject({
      instanceId: hunterRef,
      definitionId: 461,
      known: true,
    });
    expect(playerViewHunter?.effectiveRunQuote?.subroutines[0]).toMatchObject({
      type: "initiate_trace",
      traceLimit: 5,
      traceSuccessEffect: { type: "add_tag", amount: 1 },
    });

    const input = buildAiDecisionInputDto({
      side: "runner",
      playerView,
      eventTail: [],
      legalActions: getLegalActions(state, "runner"),
      difficulty: "normal",
      seed: state.seed,
      decisionId: "known-ice-run-risk-engine-dto:runner:1",
      actionNumber: 1,
      profileId: "known-visible-ice-run-risk-test",
    });
    const dtoHunter = input.playerView.servers.find(
      (serverView) => serverView.id === "rd",
    )?.ice[0];
    expect(dtoHunter).toMatchObject({
      instanceId: hunterRef,
      definitionId: 461,
      known: true,
    });
    expect(dtoHunter?.effectiveRunQuote?.subroutines[0]).toMatchObject({
      type: "initiate_trace",
      traceLimit: 5,
      traceSuccessEffect: { type: "add_tag", amount: 1 },
    });

    const decision = chooseRunnerAction(input, {
      persistTacticalPlanMemory: false,
      runnerTurnPlannerMode: "legacy_compare",
    });
    const run = input.legalActions.find(
      (action) =>
        action.type === "start_run" && action.payload?.serverId === "rd",
    );
    const guidanceReason = run
      ? semanticGuidanceReason(decision, run.actionId)
      : "";

    expect(run).toBeDefined();
    expect(decision.actionId).not.toBe(run?.actionId);
    expect(guidanceReason).toContain("visible_ice_hazard:trace_tag");
    expect(guidanceReason).toContain("visible_ice_trace_base:5");
    expect(guidanceReason).toContain(
      "visible_trace_tag_hazard_unavoidable:true",
    );
  });

  it("preserves public Deflector fields through Engine PlayerView DTO into runner AI", () => {
    const state = engineRunnerTurnWithRezzedIce(
      "known-deflector-run-quote-engine-dto",
      18,
    );
    const playerView = getPlayerView(state, "runner");
    const playerViewTrapdoor = playerView.servers.find(
      (serverView) => serverView.id === "rd",
    )?.ice[0];

    const nativeTrapdoor = state.corp.servers.find(
      (server) => server.id === "rd",
    )!.ice[0]!;
    const trapdoorRef = publicInstallationOf(state, nativeTrapdoor);
    expect(trapdoorRef).not.toBe(nativeTrapdoor);
    expect(playerViewTrapdoor).toMatchObject({
      instanceId: trapdoorRef,
      definitionId: 18,
      known: true,
    });
    expect(playerViewTrapdoor?.effectiveRunQuote?.subroutines[0]).toMatchObject(
      {
        type: "deflect_run",
        deflectorTarget: "subsidiary_data_fort",
        deflectorAutoBreakIfNoTarget: true,
      },
    );

    const input = buildAiDecisionInputDto({
      side: "runner",
      playerView,
      eventTail: [],
      legalActions: getLegalActions(state, "runner"),
      difficulty: "normal",
      seed: state.seed,
      decisionId: "known-deflector-run-quote-engine-dto:runner:1",
      actionNumber: 1,
      profileId: "known-deflector-run-quote-test",
    });
    const dtoTrapdoor = input.playerView.servers.find(
      (serverView) => serverView.id === "rd",
    )?.ice[0];
    expect(dtoTrapdoor).toMatchObject({
      instanceId: trapdoorRef,
      definitionId: 18,
      known: true,
    });
    expect(dtoTrapdoor?.effectiveRunQuote?.subroutines[0]).toMatchObject({
      type: "deflect_run",
      deflectorTarget: "subsidiary_data_fort",
      deflectorAutoBreakIfNoTarget: true,
    });
  });

  it("chooses credits over an unknown R&D run through unavoidable visible Hunter [legacy_compare]", () => {
    process.env.NETGRID_SEMANTIC_AI_RUNTIME = "semantic";
    const run = runAction("run-rd", "rd");
    const gain = gainCreditAction("gain-credit");
    const input = aiInput({
      credits: 2,
      servers: [
        server("rd", {
          ice: [hunterTraceTagIce("rd-hunter")],
        }),
      ],
      legalActions: [run, gain],
    });

    const decision = chooseRunnerAction(input, {
      persistTacticalPlanMemory: false,
      runnerTurnPlannerMode: "legacy_compare",
    });
    const alternatives = new Map(
      decision.decisionDebug?.actionAlternatives?.map((entry) => [
        entry.actionId,
        entry,
      ]) ?? [],
    );
    const runAlternative = alternatives.get(run.actionId);
    const planExclusion = runAlternative?.whyNot?.join("|") ?? "";

    expect(decision.actionId).toBe(gain.actionId);
    expect(runAlternative?.excluded).toBe(true);
    expect(decision.fallbackUsed).toBe(false);
    expect(planExclusion).toContain(
      "explicitly_nonproductive:runner.pressure_central:",
    );
    expect(planExclusion).toContain(
      "run_route_excluded:recommendation:gain_credits_first",
    );
    expect(planExclusion).toContain("visible_ice_hazard:trace_tag");
    expect(planExclusion).toContain(
      "visible_trace_tag_hazard_unavoidable:true",
    );
  });

  it("keeps a visible remote agenda runnable through unavoidable Hunter risk [legacy_compare]", () => {
    process.env.NETGRID_SEMANTIC_AI_RUNTIME = "semantic";
    const run = runAction("run-remote-1", "r1");
    const gain = gainCreditAction("gain-credit");
    const input = aiInput({
      credits: 2,
      servers: [
        server("r1", {
          ice: [hunterTraceTagIce("remote-hunter")],
          root: [
            visibleCard("remote-agenda", {
              definitionId: 588,
              title: "Simple Agenda",
              type: "agenda",
              known: true,
            }),
          ],
        }),
      ],
      legalActions: [run, gain],
    });
    bindSyntheticAgendaStealQuotes(input, "r1", 0, {
      "remote-agenda": 0,
    });

    const decision = chooseRunnerAction(input, {
      persistTacticalPlanMemory: false,
      runnerTurnPlannerMode: "legacy_compare",
    });
    const [evaluation] = evaluateRunnerRunTargets({ input });

    expect(decision.actionId).toBe(run.actionId);
    expect(decision.decisionDebug?.planKind).toBe("runner.contest_remote");
    expect(evaluation).toMatchObject({
      actionId: run.actionId,
      targetServerId: "r1",
      accessServerId: "r1",
      accessPayoff: "agenda",
      knownAccessState: "known_payoff",
      pathPassability: "reachable",
      creditsAfterRun: 2,
      routeQuote: {
        reachability: "guaranteed_access",
        fundingGap: 0,
        unknownIceCount: 0,
      },
    });
    expect(evaluation?.score).toBeLessThan(0);
  });

  it("fails closed when a visible remote agenda has no exact access route through unknown ICE [legacy_compare]", () => {
    process.env.NETGRID_SEMANTIC_AI_RUNTIME = "semantic";
    const run = runAction("run-remote-1", "r1");
    const gain = gainCreditAction("gain-credit");
    const input = aiInput({
      credits: 2,
      servers: [
        server("r1", {
          ice: [
            visibleCard("unknown-ice", {
              type: "ice",
              known: false,
              rezzed: false,
            }),
          ],
          root: [
            visibleCard("remote-agenda", {
              definitionId: 588,
              title: "Simple Agenda",
              type: "agenda",
              known: true,
            }),
          ],
        }),
      ],
      legalActions: [run, gain],
    });

    const [evaluation] = evaluateRunnerRunTargets({ input });
    const decision = chooseRunnerAction(input, {
      persistTacticalPlanMemory: false,
      runnerTurnPlannerMode: "legacy_compare",
    });

    expect(evaluation).toMatchObject({
      actionId: run.actionId,
      targetServerId: "r1",
      accessPayoff: "agenda",
      routeQuote: {
        reachability: "conditional_access",
        fundingGap: 0,
        unknownIceCount: 1,
      },
    });
    expect(decision.actionId).toBe(gain.actionId);
    expect(decision.fallbackUsed).toBe(false);
  });

  it.each([
    {
      label: "add_counter",
      expectedKind: "trace_counter",
      expectedGuidance: [
        "visible_ice_hazard:trace_counter",
        "unavoidable_visible_ice_hazard_count:1",
      ],
      effect: {
        type: "add_counter",
        counterType: "trace_tag_counter",
        amount: 1,
      } satisfies TraceSuccessEffect,
    },
    {
      label: "net_damage",
      expectedKind: "trace_damage",
      expectedGuidance: [
        "visible_ice_hazard:trace_damage",
        "unavoidable_visible_ice_hazard_count:1",
      ],
      effect: { type: "net_damage", amount: 2 } satisfies TraceSuccessEffect,
    },
    {
      label: "end_run_and_run_lock",
      expectedKind: "trace_run_lock",
      expectedGuidance: [
        "path:blocked_unbreakable",
        "recommendation:do_not_run_now",
      ],
      effect: {
        type: "end_run_and_run_lock",
        amount: 2,
      } satisfies TraceSuccessEffect,
    },
    {
      label: "end_run_trash_program_and_run_lock",
      expectedKind: "trace_trash",
      expectedGuidance: [
        "path:blocked_unbreakable",
        "recommendation:do_not_run_now",
      ],
      effect: {
        type: "end_run_trash_program_and_run_lock",
        amount: 2,
      } satisfies TraceSuccessEffect,
    },
    {
      label: "trash_runner_resource_and_add_tag",
      expectedKind: "trace_trash",
      expectedGuidance: [
        "visible_ice_hazard:trace_trash",
        "unavoidable_visible_ice_hazard_count:1",
      ],
      effect: {
        type: "trash_runner_resource_and_add_tag",
        targetCardInstanceId: "runner-resource",
      } satisfies TraceSuccessEffect,
    },
  ])(
    "chooses setup over unknown R&D run through visible $label trace risk [legacy_compare]",
    ({ effect, expectedGuidance }) => {
      process.env.NETGRID_SEMANTIC_AI_RUNTIME = "semantic";
      const run = runAction("run-rd", "rd");
      const gain = gainCreditAction("gain-credit");
      const input = aiInput({
        credits: 2,
        servers: [
          server("rd", {
            ice: [traceEffectIce("rd-trace-risk", effect)],
          }),
        ],
        legalActions: [run, gain],
      });

      const decision = chooseRunnerAction(input, {
        persistTacticalPlanMemory: false,
        runnerTurnPlannerMode: "legacy_compare",
      });

      expect(decision.actionId).toBe(gain.actionId);
      const guidanceReason = semanticGuidanceReason(decision, run.actionId);
      for (const expected of expectedGuidance) {
        expect(guidanceReason).toContain(expected);
      }
    },
  );
});

const FIXTURE_STATE_VERSION = 1;

function aiInput(params: {
  credits: number;
  servers: PlayerView["servers"];
  legalActions: LegalAction[];
  rig?: VisibleCard[];
}): AiDecisionInput {
  const playerView: PlayerView = {
    rulesFormatId: "unlimited",
    rulesFormatRevision: "classic-2026-12-06",
    stateVersion: FIXTURE_STATE_VERSION,
    turnSerial: 1,
    traceRulesProfile: "modern_open",
    side: "runner",
    activeSide: "runner",
    phase: "runner_action_phase",
    timingPoint: "runner_action.main",
    own: {
      identity: visibleIdentity("runner"),
      credits: params.credits,
      clicks: 3,
      agendaPoints: 0,
      gripOrHq: [],
      stackOrRdCount: 20,
      heapOrArchives: [],
      scoreArea: [],
      rig: params.rig ?? [],
      maxHandSize: 5,
      tags: 0,
    },
    opponent: {
      identity: visibleIdentity("corp"),
      credits: 5,
      clicks: 3,
      agendaPoints: 0,
      tags: 0,
      handCount: 5,
      maxHandSize: 5,
      deckCount: 20,
      discardCount: 0,
      scoreArea: [],
    },
    servers: params.servers,
    publicEvents: [],
    legalActions: params.legalActions,
    winner: null,
    agendaPointsToWin: 7,
  };
  return {
    side: "runner",
    playerView,
    eventTail: [],
    legalActions: params.legalActions,
    difficulty: "normal",
    variationKey: "known-visible-ice-run-risk",
    decisionId: "known-visible-ice-run-risk:1:runner",
    actionNumber: 1,
    profileId: "known-visible-ice-run-risk-test",
  };
}

function server(
  id: PlayerView["servers"][number]["id"],
  overrides: Partial<PlayerView["servers"][number]> = {},
): PlayerView["servers"][number] {
  return {
    id,
    label: id,
    ice: [],
    root: [],
    ...overrides,
  };
}

function runAction(actionId: string, serverId: string): LegalAction {
  return {
    actionId,
    side: "runner",
    type: "start_run",
    label: `Run ${serverId}`,
    source: "basic_action",
    timingPoint: "runner_action.main",
    costs: [{ clicks: 1 }],
    targetRequirements: [],
    visibility: "public",
    expiresAtStateVersion: FIXTURE_STATE_VERSION,
    payload: { serverId },
  };
}

function gainCreditAction(actionId: string): LegalAction {
  return {
    actionId,
    side: "runner",
    type: "gain_credit",
    label: "Gain credit",
    source: "basic_action",
    timingPoint: "runner_action.main",
    costs: [{ clicks: 1 }],
    targetRequirements: [],
    visibility: "public",
    expiresAtStateVersion: FIXTURE_STATE_VERSION,
  };
}

function visibleIdentity(side: Side): VisibleCard {
  return {
    instanceId: `${side}-identity`,
    definitionId: syntheticCardDefinitionId(`${side}-identity`),
    title: `${side} identity`,
    owner: side,
    controller: side,
    type: "identity",
    known: true,
  };
}

function visibleCard(
  instanceId: string,
  overrides: Partial<VisibleCard>,
): VisibleCard {
  return {
    instanceId,
    known: true,
    ...overrides,
  };
}

function hunterTraceTagIce(instanceId: string): VisibleCard {
  const ice: VisibleCard = {
    instanceId,
    definitionId: 461,
    title: "Hunter",
    type: "ice",
    subtypes: ["sentry", "bloodhound"],
    known: true,
    rezzed: true,
    strength: 5,
  };
  return withEffectiveRunQuote(ice, {
    effectiveStrength: 5,
    subroutines: [
      {
        id: `${instanceId}_trace`,
        type: "initiate_trace",
        sourceDefinitionId: 461,
        sourceTitle: "Hunter",
        traceLimit: 5,
        traceSuccessEffect: { type: "add_tag", amount: 1 },
      },
    ],
  });
}

function traceEffectIce(
  instanceId: string,
  effect: TraceSuccessEffect,
): VisibleCard {
  const ice: VisibleCard = {
    instanceId,
    definitionId: syntheticCardDefinitionId("test_visible_trace_effect_ice"),
    title: "Trace Risk ICE",
    type: "ice",
    subtypes: ["sentry", "trace"],
    known: true,
    rezzed: true,
    strength: 5,
  };
  return withEffectiveRunQuote(ice, {
    effectiveStrength: 5,
    subroutines: [
      {
        id: `${instanceId}_trace`,
        type: "initiate_trace",
        sourceDefinitionId: syntheticCardDefinitionId(
          "test_visible_trace_effect_ice",
        ),
        sourceTitle: "Trace Risk ICE",
        traceLimit: 5,
        traceSuccessEffect: effect,
        ...(effect.type === "end_run_and_run_lock" ||
        effect.type === "end_run_trash_program_and_run_lock"
          ? {
              unbrokenRunEffect: {
                createsRunLockOrActionTax: Math.max(1, effect.amount),
              },
            }
          : {}),
      },
    ],
  });
}

function semanticGuidanceReason(
  decision: ReturnType<typeof chooseRunnerAction>,
  actionId: string,
): string {
  const alternative = decision.decisionDebug?.actionAlternatives?.find(
    (entry) => entry.actionId === actionId,
  );
  return alternative?.whyNot?.join("|") ?? "";
}

function engineRunnerTurnWithRezzedIce(
  seed: string,
  definitionId: number,
): GameState {
  const state = createGameAfterSetup({ seed });
  state.activeSide = "runner";
  state.phase = "runner_action_phase";
  state.timingPoint = "runner_action.main";
  delete state.pendingChoice;
  state.runner.clicks = 4;
  state.runner.credits = 2;
  state.corp.clicks = 3;
  state.corp.credits = 5;
  addCorpIceToServerForTest(state, "rd", definitionId);
  return state;
}

function addCorpIceToServerForTest(
  state: GameState,
  serverId: "hq" | "rd" | "archives" | `r${number}`,
  definitionId: number,
): CardInstanceId {
  const id =
    `test_corp_ice_${serverId}_${definitionId}_${Object.keys(state.cardInstances).length}` as CardInstanceId;
  const server = state.corp.servers.find(
    (candidate) => candidate.id === serverId,
  );
  expect(server).toBeDefined();
  if (!server) throw new Error("Missing server");
  server.ice.push(id);
  state.cardInstances[id] = {
    instanceId: id,
    definitionId,
    owner: "corp",
    controller: "corp",
    zone: { side: "corp", zone: "serverIce", serverId },
    faceup: true,
    rezzed: true,
    advancementCounters: 0,
    strengthModifier: 0,
  };
  return id;
}
