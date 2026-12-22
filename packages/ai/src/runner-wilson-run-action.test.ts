import { syntheticCardDefinitionId } from "@netgrid/engine/test-fixtures/synthetic-card-definition-id";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { CURRENT_RULES_BASELINE } from "@netgrid/shared";
import type {
  AiDecisionInput,
  LegalAction,
  PlayerView,
  Side,
  VisibleCard,
  VisibleEffectiveIceRunQuote,
} from "@netgrid/shared";
import { buildPlanningRulesContext, chooseRunnerAction } from "./index";
import { evaluateRunnerRunTargets } from "./runner-run-target-evaluation";
import { resetResidentPlanPortfolioMemory } from "./plans/resident-plan-portfolio-memory";

const WILSON_DEFINITION_ID = 399;

describe("Runner Wilson run action utilization", () => {
  const originalRuntimeMode = process.env.NETGRID_SEMANTIC_AI_RUNTIME;

  beforeEach(() => {
    resetResidentPlanPortfolioMemory();
    delete process.env.NETGRID_SEMANTIC_AI_RUNTIME;
  });

  afterEach(() => {
    resetResidentPlanPortfolioMemory();
    if (originalRuntimeMode === undefined) {
      delete process.env.NETGRID_SEMANTIC_AI_RUNTIME;
    } else {
      process.env.NETGRID_SEMANTIC_AI_RUNTIME = originalRuntimeMode;
    }
  });

  it("uses Wilson's direct run action before an already selected safe run", () => {
    const wilson = wilsonRunAction(
      "runner.wilson.start_run.rd",
      "rd",
      "Wilson-Run auf R&D",
    );
    const runRd = runAction("rs.rd", "rd");
    const input = runnerInput({
      credits: 5,
      servers: [server("rd")],
      legalActions: [runRd, wilson, gainCreditAction()],
    });

    const decision = chooseRunnerAction(input, {
      persistTacticalPlanMemory: false,
    });
    const debugText = JSON.stringify(decision.decisionDebug);

    expect(decision.actionId).toBe(wilson.actionId);
    expect(
      input.legalActions.some(
        (action) => action.actionId === decision.actionId,
      ),
    ).toBe(true);
    expect(decision.fallbackUsed).toBe(false);
    expect(decision.decisionDebug?.planKind).toBe("runner.pressure_central");
    expect(decision.evidence).toEqual(
      expect.arrayContaining(["plan_step_capability:pressure_rd_access"]),
    );
    expect(
      decision.decisionDebug?.actionAlternatives?.find(
        (alternative) => alternative.actionId === wilson.actionId,
      )?.whyChosen,
    ).toEqual(
      expect.arrayContaining([
        "selected_for_step:pressure_rd_access",
        "plan_route_preference:bounded_card_run",
      ]),
    );
    expect(debugText).toContain("run_action_spending_cap_target_server:rd");
    expect(debugText).toContain("run_action_spending_cap_limit:3");
    expect(debugText).not.toMatch(
      /cardInstances|privatePayload|FullState|sessionToken|reconnectToken|joinToken|decklist|hidden-card/i,
    );
  });

  it("uses Wilson instead of ending after normal Runner actions are spent", () => {
    const wilson = wilsonRunAction(
      "runner.wilson.start_run.hq",
      "hq",
      "Wilson-Run auf HQ",
    );
    Object.assign(wilson.payload!, {
      actionCapacityTiming: "immediate",
      actionCapacityRestriction: "run_only",
      actionCapacityAllowedActionType: "start_run",
      actionCapacityReliability: "guaranteed",
      actionCapacityExpiresAt: "side_turn_end",
      actionCapacitySelfFinancing: true,
      restrictedActionGrantActionType: "start_run",
      restrictedActionGrantCostProfile: "extra_click",
      restrictedActionGrantRemainingActions: 1,
    });
    const endTurn = endTurnAction();
    const input = runnerInput({
      credits: 5,
      servers: [server("hq")],
      legalActions: [wilson, endTurn],
    });
    input.playerView.own.clicks = 0;

    const decision = chooseRunnerAction(input, {
      persistTacticalPlanMemory: false,
    });

    expect(decision.actionId).toBe(wilson.actionId);
    expect(
      input.legalActions.some(
        (action) => action.actionId === decision.actionId,
      ),
    ).toBe(true);
  });

  it("prefers the Wilson-only run action for the same planned target", () => {
    const normalRun = runAction("rs.rd", "rd", "Run auf R&D");
    const wilsonRun = wilsonRunAction(
      "runner.wilson.start_run.rd",
      "rd",
      "Wilson-Run auf R&D",
    );
    const input = runnerInput({
      credits: 5,
      servers: [server("rd")],
      legalActions: [normalRun, wilsonRun, gainCreditAction()],
    });

    const decision = chooseRunnerAction(input, {
      persistTacticalPlanMemory: false,
    });
    const debugText = JSON.stringify(decision.decisionDebug);

    expect(decision.actionId).toBe(wilsonRun.actionId);
    expect(
      input.legalActions.some(
        (action) => action.actionId === decision.actionId,
      ),
    ).toBe(true);
    expect(decision.fallbackUsed).toBe(false);
    expect(decision.decisionDebug?.planKind).toBe("runner.pressure_central");
    expect(
      decision.decisionDebug?.actionAlternatives?.find(
        (alternative) => alternative.actionId === wilsonRun.actionId,
      )?.whyChosen,
    ).toEqual(
      expect.arrayContaining([
        "selected_for_step:pressure_rd_access",
        "plan_route_preference:bounded_card_run",
      ]),
    );
    expect(debugText).toContain("run_action_spending_cap_target_server:rd");
    expect(debugText).not.toMatch(
      /cardInstances|privatePayload|FullState|decklist|hidden-card/i,
    );
  });

  it("uses the Wilson-only run instead of ending while Wilson remains optional", () => {
    const wilsonRun = wilsonRunAction(
      "runner.wilson.start_run.hq",
      "hq",
      "Wilson-Run auf HQ",
    );
    const endTurn = endTurnAction();
    const input = runnerInput({
      credits: 5,
      servers: [server("hq")],
      legalActions: [wilsonRun, endTurn],
    });
    input.playerView.own.clicks = 1;

    const decision = chooseRunnerAction(input, {
      persistTacticalPlanMemory: false,
    });

    expect(decision.actionId).toBe(wilsonRun.actionId);
    expect(
      input.legalActions.some(
        (action) => action.actionId === decision.actionId,
      ),
    ).toBe(true);
  });

  it("skips Wilson when visible breaker spending would exceed the cap", () => {
    const wilson = wilsonRunAction(
      "runner.wilson.start_run.rd",
      "rd",
      "Wilson-Run auf R&D",
    );
    const runRd = runAction("rs.rd", "rd");
    const input = runnerInput({
      credits: 8,
      rig: [visibleBreaker("simple-fracter", 597, 2)],
      servers: [
        server("rd", {
          ice: [highCostBarrierIce()],
        }),
      ],
      legalActions: [runRd, wilson, gainCreditAction()],
    });
    input.playerView.own.gripOrHq = [
      visibleGripCard("wilson-cap-hand-1"),
      visibleGripCard("wilson-cap-hand-2"),
      visibleGripCard("wilson-cap-hand-3"),
    ];

    const decision = chooseRunnerAction(input, {
      persistTacticalPlanMemory: false,
    });
    const debugText = JSON.stringify(decision.decisionDebug);

    expect(decision.actionId).toBe(runRd.actionId);
    expect(
      input.legalActions.some(
        (action) => action.actionId === decision.actionId,
      ),
    ).toBe(true);
    expect(decision.fallbackUsed).toBe(false);
    expect(decision.decisionDebug?.planKind).toBe("runner.pressure_central");
    const routes = evaluateRunnerRunTargets({ input });
    const normalRoute = routes.find(
      (route) => route.actionId === runRd.actionId,
    )!;
    const cappedRoute = routes.find(
      (route) => route.actionId === wilson.actionId,
    )!;
    expect(normalRoute.routeQuote!.reachability).toBe("guaranteed_access");
    expect(cappedRoute.pathCost).toBe(normalRoute.pathCost);
    expect(normalRoute.pathCost).toBeGreaterThan(
      Number(wilson.payload!.runSpendingCap),
    );
    expect(normalRoute.pathCost).toBeLessThanOrEqual(
      input.playerView.own.credits,
    );
    expect(debugText).not.toMatch(
      /cardInstances|privatePayload|FullState|sessionToken|reconnectToken|joinToken|decklist|hidden-card/i,
    );
  });
});

