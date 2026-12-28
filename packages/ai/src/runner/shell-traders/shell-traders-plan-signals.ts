import { runnerPreparedCardNeed } from "../hand-development/hand-development-evaluation";
import type { DeckCapabilityProfile } from "../../deck-capabilities";
import { matchingBreakerRoleNeedles } from "../../runtime/breaker-role-match";
import { rolesMatch } from "../../role-match";
import { planningCardFactsByDefinitionId } from "@netgrid/cards/planning";
import { type AiDecisionInput, type VisibleCard } from "@netgrid/shared";

import type { ActionSemanticCandidate } from "../../action-semantic-candidate";
import { currentLegalActionsById } from "../../actions/current-legal-action";
import { actionCreditCost } from "../../runtime/action-cost";
import { delayedInstallAbilityForAction } from "../../actions/delayed-install-action";
import { rolesForDeckDoctrineCard } from "../../deck-doctrine-card-roles";
import { type RunnerShellTradersPipelineSignal } from "./shell-traders-types";
import {
  runnerRolesCoverCoverageGap,
  type RunnerCoverageGapSignal,
} from "../../plans/runner-coverage-contracts";
import type { RunnerHandDevelopmentEvaluation } from "../hand-development/runner-hand-development-types";
import type { RunnerStrategicIntentProfile } from "../../runner-strategic-intent";
import { shellTradersTargetValue } from "./shell-traders-action";
import { createShellTradersAccessAssessor } from "./shell-traders-access";
import { shellPreparedMemoryBenefit } from "./shell-traders-hardware";
import {
  runnerInstalledProgramTrashLoss,
  isRunnerInstalledProgramCard,
} from "../../runtime/runner-installed-program";

import { shellCoverageSubstitution } from "./shell-traders-coverage-substitution";

const SHELL_TRADERS_DEFINITION_ID = 388 as const;

export type BuildRunnerShellTradersPipelineSignalsInput = Readonly<{
  input: AiDecisionInput;
  candidates: readonly ActionSemanticCandidate[];
  coverageGaps: readonly RunnerCoverageGapSignal[];
  handDevelopment: readonly RunnerHandDevelopmentEvaluation[];
  strategicIntent?: RunnerStrategicIntentProfile;
  deckCapabilities?: DeckCapabilityProfile;
}>;

