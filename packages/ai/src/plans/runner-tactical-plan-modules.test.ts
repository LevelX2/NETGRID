import { planInstanceIdForProposal } from "./plan-instance";
import { syntheticCardDefinitionId } from "@netgrid/engine/test-fixtures/synthetic-card-definition-id";
import type { RunnerCorePlanDomain } from "./runner-core-plan-contracts";
import {
  type RunnerPlanDomain,
  type RunnerTacticalPlanDomain,
} from "./runner-tactical-plan-contracts";
import type { AiDecisionInput } from "@netgrid/shared";
import { describe, expect, it } from "vitest";
import type { ActionSemanticCandidate } from "../action-semantic-candidate-types";
import { instantiatePlanProposal } from "./plan-instance";
import { bindBestCurrentPlanRoute } from "./plan-route";
import {
  requireValidatedPlanAssessment,
  RUNNER_PLAN_PRIORITY_POLICY,
} from "./plan-assessment";
import type { ResidentPlanPortfolio } from "./resident-plan-portfolio";

import type { PlanSchedulerContext } from "./plan-scheduler";
import { createRunnerTacticalPlanModules } from "./runner-tactical-plan-modules";
import { runnerPressureProgressReceipt } from "../runner/central-pressure/central-pressure-plan-module";

describe("Runner tactical plan modules", () => {
  it("owns a proactive Guide play only through runner.expose_information", () => {
    const guide = {
      ...candidate("play-guide", "play_event", "play.runner_event"),
      sourceKind: "card" as const,
      sourceCardInstanceId: "guide-card",
      sourceDefinitionId: 304,
      abilityKey: "abilities_on_play_expose_outermost_ice_each_fort",
    };
    const module = tacticalModule("runner.expose_information");
    const runnerContext = context([guide], {
      exposeInformation: [
        {
          kind: "proactive",
          informationId: "card:guide-card",
          sourceCardInstanceId: "guide-card",
          sourceDefinitionId: 304,
          targetPositionKeys: ["hq:ice:0"],
          phase: "play_information_event",
          selectedActionId: "play-guide",
          rejectedActionIds: [],
          admissible: true,
          evidenceCodes: ["runner_expose_information_unknown_target_available"],
        },
      ],
    });
    const instance = instantiatePlanProposal(
      module.discover(runnerContext)[0]!,
      10,
    );
    const materialized = module.materialize(
      instance,
      {} as never,
      runnerContext,
    );

    expect(instance.moduleId).toBe("runner.expose_information");
    expect(materialized.step.capability).toMatchObject({
      semanticActionTypes: ["play.runner_event"],
    });
    expect(
      materialized.candidates.map(({ candidate }) => candidate.actionId),
    ).toEqual(["play-guide"]);
  });

  it("owns early EndTurn only through a rules-proven terminal-win plan", () => {
    const endTurn = candidate("r9", "end_turn", "turn_flow.end_turn");
    endTurn.sourceKind = "game_rule";
    const module = tacticalModule("runner.secure_terminal_win");
    const runnerContext = context([endTurn], {
      terminalWins: [
        {
          terminalId: "corp-deckout",
          actionIds: ["r9"],
          terminalCondition: "corp_empty_rd_mandatory_draw",
          semanticActionTypes: ["turn_flow.end_turn"],
          evidenceCode: "corp_visible_empty_rd_forced_mandatory_draw",
        },
      ],
    });
    runnerContext.input.playerView.opponent = {
      deckCount: 0,
      scoreArea: [],
    } as never;
    runnerContext.input.legalActions = [
      {
        actionId: "r9",
        type: "end_turn",
        side: "runner",
        label: "Zug beenden",
        visibility: "private_to_actor",
        source: "game_rule",
        timingPoint: "runner_action.main",
        expiresAtStateVersion: 10,
        costs: [],
        targetRequirements: [],
        choiceRequirements: [],
      },
    ];
    const instance = instantiatePlanProposal(
      module.discover(runnerContext)[0]!,
      10,
    );
    const assessment = module.assess(instance, runnerContext, emptyPortfolio());

    expect(assessment).toMatchObject({
      priorityClaim: {
        requestedClass: "P1",
        reasonCode: "terminal_win",
        witness: { guarantee: "rules_proven" },
      },
      expectedOutcome: {
        outcomeKind: "terminal_win",
        terminal: true,
        guarantee: "rules_proven",
      },
    });
    const materialization = module.materialize(
      instance,
      assessment as never,
      runnerContext,
    );
    expect(
      materialization.candidates.map((entry) => entry.candidate.actionId),
    ).toEqual(["r9"]);
    expect(materialization.earlyEndTurnJustification).toEqual({
      kind: "rules_proven_terminal_win",
      terminalCondition: "corp_empty_rd_mandatory_draw",
    });
  });

  it.each([
    { runActionIds: undefined, expectedActions: ["run-rd"] },
    { runActionIds: [], expectedActions: [] },
    { runActionIds: ["run-rd"], expectedActions: ["run-rd"] },
    { runActionIds: ["unavailable-run"], expectedActions: [] },
    {
      runActionIds: ["run-hq", "stale", "run-rd", "misbound"],
      expectedActions: ["run-rd"],
    },
  ])(
    "binds central pressure to its exact server and run offers ($runActionIds)",
    ({ runActionIds, expectedActions }) => {
      const rd = run("run-rd", "rd");
      const hq = run("run-hq", "hq");
      const module = tacticalModule("runner.pressure_central");
      const runnerContext = context(
        [
          rd,
          hq,
          { ...run("stale", "rd"), stateVersion: 9 },
          run("misbound", "rd"),
        ],
        {
          centralPressure: [
            {
              pressureId: "rd-pressure",
              serverId: "rd",
              purpose: "multiaccess",
              strategyLineIds: ["rd_lock"],
              priorityClass: "P4",
              reachable: true,
              ...(runActionIds !== undefined ? { runActionIds } : {}),
              marginalValue: 8,
              evidenceCode: "deck_strategy_rd",
            },
          ],
        },
      );
      Object.assign(runnerContext.input.legalActions[3]!, {
        payload: { serverId: "hq" },
      });
      const instance = instantiatePlanProposal(
        module.discover(runnerContext)[0]!,
        10,
      );
      const materialized = module.materialize(
        instance,
        {} as never,
        runnerContext,
      );

      if (!runActionIds?.length) {
        expect(materialized.step.target).toEqual({ kind: "server", id: "rd" });
      }
      expect(
        materialized.candidates.map((entry) => entry.candidate.actionId),
      ).toEqual(expectedActions);
    },
  );

  it.each(["P2", "P3", "P4"] as const)(
    "binds contingent targeted-bypass preparation with a strategic claim from %s",
    (priorityClass) => {
      const social = {
        ...candidate("play-social", "play_event", "play.runner_event"),
        sourceKind: "card" as const,
        sourceDefinitionId: 323,
        sourceCardInstanceId: "social-card",
        functionalEffects: [
          {
            kind: "future_run_effect" as const,
            timing: "action" as const,
            scope: "server" as const,
            target: "make_run",
          },
          {
            kind: "future_encounter_effect" as const,
            timing: "during_run" as const,
            scope: "ice" as const,
            target: "bypass_chosen_ice",
          },
        ],
      };
      const module = tacticalModule("runner.pressure_central");
      const runnerContext = context([social], {
        centralPressure: [
          {
            pressureId: "central:hq",
            serverId: "hq",
            purpose: "access",
            strategyLineIds: ["runner.access_agendas"],
            priorityClass,
            reachable: true,
            marginalValue: 120,
            evidenceCode: "runner_targeted_bypass_preflight:hq:0",
            sourceDefinitionIds: [323],
            preparationActionIds: ["play-social"],
            routePreparation: "targeted_bypass",
            targetedBypassCommitment: {
              kind: "targeted_bypass_run",
              sourceActionId: "play-social",
              sourceCardInstanceId: "social-card",
              sourceDefinitionId: 323,
              plannedAtStateVersion: 10,
              ownerModuleId: "runner.pressure_central",
              ownerDedupeKey: "central:hq",
              serverId: "hq",
              icePosition: 0,
              visibleIceInstanceId: "hq-wall",
              intendedHiddenAmount: 2,
              guessOutcome: "opponent_choice_unobserved",
              evidenceCodes: ["runner_targeted_bypass_preflight:complete"],
            },
          },
        ],
      });
      const instance = instantiatePlanProposal(
        module.discover(runnerContext)[0]!,
        10,
      );

      expect(
        module.materialize(instance, {} as never, runnerContext).step
          .capability,
      ).toMatchObject({
        requiredFunctionalEffects: [
          { kind: "future_run_effect", target: "make_run" },
          { kind: "future_encounter_effect", target: "bypass_chosen_ice" },
        ],
      });
      expect(
        module.materialize(instance, {} as never, runnerContext).step
          .capability,
      ).not.toHaveProperty("requiredSourceDefinitionIds");
      expect(
        bindBestCurrentPlanRoute({
          side: "runner",
          stateVersion: 10,
          timingPoint: "runner.action",
          planInstanceId: instance.instanceId,
          ...module.materialize(instance, {} as never, runnerContext),
        }).head.actionId,
      ).toBe("play-social");

      expect(
        module.assess(instance, runnerContext, emptyPortfolio()),
      ).toMatchObject({
        priorityClaim: {
          requestedClass: "P4",
          reasonCode: "strategic_campaign",
        },
        feasibility: {
          opponentCanReact: true,
          confidence: "belief_supported",
        },
        expectedOutcome: {
          guarantee: "belief_supported",
        },
      });
    },
  );

  it("binds central pressure to the exact evaluated run producer", () => {
    const basic = run("run-rd-basic", "rd");
    const protocol = run("run-rd-protocol", "rd");
    delete protocol.runProjectionSummary;
    protocol.semanticActionType = "ability.activate";
    protocol.sourceKind = "card";
    protocol.sourceDefinitionId = 262;
    const module = tacticalModule("runner.pressure_central");
    const runnerContext = context([basic, protocol], {
      centralPressure: [
        {
          pressureId: "rd-pressure",
          serverId: "rd",
          purpose: "information",
          strategyLineIds: ["rd_lock"],
          priorityClass: "P4",
          reachable: true,
          marginalValue: 20,
          evidenceCode: "protocol_private_look",
          runActionIds: ["run-rd-protocol"],
        },
      ],
    });
    const instance = instantiatePlanProposal(
      module.discover(runnerContext)[0]!,
      10,
    );

    expect(
      module
        .materialize(instance, {} as never, runnerContext)
        .candidates.map((entry) => entry.candidate.actionId),
    ).toEqual(["run-rd-protocol"]);
    expect(
      bindBestCurrentPlanRoute({
        side: "runner",
        stateVersion: 10,
        timingPoint: "runner.action",
        planInstanceId: instance.instanceId,
        ...module.materialize(instance, {} as never, runnerContext),
      }).head.actionId,
    ).toBe("run-rd-protocol");
  });

  it("does not impose one run producer's source on an exact mixed pressure route", () => {
    const basic = run("run-rd-basic", "rd");
    const protocol = run("run-rd-protocol", "rd");
    protocol.semanticActionType = "play.runner_event";
    protocol.sourceKind = "card";
    protocol.sourceDefinitionId = 262;
    const module = tacticalModule("runner.pressure_central");
    const runnerContext = context([basic, protocol], {
      centralPressure: [
        {
          pressureId: "rd-pressure",
          serverId: "rd",
          purpose: "information",
          strategyLineIds: ["rd_lock"],
          priorityClass: "P4",
          reachable: true,
          marginalValue: 20,
          evidenceCode: "mixed_exact_rd_routes",
          sourceDefinitionIds: [262],
          runActionIds: ["run-rd-basic"],
        },
      ],
    });
    const instance = instantiatePlanProposal(
      module.discover(runnerContext)[0]!,
      10,
    );
    const materialized = module.materialize(
      instance,
      {} as never,
      runnerContext,
    );

    expect(materialized.step.capability).not.toHaveProperty(
      "requiredSourceDefinitionIds",
    );
    expect(
      bindBestCurrentPlanRoute({
        side: "runner",
        stateVersion: 10,
        timingPoint: "runner.action",
        planInstanceId: instance.instanceId,
        ...materialized,
      }).head.actionId,
    ).toBe("run-rd-basic");
  });

  it("does not spend a card run on an empty central when its visible payoff requires ICE", () => {
    const basic = run("run-archives-basic", "archives");
    const technician = {
      ...run("run-archives-technician", "archives"),
      actionType: "play_event",
      semanticActionType: "play.runner_event",
      sourceKind: "card" as const,
      sourceDefinitionId: 164,
      costProfile: {
        clickCost: 1,
        creditCost: 2,
        costKnownStatus: "known" as const,
        additionalCosts: [],
      },
      effectTargets: ["make_run", "derez", "ends_run_after_effect"],
      conditions: [
        {
          kind: "requires_encounter",
          status: "not_evaluated" as const,
        },
        {
          kind: "requires_rezzed_ice",
          status: "not_evaluated" as const,
        },
      ],
    };
    const module = tacticalModule("runner.pressure_central");
    const runnerContext = context([technician, basic], {
      centralPressure: [
        {
          pressureId: "archives-pressure",
          serverId: "archives",
          purpose: "access",
          strategyLineIds: ["runner.access_agendas"],
          priorityClass: "P4",
          reachable: true,
          marginalValue: 160,
          evidenceCode: "empty_archives_access",
          sourceDefinitionIds: [technician.sourceDefinitionId],
          runActionIds: [technician.actionId, basic.actionId],
          runActionValues: {
            [technician.actionId]: 0,
            [basic.actionId]: 0,
          },
        },
      ],
    });
    runnerContext.input.playerView.servers = [
      { id: "archives", label: "Archives", ice: [], root: [] },
    ];
    const instance = instantiatePlanProposal(
      module.discover(runnerContext)[0]!,
      10,
    );
    const materialized = module.materialize(
      instance,
      {} as never,
      runnerContext,
    );

    expect(
      materialized.candidates.map((entry) => entry.candidate.actionId),
    ).toEqual([basic.actionId]);
    expect(
      bindBestCurrentPlanRoute({
        side: "runner",
        stateVersion: 10,
        timingPoint: "runner.action",
        planInstanceId: instance.instanceId,
        ...materialized,
      }).head.actionId,
    ).toBe(basic.actionId);

    runnerContext.input.playerView.servers[0]!.ice = [
      {
        instanceId: "archives-ice",
        title: "Archives ICE",
        known: true,
        rezzed: true,
      },
    ];
    const payoffMaterialized = module.materialize(
      instance,
      {} as never,
      runnerContext,
    );
    expect(
      bindBestCurrentPlanRoute({
        side: "runner",
        stateVersion: 10,
        timingPoint: "runner.action",
        planInstanceId: instance.instanceId,
        ...payoffMaterialized,
      }).head.actionId,
    ).toBe(technician.actionId);
  });

  it("does not replace access with Demolition Run when no rezzed ICE can be trashed", () => {
    const basic = run("run-hq-basic", "hq");
    const demolition = {
      ...run("run-hq-demolition", "hq"),
      actionType: "play_event",
      semanticActionType: "play.runner_event",
      sourceKind: "card" as const,
      sourceDefinitionId: 163,
      costProfile: {
        clickCost: 1,
        creditCost: 4,
        costKnownStatus: "known" as const,
        additionalCosts: [],
      },
      effectTargets: [
        "make_chosen_server_run",
        "trash_rezzed_ice_on_fort_and_tag_runner",
        "trash_rezzed_ice_on_fort",
        "run.successful_run_self_tag",
      ],
    };
    const module = tacticalModule("runner.pressure_central");
    const runnerContext = context([demolition, basic], {
      centralPressure: [
        {
          pressureId: "hq-pressure",
          serverId: "hq",
          purpose: "access",
          strategyLineIds: ["runner.access_agendas"],
          priorityClass: "P4",
          reachable: true,
          marginalValue: 200,
          evidenceCode: "open_hq_access",
          sourceDefinitionIds: [demolition.sourceDefinitionId],
          runActionIds: [demolition.actionId, basic.actionId],
          runActionValues: {
            [demolition.actionId]: 10,
            [basic.actionId]: 0,
          },
        },
      ],
    });
    runnerContext.input.playerView.servers = [
      { id: "hq", label: "HQ", ice: [], root: [] },
    ];
    const instance = instantiatePlanProposal(
      module.discover(runnerContext)[0]!,
      10,
    );

    expect(
      module
        .materialize(instance, {} as never, runnerContext)
        .candidates.map((entry) => entry.candidate.actionId),
    ).toEqual([basic.actionId]);

    runnerContext.input.playerView.servers[0]!.ice = [
      {
        instanceId: "hq-ice",
        title: "HQ ICE",
        known: true,
        rezzed: true,
      },
    ];
    expect(
      bindBestCurrentPlanRoute({
        side: "runner",
        stateVersion: 10,
        timingPoint: "runner.action",
        planInstanceId: instance.instanceId,
        ...module.materialize(instance, {} as never, runnerContext),
      }).head.actionId,
    ).toBe(demolition.actionId);
  });

  it("keeps a card run when its differential ICE payoff is visibly applicable", () => {
    const basic = run("run-rd-basic", "rd");
    const bypass = {
      ...run("run-rd-bypass", "rd"),
      actionType: "play_event",
      semanticActionType: "play.runner_event",
      sourceKind: "card" as const,
      sourceDefinitionId: 306,
      costProfile: {
        clickCost: 1,
        creditCost: 2,
        costKnownStatus: "known" as const,
        additionalCosts: [],
      },
      effectTargets: ["make_run", "bypass_first_ice"],
    };
    const module = tacticalModule("runner.pressure_central");
    const runnerContext = context([bypass, basic], {
      centralPressure: [
        {
          pressureId: "rd-pressure",
          serverId: "rd",
          purpose: "access",
          strategyLineIds: ["runner.access_agendas"],
          priorityClass: "P4",
          reachable: true,
          marginalValue: 215,
          evidenceCode: "rd_bypass_access",
          sourceDefinitionIds: [bypass.sourceDefinitionId],
          runActionIds: [bypass.actionId, basic.actionId],
          runActionValues: {
            [bypass.actionId]: 0,
            [basic.actionId]: 0,
          },
        },
      ],
    });
    runnerContext.input.playerView.servers = [
      {
        id: "rd",
        label: "R&D",
        ice: [
          {
            instanceId: "rd-ice",
            title: "R&D ICE",
            known: true,
            rezzed: true,
          },
        ],
        root: [],
      },
    ];
    const instance = instantiatePlanProposal(
      module.discover(runnerContext)[0]!,
      10,
    );
    const materialized = module.materialize(
      instance,
      {} as never,
      runnerContext,
    );

    expect(
      bindBestCurrentPlanRoute({
        side: "runner",
        stateVersion: 10,
        timingPoint: "runner.action",
        planInstanceId: instance.instanceId,
        ...materialized,
      }).head.actionId,
    ).toBe(bypass.actionId);
  });

  it("spends a trace-link run event only when that server shows a trace", () => {
    const basic = run("run-hq-basic", "hq");
    const traceRun = {
      ...run("run-hq-trace-link", "hq"),
      actionType: "play_event",
      semanticActionType: "play.runner_event",
      sourceKind: "card" as const,
      sourceDefinitionId: syntheticCardDefinitionId("trace-link-run-event"),
      costProfile: {
        clickCost: 1,
        creditCost: 2,
        costKnownStatus: "known" as const,
        additionalCosts: [],
      },
      effectTargets: ["make_run", "run.trace_link_bonus"],
    };
    const module = tacticalModule("runner.pressure_central");
    const runnerContext = context([traceRun, basic], {
      centralPressure: [
        {
          pressureId: "hq-pressure",
          serverId: "hq",
          purpose: "access",
          strategyLineIds: ["runner.access_agendas"],
          priorityClass: "P4",
          reachable: true,
          marginalValue: 200,
          evidenceCode: "hq_access",
          runActionIds: [traceRun.actionId, basic.actionId],
          runActionValues: {
            [traceRun.actionId]: 0,
            [basic.actionId]: 0,
          },
        },
      ],
    });
    runnerContext.input.playerView.servers = [
      {
        id: "hq",
        label: "HQ",
        ice: [
          {
            instanceId: "unknown-hq-ice",
            known: false,
            rezzed: false,
          },
        ],
        root: [],
      },
    ];
    const instance = instantiatePlanProposal(
      module.discover(runnerContext)[0]!,
      10,
    );

    expect(
      module
        .materialize(instance, {} as never, runnerContext)
        .candidates.map(({ candidate }) => candidate.actionId),
    ).toEqual([basic.actionId]);

    runnerContext.input.playerView.servers[0]!.ice = [
      {
        instanceId: "known-trace-ice",
        known: true,
        rezzed: true,
        effectiveRunQuote: {
          iceInstanceId: "known-trace-ice",
          iceDefinitionId: syntheticCardDefinitionId("trace-ice"),
          effectiveStrength: 2,
          subroutines: [
            {
              id: "trace-subroutine",
              type: "initiate_trace",
              sourceDefinitionId: syntheticCardDefinitionId("trace-ice"),
              sourceTitle: "Trace ICE",
              traceLimit: 3,
              traceSuccessEffect: { type: "add_tag", amount: 1 },
            },
          ],
        },
      },
    ];
    expect(
      module
        .materialize(instance, {} as never, runnerContext)
        .candidates.map(({ candidate }) => candidate.actionId)
        .sort(),
    ).toEqual([traceRun.actionId, basic.actionId].sort());
  });

  it("keeps source binding on the concrete central payoff-development phase", () => {
    const develop = cardAction("install-rd-protocol", 262);
    const module = tacticalModule("runner.pressure_central");
    const runnerContext = context([develop], {
      centralPressure: [
        {
          pressureId: "rd-pressure",
          serverId: "rd",
          purpose: "multiaccess",
          strategyLineIds: ["rd_lock"],
          priorityClass: "P4",
          reachable: true,
          marginalValue: 20,
          evidenceCode: "develop_rd_payoff",
          sourceDefinitionIds: [262],
          preparationActionIds: ["install-rd-protocol"],
          routePreparation: "develop_payoff",
        },
      ],
    });
    const instance = instantiatePlanProposal(
      module.discover(runnerContext)[0]!,
      10,
    );
    const materialized = module.materialize(
      instance,
      {} as never,
      runnerContext,
    );

    expect(materialized.step.capability.requiredSourceDefinitionIds).toEqual([
      262,
    ]);
    expect(
      bindBestCurrentPlanRoute({
        side: "runner",
        stateVersion: 10,
        timingPoint: "runner.action",
        planInstanceId: instance.instanceId,
        ...materialized,
      }).head.actionId,
    ).toBe("install-rd-protocol");
  });

  it("allows an information probe only as an admitted pressure plan", () => {
    const probe = run("probe-hq", "hq");
    const module = tacticalModule("runner.pressure_central");
    expect(
      module.discover(
        context([probe], {
          centralPressure: [
            {
              pressureId: "probe",
              serverId: "hq",
              purpose: "information",
              strategyLineIds: [],
              priorityClass: "P5",
              reachable: true,
              marginalValue: 0,
              evidenceCode: "no_information_value",
            },
          ],
        }),
      )[0],
    ).toMatchObject({ initialViability: "blocked" });
    expect(
      module.discover(
        context([probe], {
          centralPressure: [
            {
              pressureId: "probe",
              serverId: "hq",
              purpose: "information",
              strategyLineIds: [],
              priorityClass: "P5",
              reachable: true,
              marginalValue: 3,
              evidenceCode: "hq_unknown_and_probe_useful",
            },
          ],
        }),
      )[0],
    ).toMatchObject({ initialViability: "ready" });
  });

  it("raises a known agenda remote as a witnessed P2 contest", () => {
    const module = tacticalModule("runner.contest_remote");
    const runnerContext = context(
      [
        run("remote", "r1"),
        run("other", "r2"),
        run("second", "r1"),
        { ...run("expired", "r1"), stateVersion: 9 },
      ],
      {
        remoteContests: [
          {
            contestId: "remote-1",
            serverId: "r1",
            purpose: "contest",
            knownAgendaThreat: true,
            reachable: true,
            marginalValue: 20,
            evidenceCode: "known_agenda_remote",
            runActionAssessments: {
              remote: {
                verdict: "executable",
                stepValue: 20,
                evidenceCodes: ["known_agenda_remote"],
              },
              other: {
                verdict: "executable",
                stepValue: 30,
                evidenceCodes: [],
              },
              second: {
                verdict: "executable",
                stepValue: 18,
                evidenceCodes: [],
              },
              expired: {
                verdict: "executable",
                stepValue: 40,
                evidenceCodes: [],
              },
            },
          },
        ],
      },
    );
    const proposal = module.discover(runnerContext)[0]!;
    const instance = instantiatePlanProposal(proposal, 10);
    const assessment = module.assess(instance, runnerContext, emptyPortfolio());

    expect(
      module
        .materialize(
          instance,
          requireValidatedPlanAssessment(
            assessment,
            RUNNER_PLAN_PRIORITY_POLICY,
            10,
          ),
          runnerContext,
        )
        .candidates.map((c) => [c.candidate.actionId, c.stepValue]),
    ).toEqual([
      ["remote", 20],
      ["second", 18],
    ]);
    expect(assessment.priorityClaim).toMatchObject({
      requestedClass: "P2",
      reasonCode: "score_threat",
      witness: { evidenceCode: "known_agenda_remote" },
    });
  });

  it("keeps a belief-dependent targeted bypass below P2 even against a known agenda", () => {
    const bypass = run("targeted-bypass", "r1");
    const module = tacticalModule("runner.contest_remote");
    const runnerContext = context([bypass], {
      remoteContests: [
        {
          contestId: "remote-1",
          serverId: "r1",
          purpose: "contest",
          knownAgendaThreat: true,
          reachable: true,
          marginalValue: 20,
          evidenceCode: "targeted_bypass_preflight",
          routePreparation: "targeted_bypass",
          preparationActionIds: [bypass.actionId],
          runActionAssessments: {},
        },
      ],
    });
    const proposal = module.discover(runnerContext)[0]!;
    const instance = instantiatePlanProposal(proposal, 10);

    expect(
      module.assess(instance, runnerContext, emptyPortfolio()),
    ).toMatchObject({
      priorityClaim: { requestedClass: "P4" },
      intentFit: "tactical_override",
    });
  });

  it("does not retain a superseded support gap when a remote contest route becomes executable", () => {
    const remoteRun = run("remote-run", "r1");
    const module = tacticalModule("runner.contest_remote");
    const runnerContext = context([remoteRun], {
      remoteContests: [
        {
          contestId: "remote:r1",
          serverId: "r1",
          purpose: "contest",
          knownAgendaThreat: true,
          terminalPatternThreat: true,
          reachable: true,
          marginalValue: 1400,
          evidenceCode: "runner_matchpoint_remote_pattern_focus:r1",
          supportNeedId: "coverage:breaker_wall",
          runActionAssessments: {
            [remoteRun.actionId]: {
              verdict: "executable",
              stepValue: 1400,
              evidenceCodes: ["current_remote_route"],
            },
          },
        },
      ],
    });
    const instance = instantiatePlanProposal(
      module.discover(runnerContext)[0]!,
      10,
    );
    (runnerContext.domain as RunnerPlanDomain).coverageGaps.push({
      gapId: "coverage:breaker_wall",
      requiredRole: "breaker_wall",
      requesterModuleId: "runner.contest_remote",
      requesterPlanInstanceId: instance.instanceId,
      requesterNeedId: "coverage:breaker_wall",
      priorityClass: "P2",
      evidenceCode: "missing_wall_coverage",
      deckHasAnswer: false,
      answerInHand: false,
      fundingActionIds: [],
      directSearchActionIds: [],
      searchEngineSetupActionIds: [],
      drawForAnswerActionIds: [],
    });

    const planAssessment = module.assess(
      instance,
      runnerContext,
      emptyPortfolio(),
    );

    expect(planAssessment).toMatchObject({
      readiness: "executable_now",
      feasibility: { currentRouteHeadPossible: true },
      resourceGaps: [],
    });
    expect(() =>
      requireValidatedPlanAssessment(
        planAssessment,
        RUNNER_PLAN_PRIORITY_POLICY,
        10,
      ),
    ).not.toThrow();
    const materialized = module.materialize(
      instance,
      planAssessment as never,
      runnerContext,
    );
    expect(materialized.step).toMatchObject({
      stepId: `${instance.instanceId}:contest`,
      capability: { capabilityId: "contest_remote" },
      target: { kind: "server", id: "r1" },
    });
    const route = bindBestCurrentPlanRoute({
      side: "runner",
      stateVersion: 10,
      timingPoint: "runner.action",
      planInstanceId: instance.instanceId,
      ...materialized,
    });
    expect(route).toMatchObject({
      planInstanceId: instance.instanceId,
      head: {
        planInstanceId: instance.instanceId,
        stepId: `${instance.instanceId}:contest`,
        actionId: remoteRun.actionId,
      },
    });
  });

  it("does not create generic development without admission", () => {
    const module = tacticalModule("runner.develop_board_and_hand");
    const install = cardAction(
      "install-special",
      syntheticCardDefinitionId("special"),
    );
    expect(
      module.discover(
        context([install], {
          developments: [
            {
              developmentId: "special",
              definitionId: syntheticCardDefinitionId("special"),
              phase: "execute",
              assignedDomainPlanIds: [],
              duplicateAlreadyInstalled: false,
              affordableOrSupportable: true,
              semanticActionTypes: ["install.card"],
              actionIds: ["install-special"],
              priorityClass: "P5",
              value: 10,
              evidenceCode: "card_in_hand",
            },
          ],
        }),
      ),
    ).toEqual([]);
  });

  it("keeps a concrete card plan resident when its current funding route is blocked", () => {
    const module = tacticalModule("runner.develop_board_and_hand");
    const [proposal] = module.discover(
      context([], {
        developments: [
          {
            developmentId: "card:breaker",
            definitionId: syntheticCardDefinitionId("breaker"),
            phase: "fund",
            purposeCode: "breaker_or_rig_piece:setup",
            assignedDomainPlanIds: [],
            duplicateAlreadyInstalled: false,
            affordableOrSupportable: false,
            semanticActionTypes: ["economy.gain_credit"],
            actionIds: [],
            fundingGap: 2,
            priorityClass: "P5",
            value: 40,
            evidenceCode: "missing_credits",
          },
        ],
      }),
    );

    expect(proposal).toMatchObject({
      initialViability: "blocked",
      target: {
        kind: "card",
        id: String(syntheticCardDefinitionId("breaker")),
      },
      blockers: [
        {
          code: "development_funding_route_unavailable_this_turn",
        },
      ],
      evidenceRefs: [
        {
          code: "missing_credits:card_specific_waiting_route:breaker_or_rig_piece:setup",
        },
      ],
    });
  });

  it("lets the concrete card plan choose its funding route without transferring ownership to the bank plan", () => {
    const basic = candidate("basic-credit");
    basic.economyProjection = {
      schemaVersion: "action-economy-projection-v1",
      kind: "immediate_liquid",
      timing: "immediate",
      creditRestriction: "general",
      clickCost: 1,
      creditCost: 0,
      grossLiquidCreditGain: 1,
      netLiquidCreditGain: 1,
      cardsDrawn: 0,
      cardsConsumed: 0,
      netHandDelta: 0,
      repeatable: true,
      reliability: "guaranteed",
      source: "basic_action_contract",
      confidence: "high",
      evidence: [],
    };
    const bank = candidate(
      "bank-cashout",
      "activated_card_ability",
      "economy.gain_credit",
    );
    bank.sourceKind = "card";
    bank.sourceDefinitionId = syntheticCardDefinitionId("broker");
    bank.economyProjection = {
      ...basic.economyProjection,
      grossLiquidCreditGain: 3,
      netLiquidCreditGain: 3,
      source: "legal_action_payload",
    };
    const module = tacticalModule("runner.develop_board_and_hand");
    const runnerContext = context([basic, bank], {
      developments: [
        {
          developmentId: "card:breaker",
          definitionId: syntheticCardDefinitionId("breaker"),
          phase: "fund",
          purposeCode: "breaker_or_rig_piece:useful_now",
          assignedDomainPlanIds: [],
          duplicateAlreadyInstalled: false,
          affordableOrSupportable: true,
          semanticActionTypes: ["economy.gain_credit"],
          actionIds: ["basic-credit", "bank-cashout"],
          fundingGap: 2,
          priorityClass: "P5",
          value: 40,
          evidenceCode: "missing_credits",
        },
      ],
    });
    const instance = instantiatePlanProposal(
      module.discover(runnerContext)[0]!,
      10,
    );
    const materialized = module.materialize(
      instance,
      {} as never,
      runnerContext,
    );

    expect(instance.moduleId).toBe("runner.develop_board_and_hand");
    expect(materialized.step).toMatchObject({
      capability: {
        capabilityId: `fund_${syntheticCardDefinitionId("breaker")}`,
      },
    });
    expect(materialized.step.target).toBeUndefined();
    expect(
      materialized.candidates.map(({ candidate }) => candidate.actionId).sort(),
    ).toEqual([bank.actionId, basic.actionId].sort());
    const bankValue = materialized.candidates.find(
      ({ candidate }) => candidate.actionId === bank.actionId,
    )!.stepValue;
    const basicValue = materialized.candidates.find(
      ({ candidate }) => candidate.actionId === basic.actionId,
    )!.stepValue;
    expect(bankValue).toBeGreaterThan(basicValue);
    expect(
      bindBestCurrentPlanRoute({
        side: "runner",
        stateVersion: 10,
        timingPoint: "runner.action",
        planInstanceId: instance.instanceId,
        ...materialized,
      }).head.actionId,
    ).toBe(bank.actionId);
  });

  it("owns matchpoint remote exposure as a remote-contest preparation step", () => {
    const expose = candidate(
      "expose-remote",
      "activated_card_ability",
      "card_ability.trigger",
    );
    expose.sourceKind = "card";
    expose.sourceDefinitionId = syntheticCardDefinitionId("seeya");
    const module = tacticalModule("runner.contest_remote");
    const runnerContext = context([expose], {
      remoteContests: [
        {
          contestId: "remote:r1",
          serverId: "r1",
          purpose: "information",
          knownAgendaThreat: false,
          reachable: true,
          marginalValue: 800,
          evidenceCode: "runner_remote_information_preparation",
          runActionAssessments: {},
          preparationActionIds: ["expose-remote"],
          routePreparation: "expose_remote",
        },
      ],
    });
    const instance = instantiatePlanProposal(
      module.discover(runnerContext)[0]!,
      10,
    );
    const assessment = module.assess(instance, runnerContext, emptyPortfolio());
    const materialized = module.materialize(
      instance,
      assessment as never,
      runnerContext,
    );

    expect(assessment).toMatchObject({
      priorityClaim: { requestedClass: "P4" },
    });
    expect(materialized.step.target).toBeUndefined();
    expect(
      materialized.candidates.map((entry) => entry.candidate.actionId),
    ).toEqual(["expose-remote"]);
  });

  it("keeps run-window parent origin and only compatible window actions", () => {
    const module = tacticalModule("runner.convert_run_window");
    const access = candidate(
      "access",
      "resolve_access_card",
      "access.resolve_card",
    );
    const credit = candidate("credit");
    const origin = runWindowIdentity(
      "access-7",
      planInstanceIdForProposal({
        moduleId: "runner.pressure_central",
        dedupeKey: "rd",
      }),
    );
    const runnerContext = context([access, credit], {
      runWindows: [
        {
          ...origin,
          serverId: "rd",
          semanticActionTypes: ["access.resolve_card"],
          purposeCode: "resolve_rd_access",
          evidenceCode: "successful_rd_run",
          actionAssessments: {
            access: {
              admissible: true,
              evidenceCodes: ["test_access_plan_admissible"],
            },
          },
        },
      ],
    });
    const proposal = module.discover(runnerContext)[0]!;
    const instance = instantiatePlanProposal(proposal, 10);
    const materialized = module.materialize(
      instance,
      {} as never,
      runnerContext,
    );

    expectWindowBinding(instance, origin);
    expect(materialized.step.target).toEqual({ kind: "server", id: "rd" });
    expect(
      materialized.candidates.map((entry) => entry.candidate.actionId),
    ).toEqual(["access"]);
  });

  it("keeps restricted run targets and their access commitments in separate owner routes", () => {
    const module = tacticalModule("runner.convert_run_window");
    const runnerContext = context(
      [run("bonus-hq", "hq"), run("bonus-rd", "rd")],
      {
        runWindows: ["hq", "rd"].map((serverId) => ({
          windowId: `bonus:${serverId}`,
          serverId,
          rootPlanInstanceId: "rules.restricted_action_sequence",
          leafPlanInstanceId: planInstanceIdForProposal({
            moduleId: "runner.convert_run_window",
            dedupeKey: `bonus:${serverId}`,
          }),
          semanticActionTypes: ["run.start"],
          purposeCode: "continue_engine_restricted_run_sequence",
          evidenceCode: "runner_engine_restricted_run_sequence_continuation",
          accessCommitment: {
            payoff: "unknown",
            intendedAction: "access",
            knownTargetDefinitionIds: [],
            trashBudget: 0,
            evidenceCode: "bound_target_access",
          },
          actionAssessments: {
            [`bonus-${serverId}`]: {
              admissible: true,
              binding: "engine_restricted_run_sequence",
              value: serverId === "hq" ? 80 : 140,
              evidenceCodes: [
                "runner_engine_restricted_run_sequence_continuation",
              ],
            },
          },
        })),
      },
    );
    const proposals = module.discover(runnerContext);
    expect(proposals.map((proposal) => proposal.target?.id).sort()).toEqual([
      "hq",
      "rd",
    ]);
    for (const proposal of proposals) {
      const instance = instantiatePlanProposal(proposal, 10);
      expect(
        module.assess(instance, runnerContext, emptyPortfolio()),
      ).toMatchObject({
        expectedOutcome: {
          expectedValue: proposal.target!.id === "hq" ? 80 : 140,
        },
      });
      const materialized = module.materialize(
        instance,
        {} as never,
        runnerContext,
      );
      expect(proposal.target?.kind).toBe("server");
      expect(materialized.step.target).toEqual(proposal.target);
      expect(
        materialized.candidates.map((entry) => entry.candidate.actionId),
      ).toEqual([`bonus-${proposal.target!.id}`]);
      expect(instance.moduleState).toMatchObject({
        signal: {
          serverId: proposal.target!.id,
          accessCommitment: { intendedAction: "access" },
        },
      });
    }
  });

  it("does not admit a run-window candidate without an explicit positive assessment", () => {
    const module = tacticalModule("runner.convert_run_window");
    const access = candidate(
      "access",
      "resolve_access_card",
      "access.resolve_card",
    );
    const origin = runWindowIdentity(
      "unassessed-access",
      "rules.access_window",
    );
    const runnerContext = context([access], {
      runWindows: [
        {
          ...origin,
          semanticActionTypes: ["access.resolve_card"],
          purposeCode: "resolve_access",
          evidenceCode: "legal_access_window_without_run_snapshot",
        },
      ],
    });
    const instance = instantiatePlanProposal(
      module.discover(runnerContext)[0]!,
      10,
    );
    expectWindowBinding(instance, origin);
    expect(
      module.materialize(instance, {} as never, runnerContext).candidates,
    ).toEqual([]);
  });

  it("lets a witnessed run-safety requirement outrank continuation inside the same run plan", () => {
    const module = tacticalModule("runner.convert_run_window");
    const runContext = run("run-context", "hq").runProjectionSummary!;
    const jackOut = {
      ...candidate("jack", "jack_out", "run.jack_out"),
      runProjectionSummary: runContext,
    };
    const continueRun = {
      ...candidate("continue", "continue_run", "run.continue"),
      runProjectionSummary: runContext,
    };
    const origin = runWindowIdentity("dangerous-next-encounter", hqPressureId);
    const runnerContext = context([continueRun, jackOut], {
      runWindows: [
        {
          ...origin,
          serverId: "hq",
          semanticActionTypes: ["run.continue", "run.jack_out"],
          purposeCode: "convert_active_run_window",
          evidenceCode: "runner_future_encounter_damage_requires_jack_out",
          safetyIntent: "jack_out",
          safetyEvidenceCode:
            "runner_future_encounter_damage_requires_jack_out",
          actionAssessments: {
            continue: {
              admissible: true,
              evidenceCodes: ["test_continue_plan_admissible"],
            },
            jack: {
              admissible: true,
              evidenceCodes: ["test_jack_out_plan_admissible"],
            },
          },
        },
      ],
    });
    const instance = instantiatePlanProposal(
      module.discover(runnerContext)[0]!,
      10,
    );
    const materialized = module.materialize(
      instance,
      {} as never,
      runnerContext,
    );
    expectWindowBinding(instance, origin);
    expect(materialized.step.target).toEqual({ kind: "server", id: "hq" });
    expect(
      bindBestCurrentPlanRoute({
        side: "runner",
        stateVersion: 10,
        timingPoint: "run.jack_out_window",
        planInstanceId: instance.instanceId,
        ...materialized,
      }).head.actionId,
    ).toBe("jack");
  });

  it("executes legal breaker mitigation before continuing through a visible threat", () => {
    const module = tacticalModule("runner.convert_run_window");
    const runContext = run("run-context", "hq").runProjectionSummary!;
    const pump = {
      ...candidate("pump", "pump_breaker", "breaker.boost_strength"),
      runProjectionSummary: runContext,
    };
    const continueRun = {
      ...candidate("continue", "continue_run", "run.continue"),
      runProjectionSummary: runContext,
    };
    const origin = runWindowIdentity("fatal-attractor-encounter", hqPressureId);
    const runnerContext = context([continueRun, pump], {
      runWindows: [
        {
          ...origin,
          serverId: "hq",
          semanticActionTypes: ["breaker.boost_strength", "run.continue"],
          purposeCode: "convert_active_run_window",
          evidenceCode:
            "runner_visible_encounter_requires_mitigation:onr_v1_242_fatal-attractor",
          encounterIntent: "mitigate_threat",
          encounterEvidenceCode:
            "runner_visible_encounter_requires_mitigation:onr_v1_242_fatal-attractor",
          actionAssessments: {
            continue: {
              admissible: true,
              evidenceCodes: ["test_continue_plan_admissible"],
            },
            pump: {
              admissible: true,
              evidenceCodes: ["test_pump_plan_admissible"],
            },
          },
        },
      ],
    });
    const instance = instantiatePlanProposal(
      module.discover(runnerContext)[0]!,
      10,
    );
    const materialized = module.materialize(
      instance,
      {} as never,
      runnerContext,
    );
    expectWindowBinding(instance, origin);
    expect(materialized.step.target).toEqual({ kind: "server", id: "hq" });
    expect(
      bindBestCurrentPlanRoute({
        side: "runner",
        stateVersion: 10,
        timingPoint: "run.encounter_ice",
        planInstanceId: instance.instanceId,
        ...materialized,
      }).head.actionId,
    ).toBe("pump");
  });

  it("converts a parent trash commitment instead of re-evaluating decline as a peer action", () => {
    const module = tacticalModule("runner.convert_run_window");
    const trash = {
      ...candidate("trash-krumz", "trash_accessed_card", "access.trash_card"),
      sourceKind: "card" as const,
      sourceDefinitionId: 542,
      costProfile: {
        costKnownStatus: "known" as const,
        creditCost: 2,
        additionalCosts: [],
      },
    };
    const decline = candidate(
      "decline",
      "decline_trash",
      "access.decline_trash",
    );
    const origin = runWindowIdentity("access-hq-trash", hqPressureId);
    const runnerContext = context([decline, trash], {
      runWindows: [
        {
          ...origin,
          serverId: "hq",
          semanticActionTypes: ["access.decline_trash", "access.trash_card"],
          purposeCode: "convert_active_run_window",
          evidenceCode: "visible_active_run",
          accessCommitment: {
            payoff: "trash_affordable",
            intendedAction: "trash",
            knownTargetDefinitionIds: [542],
            trashBudget: 2,
            evidenceCode: "central_memory_payoff:trash_affordable",
          },
          actionAssessments: {
            decline: {
              admissible: true,
              evidenceCodes: ["test_decline_plan_admissible"],
            },
            "trash-krumz": {
              admissible: true,
              evidenceCodes: ["test_trash_plan_admissible"],
            },
          },
        },
      ],
    });
    const instance = instantiatePlanProposal(
      module.discover(runnerContext)[0]!,
      10,
    );
    const materialized = module.materialize(
      instance,
      {} as never,
      runnerContext,
    );
    expectWindowBinding(instance, origin);
    expect(materialized.step.target).toEqual({ kind: "server", id: "hq" });
    expect(
      materialized.candidates.map(({ candidate }) => candidate.actionId).sort(),
    ).toEqual([decline.actionId, trash.actionId].sort());
    const trashValue = materialized.candidates.find(
      ({ candidate }) => candidate.actionId === trash.actionId,
    )!.stepValue;
    const declineValue = materialized.candidates.find(
      ({ candidate }) => candidate.actionId === decline.actionId,
    )!.stepValue;
    expect(trashValue).toBeGreaterThan(declineValue);

    // Neither a rejected offer nor an obsolete candidate fulfils the parent's commitment.
    const signal = (runnerContext.domain as RunnerTacticalPlanDomain)
      .runWindows[0]!;
    for (const stale of [false, true]) {
      const blocked = context(
        [decline, stale ? { ...trash, stateVersion: 9 } : trash],
        {
          runWindows: [
            {
              ...signal,
              actionAssessments: {
                ...signal.actionAssessments,
                "trash-krumz": {
                  admissible: stale,
                  evidenceCodes: ["controlled_trash_assessment"],
                },
              },
            },
          ],
        },
      );
      const current = instantiatePlanProposal(module.discover(blocked)[0]!, 10);
      expect(
        module.materialize(current, {} as never, blocked).candidates,
      ).toEqual([{ candidate: decline, stepValue: 100 }]);
    }
  });

  it("records Highlighter progress only after real access conversion and resets on purge", () => {
    expect(
      runnerPressureProgressReceipt({
        planInstanceId: "pressure",
        stateVersionBefore: 10,
        stateVersionAfter: 11,
        previousCounter: 1,
        currentCounter: 2,
        accessConverted: false,
        corpPurged: false,
      }).progress,
    ).toBe("no_progress");
    expect(
      runnerPressureProgressReceipt({
        planInstanceId: "pressure",
        stateVersionBefore: 11,
        stateVersionAfter: 12,
        previousCounter: 1,
        currentCounter: 2,
        accessConverted: true,
        corpPurged: false,
      }).progress,
    ).toBe("progress");
    expect(
      runnerPressureProgressReceipt({
        planInstanceId: "pressure",
        stateVersionBefore: 12,
        stateVersionAfter: 13,
        previousCounter: 2,
        currentCounter: 0,
        accessConverted: false,
        corpPurged: true,
      }),
    ).toMatchObject({
      progress: "regression",
      reasonCode: "corp_purge_observed",
    });
  });

  it("does not discover a plan for unsupported generic draw and probe runs", () => {
    const runnerContext = context(
      [candidate("draw", "draw_card", "draw.card"), run("unplanned-run", "hq")],
      {},
    );
    const proposals = createRunnerTacticalPlanModules().flatMap((module) =>
      module.discover(runnerContext),
    );
    expect(proposals).toEqual([]);
  });

  it("assigns a generic draw to its existing hand-development signal", () => {
    const draw = candidate("draw", "draw_card", "draw.card");
    const runnerContext = context([draw], {
      developments: [
        {
          developmentId: "generic:draw-options",
          definitionId: syntheticCardDefinitionId("runner_option_development"),
          targetKind: "capability",
          phase: "execute",
          purposeCode: "increase_hand_option_density",
          assignedDomainPlanIds: [],
          duplicateAlreadyInstalled: false,
          affordableOrSupportable: true,
          semanticActionTypes: ["draw.card"],
          actionIds: [draw.actionId],
          priorityClass: "P6",
          value: 12,
          evidenceCode:
            "runner_hand_capacity_accepts_immediate_option_development",
        },
      ],
    });

    const module = tacticalModule("runner.develop_board_and_hand");
    const [proposal] = module.discover(runnerContext);
    const instance = instantiatePlanProposal(proposal!, 10);
    const result = module.materialize(instance, {} as never, runnerContext);
    expect(
      result.candidates.map(({ candidate }) => candidate.actionId),
    ).toEqual([draw.actionId]);
  });
});

