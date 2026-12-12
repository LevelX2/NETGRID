import { expectedPlanId } from "../test-fixtures/expected-plan-id.test-support";
import {
  canonicalCapabilityId,
  planningCardByDefinitionId,
} from "@netgrid/cards/planning";
import { syntheticCardDefinitionId } from "@netgrid/engine/test-fixtures/synthetic-card-definition-id";
import { describe, expect, it } from "vitest";
import {
  sanitizeAiDecisionDebug,
  type LegalActionPayload,
  type LegalAction,
  type VisibleCard,
} from "@netgrid/shared";

import { buildActionSemanticCandidates } from "../action-semantic-candidate";
import { withEffectiveRunQuote } from "../effective-run-quote.test-support";
import {
  resetResidentPlanPortfolioMemory,
  residentPlanPortfolioSnapshot,
} from "../plans/resident-plan-portfolio-memory";
import {
  completeRunnerEconomyFixturePolicy,
  aiInput,
  legalAction,
  safeRuntimeRunTarget,
  server,
  visibleCard,
} from "../semantic-ai-runtime-cutover.test-support";
import { createSemanticRuntimeDecisionContext } from "./semantic-runtime-decision-context";
import type { SemanticRuntimeDecisionContextDependencies } from "./semantic-runtime-decision-context";