export function buildRunnerShellTradersPipelineSignals({
  input,
  candidates,
  coverageGaps,
  handDevelopment,
  strategicIntent,
  deckCapabilities,
}: BuildRunnerShellTradersPipelineSignalsInput): RunnerShellTradersPipelineSignal[] {
  if (input.side !== "runner") return [];
  const installedSources = new Set(
    (input.playerView.own.rig ?? [])
      .filter(
        (card) =>
          card.known && card.definitionId === SHELL_TRADERS_DEFINITION_ID,
      )
      .map((card) => card.instanceId),
  );
  if (installedSources.size === 0) return [];

  const byAction = currentLegalActionsById(input);
  const staged = input.playerView.specialZones?.setAside ?? [];
  const preparedDefinitions = new Set(
    staged
      .filter((card) => card.known && visibleShellCounters(card) > 0)
      .map((card) => card.definitionId),
  );
  const freeMemory = Math.max(
    0,
    (input.playerView.own.memoryLimit ?? 0) -
      (input.playerView.own.memoryUsed ?? 0),
  );
  const assessAccess = createShellTradersAccessAssessor(input);
  const signals = candidates.flatMap((candidate) => {
    const action = byAction.get(candidate.actionId);
    const ability = action ? delayedInstallAbilityForAction(action) : undefined;
    if (
      !action ||
      candidate.actorSide !== "runner" ||
      candidate.stateVersion !== input.playerView.stateVersion ||
      candidate.actionType !== action.type ||
      action.type !== "trigger_ability" ||
      !installedSources.has(action.source) ||
      candidate.sourceCardInstanceId !== action.source ||
      candidate.sourceDefinitionId !== SHELL_TRADERS_DEFINITION_ID ||
      (ability !== "set_aside_from_grip" && ability !== "remove_shell_counter")
    ) {
      return [];
    }
    const targetCardInstanceId = stringValue(action.payload?.targetCardId);
    if (!targetCardInstanceId) return [];
    const targetCard =
      ability === "set_aside_from_grip"
        ? input.playerView.own.gripOrHq.find(
            (card) => card.instanceId === targetCardInstanceId,
          )
        : input.playerView.specialZones?.setAside.find(
            (card) => card.instanceId === targetCardInstanceId,
          );
    if (
      !targetCard?.known ||
      (targetCard.type !== "program" && targetCard.type !== "hardware")
    ) {
      return [];
    }
    const targetDefinitionId = targetCard.definitionId;
    if (
      !targetDefinitionId ||
      targetDefinitionId !== action.payload?.targetCardDefinitionId
    )
      return [];
    const roles = rolesForDeckDoctrineCard(targetDefinitionId);
    const bindings = coverageBindings(coverageGaps, roles);
    let coverageBinding = bindings[0];
    const doctrineStageBeforeOverflow =
      ability === "set_aside_from_grip" &&
      coverageBinding !== undefined &&
      input.playerView.own.gripOrHq.length >=
        Math.max(1, input.playerView.own.maxHandSize - 1) &&
      strategicIntent?.developmentTendencies?.some(
        (tendency) =>
          tendency.tendencyId ===
            "runner.development.stage_before_overflow_draw" &&
          tendency.strength === "high" &&
          tendency.ownerModuleId === "runner.shell_traders_pipeline",
      ) === true &&
      strategicIntent.engineProviders?.some(
        (provider) =>
          provider.cardId === targetDefinitionId &&
          provider.capabilities.includes("runner.coverage.breaker"),
      ) === true;
    const development =
      ability === "set_aside_from_grip"
        ? handDevelopment.find(
            (evaluation) =>
              evaluation.cardInstanceId === targetCardInstanceId &&
              evaluation.definitionId === targetDefinitionId,
          )
        : undefined;
    const shellCountersBefore = nonNegativeInteger(
      ability === "set_aside_from_grip"
        ? action.payload?.shellCounterAmount
        : action.payload?.remainingCountersBefore,
    );
    if (
      shellCountersBefore === undefined ||
      (ability === "remove_shell_counter" && !shellCountersBefore)
    )
      return [];
    const shellCountersAfterAction =
      ability === "set_aside_from_grip"
        ? shellCountersBefore
        : Math.max(0, shellCountersBefore - 1);
    const targetMemoryCost =
      targetCard.type === "program" ? visibleMemoryCost(targetCard) : 0;
    const memoryBenefit =
      ability === "remove_shell_counter"
        ? shellPreparedMemoryBenefit(input, targetCard, action.actionId)
        : 0;
    const targetValue =
      memoryBenefit * 300 +
      Math.max(
        shellTradersTargetValue([...roles], shellCountersBefore),
        development?.priority ?? 0,
        development?.persistentInstallEvaluation?.marginalUtilityScore ?? 0,
      );
    const requiresMainPhaseAccess =
      input.playerView.timingPoint === "runner_action.main";
    const paidProgress =
      ability === "remove_shell_counter" && actionCreditCost(action) > 0;
    const evaluateBinding = (binding: RunnerCoverageGapSignal | undefined) => {
      const replacementAssessment = assessShellTradersRigReplacement({
        input,
        targetCard,
        targetRoles: roles,
        targetValue,
        targetMemoryCost,
        freeMemory,
        coverageGaps,
        coverageBinding: binding,
      });
      const accessAssessment =
        requiresMainPhaseAccess &&
        ability === "remove_shell_counter" &&
        binding?.targetServerId
          ? assessAccess(
              action.source,
              targetCardInstanceId,
              binding.targetServerId,
              replacementAssessment.status === "available"
                ? replacementAssessment.selectedProgramInstanceIds
                : [],
            )
          : undefined;
      const coverageSubstitution =
        ability === "remove_shell_counter" &&
        replacementAssessment.status === "not_needed"
          ? shellCoverageSubstitution(
              input,
              action,
              targetCard,
              binding,
              shellCountersBefore,
              freeMemory,
              targetMemoryCost,
            )
          : undefined;
      const completionWouldBeHarmful =
        ability === "remove_shell_counter" &&
        shellCountersBefore === 1 &&
        (replacementAssessment.status === "harmful" ||
          replacementAssessment.status === "unknown");
      const paidCoverageWithoutAccess =
        requiresMainPhaseAccess &&
        paidProgress &&
        binding !== undefined &&
        accessAssessment?.status !== "funded" &&
        !coverageSubstitution;
      return {
        replacementAssessment,
        accessAssessment,
        coverageSubstitution,
        completionWouldBeHarmful,
        paidCoverageWithoutAccess,
      };
    };
    // A single native action needs one usable purpose. A higher ranked
    // but unfunded gap must not hide another funded route for the same card.
    let assessment = evaluateBinding(coverageBinding);
    if (
      assessment.completionWouldBeHarmful ||
      assessment.paidCoverageWithoutAccess
    ) {
      for (const binding of bindings.slice(1)) {
        const alternative = evaluateBinding(binding);
        if (
          alternative.completionWouldBeHarmful ||
          alternative.paidCoverageWithoutAccess
        )
          continue;
        coverageBinding = binding;
        assessment = alternative;
        break;
      }
    }
    const {
      replacementAssessment,
      accessAssessment,
      coverageSubstitution,
      completionWouldBeHarmful,
      paidCoverageWithoutAccess,
    } = assessment;
    const redundantTarget =
      development?.persistentInstallEvaluation?.duplicateRole ===
        "redundant_duplicate" && coverageBinding === undefined;
    const pendingDuplicateDefinition =
      ability === "set_aside_from_grip" &&
      preparedDefinitions.has(targetDefinitionId);
    const zeroCounterPreparation =
      ability === "set_aside_from_grip" && shellCountersBefore === 0;
    const preparedNeed =
      ability === "remove_shell_counter"
        ? runnerPreparedCardNeed(
            {
              input,
              actionCandidates: candidates,
              ...(strategicIntent ? { strategicIntent } : {}),
              ...(deckCapabilities ? { deckCapabilities } : {}),
            },
            targetCard,
          )
        : undefined;
    const currentNeed =
      preparedNeed?.developmentRole === "memory_support"
        ? memoryBenefit > 0
          ? "useful_now"
          : "none"
        : preparedNeed?.currentNeed;
    const paidAccelerationWithoutCurrentUse =
      paidProgress &&
      coverageBinding === undefined &&
      currentNeed !== "acute" &&
      currentNeed !== "useful_now";
    const noCurrentTargetNeed =
      ability === "set_aside_from_grip" &&
      development?.developmentRole === "memory_support" &&
      development?.currentNeed === "none" &&
      coverageBinding === undefined;
    const targetRejected =
      targetValue <= 0 ||
      noCurrentTargetNeed ||
      redundantTarget ||
      pendingDuplicateDefinition ||
      zeroCounterPreparation ||
      development?.strategicFit === "blocked";
    const handCapacityReliefPreparation =
      ability === "set_aside_from_grip" &&
      !targetRejected &&
      input.playerView.own.gripOrHq.length >= input.playerView.own.maxHandSize;
    const phase =
      targetRejected ||
      completionWouldBeHarmful ||
      paidAccelerationWithoutCurrentUse ||
      paidCoverageWithoutAccess
        ? ("hold" as const)
        : ability === "set_aside_from_grip"
          ? ("prepare" as const)
          : ("progress" as const);
    const priorityClass =
      (requiresMainPhaseAccess &&
      coverageBinding?.priorityClass === "P2" &&
      accessAssessment?.status !== "funded"
        ? "P5"
        : coverageBinding?.priorityClass) ??
      (doctrineStageBeforeOverflow || handCapacityReliefPreparation
        ? ("P4" as const)
        : phase === "progress" && shellCountersBefore <= 1
          ? ("P4" as const)
          : ("P5" as const));
    const value = Math.max(
      0,
      targetValue +
        (coverageBinding ? 300 : 0) +
        (doctrineStageBeforeOverflow ? 160 : 0) +
        (handCapacityReliefPreparation ? 80 : 0) +
        (phase === "progress" ? 80 : 30) -
        shellCountersAfterAction * 8 -
        replacementAssessment.displacedValue,
    );
    const holdEvidence = [
      ...(paidCoverageWithoutAccess
        ? ["runner_shell_traders_holds_unfunded_access"]
        : []),
      ...(redundantTarget
        ? ["runner_shell_traders_rejected_redundant_target"]
        : []),
      ...(noCurrentTargetNeed
        ? ["runner_shell_traders_rejected_no_current_target_need"]
        : []),
      ...(pendingDuplicateDefinition
        ? ["runner_shell_traders_rejected_pending_duplicate_definition"]
        : []),
      ...(zeroCounterPreparation
        ? ["runner_shell_traders_rejected_zero_counter_preparation"]
        : []),
      ...(completionWouldBeHarmful
        ? ["runner_shell_traders_holds_harmful_completion"]
        : []),
      ...(paidAccelerationWithoutCurrentUse
        ? ["runner_shell_traders_holds_unneeded_paid_acceleration"]
        : []),
    ];
    const evidenceCodes = [
      ...(coverageSubstitution
        ? ["runner_shell_traders_substitutes_current_coverage_install"]
        : []),
      `runner_shell_traders_phase:${phase}`,
      `runner_shell_traders_source:${action.source}`,
      `runner_shell_traders_target:${targetCardInstanceId}`,
      `runner_shell_traders_target_definition:${targetDefinitionId}`,
      `runner_shell_traders_counters:${shellCountersBefore}->${shellCountersAfterAction}`,
      `runner_shell_traders_memory:${targetMemoryCost}:${freeMemory}`,
      `runner_shell_traders_memory_benefit:${memoryBenefit}`,
      `runner_shell_traders_replacement:${replacementAssessment.status}`,
      `runner_shell_traders_target_roles:${roles.join(",") || "none"}`,
      ...(coverageBinding
        ? [
            `runner_shell_traders_coverage:${coverageBinding.requiredRole}:${coverageBinding.targetServerId ?? "no_server"}`,
          ]
        : []),
      ...(accessAssessment
        ? [
            `runner_shell_traders_access:${accessAssessment.status}:${accessAssessment.reason}`,
          ]
        : []),
      ...holdEvidence,
      ...(doctrineStageBeforeOverflow
        ? [
            "runner_engine_doctrine:stage_before_overflow_draw",
            "runner_engine_owner:runner.shell_traders_pipeline",
          ]
        : []),
      ...(handCapacityReliefPreparation
        ? ["runner_shell_traders_prepares_useful_target_at_hand_capacity"]
        : []),
    ];
    return [
      {
        pipelineId: `${action.source}:${targetCardInstanceId}`,
        phase,
        sourceCardInstanceId: action.source,
        sourceDefinitionId: SHELL_TRADERS_DEFINITION_ID,
        targetCardInstanceId,
        targetDefinitionId,
        targetCardType: targetCard.type,
        actionIds: phase === "hold" ? [] : [action.actionId],
        ...(phase === "hold"
          ? {
              rejectedActions: [
                {
                  actionId: action.actionId,
                  evidenceCode:
                    holdEvidence[0] ??
                    "runner_shell_traders_rejected_target_fit",
                },
              ],
            }
          : {}),
        priorityClass,
        value,
        shellCountersBefore,
        shellCountersAfterAction,
        targetMemoryCost,
        freeMemory,
        ...(coverageSubstitution ? { coverageSubstitution } : {}),
        replacementAssessment,
        ...(coverageBinding
          ? {
              coverageBinding: {
                gapId: coverageBinding.gapId,
                requiredRole: coverageBinding.requiredRole,
                ...(coverageBinding.targetServerId
                  ? { targetServerId: coverageBinding.targetServerId }
                  : {}),
              },
            }
          : {}),
        targetRoles: [...roles],
        ...(accessAssessment ? { accessAssessment } : {}),
        evidenceCodes,
      } satisfies RunnerShellTradersPipelineSignal,
    ];
  });
  return uniqueSignals(signals);
}

