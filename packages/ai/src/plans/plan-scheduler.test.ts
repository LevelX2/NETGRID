import { syntheticCardDefinitionId } from "@netgrid/engine/test-fixtures/synthetic-card-definition-id";
import { planInstanceIdForProposal } from "./plan-instance";
import {
  ENGINE_RANDOMIZED_TURN_PLAN_SELECTION_SCHEMA_VERSION,
  type AiDecisionInput,
  type Side,
} from "@netgrid/shared";
import {
  applyAction,
  applyRandomizedTurnPlanSelection,
  createGame,
  getLegalActions,
  quoteRandomizedTurnPlanSelection,
} from "@netgrid/engine";
import { describe, expect, it, vi } from "vitest";
import { buildActionSemanticCandidates } from "../action-semantic-candidate";
import type { ActionSemanticCandidate } from "../action-semantic-candidate-types";
import { buildRealEngineDecisionCorpusScenarios } from "../evaluation/real-engine-decision-corpus-fixtures";
import {
  buildAiDecisionInput,
  type AiDecisionInputWithDeckCapabilities,
} from "../runtime/ai-decision-input";
import {
  resolvePreparedTurnPlannerCutover,
  resolveTurnPlannerCutover,
} from "./corp-turn-planner-cutover";
import { prepareCorpTurnPlanner } from "./corp-turn-planner-shadow";
import {
  CORP_PLAN_PRIORITY_POLICY,
  RUNNER_PLAN_PRIORITY_POLICY,
  type PlanAssessment,
  type PriorityClass,
} from "./plan-assessment";
import { isStandardEndTurnCandidate } from "./plan-early-end-turn";
import type { PlanProposal } from "./plan-kernel-types";
import { PlanResolutionFailure } from "./plan-resolution-failure";
import {
  createSidePlanRegistry,
  enumerateCurrentPlanSchedulerRoutes,
  runPlanScheduler,
  type PlanModule,
  type PlanSchedulerContext,
} from "./plan-scheduler";
import { prepareRunnerTurnPlanner } from "./runner-turn-planner-shadow";
import { turnPlanEngineSelectionKey } from "./turn-planning-contracts";