describe("plan-first Remote contest continuation", () => {
  it("does not turn a certified no-access route into a mandatory terminal Remote run", () => {
    resetResidentPlanPortfolioMemory();
    const startRun = legalAction(
      "run-terminal-no-access-remote",
      "runner",
      "start_run",
      "Run terminal Remote without Wall coverage",
      { credits: 0, clicks: 1 },
      { payload: { serverId: "r1" } },
    );
    const endTurn = legalAction(
      "runner-end-turn-after-no-access-quote",
      "runner",
      "end_turn",
      "End turn",
      { credits: 0, clicks: 0 },
    );
    const baseTarget = safeRuntimeRunTarget(startRun.actionId, "r1");
    const target = {
      ...baseTarget,
      targetKind: "remote" as const,
      accessTargetKind: "remote" as const,
      accessPayoff: "unknown" as const,
      knownAccessState: "unknown" as const,
      scoreThreat: false,
      pathPassability: "reachable" as const,
      routeQuote: {
        ...baseTarget.routeQuote,
        reachability: "no_access" as const,
        noAccessReason: "missing_breaker_coverage",
        fundingGap: 0,
        unknownIceCount: 1,
        evidence: [
          "route_reachability:no_access",
          "route_funding_gap:0",
          "route_unknown_ice_count:1",
        ],
      },
      missingCoverage: ["wall" as const],
      recommendation: "setup_first" as const,
      score: -500,
      evidence: [
        "path_passability:reachable",
        "missing_coverage:wall",
        "route_reachability:no_access",
      ],
    };
    const context = liveContext({
      evaluateRunnerRunTargets: () => [target],
    });
    const hiddenAdvancedRoot = {
      instanceId: "terminal-hidden-root",
      known: false,
      owner: "corp",
      controller: "corp",
      advancementCounters: 2,
    } as VisibleCard;
    const input = aiInput("runner", [startRun, endTurn]);
    input.playerView.own.clicks = 4;
    input.playerView.opponent.agendaPoints = 5;
    input.playerView.servers = [
      server("hq"),
      server("rd"),
      server("archives"),
      server("r1", [], [hiddenAdvancedRoot]),
    ];

    const decision = context.chooseSemanticRuntimeAction(input, {});

    expect(decision).toMatchObject({
      actionId: endTurn.actionId,
      fallbackUsed: false,
    });
    expect(
      decision.decisionDebug?.planFirstDecision?.strategicContext.signals,
    ).not.toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          evidenceCode: expect.stringContaining(
            "runner_terminal_remote_contest_mandatory",
          ),
        }),
      ]),
    );
    expect(
      decision.decisionDebug?.planFirstDecision?.dispositions,
    ).toContainEqual(
      expect.objectContaining({
        actionId: startRun.actionId,
        ownerModuleId: "runner.contest_remote",
        disposition: "explicitly_nonproductive",
      }),
    );
  });

  it("breaks the current hard ETR to continue an admitted information probe toward unknown ICE", () => {
    resetResidentPlanPortfolioMemory();
    const startRun = legalAction(
      "run-terminal-information-remote",
      "runner",
      "start_run",
      "Probe terminal Remote",
      { credits: 0, clicks: 1 },
      { payload: { serverId: "r1" } },
    );
    const baseTarget = safeRuntimeRunTarget(startRun.actionId, "r1");
    const target = {
      ...baseTarget,
      targetKind: "remote" as const,
      accessTargetKind: "remote" as const,
      accessPayoff: "unknown" as const,
      knownAccessState: "unknown" as const,
      scoreThreat: false,
      pathPassability: "reachable" as const,
      routeQuote: {
        ...baseTarget.routeQuote,
        reachability: "conditional_access" as const,
        fundingGap: 0,
        unknownIceCount: 1,
      },
      missingCoverage: ["wall" as const],
      unknownUnrezzedIceCount: 1,
      runCommitment: "probe_only" as const,
      recommendation: "setup_first" as const,
      score: -500,
      evidence: [
        "path_passability:reachable",
        "missing_coverage:wall",
        "route_reachability:conditional_access",
      ],
    };
    const context = liveContext({
      evaluateRunnerRunTargets: (params: {
        input: { legalActions: Array<{ type: string }> };
      }) =>
        params.input.legalActions.some((action) => action.type === "start_run")
          ? [target]
          : [],
    });
    const hiddenAdvancedRoot = {
      instanceId: "terminal-information-root",
      known: false,
      owner: "corp",
      controller: "corp",
      advancementCounters: 2,
    } as VisibleCard;
    const hiddenInnerIce = {
      instanceId: "terminal-information-hidden-ice",
      known: false,
      owner: "corp",
      controller: "corp",
      advancementCounters: 0,
    } as VisibleCard;
    const dataWall = withEffectiveRunQuote(
      visibleCard("terminal-information-data-wall", "corp", "ice", {
        definitionId: 449,
        title: "Data Wall",
        subtypes: ["wall"],
        rezzed: true,
        strength: 0,
      }),
      {
        effectiveStrength: 0,
        subroutines: [
          {
            id: "terminal-information-end-run",
            type: "end_the_run",
            sourceDefinitionId: 449,
            sourceTitle: "Data Wall",
          },
        ],
      },
    );
    const startInput = aiInput("runner", [startRun]);
    startInput.playerView.own.credits = 10;
    startInput.playerView.own.clicks = 4;
    startInput.playerView.opponent.agendaPoints = 5;
    startInput.playerView.servers = [
      server("hq"),
      server("rd"),
      server("archives"),
      server("r1", [hiddenInnerIce, dataWall], [hiddenAdvancedRoot]),
    ];

    const startDecision = context.chooseSemanticRuntimeAction(startInput, {});
    const root = residentPlanPortfolioSnapshot(startInput)?.instances.find(
      (instance) => instance.moduleId === "runner.contest_remote",
    );
    expect(startDecision).toMatchObject({
      actionId: startRun.actionId,
      reasonCode: "plan_first.runner.contest_remote",
    });
    expect(root).toMatchObject({
      instanceId: expectedPlanId("runner.contest_remote", "remote:r1"),
      moduleState: { signal: { purpose: "information" } },
    });

    const breakWall = legalAction(
      "break-terminal-information-data-wall",
      "runner",
      "break_subroutine",
      "Blink: End the run brechen",
      { credits: 0, clicks: 0 },
      {
        source: "terminal-information-blink",
        payload: {
          breakerId: "terminal-information-blink",
          iceId: dataWall.instanceId,
          subroutineIndex: 0,
        },
      },
    );
    const fireEndRun = legalAction(
      "fire-terminal-information-end-run",
      "runner",
      "continue_run",
      "End-the-run-Subroutine auslösen",
      { credits: 0, clicks: 0 },
      {
        payload: {
          encounterContinue: true,
          encounterWillEndRun: true,
          unbrokenSubroutineCount: 1,
        },
        encounterSubroutineIds: ["terminal-information-end-run"],
      },
    );
    const encounterInput = aiInput("runner", [breakWall, fireEndRun]);
    encounterInput.playerView.stateVersion = 2;
    encounterInput.playerView.timingPoint = "run.encounter_ice";
    encounterInput.playerView.own.credits = 10;
    encounterInput.playerView.own.clicks = 3;
    encounterInput.playerView.own.rig = [
      visibleCard("terminal-information-blink", "runner", "program", {
        definitionId: 219,
        title: "Blink",
        subtypes: ["icebreaker"],
        strength: 0,
      }),
    ];
    encounterInput.playerView.opponent.agendaPoints = 5;
    encounterInput.playerView.servers = [
      server("hq"),
      server("rd"),
      server("archives"),
      server("r1", [hiddenInnerIce, dataWall], [hiddenAdvancedRoot]),
    ];
    encounterInput.playerView.run = {
      runId: startInput.playerView.stateVersion + 1,
      attackedServerId: "r1",
      phase: "encounter_ice",
      position: { kind: "ice", serverId: "r1", iceIndex: 1 },
      encounteredIce: dataWall,
      successful: false,
    };
    for (const action of encounterInput.legalActions) {
      action.expiresAtStateVersion = 2;
      action.timingPoint = "run.encounter_ice";
    }

    const decision = context.chooseSemanticRuntimeAction(encounterInput, {});
    const leaf = residentPlanPortfolioSnapshot(encounterInput)?.instances.find(
      (instance) => instance.moduleId === "runner.convert_run_window",
    );

    expect(decision).toMatchObject({
      actionId: breakWall.actionId,
      reasonCode: "plan_first.runner.convert_run_window",
      fallbackUsed: false,
      decisionDebug: {
        planFirstDecision: {
          rootPlanInstanceId: root?.instanceId,
          leafExecutorInstanceId: leaf?.instanceId,
          route: { actionId: breakWall.actionId },
        },
      },
    });
    expect(leaf).toMatchObject({
      parentInstanceId: root?.instanceId,
      moduleState: {
        signal: {
          actionAssessments: {
            [breakWall.actionId]: {
              admissible: true,
              evidenceCodes: expect.arrayContaining([
                "runner_information_boundary_decision:retain_information",
              ]),
            },
          },
        },
      },
    });
  });

  it("does not repeat a direct Remote run into known ICE already scheduled to trash at Runner turn end", () => {
    resetResidentPlanPortfolioMemory();
    const startRun = legalAction(
      "run-remote-1-again",
      "runner",
      "start_run",
      "Run Remote 1 again",
      { credits: 0, clicks: 1 },
      { payload: { serverId: "r1" } },
    );
    const endTurn = legalAction(
      "runner-end-turn-after-puzzle",
      "runner",
      "end_turn",
      "End turn",
      { credits: 0, clicks: 0 },
    );
    const target = {
      ...safeRuntimeRunTarget(startRun.actionId, "r1"),
      targetKind: "remote" as const,
      accessTargetKind: "remote" as const,
      scoreThreat: true,
      recommendation: "run_now" as const,
      score: 1_400,
      evidence: ["runner_direct_run_converts_now:r1"],
    };
    const context = liveContext({
      evaluateRunnerRunTargets: () => [target],
    });
    const puzzle = withEffectiveRunQuote(
      visibleCard("puzzle", "corp", "ice", {
        definitionId: 17,
        title: "Puzzle",
        rezzed: true,
        lifecycleMarkers: [
          {
            kind: "scheduled_trash_at_runner_turn_end",
            label: "Verzögerter Trash",
            detail: "Am Ende dieses Runner-Zugs trashen",
          },
        ],
      }),
      {
        effectiveStrength: 5,
        subroutines: [
          {
            id: "puzzle-end-run-a",
            type: "end_the_run_and_trash_source_at_end_of_turn",
            sourceDefinitionId: 17,
            sourceTitle: "Puzzle",
          },
          {
            id: "puzzle-end-run-b",
            type: "end_the_run_and_trash_source_at_end_of_turn",
            sourceDefinitionId: 17,
            sourceTitle: "Puzzle",
          },
        ],
      },
    );
    const input = aiInput("runner", [startRun, endTurn]);
    input.playerView.own.clicks = 3;
    input.playerView.servers = [
      server("hq"),
      server("rd"),
      server("archives"),
      server("r1", [puzzle], []),
    ];

    const decision = context.chooseSemanticRuntimeAction(input, {});

    expect(decision).toMatchObject({
      actionId: endTurn.actionId,
      fallbackUsed: false,
    });
    expect(
      decision.decisionDebug?.planFirstDecision?.dispositions,
    ).toContainEqual(
      expect.objectContaining({
        actionId: startRun.actionId,
        ownerModuleId: "runner.contest_remote",
        evidenceCode:
          "runner_remote_direct_run_waits_for_scheduled_ice_trash:r1",
      }),
    );
  });

  it("does not create orphan funding support for a Remote whose known ICE is already scheduled to trash", () => {
    resetResidentPlanPortfolioMemory();
    const startRun = legalAction(
      "run-funded-remote-after-puzzle",
      "runner",
      "start_run",
      "Run Remote 1 after funding",
      { credits: 0, clicks: 1 },
      { payload: { serverId: "r1" } },
    );
    const gainCredit = legalAction(
      "runner-gain-credit-after-puzzle",
      "runner",
      "gain_credit",
      "Gain 1 credit",
      { credits: 0, clicks: 1 },
    );
    const endTurn = legalAction(
      "runner-end-turn-after-funded-puzzle",
      "runner",
      "end_turn",
      "End turn",
      { credits: 0, clicks: 0 },
    );
    const target = {
      ...safeRuntimeRunTarget(startRun.actionId, "r1"),
      targetKind: "remote" as const,
      accessTargetKind: "remote" as const,
      scoreThreat: true,
      recommendation: "gain_credits_first" as const,
      score: 1_400,
      creditsAfterRun: 0,
      fundingNeed: {
        reason: "post_run_floor_gap" as const,
        routeFundingGap: 0,
        postRunFloorGap: 2,
        protectedLiquidReserve: 4,
      },
      evidence: ["runner_remote_contest_waits_for_credit_reserve:r1"],
    };
    const context = liveContext({
      evaluateRunnerRunTargets: () => [target],
      buildRunnerEconomyPosture: () => ({
        minimumCreditFloor: 2,
        desiredCreditReserve: 4,
        fundingNeed: true,
        evidence: ["test_scheduled_remote_trash_funding"],
      }),
    });
    const puzzle = withEffectiveRunQuote(
      visibleCard("funded-puzzle", "corp", "ice", {
        definitionId: 17,
        title: "Puzzle",
        rezzed: true,
        lifecycleMarkers: [
          {
            kind: "scheduled_trash_at_runner_turn_end",
            label: "Verzögerter Trash",
            detail: "Am Ende dieses Runner-Zugs trashen",
          },
        ],
      }),
      {
        effectiveStrength: 5,
        subroutines: [
          {
            id: "funded-puzzle-end-run",
            type: "end_the_run_and_trash_source_at_end_of_turn",
            sourceDefinitionId: 17,
            sourceTitle: "Puzzle",
          },
        ],
      },
    );
    const input = aiInput("runner", [startRun, gainCredit, endTurn]);
    input.playerView.own.credits = 1;
    input.playerView.own.clicks = 3;
    input.playerView.servers = [
      server("hq"),
      server("rd"),
      server("archives"),
      server("r1", [puzzle], []),
    ];

    const decision = context.chooseSemanticRuntimeAction(input, {});

    expect(decision).toMatchObject({
      actionId: endTurn.actionId,
      fallbackUsed: false,
    });
    expect(
      residentPlanPortfolioSnapshot(input)?.instances.some(
        (instance) => instance.instanceId === expectedPlanId("runner.economy", "run-support:remote:r1"),
      ),
    ).toBe(false);
    expect(
      decision.decisionDebug?.planFirstDecision?.dispositions,
    ).toContainEqual(
      expect.objectContaining({
        actionId: startRun.actionId,
        ownerModuleId: "runner.contest_remote",
        evidenceCode:
          "runner_remote_direct_run_waits_for_scheduled_ice_trash:r1",
      }),
    );
  });

  it("keeps coverage support on a resident Central parent after scheduled Remote ICE invalidates the contest parent", () => {
    resetResidentPlanPortfolioMemory();
    const remoteRun = legalAction(
      "run-remote-after-puzzle",
      "runner",
      "start_run",
      "Run Remote 1 again",
      { credits: 0, clicks: 1 },
      { payload: { serverId: "r1" } },
    );
    const rdRun = legalAction(
      "run-rd-after-puzzle",
      "runner",
      "start_run",
      "Run R&D",
      { credits: 0, clicks: 1 },
      { payload: { serverId: "rd" } },
    );
    const installCodecracker = legalAction(
      "install-codecracker-after-puzzle",
      "runner",
      "install_card",
      "Install Codecracker",
      { credits: 2, clicks: 1 },
      {
        source: "codecracker-after-puzzle",
        payload: {
          cardId: "codecracker-after-puzzle",
          sourceDefinitionId: 226,
        },
      },
    );
    const blockedTarget = (actionId: string, serverId: "r1" | "rd") => ({
      ...safeRuntimeRunTarget(actionId, serverId),
      targetKind: serverId === "r1" ? ("remote" as const) : ("rd" as const),
      accessTargetKind:
        serverId === "r1" ? ("remote" as const) : ("rd" as const),
      pathPassability: "blocked_missing_coverage" as const,
      recommendation: "find_breaker_first" as const,
      scoreThreat: serverId === "r1",
      score: serverId === "r1" ? 1_400 : 300,
      evidence: ["missing_coverage:breaker_code_gate"],
    });
    const context = liveContext({
      evaluateRunnerRunTargets: () => [
        blockedTarget(remoteRun.actionId, "r1"),
        blockedTarget(rdRun.actionId, "rd"),
      ],
    });
    const puzzle = withEffectiveRunQuote(
      visibleCard("coverage-puzzle", "corp", "ice", {
        definitionId: 17,
        title: "Puzzle",
        rezzed: true,
        lifecycleMarkers: [
          {
            kind: "scheduled_trash_at_runner_turn_end",
            label: "Verzögerter Trash",
            detail: "Am Ende dieses Runner-Zugs trashen",
          },
        ],
      }),
      {
        effectiveStrength: 5,
        subroutines: [
          {
            id: "coverage-puzzle-end-run",
            type: "end_the_run_and_trash_source_at_end_of_turn",
            sourceDefinitionId: 17,
            sourceTitle: "Puzzle",
          },
        ],
      },
    );
    const input = aiInput("runner", [remoteRun, rdRun, installCodecracker]);
    input.playerView.own.credits = 10;
    input.playerView.own.clicks = 3;
    input.playerView.own.gripOrHq = [
      visibleCard("codecracker-after-puzzle", "runner", "program", {
        definitionId: 226,
        title: "Codecracker",
        subtypes: ["icebreaker", "decoder"],
        installCost: 2,
      }),
    ];
    input.playerView.servers = [
      server("hq"),
      server("rd", [
        withEffectiveRunQuote(
          visibleCard("coverage-rd-code-gate", "corp", "ice", {
            definitionId: 473,
            rezzed: true,
            subtypes: ["code_gate"],
          }),
          {
            effectiveStrength: 2,
            subroutines: [{ id: "coverage-rd-etr", type: "end_the_run" }],
          },
        ),
      ]),
      server("archives"),
      server("r1", [puzzle], []),
    ];

    const decision = context.chooseSemanticRuntimeAction(input, {});
    const portfolio = residentPlanPortfolioSnapshot(input);
    const coverage = portfolio?.instances.find(
      (instance) => instance.moduleId === "runner.rig_and_coverage",
    );
    const centralParent = portfolio?.instances.find(
      (instance) => instance.moduleId === "runner.pressure_central",
    );

    expect(decision).toMatchObject({
      actionId: installCodecracker.actionId,
      reasonCode: "plan_first.runner.rig_and_coverage",
      fallbackUsed: false,
      decisionDebug: {
        planFirstDecision: {
          rootPlanInstanceId: centralParent?.instanceId,
          leafExecutorInstanceId: coverage?.instanceId,
          selectedStep: { planInstanceId: coverage?.instanceId },
          route: { actionId: installCodecracker.actionId },
        },
      },
    });
    expect(coverage).toMatchObject({
      parentInstanceId: centralParent?.instanceId,
      parentNeedId: "coverage:breaker_code_gate:run:run-rd-after-puzzle",
    });
    expect(centralParent).toMatchObject({
      instanceId: expectedPlanId("runner.pressure_central", "central:rd"),
      moduleState: {
        signal: {
          supportNeedId: "coverage:breaker_code_gate:run:run-rd-after-puzzle",
        },
      },
    });
    expect(
      portfolio?.instances.some(
        (instance) => instance.moduleId === "runner.contest_remote",
      ),
    ).toBe(false);
  });

  it("preserves an affordable-trash parent payoff while the bound run-window leaf pumps through visible ICE", () => {
    resetResidentPlanPortfolioMemory();
    const startRun = legalAction(
      "run-remote-1",
      "runner",
      "start_run",
      "Run Remote 1",
      { credits: 0, clicks: 1 },
      { payload: { serverId: "r1" } },
    );
    const target = {
      ...safeRuntimeRunTarget(startRun.actionId, "r1"),
      targetKind: "remote" as const,
      accessTargetKind: "remote" as const,
      knownAccessState: "known_payoff" as const,
      accessPayoff: "trash_affordable" as const,
      accessFacts: {
        knownTargetDefinitionIds: [559],
        trashBudget: 1,
      },
      recommendation: "run_now" as const,
      pathCost: 9,
      creditsAfterRun: 1,
      score: 300,
      evidence: [
        "remote_memory_payoff:known",
        "access_decision_projection_known_root:onr_v1_347_vapor-ops",
        "known_remote_root_general_trash_cost:1",
      ],
    };
    const context = liveContext({
      evaluateRunnerRunTargets: (params: {
        input: { legalActions: Array<{ type: string }> };
      }) =>
        params.input.legalActions.some((action) => action.type === "start_run")
          ? [target]
          : [],
    });
    const vaporOps = visibleCard("vapor-ops", "corp", "asset", {
      definitionId: 559,
      title: "Vapor Ops",
      rezzed: true,
      trashCost: 1,
    });
    const startInput = aiInput("runner", [startRun]);
    startInput.playerView.own.credits = 11;
    startInput.playerView.own.clicks = 4;
    startInput.playerView.servers = [
      server("hq"),
      server("rd"),
      server("archives"),
      server("r1", [], [vaporOps]),
    ];

    expect(context.chooseSemanticRuntimeAction(startInput, {})).toMatchObject({
      actionId: startRun.actionId,
      reasonCode: "plan_first.runner.contest_remote",
    });
    const root = residentPlanPortfolioSnapshot(startInput)?.instances.find(
      (instance) => instance.moduleId === "runner.contest_remote",
    );
    expect(root).toMatchObject({
      moduleState: {
        signal: {
          accessCommitment: {
            payoff: "trash_affordable",
            intendedAction: "trash",
            knownTargetDefinitionIds: [559],
            trashBudget: 1,
          },
        },
      },
    });

    const pump = encounterAction("pump-loony-goon", "pump_breaker", 1, {
      breakerId: "loony-goon",
      iceId: "neural-blade",
      pumpStrengthAmount: 1,
    });
    const fireSubroutines = encounterAction(
      "fire-neural-blade-subroutines",
      "continue_run",
      0,
      {
        encounterContinue: true,
        encounterWillEndRun: false,
        unbrokenSubroutineCount: 2,
      },
      ["neural-blade-net-damage", "neural-blade-break-prohibition"],
    );
    const encounterInput = aiInput("runner", [pump, fireSubroutines]);
    encounterInput.playerView.stateVersion = 113;
    for (const action of encounterInput.legalActions) {
      action.expiresAtStateVersion = 113;
    }
    encounterInput.playerView.timingPoint = "run.encounter_ice";
    encounterInput.playerView.own.credits = 9;
    encounterInput.playerView.own.clicks = 3;
    encounterInput.playerView.own.rig = [
      visibleCard("loony-goon", "runner", "program", {
        definitionId: 252,
        title: "Loony Goon",
        subtypes: ["icebreaker"],
        strength: 2,
      }),
      visibleCard("codecracker", "runner", "program", {
        definitionId: 226,
        title: "Codecracker",
        subtypes: ["icebreaker"],
        strength: 0,
      }),
      visibleCard("short-term-contract", "runner", "resource", {
        definitionId: 390,
        title: "Short-Term Contract",
        counters: { bit: 4 },
      }),
    ];
    const neuralBlade = withEffectiveRunQuote(
      visibleCard("neural-blade", "corp", "ice", {
        definitionId: 470,
        title: "Neural Blade",
        subtypes: ["sentry"],
        rezzed: true,
        strength: 4,
      }),
      {
        effectiveStrength: 4,
        subroutines: [
          {
            id: "neural-blade-net-damage",
            type: "do_damage",
            amount: 1,
            damageType: "net",
            sourceDefinitionId: 470,
            sourceTitle: "Neural Blade",
          },
          {
            id: "neural-blade-break-prohibition",
            type: "set_next_encounter_no_break_subroutines",
            sourceDefinitionId: 470,
            sourceTitle: "Neural Blade",
            unbrokenRunEffect: { preventsFutureBreaking: true },
          },
        ],
      },
    );
    const keeper = withEffectiveRunQuote(
      visibleCard("keeper", "corp", "ice", {
        definitionId: 464,
        title: "Keeper",
        subtypes: ["code_gate"],
        rezzed: true,
        strength: 4,
      }),
      {
        effectiveStrength: 4,
        subroutines: [
          {
            id: "keeper-end-the-run",
            type: "end_the_run",
            sourceDefinitionId: 464,
            sourceTitle: "Keeper",
          },
        ],
      },
    );
    encounterInput.playerView.servers = [
      server("hq"),
      server("rd"),
      server("archives"),
      server("r1", [keeper, neuralBlade], [vaporOps]),
    ];
    encounterInput.playerView.run = {
      runId: startInput.playerView.stateVersion + 1,
      attackedServerId: "r1",
      phase: "encounter_ice",
      position: { kind: "ice", serverId: "r1", iceIndex: 1 },
      encounteredIce: neuralBlade,
      successful: false,
    };

    const decision = context.chooseSemanticRuntimeAction(encounterInput, {});
    const portfolio = residentPlanPortfolioSnapshot(encounterInput);
    const leaf = portfolio?.instances.find(
      (instance) => instance.moduleId === "runner.convert_run_window",
    );

    expect(decision).toMatchObject({
      actionId: pump.actionId,
      reasonCode: "plan_first.runner.convert_run_window",
      fallbackUsed: false,
      decisionDebug: {
        planFirstDecision: {
          rootPlanInstanceId: root?.instanceId,
          leafExecutorInstanceId: leaf?.instanceId,
          route: { actionId: pump.actionId },
        },
      },
    });
    expect(leaf).toMatchObject({
      parentInstanceId: root?.instanceId,
      moduleState: {
        signal: {
          accessCommitment: { payoff: "trash_affordable" },
          actionAssessments: {
            [pump.actionId]: {
              admissible: true,
              evidenceCodes: expect.arrayContaining([
                "runner_run_parent_payoff_preserved:trash_affordable",
              ]),
            },
          },
        },
      },
    });
  });

  it("keeps the admitted full-path Remote run bound through a known Filter instead of reapplying the turn reserve", () => {
    resetResidentPlanPortfolioMemory();
    const startRun = legalAction(
      "run-remote-1-known-filter",
      "runner",
      "start_run",
      "Run Remote 1",
      { credits: 0, clicks: 1 },
      { payload: { serverId: "r1" } },
    );
    const target = {
      ...safeRuntimeRunTarget(startRun.actionId, "r1"),
      targetKind: "remote" as const,
      accessTargetKind: "remote" as const,
      knownAccessState: "known_payoff" as const,
      accessPayoff: "trash_affordable" as const,
      accessFacts: {
        knownTargetDefinitionIds: [524],
        trashBudget: 1,
      },
      runCommitment: "full_path" as const,
      unknownUnrezzedIceCount: 0,
      prerunReserveQuote: {
        purpose: "contest" as const,
        status: "not_required" as const,
        riskTolerance: "standard" as const,
        knownPathCost: 0,
        creditsAfterKnownPath: 1,
        unknownIceCount: 0,
        unknownIcePositions: [],
        corpRezCredits: 12,
        visibleCoverage: "full" as const,
        requiredCredits: 0,
        creditGap: 0,
        requiredHandBuffer: 0,
        handBufferGap: 0,
        evidence: ["match_979f6c9b9feeb640_full_known_path"],
      },
      recommendation: "run_now" as const,
      pathCost: 0,
      creditsAfterRun: 1,
      score: 300,
      evidence: [
        "remote_memory_payoff:known",
        "access_decision_projection_known_root:onr_v1_312_chicago-branch",
        "known_remote_root_general_trash_cost:1",
      ],
    };
    const context = liveContext({
      evaluateRunnerRunTargets: (params: {
        input: { legalActions: Array<{ type: string }> };
      }) =>
        params.input.legalActions.some((action) => action.type === "start_run")
          ? [target]
          : [],
      runnerEncounterActionExclusion: (
        _input: unknown,
        action: { type: string },
      ) =>
        action.type === "break_subroutine"
          ? {
              key: "encounter_remote_payoff_reserve_would_break",
              label: "Break macht Remote-Ziel unbezahlbar",
              reason: [
                "encounter_action:break_subroutine",
                "encounter_remote_payoff_blocked:true",
                "encounter_remote_trash_decline_reason:reserve_would_break",
              ].join("|"),
            }
          : undefined,
    });
    const chicagoBranch = visibleCard("chicago-branch", "corp", "asset", {
      definitionId: 524,
      title: "Chicago Branch",
      rezzed: true,
      trashCost: 1,
    });
    const filter = withEffectiveRunQuote(
      visibleCard("known-filter", "corp", "ice", {
        definitionId: 456,
        title: "Filter",
        subtypes: ["code_gate"],
        rezzed: true,
        strength: 0,
      }),
      {
        effectiveStrength: 0,
        subroutines: [
          {
            id: "known-filter-end-the-run",
            type: "end_the_run",
            sourceDefinitionId: 456,
            sourceTitle: "Filter",
          },
        ],
      },
    );
    const startInput = aiInput("runner", [startRun]);
    startInput.playerView.own.credits = 1;
    startInput.playerView.opponent.credits = 12;
    startInput.playerView.servers = [
      server("hq"),
      server("rd"),
      server("archives"),
      server("r1", [filter], [chicagoBranch]),
    ];

    expect(context.chooseSemanticRuntimeAction(startInput, {})).toMatchObject({
      actionId: startRun.actionId,
      reasonCode: "plan_first.runner.contest_remote",
    });
    const root = residentPlanPortfolioSnapshot(startInput)?.instances.find(
      (instance) => instance.moduleId === "runner.contest_remote",
    );
    expect(root).toMatchObject({
      moduleState: {
        signal: {
          runRiskContract: { runCommitment: "full_path" },
          accessCommitment: {
            payoff: "trash_affordable",
            intendedAction: "trash",
          },
        },
      },
    });

    const breakFilter = legalAction(
      "break-known-filter",
      "runner",
      "break_subroutine",
      "Codecracker: Subroutine brechen",
      { credits: 0, clicks: 0 },
      {
        source: "codecracker",
        payload: {
          breakerId: "codecracker",
          iceId: filter.instanceId,
          subroutineIndex: 0,
        },
      },
    );
    const resolveFilter = legalAction(
      "resolve-known-filter",
      "runner",
      "continue_run",
      "Subroutine auslösen (Run endet)",
      { credits: 0, clicks: 0 },
      {
        payload: {
          encounterContinue: true,
          encounterWillEndRun: true,
          unbrokenSubroutineCount: 1,
        },
        encounterSubroutineIds: ["known-filter-end-the-run"],
      },
    );
    const encounterInput = aiInput("runner", [breakFilter, resolveFilter]);
    encounterInput.playerView.stateVersion = 2;
    encounterInput.playerView.timingPoint = "run.encounter_ice";
    for (const action of encounterInput.legalActions) {
      action.expiresAtStateVersion = 2;
      action.timingPoint = "run.encounter_ice";
    }
    encounterInput.playerView.own.credits = 1;
    encounterInput.playerView.own.rig = [
      visibleCard("codecracker", "runner", "program", {
        definitionId: 226,
        title: "Codecracker",
        subtypes: ["icebreaker"],
        strength: 0,
      }),
    ];
    encounterInput.playerView.opponent.credits = 12;
    encounterInput.playerView.servers = [
      server("hq"),
      server("rd"),
      server("archives"),
      server("r1", [filter], [chicagoBranch]),
    ];
    encounterInput.playerView.run = {
      runId: startInput.playerView.stateVersion + 1,
      attackedServerId: "r1",
      phase: "encounter_ice",
      position: { kind: "ice", serverId: "r1", iceIndex: 0 },
      encounteredIce: filter,
      successful: false,
    };

    const decision = context.chooseSemanticRuntimeAction(encounterInput, {});
    const leaf = residentPlanPortfolioSnapshot(encounterInput)?.instances.find(
      (instance) => instance.moduleId === "runner.convert_run_window",
    );

    expect(decision).toMatchObject({
      actionId: breakFilter.actionId,
      reasonCode: "plan_first.runner.convert_run_window",
      fallbackUsed: false,
      decisionDebug: {
        planFirstDecision: {
          rootPlanInstanceId: root?.instanceId,
          leafExecutorInstanceId: leaf?.instanceId,
          route: { actionId: breakFilter.actionId },
        },
      },
    });
    expect(leaf).toMatchObject({
      parentInstanceId: root?.instanceId,
      moduleState: {
        signal: {
          runRiskReassessment: { decision: "preserve_continuation" },
          actionAssessments: {
            [breakFilter.actionId]: {
              admissible: true,
              evidenceCodes: expect.arrayContaining([
                "runner_full_path_commitment_preserved",
                "runner_full_path_commitment_overrode_encounter_exclusion:encounter_remote_payoff_reserve_would_break",
              ]),
            },
          },
        },
      },
    });
  });

  it("uses Snowbank's cheaper paid continuation with a funded program reserve toward inner ICE", () => {
    resetResidentPlanPortfolioMemory();
    const startRun = legalAction(
      "match-f5f54fac-run-remote-1",
      "runner",
      "start_run",
      "Run Remote 1",
      { credits: 0, clicks: 1 },
      { payload: { serverId: "r1" } },
    );
    const baseTarget = safeRuntimeRunTarget(startRun.actionId, "r1");
    const target = {
      ...baseTarget,
      targetKind: "remote" as const,
      accessTargetKind: "remote" as const,
      knownAccessState: "known_payoff" as const,
      accessPayoff: "score_threat" as const,
      scoreThreat: true,
      runCommitment: "probe_only" as const,
      unknownUnrezzedIceCount: 1,
      unrezzedIceRisk: 0.81,
      unrezzedIceRiskCreditBuffer: 4,
      pathCost: 1,
      creditsAfterRun: 6,
      prerunReserveQuote: {
        purpose: "contest" as const,
        status: "satisfied" as const,
        riskTolerance: "standard" as const,
        knownPathCost: 1,
        creditsAfterKnownPath: 6,
        unknownIceCount: 1,
        unknownIcePositions: [0],
        corpRezCredits: 14,
        visibleCoverage: "partial" as const,
        requiredCredits: 6,
        creditGap: 0,
        requiredHandBuffer: 3,
        handBufferGap: 0,
        evidence: ["match_f5f54fac_known_snowbank_route"],
      },
      recommendation: "run_now" as const,
      score: 500,
      evidence: ["remote_advanced_root_score_threat"],
    };
    const context = liveContext({
      evaluateRunnerRunTargets: (params: {
        input: { legalActions: Array<{ type: string }> };
      }) =>
        params.input.legalActions.some((action) => action.type === "start_run")
          ? [target]
          : [],
    });
    const hiddenInnerIce = {
      instanceId: "match-f5f54fac-hidden-inner-ice",
      owner: "corp",
      controller: "corp",
      known: false,
    } as VisibleCard;
    const snowbank = withEffectiveRunQuote(
      visibleCard("match-f5f54fac-snowbank", "corp", "ice", {
        definitionId: 96,
        title: "Snowbank",
        subtypes: ["wall"],
        rezzed: true,
        strength: 0,
      }),
      {
        effectiveStrength: 0,
        subroutines: [
          {
            id: "match-f5f54fac-snowbank-pay-or-end-run",
            type: "end_the_run_unless_runner_pays",
            amount: 1,
            sourceDefinitionId: 96,
            sourceTitle: "Snowbank",
          },
        ],
      },
    );
    const advancedRoot = {
      instanceId: "match-f5f54fac-advanced-root",
      owner: "corp",
      controller: "corp",
      known: false,
      advancementCounters: 3,
    } as VisibleCard;
    const startInput = aiInput("runner", [startRun]);
    startInput.playerView.own.credits = 7;
    startInput.playerView.own.rig = [
      visibleCard("match-f5f54fac-boring-bit", "runner", "program", {
        definitionId: 139,
        title: "Boring Bit",
        subtypes: ["icebreaker"],
        strength: 0,
        installCost: 6,
      }),
    ];
    startInput.playerView.own.gripOrHq = testGrip(3, "match-f5f54fac-start");
    startInput.playerView.opponent.credits = 14;
    startInput.playerView.servers = [
      server("hq"),
      server("rd"),
      server("archives"),
      server("r1", [hiddenInnerIce, snowbank], [advancedRoot]),
    ];

    expect(context.chooseSemanticRuntimeAction(startInput, {})).toMatchObject({
      actionId: startRun.actionId,
      reasonCode: "plan_first.runner.contest_remote",
    });
    const root = residentPlanPortfolioSnapshot(startInput)?.instances.find(
      (instance) => instance.moduleId === "runner.contest_remote",
    );

    const breaker = startInput.playerView.own.rig![0]!;
    if (!breaker.definitionId)
      throw new Error("Missing declared breaker definition");
    const breakAbility = planningCardByDefinitionId(
      breaker.definitionId,
    )?.engine.icebreakerAbilities?.find((a) => a.kind === "break_subroutine");
    if (breakAbility?.kind !== "break_subroutine")
      throw new Error("Missing current break capability");
    expect(breakAbility.cost).toEqual({ kind: "credit", amount: 2 });
    expect(breakAbility.matches).toEqual({
      kind: "ice_subtype",
      subtype: "wall",
    });
    const breakCapability = canonicalCapabilityId(
      breaker.definitionId,
      breakAbility.capabilityKey,
    );
    // The scheduler component binds the paid head to the current CardSpec too.
    const breakSnowbank = legalAction(
      "match-f5f54fac-break-snowbank-with-boring-bit",
      "runner",
      "break_subroutine",
      "Boring Bit: Snowbank brechen",
      { credits: 2, clicks: 0 },
      {
        source: breaker.instanceId,
        payload: {
          breakerId: breaker.instanceId,
          cardId: breaker.instanceId,
          cardImplementationCapabilityBindingKind: "card_spec_capability_key",
          cardImplementationAbilityId: breakCapability,
          cardImplementationAbilityKey: breakAbility.capabilityKey,
          iceId: snowbank.instanceId,
          subroutineIndex: 0,
        },
      },
    );
    breakSnowbank.abilityRef = {
      sourceCardInstanceId: breaker.instanceId,
      sourceAbilityId: breakCapability,
    };
    const paySnowbank = legalAction(
      "match-f5f54fac-pay-snowbank",
      "runner",
      "continue_run",
      "Subroutine auslösen (Runner zahlt 1 Credit)",
      { credits: 1, clicks: 0 },
      {
        payload: {
          encounterContinue: true,
          sourceDefinitionId: 96,
          unbrokenSubroutineCount: 1,
          encounterWillEndRun: false,
          payOrEndRunSubroutinePayment: 1,
        },
        encounterSubroutineIds: ["match-f5f54fac-snowbank-pay-or-end-run"],
        payOrEndRunSubroutineIndexes: [0],
      },
    );
    const letSnowbankEndRun = legalAction(
      "match-f5f54fac-let-snowbank-end-run",
      "runner",
      "continue_run",
      "Subroutine auslösen (Run endet)",
      { credits: 0, clicks: 0 },
      {
        payload: {
          encounterContinue: true,
          sourceDefinitionId: 96,
          unbrokenSubroutineCount: 1,
          encounterWillEndRun: true,
        },
        encounterSubroutineIds: ["match-f5f54fac-snowbank-pay-or-end-run"],
      },
    );
    const runId = startInput.playerView.stateVersion + 1;
    const encounterInput = aiInput("runner", [
      breakSnowbank,
      paySnowbank,
      letSnowbankEndRun,
    ]);
    encounterInput.playerView.stateVersion = 2;
    encounterInput.playerView.timingPoint = "run.encounter_ice";
    for (const action of encounterInput.legalActions) {
      action.expiresAtStateVersion = 2;
      action.timingPoint = "run.encounter_ice";
    }
    encounterInput.playerView.own.credits = 7;
    encounterInput.playerView.own.gripOrHq = testGrip(
      3,
      "match-f5f54fac-encounter",
    );
    encounterInput.playerView.own.rig = [
      visibleCard("match-f5f54fac-boring-bit", "runner", "program", {
        definitionId: 139,
        title: "Boring Bit",
        installCost: 6,
        subtypes: ["icebreaker"],
        strength: 0,
      }),
    ];
    encounterInput.playerView.opponent.credits = 14;
    encounterInput.playerView.servers = [
      server("hq"),
      server("rd"),
      server("archives"),
      server("r1", [hiddenInnerIce, snowbank], [advancedRoot]),
    ];
    encounterInput.playerView.run = {
      runId,
      attackedServerId: "r1",
      phase: "encounter_ice",
      position: { kind: "ice", serverId: "r1", iceIndex: 1 },
      encounteredIce: snowbank,
      successful: false,
    };

    const encounterDecision = context.chooseSemanticRuntimeAction(
      encounterInput,
      {},
    );
    const encounterLeaf = residentPlanPortfolioSnapshot(
      encounterInput,
    )?.instances.find(
      (instance) => instance.moduleId === "runner.convert_run_window",
    );
    expect(encounterDecision).toMatchObject({
      actionId: paySnowbank.actionId,
      reasonCode: "plan_first.runner.convert_run_window",
      fallbackUsed: false,
      decisionDebug: {
        planFirstDecision: {
          rootPlanInstanceId: root?.instanceId,
          leafExecutorInstanceId: encounterLeaf?.instanceId,
          route: { actionId: paySnowbank.actionId },
        },
      },
    });
    expect(encounterLeaf).toMatchObject({
      moduleId: "runner.convert_run_window",
      parentInstanceId: root?.instanceId,
      moduleState: {
        signal: {
          actionAssessments: {
            [paySnowbank.actionId]: { admissible: true },
            [breakSnowbank.actionId]: {
              admissible: false,
              evidenceCodes: expect.arrayContaining([
                "runner_run_window_action_excluded:run_plan_encounter_payment_degrades_bound_reserve",
                "run_plan_encounter_payment:2",
                "runner_run_risk_contract_baseline_credit_gap:0",
                "runner_run_risk_contract_current_credit_gap:1",
              ]),
            },
          },
        },
      },
    });

    const continueToInnerIce = legalAction(
      "match-f5f54fac-continue-to-inner-ice",
      "runner",
      "continue_run",
      "Run fortsetzen",
      { credits: 0, clicks: 0 },
      { payload: { serverId: "r1" } },
    );
    const jackOut = legalAction(
      "match-f5f54fac-jack-out-before-inner-ice",
      "runner",
      "jack_out",
      "Run abbrechen",
      { credits: 0, clicks: 0 },
    );
    const movementInput = aiInput("runner", [continueToInnerIce, jackOut]);
    movementInput.playerView.stateVersion = 3;
    movementInput.playerView.timingPoint = "run.jack_out_window";
    for (const action of movementInput.legalActions) {
      action.expiresAtStateVersion = 3;
      action.timingPoint = "run.jack_out_window";
    }
    movementInput.playerView.own.credits = 6;
    movementInput.playerView.own.rig = structuredClone(
      encounterInput.playerView.own.rig,
    );
    movementInput.playerView.own.gripOrHq = testGrip(
      3,
      "match-f5f54fac-movement",
    );
    movementInput.playerView.opponent.credits = 14;
    movementInput.playerView.servers = [
      server("hq"),
      server("rd"),
      server("archives"),
      server("r1", [hiddenInnerIce, snowbank], [advancedRoot]),
    ];
    movementInput.playerView.run = {
      runId,
      attackedServerId: "r1",
      phase: "movement",
      position: { kind: "ice", serverId: "r1", iceIndex: 0 },
      successful: false,
    };

    const movementDecision = context.chooseSemanticRuntimeAction(
      movementInput,
      {},
    );
    const leaf = residentPlanPortfolioSnapshot(movementInput)?.instances.find(
      (instance) => instance.moduleId === "runner.convert_run_window",
    );
    expect(movementDecision).toMatchObject({
      actionId: continueToInnerIce.actionId,
      reasonCode: "plan_first.runner.convert_run_window",
      fallbackUsed: false,
      decisionDebug: {
        planFirstDecision: {
          rootPlanInstanceId: root?.instanceId,
          leafExecutorInstanceId: leaf?.instanceId,
          route: { actionId: continueToInnerIce.actionId },
        },
      },
    });
    expect(leaf).toMatchObject({
      parentInstanceId: root?.instanceId,
      moduleState: {
        signal: {
          runRiskReassessment: {
            decision: "preserve_continuation",
            baselineReserveQuote: { creditGap: 0, handBufferGap: 0 },
            currentReserveQuote: { creditGap: 0, handBufferGap: 0 },
          },
        },
      },
    });
  });

  it("continues toward one unknown inner ICE while the admitted run-risk contract is still satisfied", () => {
    const { startDecision, decision, leaf, root } = runRiskContractScenario({
      currentCredits: 4,
      currentGripCount: 3,
    });

    expect(startDecision.decisionDebug?.planFirstDecision).toMatchObject({
      selectedStep: {
        planInstanceId: expect.any(String),
        stepId: expect.any(String),
      },
      selectedRunQuote: {
        schemaVersion: "ai-selected-run-quote-v1",
        actionId: "run-remote-1-risk-contract",
        serverId: "r1",
        purpose: "contest",
        pathCost: 0,
        creditsBeforeRun: 4,
        creditsAfterRun: 4,
        score: 300,
        reachable: true,
        runCommitment: "probe_only",
        reserveQuote: {
          requiredCredits: 4,
          creditGap: 0,
          requiredHandBuffer: 3,
          handBufferGap: 0,
        },
        riskContract: {
          unrezzedIceRisk: 0.81,
          runnerCreditsAtEntry: 4,
          reserveQuote: { creditGap: 0, handBufferGap: 0 },
        },
      },
    });
    expect(
      sanitizeAiDecisionDebug(startDecision.decisionDebug)?.planFirstDecision
        ?.selectedRunQuote,
    ).toMatchObject({
      actionId: "run-remote-1-risk-contract",
      reserveQuote: { creditGap: 0, handBufferGap: 0 },
    });

    expect(decision).toMatchObject({
      actionId: "continue-remote-1-risk-contract",
      reasonCode: "plan_first.runner.convert_run_window",
      fallbackUsed: false,
      decisionDebug: {
        planFirstDecision: {
          rootPlanInstanceId: root?.instanceId,
          leafExecutorInstanceId: leaf?.instanceId,
          route: { actionId: "continue-remote-1-risk-contract" },
        },
      },
    });
    expect(root).toMatchObject({
      moduleId: "runner.contest_remote",
      moduleState: {
        signal: {
          runRiskContract: {
            runCommitment: "probe_only",
            reserveQuote: {
              requiredCredits: 4,
              creditGap: 0,
              requiredHandBuffer: 3,
              handBufferGap: 0,
            },
          },
        },
      },
    });
    expect(leaf).toMatchObject({
      moduleId: "runner.convert_run_window",
      parentInstanceId: root?.instanceId,
      moduleState: {
        signal: {
          runRiskReassessment: {
            decision: "preserve_continuation",
            baselineReserveQuote: { creditGap: 0, handBufferGap: 0 },
            currentReserveQuote: { creditGap: 0, handBufferGap: 0 },
          },
        },
      },
    });
  });

  it("prefers jack-out in the same bound run-window leaf after material liquidity degradation", () => {
    const { decision, leaf, root } = runRiskContractScenario({
      currentCredits: 2,
      currentGripCount: 3,
    });

    expect(decision).toMatchObject({
      actionId: "jack-out-remote-1-risk-contract",
      reasonCode: "plan_first.runner.convert_run_window",
      fallbackUsed: false,
      decisionDebug: {
        planFirstDecision: {
          rootPlanInstanceId: root?.instanceId,
          leafExecutorInstanceId: leaf?.instanceId,
          route: { actionId: "jack-out-remote-1-risk-contract" },
        },
      },
    });
    expect(root?.moduleId).toBe("runner.contest_remote");
    expect(leaf).toMatchObject({
      moduleId: "runner.convert_run_window",
      parentInstanceId: root?.instanceId,
      moduleState: {
        signal: {
          safetyIntent: "jack_out",
          safetyEvidenceCode: "runner_run_risk_contract_degraded:r1",
          runRiskReassessment: {
            decision: "prefer_jack_out",
            baselineReserveQuote: { creditGap: 0 },
            currentReserveQuote: { creditGap: 1 },
          },
        },
      },
    });
  });

  it("prefers jack-out when the admitted hand buffer degrades before unknown ICE", () => {
    const { decision, leaf, root } = runRiskContractScenario({
      currentCredits: 4,
      currentGripCount: 2,
    });

    expect(decision.actionId).toBe("jack-out-remote-1-risk-contract");
    expect(root?.moduleId).toBe("runner.contest_remote");
    expect(leaf).toMatchObject({
      moduleId: "runner.convert_run_window",
      parentInstanceId: root?.instanceId,
      moduleState: {
        signal: {
          runRiskReassessment: {
            decision: "prefer_jack_out",
            currentReserveQuote: { handBufferGap: 1 },
          },
        },
      },
    });
  });

  it("reassesses newly exposed program investment before unknown inner ICE", () => {
    const { decision, leaf } = runRiskContractScenario({
      currentCredits: 4,
      currentGripCount: 3,
      currentRig: [
        visibleCard("exposed-program", "runner", "program", { installCost: 5 }),
      ],
    });
    expect(decision.actionId).toBe("jack-out-remote-1-risk-contract");
    expect(leaf?.moduleState).toMatchObject({
      signal: {
        runRiskReassessment: {
          currentReserveQuote: {
            status: "blocked",
            requiredCredits: 5,
            creditGap: 1,
          },
        },
      },
    });
  });

  it("keeps running after Corp rez exposure disappears, but not when visible free-rez support remains", () => {
    const noRezExposure = runRiskContractScenario({
      currentCredits: 2,
      currentGripCount: 3,
      currentCorpCredits: 0,
    });
    expect(noRezExposure.decision.actionId).toBe(
      "continue-remote-1-risk-contract",
    );
    expect(noRezExposure.leaf).toMatchObject({
      parentInstanceId: noRezExposure.root?.instanceId,
      moduleState: {
        signal: {
          runRiskReassessment: {
            decision: "preserve_continuation",
            currentReserveQuote: {
              status: "not_required",
              creditGap: 0,
              handBufferGap: 0,
            },
          },
        },
      },
    });

    const visibleFreeRezExposure = runRiskContractScenario({
      currentCredits: 1,
      currentGripCount: 3,
      currentCorpCredits: 0,
      currentVisibleRezSupport: true,
    });
    expect(visibleFreeRezExposure.decision.actionId).toBe(
      "jack-out-remote-1-risk-contract",
    );
    expect(visibleFreeRezExposure.leaf).toMatchObject({
      parentInstanceId: visibleFreeRezExposure.root?.instanceId,
      moduleState: {
        signal: {
          runRiskReassessment: {
            decision: "prefer_jack_out",
            currentReserveQuote: {
              status: "blocked",
              creditGap: 1,
              handBufferGap: 0,
            },
          },
        },
      },
    });
  });
});