type ShellTradersReplacementInput = Readonly<{
  rolesForDefinitionId?: (
    definitionId: number | undefined,
  ) => readonly string[];
  input: AiDecisionInput;
  targetCard: VisibleCard;
  targetRoles: readonly string[];
  targetValue: number;
  targetMemoryCost: number;
  freeMemory: number;
  coverageGaps: readonly RunnerCoverageGapSignal[];
  coverageBinding:
    | (RunnerCoverageGapSignal & {
        priorityClass: RunnerCoverageGapSignal["priorityClass"];
      })
    | undefined;
}>;

export function assessShellTradersRigReplacement({
  input,
  targetCard,
  targetRoles,
  targetValue,
  targetMemoryCost,
  freeMemory,
  coverageGaps,
  coverageBinding,
  rolesForDefinitionId = rolesForDeckDoctrineCard,
}: ShellTradersReplacementInput): RunnerShellTradersPipelineSignal["replacementAssessment"] {
  const requiredMemory = Math.max(0, targetMemoryCost - freeMemory);
  if (targetCard.type !== "program" || requiredMemory === 0) {
    return {
      status: "not_needed",
      requiredMemory,
      selectedProgramInstanceIds: [],
      freedMemory: 0,
      displacedValue: 0,
    };
  }
  const programs = (input.playerView.own.rig ?? [])
    .filter(
      (card) =>
        card.known &&
        isRunnerInstalledProgramCard(card) &&
        card.instanceId !== targetCard.instanceId,
    )
    .map((card) => {
      const loss = runnerInstalledProgramTrashLoss(
        input,
        card,
        visibleMemoryCost,
      );
      const lostIds = new Set(loss.cards.map((c) => c.instanceId));
      const survivingRoles = [
        targetRoles,
        ...(input.playerView.own.rig ?? [])
          .filter((c) => !lostIds.has(c.instanceId))
          .map((c) => rolesForDefinitionId(c.definitionId)),
      ].flat();
      const values = loss.cards.map((lost) => {
        const roles = rolesForDefinitionId(lost.definitionId);
        const losesUniqueBreaker = matchingBreakerRoleNeedles(roles).some(
          (role) => !rolesMatch(survivingRoles, [role]),
        );
        const protectsOtherGap =
          losesUniqueBreaker ||
          coverageGaps.some(
            (gap) =>
              gap.gapId !== coverageBinding?.gapId &&
              runnerRolesCoverCoverageGap(roles, gap.requiredRole),
          );
        const overlapsTarget = targetRoles.some((role) => roles.includes(role));
        const sameDefinition =
          lost.definitionId !== undefined &&
          lost.definitionId === targetCard.definitionId;
        return {
          protectsOtherGap,
          displacedValue: Math.max(
            0,
            (protectsOtherGap ? 1_000 : 0) +
              (sameDefinition ? targetValue + 200 : 0) +
              (roles.some((role) => role.startsWith("breaker_")) ? 260 : 40) +
              (overlapsTarget ? -120 : 0),
          ),
        };
      });
      return {
        card,
        memory: loss.memoryCost,
        displacedValue: values.reduce(
          (sum, value) => sum + value.displacedValue,
          0,
        ),
        protectsOtherGap: values.some((value) => value.protectsOtherGap),
      };
    })
    .filter((entry) => entry.memory > 0)
    .sort(
      (left, right) =>
        left.displacedValue - right.displacedValue ||
        right.memory - left.memory ||
        left.card.instanceId.localeCompare(right.card.instanceId),
    );
  const totalFreedMemory = programs.reduce(
    (sum, program) => sum + program.memory,
    0,
  );
  if (totalFreedMemory < requiredMemory) {
    return {
      status: "unknown",
      requiredMemory,
      selectedProgramInstanceIds: programs.map(
        (entry) => entry.card.instanceId,
      ),
      freedMemory: totalFreedMemory,
      displacedValue: programs.reduce(
        (sum, entry) => sum + entry.displacedValue,
        0,
      ),
    };
  }
  const selected = minimumDisplacementPrograms(programs, requiredMemory);
  const freedMemory = selected.reduce((sum, entry) => sum + entry.memory, 0);
  const displacedValue = selected.reduce(
    (sum, entry) => sum + entry.displacedValue,
    0,
  );
  const harmful =
    selected.some((entry) => entry.protectsOtherGap) ||
    (coverageBinding === undefined && displacedValue >= targetValue);
  return {
    status: harmful ? "harmful" : "available",
    requiredMemory,
    selectedProgramInstanceIds: selected.map((entry) => entry.card.instanceId),
    freedMemory,
    displacedValue,
  };
}