describe("shared plan scheduler", () => {
  it("reserves the EndTurn exception for the game-rule action", () => {
    const cardEndTurn = {
      ...candidate("card-end"),
      actionType: "end_turn",
      semanticActionType: "turn_flow.end_turn",
      sourceKind: "card" as const,
    };
    const standardEndTurn = {
      ...cardEndTurn,
      actionId: "r9",
      sourceKind: "game_rule" as const,
    };

    expect(isStandardEndTurnCandidate(cardEndTurn)).toBe(false);
    expect(isStandardEndTurnCandidate(standardEndTurn)).toBe(true);
  });

  it("rejects a stale Engine offer behind an otherwise current selected route", () => {
    const action = candidate("corp-credit", "corp");
    const schedulerContext = context("corp", [action]);
    schedulerContext.input.legalActions[0]!.expiresAtStateVersion -= 1;
    const registry = createSidePlanRegistry({
      side: "corp",
      priorityPolicy: CORP_PLAN_PRIORITY_POLICY,
      modules: [module("corp", "corp.economy", "P5", action)],
    });

    expect(() =>
      runPlanScheduler({
        context: schedulerContext,
        registry,
        resolveEngineWindow: () => undefined,
      }),
    ).toThrow("missing_plan_module_coverage");
  });

  it("rejects an assessment bound to another resident plan", () => {
    const action = candidate("corp-credit", "corp");
    const drifted = module("corp", "corp.economy", "P5", action);
    const draw = module("corp", "corp.draw_cycle", "P5", action);
    drifted.assess = () =>
      assessment(
        planInstanceIdForProposal(proposal("corp", draw.moduleId)),
        "corp",
        "P1",
      );
    const registry = createSidePlanRegistry({
      side: "corp",
      priorityPolicy: CORP_PLAN_PRIORITY_POLICY,
      modules: [drifted, draw],
    });

    expect(() =>
      runPlanScheduler({
        context: context("corp", [action]),
        registry,
        resolveEngineWindow: () => undefined,
      }),
    ).toThrow("invalid_plan_identity");
  });

  it.each([
    ["runner", RUNNER_PLAN_PRIORITY_POLICY],
    ["corp", CORP_PLAN_PRIORITY_POLICY],
  ] as const)("runs the same kernel with the %s registry", (side, policy) => {
    const action = candidate(`${side}-credit`, side);
    const result = runPlanScheduler({
      context: context(side, [action]),
      registry: createSidePlanRegistry({
        side,
        priorityPolicy: policy,
        modules: [module(side, `${side}.economy`, "P5", action)],
      }),
      resolveEngineWindow: () => undefined,
    });

    expect(result.lane).toBe("plan");
    if (result.lane === "plan") {
      expect(result.route.head.actionId).toBe(`${side}-credit`);
      expect(result.portfolio.executorInstanceId).toBe(
        planInstanceIdForProposal({
          moduleId: `${side}.economy`,
          dedupeKey: "general",
        }),
      );
    }
  });

  it("enumerates every current compatible route deterministically without mutating scheduler authority", () => {
    const lower = candidate("corp-credit-lower", "corp");
    const higher = candidate("corp-credit-higher", "corp");
    const schedulerContext = context("corp", [higher, lower]);
    const economy = module("corp", "corp.economy", "P5", higher);
    economy.materialize = () => ({
      step: {
        stepId: "execute",
        capability: {
          capabilityId: "execute",
          semanticActionTypes: ["economy.gain_credit"],
        },
        purpose: "test",
      },
      candidates: [
        { candidate: lower, stepValue: 1 },
        { candidate: higher, stepValue: 2 },
      ],
    });
    const registry = createSidePlanRegistry({
      side: "corp",
      priorityPolicy: CORP_PLAN_PRIORITY_POLICY,
      modules: [economy],
    });
    const result = runPlanScheduler({
      context: schedulerContext,
      registry,
      resolveEngineWindow: () => undefined,
    });
    expect(result.lane).toBe("plan");
    if (result.lane !== "plan") throw new Error("Expected plan lane.");
    const contextBefore = structuredClone(schedulerContext);
    const portfolioBefore = structuredClone(result.portfolio);

    const first = enumerateCurrentPlanSchedulerRoutes({
      context: schedulerContext,
      registry,
      portfolio: result.portfolio,
    });
    const repeated = enumerateCurrentPlanSchedulerRoutes({
      context: schedulerContext,
      registry,
      portfolio: result.portfolio,
    });

    expect(repeated).toEqual(first);
    expect(first.issues).toEqual([]);
    expect(first.candidates.map((entry) => entry.candidate.actionId)).toEqual([
      "corp-credit-higher",
      "corp-credit-lower",
    ]);
    expect(result.route.head.actionId).toBe("corp-credit-higher");
    expect(schedulerContext).toEqual(contextBefore);
    expect(result.portfolio).toEqual(portfolioBefore);
  });

  it.each(["runner", "corp"] as const)(
    "requires an admitted %s line and preserves exact commitment revalidation",
    (side) => {
      const valid = turnPlannerFixture(side, "gain_credit");
      const resolved = resolveTurnPlannerCutover(valid);
      expect(resolved.lease.currentBinding).toMatchObject({
        actionId: valid.input.legalActions[0]!.actionId,
        stateVersion: valid.stateIdentity.stateVersion,
      });
      expect(resolved.head.moduleId).toBe(`${side}.economy`);
      expect(resolved.selectedPlanInstanceId).toBe(
        valid.portfolio.executorInstanceId,
      );

      const rejected = turnPlannerFixture(side, "gain_credit", 1);
      expect(rejected.input.legalActions).toEqual(valid.input.legalActions);
      expect(rejected.planner.coverage.status).toBe("pass");
      expect(rejected.planner.lines).toEqual([]);
      const expectedRejection = expect.objectContaining({
        code: "no_current_route_head",
        context: expect.objectContaining({
          stateVersion: valid.stateIdentity.stateVersion,
          unresolvedActionIds: [valid.input.legalActions[0]!.actionId],
          removalCondition: expect.stringContaining(
            `${side}.economy/insufficient_credits`,
          ),
        }),
      });
      expect(() => resolveTurnPlannerCutover(rejected)).toThrow(
        expectedRejection,
      );

      const {
        selectedLine,
        selectedHead,
        selectedPlanInstanceId,
        ...plannerWithoutLine
      } = valid.planner;
      const portfolio = {
        ...valid.portfolio,
        turnPlanCommitment: resolved.commitment,
        turnPlanExecutionLease: resolved.lease,
      };
      const revalidated = resolveTurnPlannerCutover({
        ...valid,
        planner: { ...plannerWithoutLine, lines: [] },
        portfolio,
      });
      expect(revalidated.lease).toEqual(resolved.lease);
      expect(() =>
        resolveTurnPlannerCutover({ ...rejected, portfolio }),
      ).toThrow(expectedRejection);
    },
  );

  it.each(["runner", "corp"] as const)(
    "searches only the admitted %s commitment step when the frame is unchanged",
    (side) => {
      const fixture = turnPlannerFixture(side, "gain_credit");
      const selected = resolveTurnPlannerCutover(fixture);
      const portfolio = {
        ...fixture.portfolio,
        turnPlanCommitment: selected.commitment,
        turnPlanExecutionLease: selected.lease,
      };
      const finish = vi.fn(fixture.prepared.finish);
      const currentStepSearch = vi.fn(fixture.prepared.currentStepSearch);
      const prepared = { ...fixture.prepared, finish, currentStepSearch };
      const continued = resolvePreparedTurnPlannerCutover({
        ...fixture,
        portfolio,
        prepared,
      });

      expect(continued.lease).toEqual(selected.lease);
      expect(continued.head).toEqual(selected.head);
      expect(continued.selectedPlanInstanceId).toBe(
        selected.selectedPlanInstanceId,
      );
      expect(continued.commitment).toEqual(selected.commitment);
      expect(currentStepSearch).toHaveBeenCalledExactlyOnceWith(
        selected.head.candidateId,
      );
      expect(finish).toHaveBeenCalledExactlyOnceWith(
        expect.objectContaining({
          lines: [expect.objectContaining({ steps: [expect.anything()] })],
        }),
      );
      expect(continued.debug.evidenceCodes).toContain(
        "turn_commitment_revalidated_before_full_search",
      );

      currentStepSearch.mockClear();
      finish.mockClear();
      const possibleInterrupt = {
        ...selected.head,
        candidateId: "urgent-current-head",
        priorityClass: "P1" as const,
        rootPlanInstanceId: "urgent-other-root",
      };
      resolvePreparedTurnPlannerCutover({
        ...fixture,
        portfolio,
        prepared: {
          ...prepared,
          heads: [...prepared.heads, possibleInterrupt],
        },
      });
      expect(currentStepSearch).not.toHaveBeenCalled();
      expect(finish).toHaveBeenCalledExactlyOnceWith();
    },
  );

  it.each(["runner", "corp"] as const)(
    "admits a %s draw as a checked single step before the private observation",
    (side) => {
      const fixture = turnPlannerFixture(side, "draw_card");
      expect(fixture.planner.selectedLine).toMatchObject({
        steps: [
          expect.objectContaining({
            currentBinding: expect.objectContaining({
              actionId: fixture.input.legalActions[0]!.actionId,
            }),
          }),
        ],
        stopReason: "observation_boundary",
      });
      const resolved = resolveTurnPlannerCutover({
        ...fixture,
        planner: {
          ...fixture.planner,
          debug: {
            ...fixture.planner.debug,
            selectedLine: {
              ...fixture.planner.debug.selectedLine,
              stopReason: "bounded_search_horizon",
              phases: [],
            },
          },
        },
      });
      expect(resolved.lease.actionType).toBe("draw_card");
      expect(resolved.commitment.phases[0]?.nodes[0]?.boundaryAfter).toBe(
        "private_observation",
      );
    },
  );

  it("advances a draw boundary only after the matching successful Engine action", () => {
    const initial = createGame({
      seed: "turn-plan-observed-outcome",
      setupMode: "completed",
    });
    function apply(
      state: typeof initial,
      type: "mandatory_draw" | "draw_card" | "gain_credit",
    ) {
      const action = getLegalActions(state, "corp").find(
        (entry) => entry.type === type,
      );
      if (!action) throw new Error(`Missing legal ${type} action.`);
      const result = applyAction(state, {
        matchId: state.matchId,
        side: "corp",
        clientKnownStateVersion: state.stateVersion,
        actionId: action.actionId,
      });
      if (!result.ok) throw new Error(result.error.message);
      return result.state;
    }
    const deck = plannerNativeInput(
      "corp_real_basic_economy_draw",
    )?.ownDeckSnapshot;
    if (!deck) throw new Error("Expected a real Corp deck snapshot.");
    const inputFor = (state: typeof initial) =>
      buildAiDecisionInput(state, "corp", { ownDeckSnapshot: deck });
    const before = apply(initial, "mandatory_draw");
    const draft = turnPlannerFixture(
      "corp",
      "draw_card",
      undefined,
      inputFor(before),
    );
    const selected = resolveTurnPlannerCutover(draft);
    const portfolio = {
      ...draft.portfolio,
      turnPlanCommitment: selected.commitment,
      turnPlanExecutionLease: selected.lease,
    };
    const preview = resolveTurnPlannerCutover({ ...draft, portfolio });
    expect(preview.lease).toEqual(selected.lease);

    const matching = turnPlannerFixture(
      "corp",
      "gain_credit",
      undefined,
      inputFor(apply(before, "draw_card")),
    );
    const finish = vi.fn(matching.prepared.finish);
    const currentStepSearch = vi.fn(matching.prepared.currentStepSearch);
    const progressed = resolvePreparedTurnPlannerCutover({
      ...matching,
      portfolio,
      prepared: { ...matching.prepared, finish, currentStepSearch },
    });
    expect(finish).toHaveBeenCalledExactlyOnceWith();
    expect(currentStepSearch).not.toHaveBeenCalled();
    expect(progressed.replanReason).toBe("scheduled_information_boundary");
    const continued = resolveTurnPlannerCutover({
      ...matching,
      portfolio: {
        ...matching.portfolio,
        turnPlanCommitment: progressed.commitment,
        turnPlanExecutionLease: progressed.lease,
      },
    });
    expect(continued.lease).toEqual(progressed.lease);

    const otherAction = turnPlannerFixture(
      "corp",
      "gain_credit",
      undefined,
      inputFor(apply(before, "gain_credit")),
    );
    expect(
      resolveTurnPlannerCutover({ ...otherAction, portfolio }).replanReason,
    ).toBe("material_outcome_deviation");
    const actions = getLegalActions(before, "corp");
    const quoted = quoteRandomizedTurnPlanSelection(before, {
      schemaVersion: ENGINE_RANDOMIZED_TURN_PLAN_SELECTION_SCHEMA_VERSION,
      matchId: before.matchId,
      side: "corp",
      stateVersion: before.stateVersion,
      timingPoint: before.timingPoint,
      opportunityKey: "cutover:test-observed-branch",
      candidates: (["gain_credit", "draw_card"] as const).map((type) => ({
        familyKey: type,
        lineId: `line:${type}`,
        actionId: actions.find((action) => action.type === type)!.actionId,
        weight: 1,
      })),
    });
    if (!quoted.ok) throw new Error(quoted.error.message);
    const command = {
      kind: "engine_randomized_turn_plan_selection" as const,
      quote: quoted.quote,
    };
    const randomized = applyRandomizedTurnPlanSelection(before, command);
    if (!randomized.ok) throw new Error(randomized.error.message);
    const technicalHead = turnPlannerFixture(
      "corp",
      randomized.receipt.selectedLegalAction.type === "draw_card"
        ? "gain_credit"
        : "draw_card",
      undefined,
      inputFor(before),
    );
    const bound = resolveTurnPlannerCutover(technicalHead);
    expect(bound.lease.currentBinding.actionId).not.toBe(
      randomized.receipt.selectedLegalAction.actionId,
    );
    const randomizedInput = turnPlannerFixture(
      "corp",
      "gain_credit",
      undefined,
      inputFor(randomized.state),
    );
    const randomizedPortfolio = {
      ...technicalHead.portfolio,
      turnPlanCommitment: bound.commitment,
      turnPlanExecutionLease: {
        ...bound.lease,
        engineSelectionKey: turnPlanEngineSelectionKey(command),
      },
    };
    expect(
      resolvePreparedTurnPlannerCutover({
        ...randomizedInput,
        portfolio: randomizedPortfolio,
      }).replanReason,
    ).toBe("scheduled_information_boundary");
    randomizedPortfolio.turnPlanExecutionLease.engineSelectionKey =
      turnPlanEngineSelectionKey({
        ...command,
        quote: { ...command.quote, opportunityKey: "cutover:another-request" },
      });
    expect(
      resolvePreparedTurnPlannerCutover({
        ...randomizedInput,
        portfolio: randomizedPortfolio,
      }).replanReason,
    ).toBe("material_outcome_deviation");

    const { observedTurnPlanAction, ...withoutObservation } = matching.input;
    expect(
      resolveTurnPlannerCutover({
        ...matching,
        input: withoutObservation,
        portfolio,
      }).replanReason,
    ).toBe("material_outcome_deviation");
  });

  it("distinguishes a blocked route from a materializer contract failure", () => {
    const credit = candidate("corp-credit", "corp");
    const blocked = candidate("corp-blocked", "corp");
    const schedulerContext = context("corp", [credit, blocked]);
    const economy = module("corp", "corp.economy", "P5", credit);
    const defense = module("corp", "corp.defend_servers", "P6", blocked);
    const registry = createSidePlanRegistry({
      side: "corp",
      priorityPolicy: CORP_PLAN_PRIORITY_POLICY,
      modules: [economy, defense],
    });
    const result = runPlanScheduler({
      context: schedulerContext,
      registry,
      resolveEngineWindow: () => undefined,
    });
    if (result.lane !== "plan") throw new Error("Expected plan lane.");
    const blockedPlan = result.portfolio.instances.find(
      (instance) =>
        instance.moduleId === defense.moduleId &&
        instance.dedupeKey === "general",
    )!;
    expect(blockedPlan.instanceId).toBe(
      planInstanceIdForProposal(proposal("corp", defense.moduleId)),
    );
    expect(result.route.head.actionId).toBe(credit.actionId);
    expect(result.route.planInstanceId).toBe(
      planInstanceIdForProposal(proposal("corp", economy.moduleId)),
    );
    const params = {
      context: schedulerContext,
      registry,
      portfolio: result.portfolio,
    };
    const materialize = defense.materialize;
    defense.materialize = (...args) => ({
      ...materialize(...args),
      candidates: [],
    });
    expect(enumerateCurrentPlanSchedulerRoutes(params).issues).toMatchObject([
      {
        instanceId: blockedPlan.instanceId,
        moduleId: "corp.defend_servers",
        code: "no_current_compatible_candidate",
      },
    ]);

    const failure = new PlanResolutionFailure("invalid_plan_identity", {
      side: "corp",
      stateVersion: schedulerContext.input.playerView.stateVersion,
      timingPoint: schedulerContext.input.playerView.timingPoint,
      legalActionTypes: [blocked.actionType],
      unresolvedActionIds: [blocked.actionId],
      owner: "plan_module",
      removalCondition: "Bind the test route to its plan instance.",
    });
    defense.materialize = () => {
      throw failure;
    };
    expect(() => enumerateCurrentPlanSchedulerRoutes(params)).toThrow(
      expect.objectContaining({
        code: failure.code,
        cause: failure,
        context: expect.objectContaining({
          planInstanceId: blockedPlan.instanceId,
          stateVersion: schedulerContext.input.playerView.stateVersion,
          unresolvedActionIds: [blocked.actionId],
          removalCondition: expect.stringContaining(defense.moduleId),
        }),
      }),
    );
  });

  it("binds equivalent duplicate card actions to the same canonical instance regardless of input order", () => {
    const copyA = {
      ...candidate("action-z", "corp"),
      actionType: "play_operation",
      semanticActionType: "play.operation",
      sourceKind: "card" as const,
      sourceCardInstanceId: "copy-a",
      sourceDefinitionId: syntheticCardDefinitionId("same-operation"),
    };
    const copyB = {
      ...copyA,
      actionId: "action-a",
      legalActionRef: { ...copyA.legalActionRef, actionId: "action-a" },
      sourceCardInstanceId: "copy-b",
    };
    const choose = (actions: ActionSemanticCandidate[]) => {
      const economy = module("corp", "corp.economy", "P5", actions[0]!);
      economy.materialize = () => ({
        step: {
          stepId: "play-equivalent-operation",
          capability: {
            capabilityId: "play-equivalent-operation",
            semanticActionTypes: ["play.operation"],
          },
          purpose: "test canonical duplicate binding",
        },
        candidates: actions.map((candidate) => ({ candidate, stepValue: 10 })),
      });
      const result = runPlanScheduler({
        context: context("corp", actions),
        registry: createSidePlanRegistry({
          side: "corp",
          priorityPolicy: CORP_PLAN_PRIORITY_POLICY,
          modules: [economy],
        }),
        resolveEngineWindow: () => undefined,
      });
      if (result.lane !== "plan") throw new Error("Expected plan lane.");
      expect(result.route.planInstanceId).toBe(
        result.portfolio.executorInstanceId,
      );
      expect(result.route.head.planInstanceId).toBe(
        result.route.planInstanceId,
      );
      return {
        actionId: result.route.head.actionId,
        executor: result.portfolio.executorInstanceId,
        capability: result.route.step.capability.capabilityId,
      };
    };

    expect(choose([copyB, copyA])).toEqual({
      actionId: copyA.actionId,
      executor: planInstanceIdForProposal(proposal("corp", "corp.economy")),
      capability: "play-equivalent-operation",
    });
    expect(choose([copyA, copyB])).toEqual(choose([copyB, copyA]));
  });

  it("makes a current exact goal signal available to discovery and uses it to authorize only its bound tactical assessment", () => {
    const action = candidate("run-remote");
    const schedulerContext = context("runner", [action]);
    schedulerContext.transientSignals = [
      {
        schemaVersion: "transient-plan-signal-v1",
        signalId: "runner-visible-remote-window",
        side: "runner",
        observedAtStateVersion: 10,
        planModuleId: "runner.contest_remote",
        planDedupeKey: "general",
        kind: "goal",
        scope: "tactical",
        evidenceCode: "runner_visible_remote_window",
        guarantee: "visible_state_forced",
        target: { kind: "server", id: "r1" },
      },
    ];
    const tactical = module("runner", "runner.contest_remote", "P4", action);
    const discover = vi.fn((context: PlanSchedulerContext) => {
      expect(
        context.transientSignals?.map((signal) => signal.signalId),
      ).toEqual(["runner-visible-remote-window"]);
      return [
        {
          ...proposal("runner", "runner.contest_remote"),
          target: { kind: "server" as const, id: "r1" },
        },
      ];
    });
    tactical.discover = discover;
    tactical.assess = (instance) => ({
      ...assessment(instance.instanceId, "runner", "P4"),
      intentFit: "tactical_override",
    });

    const result = runPlanScheduler({
      context: schedulerContext,
      registry: createSidePlanRegistry({
        side: "runner",
        priorityPolicy: RUNNER_PLAN_PRIORITY_POLICY,
        modules: [tactical],
      }),
      resolveEngineWindow: () => undefined,
    });

    expect(discover).toHaveBeenCalledOnce();
    expect(result.lane).toBe("plan");
    if (result.lane === "plan") {
      expect(result.selectedAssessment.evidenceCodes).toEqual(
        expect.arrayContaining([
          "transient_plan_signal_plan:runner.contest_remote",
          "transient_plan_signal_evidence:runner_visible_remote_window",
        ]),
      );
    }
  });

  it.each([
    {
      label: "foreign plan",
      signal: {
        planModuleId: "runner.pressure_central" as const,
        target: { kind: "server" as const, id: "r1" },
      },
    },
    {
      label: "foreign target",
      signal: {
        planModuleId: "runner.contest_remote" as const,
        target: { kind: "server" as const, id: "r2" },
      },
    },
    {
      label: "foreign resident plan",
      signal: {
        planModuleId: "runner.contest_remote" as const,
        planDedupeKey: "other-remote",
        target: { kind: "server" as const, id: "r1" },
      },
    },
    {
      label: "targetless",
      signal: {
        planModuleId: "runner.contest_remote" as const,
      },
    },
  ])(
    "does not let a $label signal authorize a P4 tactical override",
    ({ signal }) => {
      const action = candidate("run-remote");
      const schedulerContext = context("runner", [action]);
      schedulerContext.transientSignals = [
        {
          schemaVersion: "transient-plan-signal-v1",
          signalId: "unbound-signal",
          side: "runner",
          observedAtStateVersion: 10,
          kind: "goal",
          scope: "tactical",
          evidenceCode: "unbound_tactical_signal",
          guarantee: "visible_state_forced",
          planDedupeKey: "general",
          ...signal,
        },
      ];
      const tactical = module("runner", "runner.contest_remote", "P4", action);
      tactical.discover = () => [
        {
          ...proposal("runner", "runner.contest_remote"),
          target: { kind: "server", id: "r1" },
        },
      ];
      tactical.assess = (instance) => ({
        ...assessment(instance.instanceId, "runner", "P4"),
        intentFit: "tactical_override",
      });

      expect(() =>
        runPlanScheduler({
          context: schedulerContext,
          registry: createSidePlanRegistry({
            side: "runner",
            priorityPolicy: RUNNER_PLAN_PRIORITY_POLICY,
            modules: [tactical],
          }),
          resolveEngineWindow: () => undefined,
        }),
      ).toThrow(
        expect.objectContaining({
          code: "priority_claim_rejected",
          context: expect.objectContaining({
            removalCondition: expect.stringContaining(
              "missing_explicit_tactical_evidence",
            ),
          }),
        }),
      );
    },
  );

  it("rejects a stale goal signal before plan discovery", () => {
    const action = candidate("run-remote");
    const schedulerContext = context("runner", [action]);
    schedulerContext.transientSignals = [
      {
        schemaVersion: "transient-plan-signal-v1",
        signalId: "stale-remote",
        side: "runner",
        observedAtStateVersion: 9,
        planModuleId: "runner.contest_remote",
        planDedupeKey: "general",
        kind: "goal",
        scope: "tactical",
        evidenceCode: "stale_remote",
        guarantee: "visible_state_forced",
        target: { kind: "server", id: "r1" },
      },
    ];
    const discover = vi.fn();
    const tactical = module("runner", "runner.contest_remote", "P4", action);
    tactical.discover = discover;

    expect(() =>
      runPlanScheduler({
        context: schedulerContext,
        registry: createSidePlanRegistry({
          side: "runner",
          priorityPolicy: RUNNER_PLAN_PRIORITY_POLICY,
          modules: [tactical],
        }),
        resolveEngineWindow: () => undefined,
      }),
    ).toThrow(
      expect.objectContaining({
        code: "invalid_plan_identity",
        context: expect.objectContaining({
          removalCondition: expect.stringContaining("stale_state_version"),
        }),
      }),
    );
    expect(discover).not.toHaveBeenCalled();
  });

  it("selects by validated plan class, not by action step value", () => {
    const strategic = candidate("strategic");
    const development = candidate("development");
    const result = runPlanScheduler({
      context: context("runner", [strategic, development]),
      registry: createSidePlanRegistry({
        side: "runner",
        priorityPolicy: RUNNER_PLAN_PRIORITY_POLICY,
        modules: [
          module("runner", "runner.pressure", "P4", strategic, -10_000),
          module("runner", "runner.development", "P5", development, 10_000),
        ],
      }),
      resolveEngineWindow: () => undefined,
    });

    expect(result.lane === "plan" && result.route.head.actionId).toBe(
      "strategic",
    );
  });

  it("allows a selected plan route while an unrelated voluntary action remains unowned", () => {
    const maintenance = candidate("maintenance");
    const unexplained = candidate("unexplained");
    const schedulerContext = context("runner", [maintenance, unexplained]);

    const result = runPlanScheduler({
      context: schedulerContext,
      registry: createSidePlanRegistry({
        side: "runner",
        priorityPolicy: RUNNER_PLAN_PRIORITY_POLICY,
        modules: [module("runner", "runner.economy", "P6", maintenance)],
      }),
      resolveEngineWindow: () => undefined,
    });

    expect(result.lane).toBe("plan");
    if (result.lane !== "plan") throw new Error("Expected plan lane.");
    expect(result.route.head.actionId).toBe(maintenance.actionId);
  });

  it("does not require the selected resident plan to materialize an unrelated legal step", () => {
    const prepare = candidate("prepare");
    const laterStep = candidate("later-step");
    const schedulerContext = context("runner", [prepare, laterStep]);

    const result = runPlanScheduler({
      context: schedulerContext,
      registry: createSidePlanRegistry({
        side: "runner",
        priorityPolicy: RUNNER_PLAN_PRIORITY_POLICY,
        modules: [module("runner", "runner.pressure", "P4", prepare)],
      }),
      resolveEngineWindow: () => undefined,
    });

    expect(result.lane).toBe("plan");
    if (result.lane !== "plan") throw new Error("Expected plan lane.");
    expect(result.route.head.actionId).toBe(prepare.actionId);
  });

  it("fails when an executable route is simultaneously declared nonproductive", () => {
    const action = candidate("contradiction");
    const schedulerContext = context("runner", [action]);
    schedulerContext.actionDispositions = [
      {
        actionId: action.actionId,
        disposition: "explicitly_nonproductive",
        ownerModuleId: "runner.economy",
        evidenceCode: "should_not_be_executable",
      },
    ];

    expect(() =>
      runPlanScheduler({
        context: schedulerContext,
        registry: createSidePlanRegistry({
          side: "runner",
          priorityPolicy: RUNNER_PLAN_PRIORITY_POLICY,
          modules: [module("runner", "runner.economy", "P5", action)],
        }),
        resolveEngineWindow: () => undefined,
      }),
    ).toThrow(
      expect.objectContaining({
        code: "missing_plan_module_coverage",
        context: expect.objectContaining({
          unresolvedActionIds: ["contradiction"],
          removalCondition: expect.stringContaining(
            "cannot also have a terminal action classification",
          ),
        }),
      }),
    );
  });

  it("fails immediately when the selected ready plan cannot bind its route", () => {
    const bad = candidate("bad");
    const good = candidate("good");
    const incompatible = module(
      "runner",
      "runner.first",
      "P4",
      bad,
      20,
      "draw.card",
    );
    expect(() =>
      runPlanScheduler({
        context: context("runner", [bad, good]),
        registry: createSidePlanRegistry({
          side: "runner",
          priorityPolicy: RUNNER_PLAN_PRIORITY_POLICY,
          modules: [
            incompatible,
            module("runner", "runner.second", "P4", good, 10),
          ],
        }),
        resolveEngineWindow: () => undefined,
      }),
    ).toThrow(
      expect.objectContaining({
        code: "step_capability_mismatch",
        context: expect.objectContaining({
          planInstanceId: planInstanceIdForProposal(
            proposal("runner", incompatible.moduleId),
          ),
        }),
      }),
    );
  });

  it("counts every individually bindable candidate of a plan as coverage", () => {
    const lower = candidate("lower");
    const higher = candidate("higher");
    const planModule = module("runner", "runner.economy", "P5", lower);
    planModule.materialize = () => ({
      step: {
        stepId: "execute",
        capability: {
          capabilityId: "execute",
          semanticActionTypes: ["economy.gain_credit"],
        },
        purpose: "test",
      },
      candidates: [
        { candidate: lower, stepValue: 1 },
        { candidate: higher, stepValue: 2 },
      ],
    });

    const result = runPlanScheduler({
      context: context("runner", [lower, higher]),
      registry: createSidePlanRegistry({
        side: "runner",
        priorityPolicy: RUNNER_PLAN_PRIORITY_POLICY,
        modules: [planModule],
      }),
      resolveEngineWindow: () => undefined,
    });

    expect(result.lane).toBe("plan");
    if (result.lane === "plan") {
      expect(result.route.head.actionId).toBe("higher");
    }
  });

  it("allows an unselected advertised candidate that cannot bind the concrete step", () => {
    const valid = candidate("valid");
    const invalid = {
      ...candidate("invalid"),
      actionType: "draw_card",
      legalActionRef: {
        actionId: "invalid",
        actionType: "draw_card",
        originalPayloadKeys: [],
      },
      semanticActionType: "draw.card",
    };
    const planModule = module("runner", "runner.economy", "P5", valid);
    planModule.materialize = () => ({
      step: {
        stepId: "execute",
        capability: {
          capabilityId: "execute",
          semanticActionTypes: ["economy.gain_credit"],
        },
        purpose: "test",
      },
      candidates: [
        { candidate: valid, stepValue: 2 },
        { candidate: invalid, stepValue: 1 },
      ],
    });

    const result = runPlanScheduler({
      context: context("runner", [valid, invalid]),
      registry: createSidePlanRegistry({
        side: "runner",
        priorityPolicy: RUNNER_PLAN_PRIORITY_POLICY,
        modules: [planModule],
      }),
      resolveEngineWindow: () => undefined,
    });

    expect(result.lane).toBe("plan");
    if (result.lane !== "plan") throw new Error("Expected plan lane.");
    expect(result.route.head.actionId).toBe(valid.actionId);
  });

  it("keeps a blocked higher-class plan resident without letting it execute", () => {
    const waiting = candidate("waiting");
    const progress = candidate("progress");
    const schedulerContext = context("runner", [waiting, progress]);
    schedulerContext.actionDispositions = [
      {
        actionId: waiting.actionId,
        disposition: "explicitly_nonproductive",
        ownerModuleId: "runner.waiting",
        evidenceCode: "waiting_for_bound_support",
      },
    ];
    const waitingModule = module("runner", "runner.waiting", "P2", waiting);
    waitingModule.assess = (instance) => ({
      ...assessment(instance.instanceId, "runner", "P2"),
      readiness: "blocked",
      feasibility: {
        currentRouteHeadPossible: false,
        projectedActionCount: 0,
        opponentCanReact: false,
        confidence: "visible_state_forced",
      },
      blockers: [
        {
          code: "waiting_for_bound_support",
          owner: "plan_module",
          removable: true,
          resumeCondition: { code: "bound_support_ready" },
        },
      ],
    });

    const result = runPlanScheduler({
      context: schedulerContext,
      registry: createSidePlanRegistry({
        side: "runner",
        priorityPolicy: RUNNER_PLAN_PRIORITY_POLICY,
        modules: [
          waitingModule,
          module("runner", "runner.progress", "P5", progress),
        ],
      }),
      resolveEngineWindow: () => undefined,
    });

    expect(result.lane).toBe("plan");
    if (result.lane === "plan") {
      expect(result.route.head.actionId).toBe("progress");
      expect(
        result.portfolio.instances.find(
          (instance) => instance.moduleId === "runner.waiting",
        ),
      ).toBeDefined();
    }
  });

  it("fails closed with unused clicks when every assessed resident plan is blocked", () => {
    const waiting = candidate("waiting");
    const schedulerContext = context("runner", [waiting]);
    schedulerContext.actionDispositions = [
      {
        actionId: waiting.actionId,
        disposition: "explicitly_nonproductive",
        ownerModuleId: "runner.waiting",
        evidenceCode: "waiting_for_bound_support",
      },
    ];
    schedulerContext.input.playerView.own.clicks = 2;
    const waitingModule = module("runner", "runner.waiting", "P2", waiting);
    waitingModule.assess = (instance) => ({
      ...assessment(instance.instanceId, "runner", "P2"),
      readiness: "blocked",
      feasibility: {
        currentRouteHeadPossible: false,
        projectedActionCount: 0,
        opponentCanReact: false,
        confidence: "visible_state_forced",
      },
      blockers: [
        {
          code: "waiting_for_bound_support",
          owner: "plan_module",
          removable: true,
          resumeCondition: { code: "bound_support_ready" },
        },
      ],
    });

    expect(() =>
      runPlanScheduler({
        context: schedulerContext,
        registry: createSidePlanRegistry({
          side: "runner",
          priorityPolicy: RUNNER_PLAN_PRIORITY_POLICY,
          modules: [waitingModule],
        }),
        resolveEngineWindow: () => undefined,
      }),
    ).toThrow(
      expect.objectContaining({
        code: "missing_plan_module_coverage",
        context: expect.objectContaining({
          removalCondition: expect.stringContaining("Unused action capacity=2"),
        }),
      }),
    );
  });

  it("rejects early standard EndTurn without a typed structural justification", () => {
    const endTurn = standardEndTurnCandidate();
    const schedulerContext = context("runner", [endTurn]);
    schedulerContext.input.playerView.own.clicks = 1;

    expect(() =>
      runPlanScheduler({
        context: schedulerContext,
        registry: createSidePlanRegistry({
          side: "runner",
          priorityPolicy: RUNNER_PLAN_PRIORITY_POLICY,
          modules: [
            module(
              "runner",
              "runner.complete_turn",
              "P5",
              endTurn,
              -10_000,
              "turn_flow.end_turn",
            ),
          ],
        }),
        resolveEngineWindow: () => undefined,
      }),
    ).toThrow(
      expect.objectContaining({ code: "end_turn_with_usable_capacity" }),
    );
  });

  it("rejects Runner EndTurn when a remaining action is undispositioned", () => {
    const endTurn = standardEndTurnCandidate("runner");
    const alternative = candidate("runner.undispositioned", "runner");
    const schedulerContext = context("runner", [alternative, endTurn]);
    schedulerContext.input.playerView.own.clicks = 2;

    expect(() =>
      runPlanScheduler({
        context: schedulerContext,
        registry: createSidePlanRegistry({
          side: "runner",
          priorityPolicy: RUNNER_PLAN_PRIORITY_POLICY,
          modules: [
            module(
              "runner",
              "runner.complete_turn",
              "P5",
              endTurn,
              -10_000,
              "turn_flow.end_turn",
            ),
          ],
        }),
        resolveEngineWindow: () => undefined,
      }),
    ).toThrow(
      expect.objectContaining({
        code: "end_turn_with_usable_capacity",
        context: expect.objectContaining({
          unresolvedActionIds: [alternative.actionId],
        }),
      }),
    );
  });

  it.each([
    ["runner", "assessment_unknown", RUNNER_PLAN_PRIORITY_POLICY],
    ["corp", "assessment_unknown", CORP_PLAN_PRIORITY_POLICY],
  ] as const)(
    "rejects %s EndTurn with clicks remaining when every alternative is %s",
    (side, disposition, policy) => {
      const endTurn = standardEndTurnCandidate(side);
      const alternative = candidate(`${side}.alternative`, side);
      const schedulerContext = context(side, [alternative, endTurn]);
      schedulerContext.input.playerView.own.clicks = 2;
      schedulerContext.actionDispositions = [
        {
          actionId: alternative.actionId,
          disposition,
          ownerModuleId: `${side}.economy`,
          evidenceCode:
            disposition === "assessment_unknown"
              ? "test_alternative_assessment_is_unknown"
              : "test_alternative_is_nonproductive",
        },
      ];
      const dispositionOwner = module(
        side,
        `${side}.economy`,
        "P5",
        alternative,
      );
      dispositionOwner.discover = () => [];

      expect(() =>
        runPlanScheduler({
          context: schedulerContext,
          registry: createSidePlanRegistry({
            side,
            priorityPolicy: policy,
            modules: [
              dispositionOwner,
              module(
                side,
                `${side}.complete_turn`,
                "P5",
                endTurn,
                -10_000,
                "turn_flow.end_turn",
              ),
            ],
          }),
          resolveEngineWindow: () => undefined,
        }),
      ).toThrow(
        expect.objectContaining({
          code: "end_turn_with_usable_capacity",
        }),
      );
    },
  );

  it.each(["corp.economy", "corp.hand_development"] as const)(
    "allows a known productive route while an assessment remains unknown under %s",
    (unknownOwnerModuleId) => {
      const known = candidate("corp.known", "corp");
      const unknown = candidate("corp.unknown", "corp");
      const schedulerContext = context("corp", [known, unknown]);
      schedulerContext.actionDispositions = [
        {
          actionId: unknown.actionId,
          disposition: "assessment_unknown",
          ownerModuleId: unknownOwnerModuleId,
          evidenceCode: "test_unknown_sibling",
        },
      ];
      const modules = [module("corp", "corp.economy", "P6", known)];
      if (unknownOwnerModuleId !== "corp.economy") {
        const unknownOwner = module(
          "corp",
          unknownOwnerModuleId,
          "P5",
          unknown,
        );
        unknownOwner.discover = () => [];
        modules.push(unknownOwner);
      }

      const result = runPlanScheduler({
        context: schedulerContext,
        registry: createSidePlanRegistry({
          side: "corp",
          priorityPolicy: CORP_PLAN_PRIORITY_POLICY,
          modules,
        }),
        resolveEngineWindow: () => undefined,
      });

      expect(result.lane).toBe("plan");
      if (result.lane !== "plan") throw new Error("Expected plan lane.");
      expect(result.route.head.actionId).toBe(known.actionId);
    },
  );

  it("accepts early EndTurn only for the structurally proven terminal-win plan", () => {
    const endTurn = standardEndTurnCandidate();
    const schedulerContext = context("runner", [endTurn]);
    schedulerContext.input.playerView.own.clicks = 1;
    schedulerContext.input.playerView.opponent.deckCount = 0;
    const terminal = module(
      "runner",
      "runner.secure_terminal_win",
      "P1",
      endTurn,
      1,
      "turn_flow.end_turn",
    );
    const baseMaterialize = terminal.materialize;
    terminal.materialize = (instance, planAssessment, schedulerContext) => ({
      ...baseMaterialize(instance, planAssessment, schedulerContext),
      earlyEndTurnJustification: {
        kind: "rules_proven_terminal_win",
        terminalCondition: "corp_empty_rd_mandatory_draw",
      },
    });

    const result = runPlanScheduler({
      context: schedulerContext,
      registry: createSidePlanRegistry({
        side: "runner",
        priorityPolicy: RUNNER_PLAN_PRIORITY_POLICY,
        modules: [terminal],
      }),
      resolveEngineWindow: () => undefined,
    });

    expect(result.lane === "plan" && result.route.head.actionId).toBe(
      endTurn.actionId,
    );
  });

  it("rejects a typed terminal-win claim when the rule state does not prove it", () => {
    const endTurn = standardEndTurnCandidate();
    const schedulerContext = context("runner", [endTurn]);
    schedulerContext.input.playerView.own.clicks = 1;
    const terminal = module(
      "runner",
      "runner.secure_terminal_win",
      "P1",
      endTurn,
      1,
      "turn_flow.end_turn",
    );
    const baseMaterialize = terminal.materialize;
    terminal.materialize = (instance, planAssessment, schedulerContext) => ({
      ...baseMaterialize(instance, planAssessment, schedulerContext),
      earlyEndTurnJustification: {
        kind: "rules_proven_terminal_win",
        terminalCondition: "corp_empty_rd_mandatory_draw",
      },
    });

    expect(() =>
      runPlanScheduler({
        context: schedulerContext,
        registry: createSidePlanRegistry({
          side: "runner",
          priorityPolicy: RUNNER_PLAN_PRIORITY_POLICY,
          modules: [terminal],
        }),
        resolveEngineWindow: () => undefined,
      }),
    ).toThrow(
      expect.objectContaining({ code: "end_turn_with_usable_capacity" }),
    );
  });

  it("accepts early EndTurn for an exact explicitly rejected restricted-run capacity", () => {
    const endTurn = standardEndTurnCandidate();
    const restrictedRun = {
      ...candidate("restricted-run"),
      actionType: "start_run",
      semanticActionType: "run.start",
      sourceKind: "card" as const,
    };
    const schedulerContext = context("runner", [restrictedRun, endTurn]);
    schedulerContext.input.playerView.own.clicks = 1;
    schedulerContext.actionDispositions = [
      {
        actionId: restrictedRun.actionId,
        disposition: "explicitly_nonproductive",
        ownerModuleId: "runner.defense_and_recovery",
        evidenceCode: "restricted_run_is_below_required_hand_buffer",
      },
    ];
    const defense = module(
      "runner",
      "runner.defense_and_recovery",
      "P5",
      endTurn,
      1,
      "turn_flow.end_turn",
    );
    const baseMaterialize = defense.materialize;
    defense.materialize = (instance, planAssessment, schedulerContext) => ({
      ...baseMaterialize(instance, planAssessment, schedulerContext),
      earlyEndTurnJustification: {
        kind: "forgo_restricted_capacity",
        capacityKind: "zero_click_non_basic_run_only",
        explicitlyNonproductiveActionIds: [restrictedRun.actionId],
      },
    });

    const result = runPlanScheduler({
      context: schedulerContext,
      registry: createSidePlanRegistry({
        side: "runner",
        priorityPolicy: RUNNER_PLAN_PRIORITY_POLICY,
        modules: [defense],
      }),
      resolveEngineWindow: () => undefined,
    });

    expect(result.lane === "plan" && result.route.head.actionId).toBe(
      endTurn.actionId,
    );
  });

  it("accepts early Runner EndTurn for an empty Stack only after every voluntary route is owner-rejected", () => {
    const credit = candidate("credit");
    const endTurn = standardEndTurnCandidate();
    const schedulerContext = context("runner", [credit, endTurn]);
    schedulerContext.input.playerView.own.clicks = 2;
    schedulerContext.input.playerView.own.stackOrRdCount = 0;
    schedulerContext.actionDispositions = [
      {
        actionId: credit.actionId,
        disposition: "explicitly_nonproductive",
        ownerModuleId: "runner.defense_and_recovery",
        evidenceCode:
          "runner_basic_credit_rejected_visible_liquidity_demand_satisfied",
      },
    ];
    const defense = module(
      "runner",
      "runner.defense_and_recovery",
      "P5",
      endTurn,
      1,
      "turn_flow.end_turn",
    );
    const baseMaterialize = defense.materialize;
    defense.materialize = (instance, planAssessment, currentContext) => ({
      ...baseMaterialize(instance, planAssessment, currentContext),
      earlyEndTurnJustification: {
        kind: "forgo_exhausted_runner_capacity",
        capacityKind: "empty_stack_all_voluntary_routes_rejected",
        explicitlyNonproductiveActionIds: [credit.actionId],
      },
    });

    const result = runPlanScheduler({
      context: schedulerContext,
      registry: createSidePlanRegistry({
        side: "runner",
        priorityPolicy: RUNNER_PLAN_PRIORITY_POLICY,
        modules: [defense],
      }),
      resolveEngineWindow: () => undefined,
    });

    expect(result.lane === "plan" && result.route.head.actionId).toBe(
      endTurn.actionId,
    );
  });

  it("accepts match-point deck-pressure waiting only with a favorable exact deck race and no owner-accepted route", () => {
    const credit = candidate("credit");
    const endTurn = standardEndTurnCandidate();
    const schedulerContext = context("runner", [credit, endTurn]);
    schedulerContext.input.playerView.own = {
      ...schedulerContext.input.playerView.own,
      clicks: 2,
      agendaPoints: 6,
      stackOrRdCount: 13,
    };
    schedulerContext.input.playerView.opponent.deckCount = 13;
    schedulerContext.input.playerView.agendaPointsToWin = 7;
    schedulerContext.actionDispositions = [
      {
        actionId: credit.actionId,
        disposition: "explicitly_nonproductive",
        ownerModuleId: "runner.defense_and_recovery",
        evidenceCode:
          "runner_basic_credit_rejected_visible_liquidity_demand_satisfied",
      },
    ];
    const defense = module(
      "runner",
      "runner.defense_and_recovery",
      "P5",
      endTurn,
      1,
      "turn_flow.end_turn",
    );
    const baseMaterialize = defense.materialize;
    defense.materialize = (instance, planAssessment, currentContext) => ({
      ...baseMaterialize(instance, planAssessment, currentContext),
      earlyEndTurnJustification: {
        kind: "forgo_terminal_deck_pressure_capacity",
        capacityKind:
          "match_point_favorable_deck_race_all_voluntary_routes_rejected",
        explicitlyNonproductiveActionIds: [credit.actionId],
      },
    });

    const result = runPlanScheduler({
      context: schedulerContext,
      registry: createSidePlanRegistry({
        side: "runner",
        priorityPolicy: RUNNER_PLAN_PRIORITY_POLICY,
        modules: [defense],
      }),
      resolveEngineWindow: () => undefined,
    });

    expect(result.lane === "plan" && result.route.head.actionId).toBe(
      endTurn.actionId,
    );
  });

  it.each([
    ["not at match point", 5, 13, 5],
    ["no favorable deck race", 6, 5, 6],
    ["opponent already decked", 6, 13, 0],
  ] as const)(
    "rejects match-point deck-pressure waiting when %s",
    (_label, agendaPoints, runnerDeckCount, corpDeckCount) => {
      const credit = candidate("credit");
      const endTurn = standardEndTurnCandidate();
      const schedulerContext = context("runner", [credit, endTurn]);
      schedulerContext.input.playerView.own = {
        ...schedulerContext.input.playerView.own,
        clicks: 2,
        agendaPoints,
        stackOrRdCount: runnerDeckCount,
      };
      schedulerContext.input.playerView.opponent.deckCount = corpDeckCount;
      schedulerContext.input.playerView.agendaPointsToWin = 7;
      schedulerContext.actionDispositions = [
        {
          actionId: credit.actionId,
          disposition: "explicitly_nonproductive",
          ownerModuleId: "runner.defense_and_recovery",
          evidenceCode: "runner_credit_has_no_bound_need",
        },
      ];
      const defense = module(
        "runner",
        "runner.defense_and_recovery",
        "P5",
        endTurn,
        1,
        "turn_flow.end_turn",
      );
      const baseMaterialize = defense.materialize;
      defense.materialize = (instance, planAssessment, currentContext) => ({
        ...baseMaterialize(instance, planAssessment, currentContext),
        earlyEndTurnJustification: {
          kind: "forgo_terminal_deck_pressure_capacity",
          capacityKind:
            "match_point_favorable_deck_race_all_voluntary_routes_rejected",
          explicitlyNonproductiveActionIds: [credit.actionId],
        },
      });

      expect(() =>
        runPlanScheduler({
          context: schedulerContext,
          registry: createSidePlanRegistry({
            side: "runner",
            priorityPolicy: RUNNER_PLAN_PRIORITY_POLICY,
            modules: [defense],
          }),
          resolveEngineWindow: () => undefined,
        }),
      ).toThrow(
        expect.objectContaining({ code: "end_turn_with_usable_capacity" }),
      );
    },
  );

  it.each([
    ["runner", RUNNER_PLAN_PRIORITY_POLICY],
    ["corp", CORP_PLAN_PRIORITY_POLICY],
  ] as const)(
    "rejects early %s EndTurn even when every normal action is explicitly nonproductive",
    (side, policy) => {
      const credit = candidate("credit", side);
      const endTurn = standardEndTurnCandidate(side);
      const schedulerContext = context(side, [credit, endTurn]);
      schedulerContext.input.playerView.own.clicks = 1;
      schedulerContext.actionDispositions = [
        {
          actionId: credit.actionId,
          disposition: "explicitly_nonproductive",
          ownerModuleId: `${side}.economy`,
          evidenceCode: `${side}_basic_credit_rejected_visible_liquidity_demand_satisfied`,
        },
      ];
      const economy = module(side, `${side}.economy`, "P6", credit);
      economy.discover = () => [];
      const completion = module(
        side,
        `${side}.complete_turn`,
        "P6",
        endTurn,
        -10_000,
        "turn_flow.end_turn",
      );
      expect(() =>
        runPlanScheduler({
          context: schedulerContext,
          registry: createSidePlanRegistry({
            side,
            priorityPolicy: policy,
            modules: [economy, completion],
          }),
          resolveEngineWindow: () => undefined,
        }),
      ).toThrow(
        expect.objectContaining({ code: "end_turn_with_usable_capacity" }),
      );
    },
  );

  it("rejects incomplete or ambiguous nonproductive action dispositions", () => {
    const action = candidate("credit");
    const endTurn = {
      ...candidate("end"),
      actionType: "end_turn",
      semanticActionType: "turn_flow.end_turn",
      sourceKind: "game_rule" as const,
    };
    const registry = createSidePlanRegistry({
      side: "runner",
      priorityPolicy: RUNNER_PLAN_PRIORITY_POLICY,
      modules: [module("runner", "runner.economy", "P5", action)],
    });
    const valid = {
      actionId: action.actionId,
      disposition: "explicitly_nonproductive" as const,
      ownerModuleId: "runner.economy" as const,
      evidenceCode: "credit_need_closed",
    };
    const invalidCases: Array<{
      candidates: ActionSemanticCandidate[];
      dispositions: NonNullable<PlanSchedulerContext["actionDispositions"]>;
    }> = [
      {
        candidates: [action],
        dispositions: [{ ...valid, actionId: "missing-action" }],
      },
      {
        candidates: [action],
        dispositions: [valid, valid],
      },
      {
        candidates: [action],
        dispositions: [{ ...valid, ownerModuleId: "runner.pressure" }],
      },
      {
        candidates: [action],
        dispositions: [{ ...valid, evidenceCode: " " }],
      },
      {
        candidates: [endTurn],
        dispositions: [{ ...valid, actionId: endTurn.actionId }],
      },
    ];

    for (const invalidCase of invalidCases) {
      const schedulerContext = context("runner", invalidCase.candidates);
      schedulerContext.actionDispositions = invalidCase.dispositions;
      expect(() =>
        runPlanScheduler({
          context: schedulerContext,
          registry,
          resolveEngineWindow: () => undefined,
        }),
      ).toThrow(
        expect.objectContaining({
          code: "missing_plan_module_coverage",
        }),
      );
    }
  });

  it("keeps mandatory engine windows ahead of voluntary discovery", () => {
    const action = candidate("mandatory-choice");
    const discover = vi.fn(() => [proposal("runner", "runner.economy")]);
    const planModule = module("runner", "runner.economy", "P5", action);
    planModule.discover = discover;
    const result = runPlanScheduler({
      context: context("runner", [action]),
      registry: createSidePlanRegistry({
        side: "runner",
        priorityPolicy: RUNNER_PLAN_PRIORITY_POLICY,
        modules: [planModule],
      }),
      resolveEngineWindow: (schedulerContext) => ({
        actionId: "mandatory-choice",
        reasonCode: "mandatory_choice",
        origin: {
          rootPlanInstanceId: "rules",
          leafPlanInstanceId: "rules",
          side: "runner",
          windowKind: "mandatory_choice",
          windowId: "choice-1",
          stateVersion: schedulerContext.input.playerView.stateVersion,
          timingPoint: schedulerContext.input.playerView.timingPoint,
        },
      }),
    });

    expect(result.lane).toBe("engine_window");
    expect(discover).not.toHaveBeenCalled();
  });

  it("selects an exact support leaf with the validated priority of its persistent parent", () => {
    const credit = candidate("corp-credit", "corp");
    const competingSetup = candidate("corp-competing-setup", "corp");
    const parentInstanceId = planInstanceIdForProposal(
      proposal("corp", "corp.score_agenda"),
    );

    const parent = module("corp", "corp.score_agenda", "P4", credit, 1);
    parent.assess = (instance) => ({
      ...assessment(instance.instanceId, "corp", "P4"),
      readiness: "executable_with_support",
      feasibility: {
        currentRouteHeadPossible: false,
        projectedActionCount: 2,
        opponentCanReact: true,
        confidence: "belief_supported",
      },
      resourceGaps: [
        {
          needId: "score-funding",
          capability: "credits",
          minimum: 1,
          available: 0,
          deadline: "multi_turn",
        },
      ],
    });

    const support = module("corp", "corp.economy", "P6", credit, 1);
    support.discover = () => [
      {
        ...proposal("corp", "corp.economy"),
        dedupeKey: "score-funding",
        parentInstanceId,
        parentNeedId: "score-funding",
      },
    ];
    const competitor = module(
      "corp",
      "corp.hand_and_agenda_management",
      "P5",
      competingSetup,
      1,
    );

    const result = runPlanScheduler({
      context: context("corp", [credit, competingSetup]),
      registry: createSidePlanRegistry({
        side: "corp",
        priorityPolicy: CORP_PLAN_PRIORITY_POLICY,
        modules: [parent, support, competitor],
      }),
      resolveEngineWindow: () => undefined,
    });

    expect(result.lane).toBe("plan");
    if (result.lane !== "plan") throw new Error("Expected plan lane.");
    expect(result.route.head.actionId).toBe(credit.actionId);
    expect(result.selectedAssessment.priorityValidation.effectiveClass).toBe(
      "P4",
    );
    expect(
      result.selectedAssessment.priorityValidation.delegatedFromPlanInstanceId,
    ).toBe(parentInstanceId);
    expect(result.selectedAssessment.priorityValidation.needId).toBe(
      "score-funding",
    );
    expect(result.portfolio.rootForegroundInstanceId).toBe(parentInstanceId);
    const executor = result.portfolio.instances.find(
      (instance) => instance.instanceId === result.portfolio.executorInstanceId,
    )!;
    expect(executor).toMatchObject({
      moduleId: support.moduleId,
      dedupeKey: "score-funding",
      parentInstanceId,
      parentNeedId: "score-funding",
    });
    expect(result.route.planInstanceId).toBe(executor.instanceId);
    expect(
      result.portfolio.instances.find(
        (instance) => instance.instanceId === parentInstanceId,
      )?.openNeedIds,
    ).toEqual(["score-funding"]);
  });

  it("does not delegate parent priority to a provider for a different need", () => {
    const credit = candidate("corp-credit", "corp");
    const competingSetup = candidate("corp-competing-setup", "corp");
    const parentInstanceId = planInstanceIdForProposal(
      proposal("corp", "corp.score_agenda"),
    );
    const parent = module("corp", "corp.score_agenda", "P4", credit, 1);
    parent.assess = (instance) => ({
      ...assessment(instance.instanceId, "corp", "P4"),
      readiness: "executable_with_support",
      feasibility: {
        currentRouteHeadPossible: false,
        projectedActionCount: 2,
        opponentCanReact: true,
        confidence: "belief_supported",
      },
      resourceGaps: [
        {
          needId: "score-funding",
          capability: "credits",
          minimum: 1,
          available: 0,
          deadline: "multi_turn",
        },
      ],
    });
    const foreignSupport = module("corp", "corp.economy", "P4", credit, 1);
    foreignSupport.discover = () => [
      {
        ...proposal("corp", "corp.economy"),
        dedupeKey: "foreign-funding",
        parentInstanceId,
        parentNeedId: "foreign-funding",
      },
    ];
    const competitor = module(
      "corp",
      "corp.hand_and_agenda_management",
      "P5",
      competingSetup,
      1,
    );

    const result = runPlanScheduler({
      context: context("corp", [credit, competingSetup]),
      registry: createSidePlanRegistry({
        side: "corp",
        priorityPolicy: CORP_PLAN_PRIORITY_POLICY,
        modules: [parent, foreignSupport, competitor],
      }),
      resolveEngineWindow: () => undefined,
    });

    expect(result.lane).toBe("plan");
    if (result.lane !== "plan") throw new Error("Expected plan lane.");
    expect(result.route.head.actionId).toBe(competingSetup.actionId);
    expect(result.selectedAssessment.priorityValidation.effectiveClass).toBe(
      "P5",
    );
  });

  it("rejects two resident provider plans for the same exact parent need", () => {
    const credit = candidate("corp-credit", "corp");
    const parentInstanceId = planInstanceIdForProposal(
      proposal("corp", "corp.score_agenda"),
    );
    const parent = module("corp", "corp.score_agenda", "P4", credit, 1);
    parent.assess = (instance) => ({
      ...assessment(instance.instanceId, "corp", "P4"),
      readiness: "executable_with_support",
      feasibility: {
        currentRouteHeadPossible: false,
        projectedActionCount: 2,
        opponentCanReact: true,
        confidence: "belief_supported",
      },
      resourceGaps: [
        {
          needId: "score-funding",
          capability: "credits",
          minimum: 1,
          available: 0,
          deadline: "multi_turn",
        },
      ],
    });
    const economySupport = module("corp", "corp.economy", "P6", credit, 1);
    economySupport.discover = () => [
      {
        ...proposal("corp", "corp.economy"),
        dedupeKey: "score-funding-economy",
        parentInstanceId,
        parentNeedId: "score-funding",
      },
    ];
    const alternateSupport = module(
      "corp",
      "corp.parent_support",
      "P6",
      credit,
      1,
    );
    alternateSupport.discover = () => [
      {
        ...proposal("corp", "corp.parent_support"),
        dedupeKey: "score-funding-alternate",
        parentInstanceId,
        parentNeedId: "score-funding",
      },
    ];

    expect(() =>
      runPlanScheduler({
        context: context("corp", [credit]),
        registry: createSidePlanRegistry({
          side: "corp",
          priorityPolicy: CORP_PLAN_PRIORITY_POLICY,
          modules: [parent, economySupport, alternateSupport],
        }),
        resolveEngineWindow: () => undefined,
      }),
    ).toThrowError(
      expect.objectContaining({
        name: "PlanResolutionFailure",
        code: "invalid_support_graph",
      }),
    );
  });

  it("keeps an executable P1 parent ahead of a P4 parent's exact funding child", () => {
    const fundingCredit = candidate("corp-credit", "corp");
    const terminalAction = candidate("corp-terminal-score", "corp");
    const development = {
      ...proposal("corp", "corp.score_agenda"),
      dedupeKey: "development-score",
    };
    const supportParentInstanceId = planInstanceIdForProposal(development);
    const supportParent = module(
      "corp",
      "corp.score_agenda",
      "P4",
      fundingCredit,
      1,
    );
    supportParent.discover = () => [development];
    supportParent.assess = (instance) => ({
      ...assessment(instance.instanceId, "corp", "P4"),
      readiness: "executable_with_support",
      feasibility: {
        currentRouteHeadPossible: false,
        projectedActionCount: 2,
        opponentCanReact: true,
        confidence: "belief_supported",
      },
      resourceGaps: [
        {
          needId: "development-score-funding",
          capability: "credits",
          minimum: 1,
          available: 0,
          deadline: "multi_turn",
        },
      ],
    });
    const support = module("corp", "corp.economy", "P5", fundingCredit, 1);
    support.discover = () => [
      {
        ...proposal("corp", "corp.economy"),
        dedupeKey: "development-score-funding",
        parentInstanceId: supportParentInstanceId,
        parentNeedId: "development-score-funding",
      },
    ];
    const terminalParent = module(
      "corp",
      "corp.terminal_score",
      "P1",
      terminalAction,
      1,
    );

    const result = runPlanScheduler({
      context: context("corp", [fundingCredit, terminalAction]),
      registry: createSidePlanRegistry({
        side: "corp",
        priorityPolicy: CORP_PLAN_PRIORITY_POLICY,
        modules: [supportParent, support, terminalParent],
      }),
      resolveEngineWindow: () => undefined,
    });

    expect(result.lane).toBe("plan");
    if (result.lane !== "plan") throw new Error("Expected plan lane.");
    expect(result.route.head.actionId).toBe(terminalAction.actionId);
    expect(result.selectedAssessment.priorityValidation.effectiveClass).toBe(
      "P1",
    );
    const terminalId = planInstanceIdForProposal(
      proposal("corp", terminalParent.moduleId),
    );
    expect(result.portfolio.rootForegroundInstanceId).toBe(terminalId);
    expect(result.portfolio.executorInstanceId).toBe(terminalId);
    expect(result.route.planInstanceId).toBe(terminalId);
    expect(
      result.portfolio.instances.find(
        (instance) => instance.instanceId === supportParentInstanceId,
      )?.openNeedIds,
    ).toEqual(["development-score-funding"]);
  });
});