function runRiskContractScenario(params: {
  currentCredits: number;
  currentGripCount: number;
  currentCorpCredits?: number;
  currentVisibleRezSupport?: boolean;
  currentRig?: VisibleCard[];
}) {
  resetResidentPlanPortfolioMemory();
  const startRun = legalAction(
    "run-remote-1-risk-contract",
    "runner",
    "start_run",
    "Run Remote 1",
    { credits: 0, clicks: 1 },
    { payload: { serverId: "r1" } },
  );
  const target = {
    ...safeRuntimeRunTarget(startRun.actionId, "r1"),
    targetKind: "remote" as const,
    accessTargetKind: "remote" as const,
    knownAccessState: "known_payoff" as const,
    accessPayoff: "trash_affordable" as const,
    accessFacts: {
      knownTargetDefinitionIds: [
        syntheticCardDefinitionId("onr_v1_294_investment-firm"),
      ],
      trashBudget: 2,
    },
    runCommitment: "probe_only" as const,
    unknownUnrezzedIceCount: 1,
    unrezzedIceRisk: 0.81,
    unrezzedIceRiskCreditBuffer: 4,
    visibleDuringRunRezSupport: false,
    prerunReserveQuote: {
      purpose: "contest" as const,
      status: "satisfied" as const,
      riskTolerance: "standard" as const,
      knownPathCost: 0,
      creditsAfterKnownPath: 4,
      unknownIceCount: 1,
      unknownIcePositions: [0],
      corpRezCredits: 14,
      visibleCoverage: "none" as const,
      requiredCredits: 4,
      creditGap: 0,
      requiredHandBuffer: 3,
      handBufferGap: 0,
      evidence: ["test_run_risk_contract_satisfied"],
    },
    recommendation: "run_now" as const,
    score: 300,
    evidence: ["remote_memory_payoff:known"],
  };
  const context = liveContext({
    evaluateRunnerRunTargets: (input: {
      input: { legalActions: Array<{ type: string }> };
    }) =>
      input.input.legalActions.some((action) => action.type === "start_run")
        ? [target]
        : [],
  });
  const unknownInnerIce = {
    instanceId: "remote-1-unknown-inner-ice",
    owner: "corp",
    controller: "corp",
    known: false,
  } as VisibleCard;
  const valuableRemote = visibleCard(
    "remote-1-investment-firm",
    "corp",
    "asset",
    {
      definitionId: syntheticCardDefinitionId("onr_v1_294_investment-firm"),
      title: "Investment Firm",
      rezzed: true,
      trashCost: 2,
    },
  );
  const startInput = aiInput("runner", [startRun]);
  startInput.playerView.own.credits = 4;
  startInput.playerView.own.rig = [];
  startInput.playerView.own.gripOrHq = testGrip(3, "start-risk-contract");
  startInput.playerView.opponent.credits = 14;
  startInput.playerView.servers = [
    server("hq"),
    server("rd"),
    server("archives"),
    server("r1", [unknownInnerIce], [valuableRemote]),
  ];

  const startDecision = context.chooseSemanticRuntimeAction(startInput, {});
  expect(startDecision).toMatchObject({
    actionId: startRun.actionId,
    reasonCode: "plan_first.runner.contest_remote",
  });
  const root = residentPlanPortfolioSnapshot(startInput)?.instances.find(
    (instance) => instance.moduleId === "runner.contest_remote",
  );

  const continueRun = legalAction(
    "continue-remote-1-risk-contract",
    "runner",
    "continue_run",
    "Continue Remote 1 run",
    { credits: 0, clicks: 0 },
    { payload: { serverId: "r1" } },
  );
  const jackOut = legalAction(
    "jack-out-remote-1-risk-contract",
    "runner",
    "jack_out",
    "Jack out",
    { credits: 0, clicks: 0 },
  );
  const continuationInput = aiInput("runner", [continueRun, jackOut]);
  continuationInput.playerView.stateVersion = 2;
  continuationInput.playerView.timingPoint = "run.jack_out_window";
  for (const action of continuationInput.legalActions) {
    action.expiresAtStateVersion = 2;
    action.timingPoint = "run.jack_out_window";
  }
  continuationInput.playerView.own.credits = params.currentCredits;
  continuationInput.playerView.own.rig = params.currentRig ?? [];
  continuationInput.playerView.own.gripOrHq = testGrip(
    params.currentGripCount,
    "current-risk-contract",
  );
  continuationInput.playerView.opponent.credits =
    params.currentCorpCredits ?? 14;
  const currentRemote = server("r1", [unknownInnerIce], [valuableRemote]);
  if (params.currentVisibleRezSupport) {
    currentRemote.statuses = [
      {
        id: "remote-1-visible-rez-support",
        kind: "during_run_ice_rez_support",
        scope: "target_server",
        costModel: "half_rez_cost_rounded_down",
        target: "unrezzed_ice_on_this_fort",
        limit: "once_per_run_per_source",
        targetServerId: "r1",
        sourceCardInstanceId: "remote-1-rez-support",
        sourceTitle: "Visible rez support",
        sourceSide: "corp",
      },
    ];
  }
  continuationInput.playerView.servers = [
    server("hq"),
    server("rd"),
    server("archives"),
    currentRemote,
  ];
  continuationInput.playerView.run = {
    runId: startInput.playerView.stateVersion + 1,
    attackedServerId: "r1",
    phase: "movement",
    position: { kind: "ice", serverId: "r1", iceIndex: 0 },
    successful: false,
  };

  const decision = context.chooseSemanticRuntimeAction(continuationInput, {});
  const leaf = residentPlanPortfolioSnapshot(continuationInput)?.instances.find(
    (instance) => instance.moduleId === "runner.convert_run_window",
  );
  return { startDecision, decision, leaf, root };
}