function minimumDisplacementPrograms<
  T extends {
    card: VisibleCard;
    memory: number;
    displacedValue: number;
    protectsOtherGap: boolean;
  },
>(programs: readonly T[], requiredMemory: number): T[] {
  type Selection = {
    programs: T[];
    freedMemory: number;
    displacedValue: number;
    protectsOtherGap: boolean;
  };
  let bestByCappedMemory = new Map<number, Selection>([
    [
      0,
      {
        programs: [],
        freedMemory: 0,
        displacedValue: 0,
        protectsOtherGap: false,
      },
    ],
  ]);
  for (const program of programs) {
    const next = new Map(bestByCappedMemory);
    for (const selection of bestByCappedMemory.values()) {
      const candidate: Selection = {
        programs: [...selection.programs, program],
        freedMemory: selection.freedMemory + program.memory,
        displacedValue: selection.displacedValue + program.displacedValue,
        protectsOtherGap:
          selection.protectsOtherGap || program.protectsOtherGap,
      };
      const cappedMemory = Math.min(requiredMemory, candidate.freedMemory);
      const current = next.get(cappedMemory);
      if (!current || compareReplacementSelections(candidate, current) < 0) {
        next.set(cappedMemory, candidate);
      }
    }
    bestByCappedMemory = next;
  }
  return bestByCappedMemory.get(requiredMemory)?.programs ?? [];
}