const hqPressureId = planInstanceIdForProposal({
  moduleId: "runner.pressure_central",
  dedupeKey: "central:hq",
});

function runWindowIdentity(windowId: string, rootPlanInstanceId: string) {
  return {
    windowId,
    rootPlanInstanceId,
    leafPlanInstanceId: planInstanceIdForProposal({
      moduleId: "runner.convert_run_window",
      dedupeKey: windowId,
    }),
  };
}

function expectWindowBinding(
  instance: ReturnType<typeof instantiatePlanProposal>,
  origin: ReturnType<typeof runWindowIdentity>,
) {
  expect(instance).toMatchObject({
    instanceId: origin.leafPlanInstanceId,
    moduleId: "runner.convert_run_window",
    dedupeKey: origin.windowId,
    target: { kind: "window", id: origin.windowId },
    parentInstanceId: origin.rootPlanInstanceId,
  });
}

function tacticalModule(moduleId: string) {
  return createRunnerTacticalPlanModules().find(
    (module) => module.moduleId === moduleId,
  )!;
}

function context(
  candidates: ActionSemanticCandidate[],
  overrides: Partial<RunnerTacticalPlanDomain>,
): PlanSchedulerContext {
  return {
    input: {
      side: "runner",
      legalActions: candidates.map((value) => ({
        actionId: value.actionId,
        type: value.actionType,
        source: value.sourceCardInstanceId ?? value.sourceKind,
        side: value.actorSide,
        timingPoint: "runner_action.main",
        expiresAtStateVersion: value.stateVersion,
      })),
      playerView: { stateVersion: 10, timingPoint: "runner_action.main" },
    } as unknown as AiDecisionInput,
    actionCandidates: candidates,
    turnKey: "runner:1",
    domain: domain(overrides),
  };
}