function testGrip(count: number, prefix: string): VisibleCard[] {
  return Array.from({ length: count }, (_, index) =>
    visibleCard(`${prefix}-${index}`, "runner", "event"),
  );
}

function encounterAction(
  actionId: string,
  type: "pump_breaker" | "continue_run",
  credits: number,
  payload: LegalActionPayload,
  encounterSubroutineIds?: LegalAction["encounterSubroutineIds"],
) {
  const action = legalAction(
    actionId,
    "runner",
    type,
    actionId,
    { credits, clicks: 0 },
    {
      source: type === "continue_run" ? "game_rule" : "loony-goon",
      payload,
      ...(encounterSubroutineIds ? { encounterSubroutineIds } : {}),
    },
  );
  action.timingPoint = "run.encounter_ice";
  action.expiresAtStateVersion = 113;
  return action;
}

function liveContext(overrides: Record<string, unknown> = {}) {
  const dependencies = {
    buildActionSemanticCandidates,
    deckCapabilitiesForInput: () => ({}),
    runnerStrategicIntentForInput: () => ({
      primaryWinIntent: "runner.access_agendas",
    }),
    evaluateRunnerHandDevelopment: () => [],
    buildRunnerEconomyPosture: () => ({
      minimumCreditFloor: 0,
      desiredCreditReserve: 0,
      creditReservePolicy: {
        emergencyReserve: 0,
        contestReserve: 0,
        remoteScoreThreat: "none",
      },
      fundingNeed: false,
      evidence: ["test_remote_contest_continuation"],
    }),
    evaluateRunnerRunTargets: () => [],
    runnerEncounterActionExclusion: () => undefined,
    semanticRuntimeChoices: () => [],
    selectedChoicesForDecision: () => undefined,
    practicalMicroRuntimeCandidates: () => [],
    ...overrides,
  } as unknown as SemanticRuntimeDecisionContextDependencies;
  return createSemanticRuntimeDecisionContext({
    ...dependencies,
    buildRunnerEconomyPosture: (params) =>
      completeRunnerEconomyFixturePolicy(
        dependencies.buildRunnerEconomyPosture(params),
        params.input.playerView.own.credits,
      ),
  });
}