function compareReplacementSelections(
  left: {
    programs: Array<{ card: VisibleCard }>;
    freedMemory: number;
    displacedValue: number;
    protectsOtherGap: boolean;
  },
  right: {
    programs: Array<{ card: VisibleCard }>;
    freedMemory: number;
    displacedValue: number;
    protectsOtherGap: boolean;
  },
): number {
  return (
    Number(left.protectsOtherGap) - Number(right.protectsOtherGap) ||
    left.displacedValue - right.displacedValue ||
    left.programs.length - right.programs.length ||
    left.freedMemory - right.freedMemory ||
    left.programs
      .map((entry) => entry.card.instanceId)
      .sort()
      .join("|")
      .localeCompare(
        right.programs
          .map((entry) => entry.card.instanceId)
          .sort()
          .join("|"),
      )
  );
}

function coverageBindings(
  gaps: readonly RunnerCoverageGapSignal[],
  roles: readonly string[],
): RunnerCoverageGapSignal[] {
  return gaps
    .filter((gap) => runnerRolesCoverCoverageGap(roles, gap.requiredRole))
    .sort(
      (left, right) =>
        priorityRank(left.priorityClass) - priorityRank(right.priorityClass) ||
        left.gapId.localeCompare(right.gapId),
    );
}

function priorityRank(value: RunnerCoverageGapSignal["priorityClass"]): number {
  if (value === "P2") return 2;
  if (value === "P4") return 4;
  return 5;
}