function domain(
  overrides: Partial<RunnerTacticalPlanDomain>,
): RunnerPlanDomain {
  const core: RunnerCorePlanDomain = {
    fundingNeeds: [],
    coverageGaps: [],
    creditBanks: [],
    defense: {
      activeTags: 0,
      visibleTagPunish: false,
      persistentHazardCounterRemovalAvailable: false,
      pendingDamage: 0,
      damagePreventionNeeded: false,
      handSize: 5,
      minimumHandBuffer: 3,
      drawAllowed: true,
      forgoUnsafeRunCapacity: false,
      handBufferPriorityClass: "P5",
      evidenceCodes: [],
    },
  };
  return {
    ...core,
    terminalWins: overrides.terminalWins ?? [],
    centralPressure: overrides.centralPressure ?? [],
    remoteContests: overrides.remoteContests ?? [],
    developments: overrides.developments ?? [],
    exposeInformation: overrides.exposeInformation ?? [],
    runWindows: overrides.runWindows ?? [],
  };
}

function emptyPortfolio(): ResidentPlanPortfolio {
  return {
    schemaVersion: "resident-plan-portfolio-v2",
    side: "runner",
    stateVersion: 10,
    instances: [],
    completionHistory: [],
    transitions: [],
  };
}

function run(actionId: string, serverId: string): ActionSemanticCandidate {
  return {
    ...candidate(actionId, "start_run", "run.start"),
    runProjectionSummary: {
      serverId,
      serverKind: serverId.startsWith("remote")
        ? "remote"
        : (serverId as "hq" | "rd" | "archives"),
      source: "legal_action_payload",
      evidence: [],
    },
  };
}

function cardAction(
  actionId: string,
  definitionId: number,
): ActionSemanticCandidate {
  return {
    ...candidate(actionId, "install_card", "install.card"),
    sourceKind: "card",
    sourceDefinitionId: definitionId,
  };
}

function candidate(
  actionId: string,
  actionType = "gain_credit",
  semanticActionType = "economy.gain_credit",
): ActionSemanticCandidate {
  return {
    actionId,
    actionType,
    actorSide: "runner",
    legalActionRef: {
      actionId,
      actionType,
      originalPayloadKeys: [],
    },
    stateVersion: 10,
    sourceKind: "basic_action",
    abilityBindingMethod: "unresolved",
    semanticActionType,
    visibilityScope: "actor_private",
    cardContextSignals: [],
    actionTacticSignals: [],
    strategySupport: [],
    conditions: [],
    risks: [],
    constraints: [],
    costProfile: { costKnownStatus: "known", additionalCosts: [] },
    timingProfile: {},
    boardContext: {
      source: "ai_decision_input",
      sideSafe: true,
      stateVersion: 10,
      notes: [],
    },
    confidence: "high",
    primaryProjectionStatus: "projected",
    projectionIssues: [],
    hardGates: [],
    evidence: [],
  };
}