let plannerNativeInputs:
  | Map<string, AiDecisionInputWithDeckCapabilities>
  | undefined;

/** These tests modify independent copies of native inputs, not the native
 * scenario states. Build the unchanged 53-scenario source once per file. */
function plannerNativeInput(
  scenarioId: string,
): AiDecisionInputWithDeckCapabilities {
  plannerNativeInputs ??= new Map(
    buildRealEngineDecisionCorpusScenarios().map((entry) => [
      entry.scenarioId,
      entry.input,
    ]),
  );
  const input = plannerNativeInputs.get(scenarioId);
  if (!input) throw new Error(`Missing native planner fixture ${scenarioId}.`);
  return structuredClone(input);
}

function turnPlannerFixture(
  side: Side,
  actionType: "gain_credit" | "draw_card",
  creditCost?: number,
  sourceInput?: AiDecisionInputWithDeckCapabilities,
) {
  const scenarioId =
    side === "corp"
      ? "corp_real_basic_economy_draw"
      : actionType === "gain_credit"
        ? "runner_real_low_credits"
        : "runner_real_empty_hand_draw";
  const inputForCase = sourceInput ?? plannerNativeInput(scenarioId);
  const action = inputForCase?.legalActions.find(
    (entry) => entry.type === actionType,
  );
  if (!inputForCase || !action)
    throw new Error(`Missing ${scenarioId} ${actionType} fixture.`);
  const input: AiDecisionInputWithDeckCapabilities = {
    ...inputForCase,
    legalActions: [action],
  };
  const rulesContext = input.planningRulesContext;
  const stateIdentity = input.planningStateIdentity;
  if (!rulesContext || !stateIdentity)
    throw new Error("Missing planning contracts.");
  const projected = buildActionSemanticCandidates({
    legalActions: [action],
    observerSide: side,
    stateVersion: stateIdentity.stateVersion,
  })[0]!;
  const candidate =
    creditCost === undefined
      ? projected
      : { ...projected, costProfile: { ...projected.costProfile, creditCost } };
  const context = {
    input,
    turnKey: `${side}:turn:${input.playerView.turnSerial}`,
    actionCandidates: [candidate],
  };
  const registry = createSidePlanRegistry({
    side,
    priorityPolicy:
      side === "corp" ? CORP_PLAN_PRIORITY_POLICY : RUNNER_PLAN_PRIORITY_POLICY,
    modules: [
      module(
        side,
        `${side}.economy`,
        "P5",
        candidate,
        1,
        candidate.semanticActionType,
      ),
    ],
  });
  const runtimeResult = runPlanScheduler({
    context,
    registry,
    resolveEngineWindow: () => undefined,
  });
  if (runtimeResult.lane !== "plan") throw new Error("Expected plan lane.");
  const preparePlanner =
    side === "corp" ? prepareCorpTurnPlanner : prepareRunnerTurnPlanner;
  const prepared = preparePlanner({
    input,
    context,
    registry,
    runtimeResult,
    selectedChoicesForDecision: () => undefined,
    authorityMode: "cutover",
  });
  if (!prepared) throw new Error("Expected prepared TurnPlanner.");
  return {
    input,
    prepared,
    planner: prepared.finish(),
    portfolio: runtimeResult.portfolio,
    rulesContext,
    stateIdentity,
    candidates: [candidate],
    runtimeInstanceId: "test-turn-planner",
  };
}

