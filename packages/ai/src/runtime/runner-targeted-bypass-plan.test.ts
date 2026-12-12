import { expectedPlanId } from "../test-fixtures/expected-plan-id.test-support";
import { instantiatePlanProposal } from "../plans/plan-instance";
import type { PlanInstance, PlanModuleId } from "../plans/plan-kernel-types";
import { syntheticCardDefinitionId } from "@netgrid/engine/test-fixtures/synthetic-card-definition-id";
import type {
  AiDecisionInput,
  LegalAction,
  VisibleCard,
} from "@netgrid/shared";
import { withEffectiveRunQuote } from "../effective-run-quote.test-support";
import { afterEach, describe, expect, it } from "vitest";

import type { ActionSemanticCandidate } from "../action-semantic-candidate-types";
import {
  rememberResidentPlanPortfolio,
  resetResidentPlanPortfolioMemory,
} from "../plans/resident-plan-portfolio-memory";
import type { ResidentPlanPortfolio } from "../plans/resident-plan-portfolio";
import {
  isRunnerTargetedBypassHideChoice,
  selectedRunnerTargetedBypassChoiceOptionId,
  selectedRunnerTargetedBypassHideChoiceOptionId,
} from "../runner/run-window/runner-targeted-bypass-choice";
import {
  runnerActionRequiresTargetedBypassPlan,
  runnerDefinitionRequiresTargetedBypassPlan,
  runnerGenericDevelopmentMayOwnAction,
  runnerTargetedBypassPlanCommitment,
  type RunnerTargetedBypassChoiceContinuation,
} from "../runner/run-window/runner-targeted-bypass-plan";
import { bindSelectedRunnerTargetedPreparationChoiceContinuation } from "../run-analysis/runner-run-preparation-choice-binding";
import { selectedChoicesForDecision } from "./selected-choices-for-decision";

afterEach(() => {
  resetResidentPlanPortfolioMemory();
});

describe("Runner targeted-bypass plan admission", () => {
  it("keeps Social Engineering out of generic development, including definition-only funding states", () => {
    const candidate = socialEngineeringCandidate(1);

    expect(runnerActionRequiresTargetedBypassPlan(candidate)).toBe(true);
    expect(runnerGenericDevelopmentMayOwnAction(candidate)).toBe(false);
    expect(runnerDefinitionRequiresTargetedBypassPlan(323)).toBe(true);
  });

  it("keeps concrete runner-event runs out of generic development ownership", () => {
    const candidate = {
      actionId: "runner.play.lucidrine-rd",
      actionType: "play_event",
      actorSide: "runner",
      semanticActionType: "play.runner_event",
      runProjectionSummary: {
        serverId: "rd",
        serverKind: "rd",
        source: "legal_action_payload",
        evidence: [],
      },
      functionalEffects: [
        {
          kind: "future_run_effect",
          timing: "action",
          scope: "server",
          target: "make_run",
        },
      ],
    } as unknown as ActionSemanticCandidate;

    expect(runnerActionRequiresTargetedBypassPlan(candidate)).toBe(false);
    expect(runnerGenericDevelopmentMayOwnAction(candidate)).toBe(false);
  });

  it("keeps tag-removal events with incidental draw in defense ownership", () => {
    const candidate = {
      actionId: "runner.play.meat-upgrade",
      actionType: "play_event",
      actorSide: "runner",
      semanticActionType: "tag.remove",
      tagEffectProfile: { acuteTagRemoval: true },
    } as unknown as ActionSemanticCandidate;

    expect(runnerGenericDevelopmentMayOwnAction(candidate)).toBe(false);
  });

  it("admits only a material payoff whose exact bypass turns a proven blocked path into access", () => {
    const commitment = runnerTargetedBypassPlanCommitment({
      input: planningInput({
        ice: [blockingWall("hq-wall")],
        rig: [],
      }),
      candidate: socialEngineeringCandidate(1),
      planTargets: [
        {
          ownerModuleId: "runner.pressure_central",
          ownerDedupeKey: "central:hq",
          serverId: "hq",
          payoffValue: 120,
        },
      ],
    });

    expect(commitment).toMatchObject({
      ownerModuleId: "runner.pressure_central",
      ownerDedupeKey: "central:hq",
      serverId: "hq",
      icePosition: 0,
      visibleIceInstanceId: "hq-wall",
      intendedHiddenAmount: 2,
      guessOutcome: "opponent_choice_unobserved",
    });
  });

  it("rejects unknown cost, weak payoff, a guaranteed guess, and an already reachable basic route", () => {
    const blockedInput = planningInput({
      ice: [blockingWall("hq-wall")],
      rig: [],
    });
    const target = {
      ownerModuleId: "runner.pressure_central" as const,
      ownerDedupeKey: "central:hq",
      serverId: "hq",
      payoffValue: 120,
    };

    expect(
      runnerTargetedBypassPlanCommitment({
        input: blockedInput,
        candidate: socialEngineeringCandidate(undefined),
        planTargets: [target],
      }),
    ).toBeUndefined();
    expect(
      runnerTargetedBypassPlanCommitment({
        input: blockedInput,
        candidate: socialEngineeringCandidate(1),
        planTargets: [{ ...target, payoffValue: 1 }],
      }),
    ).toBeUndefined();
    expect(
      runnerTargetedBypassPlanCommitment({
        input: planningInput({
          credits: 3,
          ice: [blockingWall("hq-wall")],
          rig: [],
        }),
        candidate: socialEngineeringCandidate(1),
        planTargets: [target],
      }),
    ).toBeUndefined();
    expect(
      runnerTargetedBypassPlanCommitment({
        input: planningInput({
          ice: [blockingWall("hq-wall")],
          rig: [pileDriver("runner-fracter")],
        }),
        candidate: socialEngineeringCandidate(1),
        planTargets: [target],
      }),
    ).toBeUndefined();
    expect(
      runnerTargetedBypassPlanCommitment({
        input: planningInput({
          ice: [
            {
              ...blockingWall("hq-wall"),
              known: false,
              rezzed: false,
            },
          ],
          rig: [],
        }),
        candidate: socialEngineeringCandidate(1),
        planTargets: [target],
      }),
    ).toBeUndefined();
  });
});