function visibleMemoryCost(card: VisibleCard): number {
  return Math.max(
    0,
    card.memoryCost ??
      (card.definitionId
        ? planningCardFactsByDefinitionId(card.definitionId)?.memoryCost
        : undefined) ??
      0,
  );
}

function visibleShellCounters(card: VisibleCard): number {
  return Math.max(
    0,
    card.counters?.shell ??
      card.counterDisplays?.find((display) => display.displayKind === "shell")
        ?.amount ??
      0,
  );
}

function nonNegativeInteger(value: unknown): number | undefined {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= 0
    ? value
    : undefined;
}

function stringValue(value: unknown): string | undefined {
  return typeof value === "string" && value.length > 0 ? value : undefined;
}

function uniqueSignals(
  signals: readonly RunnerShellTradersPipelineSignal[],
): RunnerShellTradersPipelineSignal[] {
  const byId = new Map<string, RunnerShellTradersPipelineSignal>();
  for (const signal of signals) {
    const current = byId.get(signal.pipelineId);
    if (
      !current ||
      priorityRank(signal.priorityClass) <
        priorityRank(current.priorityClass) ||
      (signal.priorityClass === current.priorityClass &&
        signal.value > current.value)
    ) {
      byId.set(signal.pipelineId, signal);
    }
  }
  return [...byId.values()].sort(
    (left, right) =>
      priorityRank(left.priorityClass) - priorityRank(right.priorityClass) ||
      right.value - left.value ||
      left.pipelineId.localeCompare(right.pipelineId),
  );
}