function module(
  side: Side,
  moduleId: PlanModule["moduleId"],
  priorityClass: PriorityClass,
  routeCandidate: ActionSemanticCandidate,
  stepValue = 1,
  requiredSemanticType = "economy.gain_credit",
): PlanModule {
  return {
    side,
    moduleId,
    discover: () => [proposal(side, moduleId)],
    assess: (instance) => assessment(instance.instanceId, side, priorityClass),
    materialize: () => ({
      step: {
        stepId: "execute",
        capability: {
          capabilityId: "execute",
          semanticActionTypes: [requiredSemanticType],
        },
        purpose: "test",
      },
      candidates: [{ candidate: routeCandidate, stepValue }],
    }),
  };
}

function proposal(
  side: Side,
  moduleId: PlanProposal["moduleId"],
): PlanProposal {
  return {
    moduleId,
    moduleVersion: "1",
    dedupeKey: "general",
    side,
    strategyLineIds: [],
    executionClass: "development_project",
    initialViability: "ready",
    persistencePolicy: "sticky_goal",
    retentionPolicy: {
      blockedStateVersionTtl: 2,
      dormantStateVersionTtl: 2,
      completedHistoryStateVersionTtl: 2,
      abandonWhenTargetMissing: false,
      protectedWhileNeedOpen: true,
      protectedWhileCommitted: true,
    },
    phase: "execute",
    milestone: "start",
    moduleState: {},
    blockers: [],
    resumeConditions: [],
    completionConditions: [],
    abandonmentConditions: [],
    evidenceRefs: [{ code: "test", source: "visible_state" }],
  };
}