describe("Runner targeted-bypass resident continuation", () => {
  it("keeps the Corp guess unobserved and materializes the exact planned hide and ICE choices", () => {
    const continuation = targetedContinuation();
    rememberContinuation(continuation);
    const hideInput = choiceInput(11, {
      source:
        "hidden_zone.secret_spend_guess_then_targeted_bypass_run.hide:social-1:11",
      kind: "bid_amount",
      options: [
        { id: "hide_2", label: "2", value: 2 },
        { id: "hide_3", label: "3", value: 3 },
      ],
    });
    const hideChoice = hideInput.playerView.pendingChoice!;
    expect(isRunnerTargetedBypassHideChoice(hideChoice)).toBe(true);
    expect(
      selectedRunnerTargetedBypassHideChoiceOptionId(
        hideInput,
        hideInput.legalActions[0]!,
        hideChoice,
        hideChoice.options,
      ),
    ).toBe("hide_2");
    expect(
      selectedChoicesForDecision(
        hideInput,
        hideInput.legalActions[0]!,
        choiceDependencies(),
      ),
    ).toEqual({
      choiceId: "choice-11",
      selectedOptionIds: ["hide_2"],
    });

    const targetInput = choiceInput(13, {
      source:
        "hidden_zone.secret_spend_guess_then_targeted_bypass_run.target:social-1:13",
      kind: "select_cards",
      options: [
        {
          id: "ice_hq.0",
          label: "HQ ICE 1",
          metadata: { targetServerId: "hq", targetIcePosition: 0 },
        },
        {
          id: "ice_hq.1",
          label: "HQ ICE 2",
          metadata: { targetServerId: "hq", targetIcePosition: 1 },
        },
      ],
    });
    const targetChoice = targetInput.playerView.pendingChoice!;
    expect(
      selectedRunnerTargetedBypassChoiceOptionId(
        targetInput,
        targetInput.legalActions[0]!,
        targetChoice,
        targetChoice.options,
      ),
    ).toBe("ice_hq.1");
    expect(
      selectedRunnerTargetedBypassChoiceOptionId(
        targetInput,
        targetInput.legalActions[0]!,
        targetChoice,
        [...targetChoice.options].reverse(),
      ),
    ).toBe("ice_hq.1");
  });

  it("preserves the exact targeted-bypass origin across an intervening payment-support window", () => {
    rememberContinuation(targetedContinuation(), 12, true);
    const hideInput = choiceInput(13, {
      source:
        "hidden_zone.secret_spend_guess_then_targeted_bypass_run.hide:social-1:13",
      kind: "bid_amount",
      options: [
        { id: "hide_2", label: "2", value: 2 },
        { id: "hide_3", label: "3", value: 3 },
      ],
    });
    hideInput.eventTail = paymentSupportEventTail();
    const hideChoice = hideInput.playerView.pendingChoice!;

    expect(
      selectedRunnerTargetedBypassHideChoiceOptionId(
        hideInput,
        hideInput.legalActions[0]!,
        hideChoice,
        hideChoice.options,
      ),
    ).toBe("hide_2");

    hideInput.eventTail = paymentSupportEventTail().map((event, index) =>
      index === 0
        ? {
            ...event,
            publicPayload: {
              ...event.publicPayload,
              runnerCostPenaltySupportOriginalActionId: "runner.play.other",
            },
          }
        : event,
    );
    expect(() =>
      selectedRunnerTargetedBypassHideChoiceOptionId(
        hideInput,
        hideInput.legalActions[0]!,
        hideChoice,
        hideChoice.options,
      ),
    ).toThrowError("window_origin_missing");
  });

  it("preserves the exact targeted-bypass origin when an unused payment window immediately continues", () => {
    rememberContinuation(targetedContinuation());
    const hideInput = choiceInput(12, {
      source:
        "hidden_zone.secret_spend_guess_then_targeted_bypass_run.hide:social-1:12",
      kind: "bid_amount",
      options: [
        { id: "hide_2", label: "2", value: 2 },
        { id: "hide_3", label: "3", value: 3 },
      ],
    });
    hideInput.eventTail = unusedPaymentSupportEventTail();
    const hideChoice = hideInput.playerView.pendingChoice!;

    expect(
      selectedRunnerTargetedBypassHideChoiceOptionId(
        hideInput,
        hideInput.legalActions[0]!,
        hideChoice,
        hideChoice.options,
      ),
    ).toBe("hide_2");
  });

  it("fails closed for a missing exact option or stale executor continuation", () => {
    rememberContinuation(targetedContinuation());
    const missingOptionInput = choiceInput(13, {
      source:
        "hidden_zone.secret_spend_guess_then_targeted_bypass_run.target:social-1:13",
      kind: "select_cards",
      options: [
        {
          id: "ice_other",
          label: "HQ ICE 1",
          metadata: { targetServerId: "hq", targetIcePosition: 0 },
        },
      ],
    });
    expect(() =>
      selectedRunnerTargetedBypassChoiceOptionId(
        missingOptionInput,
        missingOptionInput.legalActions[0]!,
        missingOptionInput.playerView.pendingChoice!,
        missingOptionInput.playerView.pendingChoice!.options,
      ),
    ).toThrowError("window_origin_missing");

    resetResidentPlanPortfolioMemory();
    rememberContinuation({
      ...targetedContinuation(),
      selectedAtStateVersion: 9,
      plannedAtStateVersion: 9,
    });
    const staleInput = choiceInput(11, {
      source:
        "hidden_zone.secret_spend_guess_then_targeted_bypass_run.hide:social-1:11",
      kind: "bid_amount",
      options: [{ id: "hide_2", label: "2", value: 2 }],
    });
    expect(() =>
      selectedRunnerTargetedBypassHideChoiceOptionId(
        staleInput,
        staleInput.legalActions[0]!,
        staleInput.playerView.pendingChoice!,
        staleInput.playerView.pendingChoice!.options,
      ),
    ).toThrowError("window_origin_missing");

    resetResidentPlanPortfolioMemory();
    const missingInstanceBinding = {
      ...targetedContinuation(),
    } as Partial<RunnerTargetedBypassChoiceContinuation>;
    delete missingInstanceBinding.visibleIceInstanceId;
    rememberContinuation(
      missingInstanceBinding as RunnerTargetedBypassChoiceContinuation,
    );
    const restoredTargetInput = choiceInput(13, {
      source:
        "hidden_zone.secret_spend_guess_then_targeted_bypass_run.target:social-1:13",
      kind: "select_cards",
      options: [
        {
          id: "ice_hq.0",
          label: "HQ ICE 1",
          metadata: { targetServerId: "hq", targetIcePosition: 0 },
        },
        {
          id: "ice_hq.1",
          label: "HQ ICE 2",
          metadata: { targetServerId: "hq", targetIcePosition: 1 },
        },
      ],
    });
    expect(() =>
      selectedRunnerTargetedBypassChoiceOptionId(
        restoredTargetInput,
        restoredTargetInput.legalActions[0]!,
        restoredTargetInput.playerView.pendingChoice!,
        restoredTargetInput.playerView.pendingChoice!.options,
      ),
    ).toThrowError("window_origin_missing");

    resetResidentPlanPortfolioMemory();
    rememberContinuation({
      ...targetedContinuation(),
      sourceDefinitionId: syntheticCardDefinitionId("wrong-definition"),
    } as unknown as RunnerTargetedBypassChoiceContinuation);
    const wrongDefinitionInput = choiceInput(11, {
      source:
        "hidden_zone.secret_spend_guess_then_targeted_bypass_run.hide:social-1:11",
      kind: "bid_amount",
      options: [{ id: "hide_2", label: "2", value: 2 }],
    });
    expect(() =>
      selectedRunnerTargetedBypassHideChoiceOptionId(
        wrongDefinitionInput,
        wrongDefinitionInput.legalActions[0]!,
        wrongDefinitionInput.playerView.pendingChoice!,
        wrongDefinitionInput.playerView.pendingChoice!.options,
      ),
    ).toThrowError("window_origin_missing");
  });

  it("fails immediately when a selected Social Engineering action lacks its pressure commitment", () => {
    const input = planningInput({
      ice: [blockingWall("hq-wall")],
      rig: [],
    });
    const candidate = socialEngineeringCandidate(1);
    expect(() =>
      bindSelectedRunnerTargetedPreparationChoiceContinuation(
        input,
        {
          lane: "plan",
          route: {
            planInstanceId: expectedPlanId("runner.develop_board_and_hand", "unbound-bypass"),
            step: {},
            head: {
              planInstanceId: expectedPlanId("runner.develop_board_and_hand", "unbound-bypass"),
              stepId: "play-social",
              actionId: candidate.actionId,
              actionType: candidate.actionType,
              semanticActionType: candidate.semanticActionType,
              stateVersion: 10,
            },
          },
          portfolio: {
            schemaVersion: "resident-plan-portfolio-v2",
            side: "runner",
            stateVersion: 10,
            executorInstanceId: expectedPlanId("runner.develop_board_and_hand", "unbound-bypass"),
            instances: [
              {
                instanceId: expectedPlanId("runner.develop_board_and_hand", "unbound-bypass"),
                moduleId: "runner.develop_board_and_hand",
                executionState: "executor",
                moduleState: { kind: "development" },
              },
            ],
            completionHistory: [],
            transitions: [],
          },
          diagnostics: [],
        } as unknown as Parameters<
          typeof bindSelectedRunnerTargetedPreparationChoiceContinuation
        >[1],
        [candidate],
      ),
    ).toThrowError("window_origin_missing");
  });
});