function runnerInput(params: {
  credits: number;
  servers: PlayerView["servers"];
  legalActions: LegalAction[];
  rig?: VisibleCard[];
}): AiDecisionInput & {
  planningRulesContext: ReturnType<typeof buildPlanningRulesContext>;
} {
  const view: PlayerView = {
    rulesFormatId: "unlimited",
    rulesFormatRevision: "classic-2026-12-06",
    stateVersion: 1,
    turnSerial: 0,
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
      rig: [visibleWilson(), ...(params.rig ?? [])],
      memoryUsed: params.rig?.length ?? 0,
      memoryLimit: 4,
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
    playerView: view,
    eventTail: [],
    legalActions: params.legalActions,
    difficulty: "normal",
    variationKey: "runner-wilson-run-action-test",
    decisionId: "runner-wilson-run-action-test:runner",
    actionNumber: 1,
    profileId: "runner-ai-v1.4.2-normal",
    planningRulesContext: buildPlanningRulesContext({
      rulesBaseline: CURRENT_RULES_BASELINE,
      formatProfileId: "runner-wilson-run-action-test",
      cardPoolSnapshotId: "runner-wilson-run-action-test",
    }),
  };
}

function runAction(
  actionId: string,
  serverId: string,
  label = `Run auf ${serverId}`,
  payload: LegalAction["payload"] = {},
): LegalAction {
  return legalAction(actionId, "start_run", label, {
    payload: { serverId, ...payload },
  });
}