function assessment(
  instanceId: string,
  side: Side,
  priorityClass: PriorityClass,
): PlanAssessment {
  const reason = {
    P1: "terminal_win",
    P2: "survival_threat",
    P3: "expiring_conversion",
    P4: "strategic_campaign",
    P5: "development_need",
    P6: "neutral_progress",
  } as const;
  return {
    instanceId,
    side,
    priorityClaim: {
      requestedClass: priorityClass,
      reasonCode: reason[priorityClass],
      horizon: priorityClass === "P3" ? "current_turn" : "multi_turn",
      ...(priorityClass === "P1" || priorityClass === "P2"
        ? {
            witness: {
              kind:
                priorityClass === "P1"
                  ? ("terminal_path" as const)
                  : ("survival_threat" as const),
              evidenceCode: "visible",
              guarantee: "visible_state_forced" as const,
            },
          }
        : {}),
    },
    intentFit:
      priorityClass === "P4" || priorityClass === "P5" ? "aligned" : "none",
    readiness: "executable_now",
    feasibility: {
      currentRouteHeadPossible: true,
      projectedActionCount: 1,
      opponentCanReact: false,
      confidence: "visible_state_forced",
    },
    resourceGaps: [],
    expectedOutcome: {
      outcomeKind: "progress",
      minimumValue: 1,
      expectedValue: 1,
      maximumValue: 1,
      terminal: false,
      guarantee: "visible_state_forced",
    },
    continuity: {
      isCurrentForeground: false,
      sameObjectiveAsForeground: false,
      switchingCost: 0,
      progressAtRisk: 0,
    },
    blockers: [],
    withinClassValue: 10,
    evidenceCodes: ["test"],
  };
}