function socialEngineeringCandidate(
  creditCost: number | undefined,
): ActionSemanticCandidate {
  return {
    actionId: "runner.play.social-1",
    actionType: "play_event",
    actorSide: "runner",
    semanticActionType: "play.runner_event",
    sourceDefinitionId: 323,
    sourceCardInstanceId: "social-1",
    costProfile: { creditCost },
  } as ActionSemanticCandidate;
}

function planningInput(params: {
  credits?: number;
  ice: VisibleCard[];
  rig: VisibleCard[];
}): AiDecisionInput {
  return {
    side: "runner",
    difficulty: "normal",
    decisionId: "targeted-bypass:10",
    seed: "targeted-bypass",
    profileId: "test",
    actionNumber: 10,
    eventTail: [],
    legalActions: [],
    playerView: {
      rulesFormatId: "unlimited",
      rulesFormatRevision: "classic-2026-12-06",
      stateVersion: 10,
      timingPoint: "runner_action.main",
      winner: null,
      own: {
        credits: params.credits ?? 5,
        rig: params.rig,
      },
      opponent: { credits: 4 },
      traceRulesProfile: "modern_open",
      servers: [{ id: "hq", ice: params.ice, root: [] }],
    },
  } as unknown as AiDecisionInput;
}

function blockingWall(instanceId: string): VisibleCard {
  const ice: VisibleCard = {
    instanceId,
    definitionId: 444,
    title: "Crystal Wall",
    type: "ice",
    subtypes: ["wall"],
    known: true,
    rezzed: true,
    strength: 3,
  };
  return withEffectiveRunQuote(ice, {
    effectiveStrength: 3,
    subroutines: [
      {
        id: `${instanceId}-end-the-run`,
        type: "end_the_run",
        sourceDefinitionId: 444,
        sourceTitle: "Crystal Wall",
      },
    ],
  });
}