function wilsonRunAction(
  actionId: string,
  serverId: string,
  label: string,
): LegalAction {
  return legalAction(actionId, "start_run", label, {
    source: "wilson-1",
    payload: {
      serverId,
      cardId: "wilson-1",
      runnerAbility: "gain_run_only_action",
      sourceDefinitionId: WILSON_DEFINITION_ID,
      gainActionsAmount: 1,
      runOnlyAction: true,
      runOnlyActionSourceCardId: "wilson-1",
      runSpendingCap: 3,
    },
  });
}

function gainCreditAction(): LegalAction {
  return legalAction("rb", "gain_credit", "Credit nehmen", {
    costs: [{ clicks: 1 }],
  });
}

function endTurnAction(): LegalAction {
  return legalAction("r9", "end_turn", "Zug beenden", {
    source: "game_rule",
    costs: [],
  });
}

function legalAction(
  actionId: string,
  type: LegalAction["type"],
  label: string,
  options: {
    source?: string;
    costs?: LegalAction["costs"];
    payload?: LegalAction["payload"];
  } = {},
): LegalAction {
  return {
    actionId,
    side: "runner",
    type,
    label,
    source: options.source ?? "basic_action",
    timingPoint: "runner_action.main",
    costs: options.costs ?? [{ clicks: 1 }],
    targetRequirements: [],
    visibility: "public",
    expiresAtStateVersion: 1,
    ...(options.payload ? { payload: options.payload } : {}),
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

function highCostBarrierIce(): VisibleCard {
  return {
    instanceId: "rd-high-cost-barrier",
    definitionId: 589,
    title: "High Cost Barrier",
    type: "ice",
    owner: "corp",
    controller: "corp",
    known: true,
    rezzed: true,
    subtypes: ["barrier"],
    strength: 6,
    effectiveRunQuote: {
      iceInstanceId: "rd-high-cost-barrier",
      iceDefinitionId: 589,
      effectiveStrength: 6,
      subroutines: [{ id: "high_cost_barrier_etr", type: "end_the_run" }],
    } satisfies VisibleEffectiveIceRunQuote,
  };
}

function visibleWilson(): VisibleCard {
  return {
    instanceId: "wilson-1",
    definitionId: WILSON_DEFINITION_ID,
    title: "Wilson, Weeflerunner Apprentice",
    owner: "runner",
    controller: "runner",
    type: "resource",
    known: true,
  };
}

function visibleBreaker(
  instanceId: string,
  definitionId: number,
  strength: number,
): VisibleCard {
  return {
    instanceId,
    definitionId,
    title: String(definitionId),
    owner: "runner",
    controller: "runner",
    type: "program",
    known: true,
    subtypes: ["icebreaker", "fracter"],
    strength,
  };
}

function visibleGripCard(instanceId: string): VisibleCard {
  return {
    instanceId,
    definitionId: 600,
    title: instanceId,
    owner: "runner",
    controller: "runner",
    type: "event",
    known: true,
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
