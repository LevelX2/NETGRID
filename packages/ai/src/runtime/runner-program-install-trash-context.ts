import type {
  AiDecisionInput,
  LegalAction,
  VisibleCard,
} from "@netgrid/shared";
import { visibleOwnCardByInstanceId } from "./runner-action-source-facts";
import { planningCardByDefinitionId } from "@netgrid/cards/planning";
import { getStructuredBreakerProfileForCard } from "../breaker-ontology-consumer";
import type { AiDecisionInputWithDeckCapabilities } from "./ai-decision-input";
import { runnerVisibleCoverageDemand } from "../runner/rig-coverage/coverage-visible-demand";
import { rolesMatch } from "../role-match";
import {
  programSacrificeCandidate as buildProgramSacrificeCandidate,
  programSacrificeCategory,
  programSacrificeCandidateIsRedundant as buildProgramSacrificeCandidateIsRedundant,
  runnerProgramInstallTrashAssessmentFromCards as buildRunnerProgramInstallTrashAssessmentFromCards,
  sacrificeCandidateLabel,
  selectedMinimalProgramSacrificeCandidates,
  type ProgramSacrificeCandidate,
  type RunnerProgramInstallTrashAssessment,
} from "./runner-program-install-trash-policy";
import { PlanResolutionFailure } from "../plans/plan-resolution-failure";
import {
  isRunnerInstalledProgramCard,
  runnerInstalledProgramTrashLoss,
} from "./runner-installed-program";

type PendingChoice = NonNullable<
  AiDecisionInput["playerView"]["pendingChoice"]
>;
type PendingChoiceOptions = PendingChoice["options"];
type PendingChoiceOption = PendingChoiceOptions[number];

export type RunnerProgramInstallTrashContextDependencies = {
  safeNonNegativeInteger: (value: number | undefined) => number;
  visibleMemoryCost: (card: VisibleCard | undefined) => number;
  visibleCardsByInstanceId: (
    playerView: AiDecisionInput["playerView"],
  ) => ReadonlyMap<string, VisibleCard>;
  visibleBreakerRoleCounts: (
    cards: VisibleCard[],
  ) => ReadonlyMap<string, number>;
  visibleBreakerRoles: (card: VisibleCard) => readonly string[];
  rolesForCardId: (definitionId: number | undefined) => readonly string[];
  isRunnerPressureRole: (role: string) => boolean;
  isRunnerEconomyRole: (role: string) => boolean;
  visibleCounterValue: (card: VisibleCard | undefined) => number;
  visibleInstallCost: (card: VisibleCard | undefined) => number;
};

export type RunnerProgramInstallTrashContext = {
  selectedRunnerProgramInstallTrashOptionIds: (
    input: AiDecisionInput,
    choice: PendingChoice,
    selectableOptions: PendingChoiceOptions,
  ) => string[];
  selectedRunnerForcedProgramTrashOptionIds: (
    input: AiDecisionInput,
    selectableOptions: PendingChoiceOptions,
  ) => string[];
  selectedRunnerMemoryCheckpointTrashOptionIds: (
    input: AiDecisionInput,
    selectableOptions: PendingChoiceOptions,
  ) => string[];
  runnerProgramInstallTrashAssessment: (
    input: AiDecisionInput,
    choice: PendingChoice,
    selectableOptions: PendingChoiceOptions,
  ) => RunnerProgramInstallTrashAssessment;
  runnerProgramInstallTrashAssessmentForAction: (
    input: AiDecisionInput,
    action: LegalAction,
  ) => RunnerProgramInstallTrashAssessment | undefined;
  runnerProgramInstallTrashAssessmentForCard: (
    input: AiDecisionInput,
    card: VisibleCard,
  ) => RunnerProgramInstallTrashAssessment;
};