function pileDriver(instanceId: string): VisibleCard {
  return {
    instanceId,
    definitionId: 259,
    title: "Pile Driver",
    type: "program",
    subtypes: ["icebreaker", "fracter", "noisy"],
    known: true,
    strength: 7,
  };
}

function targetedContinuation(): RunnerTargetedBypassChoiceContinuation {
  return {
    family: "runner_targeted_bypass",
    kind: "targeted_bypass_run",
    sourceActionId: "runner.play.social-1",
    selectedActionId: "runner.play.social-1",
    sourceCardInstanceId: "social-1",
    sourceDefinitionId: 323,
    plannedAtStateVersion: 10,
    selectedAtStateVersion: 10,
    ownerModuleId: "runner.pressure_central",
    ownerDedupeKey: "central:hq",
    serverId: "hq",
    icePosition: 1,
    visibleIceInstanceId: "hq-wall",
    intendedHiddenAmount: 2,
    guessOutcome: "opponent_choice_unobserved",
    evidenceCodes: ["runner_targeted_bypass_preflight:complete"],
  };
}

function rememberContinuation(
  continuation: RunnerTargetedBypassChoiceContinuation,
  portfolioStateVersion = 10,
  paymentSupportPreempted = false,
): void {
  const input = choiceInput(portfolioStateVersion);
  const owner = currentTargetedPlanInstance(
    "runner.pressure_central",
    "central:hq",
    { kind: "central_pressure", choiceContinuation: continuation },
    portfolioStateVersion,
  );
  owner.executionState = paymentSupportPreempted ? "preempted" : "executor";
  owner.portfolioRole = paymentSupportPreempted ? "background" : "foreground";
  const economy = currentTargetedPlanInstance(
    "runner.economy",
    "runner-portfolio-credit-reserve",
    { kind: "economy" },
    portfolioStateVersion,
  );
  rememberResidentPlanPortfolio(input, {
    schemaVersion: "resident-plan-portfolio-v2",
    side: "runner",
    stateVersion: portfolioStateVersion,
    rootForegroundInstanceId: paymentSupportPreempted
      ? economy.instanceId
      : owner.instanceId,
    executorInstanceId: paymentSupportPreempted
      ? economy.instanceId
      : owner.instanceId,
    instances: [owner, ...(paymentSupportPreempted ? [economy] : [])],
    completionHistory: [],
    transitions: [],
  });
}