function context(
  side: Side,
  actionCandidates: ActionSemanticCandidate[],
): PlanSchedulerContext {
  return {
    input: {
      side,
      decisionId: "test:1",
      seed: "seed",
      profileId: "test",
      legalActions: actionCandidates.map((candidate) => ({
        actionId: candidate.actionId,
        type: candidate.actionType,
        side,
        timingPoint: `${side}_action.main`,
        expiresAtStateVersion: 10,
        source:
          candidate.sourceKind === "basic_action"
            ? "basic_action"
            : candidate.sourceKind,
        costs: [],
      })),
      playerView: {
        rulesFormatId: "unlimited",
        rulesFormatRevision: "classic-2026-12-06",
        stateVersion: 10,
        timingPoint: `${side}_action.main`,
        own: { clicks: 0 },
        opponent: { deckCount: 1 },
      },
    } as unknown as AiDecisionInput,
    actionCandidates,
    turnKey: `${side}:1`,
  };
}

function standardEndTurnCandidate(
  side: Side = "runner",
): ActionSemanticCandidate {
  return {
    ...candidate(`${side}.end_turn`, side),
    actionType: "end_turn",
    legalActionRef: {
      actionId: `${side}.end_turn`,
      actionType: "end_turn",
      originalPayloadKeys: [],
    },
    sourceKind: "game_rule",
    semanticActionType: "turn_flow.end_turn",
  };
}

function candidate(
  actionId: string,
  side: Side = "runner",
): ActionSemanticCandidate {
  return {
    actionId,
    actionType: "gain_credit",
    actorSide: side,
    legalActionRef: {
      actionId,
      actionType: "gain_credit",
      originalPayloadKeys: [],
    },
    stateVersion: 10,
    sourceKind: "basic_action",
    abilityBindingMethod: "unresolved",
    semanticActionType: "economy.gain_credit",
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