export function createRunnerProgramInstallTrashContext(
  dependencies: RunnerProgramInstallTrashContextDependencies,
): RunnerProgramInstallTrashContext {
  function selectedRunnerProgramInstallTrashOptionIds(
    input: AiDecisionInput,
    choice: PendingChoice,
    selectableOptions: PendingChoiceOptions,
  ): string[] {
    const assessment = runnerProgramInstallTrashAssessment(
      input,
      choice,
      selectableOptions,
    );
    if (!assessment.memoryRequired) return [];
    if (assessment.requiredMemoryToFree <= 0) return [];
    const forcedMinimalSacrifice =
      choice.source.startsWith("runner.program_install_memory:") ||
      choice.source.startsWith("v1912.delayed_install_memory:");
    if (!assessment.canFreeRequiredMemory && !forcedMinimalSacrifice) {
      throw new PlanResolutionFailure("commitment_invalidated", {
        side: input.side,
        stateVersion: input.playerView.stateVersion,
        timingPoint: input.playerView.timingPoint,
        legalActionTypes: (input.legalActions ?? []).map(
          (action) => action.type,
        ),
        owner: "plan_module",
        removalCondition:
          "Select a program-trash install only when the owning Runner development plan has an acceptable sufficient sacrifice set for its exact memory deficit.",
      });
    }
    const selectedCandidates = forcedMinimalSacrifice
      ? selectedMinimalProgramSacrificeCandidates(
          assessment.candidates,
          assessment.requiredMemoryToFree,
        )
      : assessment.selectedCandidates;
    return selectedCandidates
      .map((candidate) => candidate.option?.id)
      .filter((id): id is string => typeof id === "string");
  }

  function selectedRunnerForcedProgramTrashOptionIds(
    input: AiDecisionInput,
    selectableOptions: PendingChoiceOptions,
  ): string[] {
    const installedCards = dependencies.visibleCardsByInstanceId(
      input.playerView,
    );
    const selected = selectableOptions
      .map((option) => {
        const card =
          typeof option.value === "string"
            ? installedCards.get(option.value)
            : option.card;
        return programSacrificeCandidateForAi(input, card, option);
      })
      .filter((candidate) => candidate.option)
      .sort(
        (left, right) =>
          right.score - left.score ||
          sacrificeCandidateLabel(left).localeCompare(
            sacrificeCandidateLabel(right),
            "de",
          ),
      )[0];
    return selected?.option?.id ? [selected.option.id] : [];
  }

  function selectedRunnerMemoryCheckpointTrashOptionIds(
    input: AiDecisionInput,
    selectableOptions: PendingChoiceOptions,
  ): string[] {
    const assessment = runnerProgramInstallTrashAssessmentFromCards(
      input,
      undefined,
      selectableOptions,
    );
    return selectedMinimalProgramSacrificeCandidates(
      assessment.candidates,
      assessment.requiredMemoryToFree,
    )
      .map((candidate) => candidate.option?.id)
      .filter((id): id is string => typeof id === "string");
  }

  function runnerProgramInstallTrashAssessment(
    input: AiDecisionInput,
    choice: PendingChoice,
    selectableOptions: PendingChoiceOptions,
  ): RunnerProgramInstallTrashAssessment {
    const sourceParts = choice.source.split(":");
    const engineMemoryContinuation =
      choice.source.startsWith("runner.program_install_memory:") &&
      sourceParts.length === 6
        ? {
            kind: sourceParts[1],
            targetCardId: sourceParts[2] ?? "",
            automaticFreedMemory: Number(sourceParts[3]),
            originalChoiceSource: decodeURIComponent(sourceParts[5] ?? ""),
          }
        : undefined;
    const sourceCardId = choice.source.startsWith(
      "v1912.delayed_install_memory:",
    )
      ? (sourceParts[2] ?? "")
      : (engineMemoryContinuation?.targetCardId ?? sourceParts[1] ?? "");
    const source =
      choice.source.startsWith("v1912.delayed_install_memory:") ||
      (choice.continuation?.family === "runner_program_trash_before_install" &&
        choice.continuation.programReserve !== undefined)
        ? input.playerView.specialZones?.setAside.find(
            (card) => card.instanceId === sourceCardId,
          )
        : input.playerView.own.gripOrHq.find(
            (card) => card.instanceId === sourceCardId,
          );
    if (
      choice.continuation?.family === "runner_program_trash_before_install" &&
      choice.continuation.programReserve
    ) {
      const reserve = choice.continuation.programReserve;
      if (
        !source?.programReserve ||
        source.programReserve.sourceCardId !== reserve.sourceCardId ||
        source.programReserve.preparedTurnSerial !== reserve.preparedTurnSerial
      )
        throw Error("program_reserve_memory_target_binding_invalid");
    }
    const accessMemoryMatch =
      engineMemoryContinuation?.kind === "access"
        ? /^access\.agenda_install_as_runner_program:([^:]+):([0-9]+)$/.exec(
            engineMemoryContinuation.originalChoiceSource,
          )
        : undefined;
    const automaticFreedMemory =
      typeof engineMemoryContinuation?.automaticFreedMemory === "number" &&
      Number.isInteger(engineMemoryContinuation.automaticFreedMemory)
        ? engineMemoryContinuation.automaticFreedMemory
        : 0;
    const sourceMemoryCostOverride =
      accessMemoryMatch?.[1] === sourceCardId
        ? Math.max(0, Number(accessMemoryMatch[2]) - automaticFreedMemory)
        : undefined;
    return runnerProgramInstallTrashAssessmentFromCards(
      input,
      source,
      selectableOptions,
      sourceMemoryCostOverride,
    );
  }

  function runnerProgramInstallTrashAssessmentForAction(
    input: AiDecisionInput,
    action: LegalAction,
  ): RunnerProgramInstallTrashAssessment | undefined {
    if (
      input.side !== "runner" ||
      action.side !== "runner" ||
      action.type !== "install_card" ||
      (action.payload?.runnerProgramTrashBeforeInstall !== true &&
        !/(?:^|\.)runner_program_trash_before_install(?:\.|$)/.test(
          action.actionId,
        ))
    ) {
      return undefined;
    }
    const sourceCardInstanceId =
      typeof action.payload?.cardId === "string"
        ? action.payload.cardId
        : undefined;
    const source = sourceCardInstanceId
      ? visibleOwnCardByInstanceId(input, sourceCardInstanceId)
      : undefined;
    const hostId = action.payload?.hostOnCardId;
    if (hostId !== undefined) {
      const deficit = action.payload?.runnerHostMemoryToFree;
      if (
        typeof hostId !== "string" ||
        typeof deficit !== "number" ||
        !Number.isSafeInteger(deficit) ||
        deficit <= 0 ||
        !input.playerView.own.rig?.some(
          (card) => card.instanceId === hostId && card.known,
        )
      )
        throw new PlanResolutionFailure("invalid_player_view_card_projection", {
          side: input.side,
          stateVersion: input.playerView.stateVersion,
          timingPoint: input.playerView.timingPoint,
          legalActionTypes: input.legalActions.map((entry) => entry.type),
          owner: "rules_contract",
          removalCondition:
            "Bind hosted replacement to the installed host and its current Engine MU deficit.",
        });
      return runnerProgramInstallTrashAssessmentFromCards(
        input,
        source,
        undefined,
        undefined,
        { hostId, deficit },
      );
    }
    return runnerProgramInstallTrashAssessmentFromCards(input, source);
  }

  function runnerProgramInstallTrashAssessmentForCard(
    input: AiDecisionInput,
    card: VisibleCard,
  ): RunnerProgramInstallTrashAssessment {
    return runnerProgramInstallTrashAssessmentFromCards(input, card);
  }

  function runnerProgramInstallTrashAssessmentFromCards(
    input: AiDecisionInput,
    source: VisibleCard | undefined,
    selectableOptions?: PendingChoiceOptions,
    sourceMemoryCostOverride?: number,
    host?: { hostId: string; deficit: number },
  ): RunnerProgramInstallTrashAssessment {
    const memoryUsed = dependencies.safeNonNegativeInteger(
      input.playerView.own.memoryUsed,
    );
    const memoryLimit = dependencies.safeNonNegativeInteger(
      input.playerView.own.memoryLimit,
    );
    const sourceMemoryCost =
      sourceMemoryCostOverride ?? dependencies.visibleMemoryCost(source);
    const installedCards = dependencies.visibleCardsByInstanceId(
      input.playerView,
    );
    const candidates = selectableOptions
      ? selectableOptions.map((option) => {
          const card =
            typeof option.value === "string"
              ? installedCards.get(option.value)
              : undefined;
          return programSacrificeCandidateForAi(input, card, option, source);
        })
      : (input.playerView.own.rig ?? [])
          .filter(isRunnerInstalledProgramCard)
          .filter((card) => !host || card.hostedOn === host.hostId)
          .map((card) =>
            programSacrificeCandidateForAi(
              input,
              card,
              undefined,
              source,
              host?.hostId,
            ),
          );
    return buildRunnerProgramInstallTrashAssessmentFromCards({
      ...(host ? { hostMemoryToFree: host.deficit } : {}),
      memoryUsed,
      memoryLimit,
      sourceMemoryCost,
      candidates,
    });
  }

  function programSacrificeCandidateForAi(
    input: AiDecisionInput,
    card: VisibleCard | undefined,
    option?: PendingChoiceOption,
    incoming?: VisibleCard,
    hostId?: string,
  ): ProgramSacrificeCandidate {
    const loss = runnerInstalledProgramTrashLoss(
      input,
      card,
      dependencies.visibleMemoryCost,
      hostId,
    );
    const lostIds = new Set(loss.cards.map((entry) => entry.instanceId));
    const survivors = (input.playerView.own.rig ?? []).filter(
      (entry) => !lostIds.has(entry.instanceId),
    );
    const coverageDemand = runnerVisibleCoverageDemand(input);
    const unknownRootExists = input.playerView.servers.some((server) =>
      server.root.some((root) => !root.known),
    );
    const hasSurvivingRootExpose = survivors.some(providesRootExpose);
    const members = loss.cards.map((entry) => {
      // Coverage/redundancy is measured against cards surviving this entire
      // trash closure, rather than another copy also lost with the host.
      // A known incoming ordinary breaker can preserve this member's complete
      // coverage too. This grants no install purpose: the coverage owner must
      // still quote and bind the exact profitable route. Additional abilities,
      // restrictions and increased liabilities are not interchangeable.
      const incomingReplacesMember =
        incoming?.known === true &&
        incoming.type === "program" &&
        typeof incoming.definitionId === "number" &&
        ((incoming.definitionId === entry.definitionId &&
          incoming.selectedSubtype === entry.selectedSubtype) ||
          incomingBreakerPreservesMemberCoverage(input, incoming, entry)) &&
        incoming.instanceId !== entry.instanceId &&
        !(input.playerView.own.rig ?? []).some(
          (installed) => installed.instanceId === incoming.instanceId,
        );
      const survivingWithMember = [
        ...survivors,
        ...(incomingReplacesMember ? [incoming] : []),
        entry,
      ];
      const roleCounts = new Map<string, number>();
      for (const survivor of survivingWithMember) {
        for (const role of dependencies.visibleBreakerRoles(survivor))
          roleCounts.set(role, (roleCounts.get(role) ?? 0) + 1);
      }
      return buildProgramSacrificeCandidate(entry, roleCounts, undefined, {
        protectUniqueBreakerCoverage:
          coverageDemand.knownIceCount === 0 ||
          coverageDemand.knownKinds.size === 0 ||
          dependencies.visibleBreakerRoles(entry).includes("icebreaker") ||
          [...coverageDemand.knownKinds].some((kind) =>
            rolesMatch(dependencies.visibleBreakerRoles(entry), [
              {
                wall: "fracter",
                code_gate: "decoder",
                sentry: "killer",
                ap: "ap",
                trace: "trace",
              }[kind],
            ]),
          ),
        protectExposeInformation:
          unknownRootExists &&
          !hasSurvivingRootExpose &&
          providesRootExpose(entry),
        visibleMemoryCost: () => 0,
        rolesForCardId: dependencies.rolesForCardId,
        visibleBreakerRoles: dependencies.visibleBreakerRoles,
        isRunnerPressureRole: dependencies.isRunnerPressureRole,
        isRunnerEconomyRole: dependencies.isRunnerEconomyRole,
        visibleCounterValue: dependencies.visibleCounterValue,
        visibleInstallCost: dependencies.visibleInstallCost,
        isRedundant: (candidate, breakerRoles) =>
          buildProgramSacrificeCandidateIsRedundant(
            candidate,
            breakerRoles,
            survivingWithMember,
            roleCounts,
          ),
      });
    });
    const protectedRole = members.some((entry) => entry.protectedRole);
    const sacrificePenalty = members.reduce(
      (sum, entry) => sum + entry.sacrificePenalty,
      0,
    );
    const category = programSacrificeCategory(sacrificePenalty, protectedRole);
    return {
      ...(option ? { option } : {}),
      card: loss.cards[0]!,
      memoryCost: loss.memoryCost,
      protectedRole,
      sacrificePenalty,
      category,
      acceptable: category === "low" || category === "medium",
      score:
        loss.memoryCost * 70 +
        members.reduce((sum, entry) => sum + entry.score, 0),
      reasonCategories: [
        ...new Set([
          ...members.flatMap((entry) => entry.reasonCategories),
          ...(loss.cards.length > 1 ? ["hosted_programs_lost"] : []),
        ]),
      ].sort(),
    };
  }

  function providesRootExpose(card: VisibleCard): boolean {
    if (
      !card.known ||
      card.maintenance === true ||
      card.definitionId === undefined
    )
      return false;
    return (
      planningCardByDefinitionId(card.definitionId)?.engine?.abilities?.some(
        (ability) =>
          ability.kind === "activated" &&
          ability.timing === "runner_main" &&
          ability.effects.some(
            (effect) =>
              effect.kind === "expose_installed_card" &&
              effect.cardType !== "ice" &&
              (effect.scope === "inside_data_fort" ||
                effect.scope === "any_installed"),
          ),
      ) === true
    );
  }

  function incomingBreakerPreservesMemberCoverage(
    input: AiDecisionInput,
    incoming: VisibleCard,
    member: VisibleCard,
  ): boolean {
    if (!member.known || !member.definitionId || !incoming.definitionId)
      return false;
    const inventory = (input as AiDecisionInputWithDeckCapabilities)
      .ownDeckCapabilities?.runner?.breakerInventory;
    const previous = inventory?.find((b) => b.cardId === member.definitionId);
    const next = inventory?.find((b) => b.cardId === incoming.definitionId);
    if (
      !previous ||
      !next ||
      previous.confidence !== "high" ||
      next.confidence !== "high" ||
      previous.restrictions.length > 0 ||
      next.restrictions.length > 0 ||
      next.risks.some((risk) => !previous.risks.includes(risk))
    )
      return false;
    const roles = dependencies.visibleBreakerRoles(member);
    const incomingRoles = dependencies.visibleBreakerRoles(incoming);
    if (
      roles.length === 0 ||
      roles.some((role) => !incomingRoles.includes(role))
    )
      return false;
    const oldProfile = getStructuredBreakerProfileForCard(member.definitionId);
    const newProfile = getStructuredBreakerProfileForCard(
      incoming.definitionId,
    );
    if (
      !oldProfile ||
      !newProfile ||
      (newProfile.sideEffects ?? []).some(
        (effect) => !(oldProfile.sideEffects ?? []).includes(effect),
      )
    )
      return false;
    return [member, incoming].every((card) => {
      const engine = planningCardByDefinitionId(card.definitionId!)?.engine;
      return (
        engine !== undefined &&
        (engine.icebreakerAbilities?.length ?? 0) > 0 &&
        Object.keys(engine).every((key) =>
          ["schemaVersion", "characteristics", "icebreakerAbilities"].includes(
            key,
          ),
        ) &&
        engine.icebreakerAbilities!.every(
          (ability) =>
            ability.kind === "break_subroutine" ||
            ability.kind === "increase_strength",
        )
      );
    });
  }

  return {
    selectedRunnerProgramInstallTrashOptionIds,
    selectedRunnerForcedProgramTrashOptionIds,
    selectedRunnerMemoryCheckpointTrashOptionIds,
    runnerProgramInstallTrashAssessment,
    runnerProgramInstallTrashAssessmentForAction,
    runnerProgramInstallTrashAssessmentForCard,
  };
}