function choiceInput(
  stateVersion: number,
  choice?: {
    source: string;
    kind: "bid_amount" | "select_cards";
    options: Array<{
      id: string;
      label: string;
      value?: string | number;
      metadata?: { targetServerId: string; targetIcePosition: number };
    }>;
  },
): AiDecisionInput {
  return {
    side: "runner",
    difficulty: "normal",
    decisionId: `targeted-bypass:${stateVersion}`,
    seed: "targeted-bypass",
    profileId: "test",
    actionNumber: stateVersion,
    eventTail: [],
    legalActions: choice
      ? [
          {
            ...resolveChoiceAction(stateVersion),
            source: "game_rule",
            timingPoint: "runner_action.main",
            expiresAtStateVersion: stateVersion,
            choiceRequirements: [
              {
                choiceId: `choice-${stateVersion}`,
                minSelections: 1,
                maxSelections: 1,
                optionIds: choice.options.map((option) => option.id),
              },
            ],
          },
        ]
      : [],
    playerView: {
      rulesFormatId: "unlimited",
      rulesFormatRevision: "classic-2026-12-06",
      stateVersion,
      timingPoint: "runner_action.main",
      winner: null,
      own: { credits: 4 },
      servers: [
        {
          id: "hq",
          ice: [
            { instanceId: "hhq.i0", known: false },
            blockingWall("hq-wall"),
          ],
          root: [],
        },
      ],
      ...(choice
        ? {
            pendingChoice: {
              choiceId: `choice-${stateVersion}`,
              side: "runner",
              source: choice.source,
              prompt: "Choose",
              kind: choice.kind,
              options: choice.options,
              minSelections: 1,
              maxSelections: 1,
              stateVersion,
              visibility: "hidden_info_barrier",
            },
          }
        : {}),
    },
  } as unknown as AiDecisionInput;
}

function resolveChoiceAction(stateVersion: number): LegalAction {
  return {
    actionId: `runner.resolve-choice.${stateVersion}`,
    type: "resolve_choice",
    side: "runner",
  } as LegalAction;
}

function paymentSupportEventTail(): AiDecisionInput["eventTail"] {
  return [
    {
      eventId: 12,
      type: "play_event",
      stateVersionBefore: 10,
      stateVersionAfter: 11,
      stateHashAfter: "fnv1a:test-11",
      publicPayload: {
        actor: "runner",
        actionType: "play_event",
        runnerCostPenaltySupportWindowOpened: true,
        runnerCostPenaltySupportWindowId: 11,
        runnerCostPenaltySupportOriginalActionId: "runner.play.social-1",
      },
    },
    {
      eventId: 13,
      type: "activated_card_ability",
      stateVersionBefore: 11,
      stateVersionAfter: 12,
      stateHashAfter: "fnv1a:test-12",
      publicPayload: {
        actor: "runner",
        actionType: "activated_card_ability",
        sourceDefinitionId: 191,
      },
    },
    {
      eventId: 14,
      type: "play_event",
      stateVersionBefore: 12,
      stateVersionAfter: 13,
      stateHashAfter: "fnv1a:test-13",
      publicPayload: {
        actor: "runner",
        actionType: "play_event",
        sourceCardInstanceId: "social-1",
        sourceDefinitionId: 323,
        abilityId: "secret_spend_guess_then_targeted_bypass_run",
      },
    },
  ];
}

function unusedPaymentSupportEventTail(): AiDecisionInput["eventTail"] {
  return [paymentSupportEventTail()[0]!, paymentSupportEventTail()[2]!].map(
    (event, index) => ({
      ...event,
      eventId: 11 + index + 1,
      stateVersionBefore: 10 + index,
      stateVersionAfter: 11 + index,
    }),
  );
}

function choiceDependencies(): Parameters<
  typeof selectedChoicesForDecision
>[2] {
  return {
    evaluateCorpOpeningHand: () => ({ decision: "keep" }),
    evaluateRunnerOpeningHand: () => ({ decision: "keep" }),
    discardKeepScore: () => ({ total: 0 }),
    selectedRunnerProgramInstallTrashOptionIds: () => [],
    selectedRunnerForcedProgramTrashOptionIds: () => [],
    selectedRunnerMemoryCheckpointTrashOptionIds: () => [],
    extractAiFeatures: () => ({
      credits: 0,
      memoryRemaining: 4,
      hasInstalledNonNoisyIcebreaker: false,
      rigRoles: new Set(),
      rigDefinitionIds: new Set(),
    }),
    rolesForCardId: () => [],
    effectsForCardId: () => [],
  };
}

function currentTargetedPlanInstance(
  moduleId: PlanModuleId,
  dedupeKey: string,
  moduleState: unknown,
  stateVersion: number,
): PlanInstance {
  return {
    ...instantiatePlanProposal(
      {
        moduleId,
        moduleVersion: "1",
        dedupeKey,
        side: "runner",
        strategyLineIds: [],
        executionClass: "bounded_sequence",
        initialViability: "ready",
        persistencePolicy: "locked_sequence",
        retentionPolicy: {
          blockedStateVersionTtl: 2,
          dormantStateVersionTtl: 2,
          completedHistoryStateVersionTtl: 4,
          abandonWhenTargetMissing: true,
          protectedWhileNeedOpen: true,
          protectedWhileCommitted: true,
        },
        phase: "targeted_preparation",
        milestone: "choice_bound",
        moduleState,
        blockers: [],
        resumeConditions: [],
        completionConditions: [],
        abandonmentConditions: [],
        evidenceRefs: [],
      },
      stateVersion,
    ),
    executionState: "executor",
    portfolioRole: "foreground",
  };
}
