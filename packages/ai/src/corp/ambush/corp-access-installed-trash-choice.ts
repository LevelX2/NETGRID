import { rankHardwareTrashOptionsByLoss } from "../defense/hardware-trash-collateral";
import { visibleInstalledRoot } from "../../runtime/visible-server-cards";
import type { AiDecisionInput, VisibleCard } from "@netgrid/shared";
import type { CorpAmbushSignal } from "../../plans/corp-tactical-plan-contracts";
import type { ActionSemanticCandidate } from "../../action-semantic-candidate-types";
import { AI_HINTS_BY_CARD } from "../../ai-hints";
import { selectableChoiceOptions } from "../../runtime/choice-option";
import { exactCurrentChoiceAction } from "../../runtime/plan-bound-choice-contract";
import { projectKnownCorpCardAccessEffect } from "../../runtime/known-corp-card-access-effect-projection";
import { programTrashCoverageLosses } from "../defense/program-trash-coverage";
export function accessInstalledTrashChoiceSignal(
  input: AiDecisionInput,
  candidates: readonly ActionSemanticCandidate[],
): CorpAmbushSignal | undefined {
  const choice = input.playerView.pendingChoice;
  if (
    input.side !== "corp" ||
    choice?.kind !== "select_cards" ||
    choice.source !== "card_implementation.runner_installed_multi_trash" ||
    choice.side !== "corp" ||
    choice.stateVersion !== input.playerView.stateVersion ||
    choice.visibility !== "public" ||
    !Number.isSafeInteger(choice.minSelections) ||
    choice.minSelections < 1 ||
    choice.minSelections !== choice.maxSelections ||
    choice.selectionOrdering !== "ordered" ||
    choice.maxSelections <= 0
  ) {
    return undefined;
  }
  const run = input.playerView.run;
  const sourceInstanceId = choice.sourceCardInstanceId;
  const sourceDefinitionId = choice.sourceCardDefinitionId;
  const server = input.playerView.servers.find((s) =>
    visibleInstalledRoot(s).some((c) => c.instanceId === sourceInstanceId),
  );
  const card = visibleInstalledRoot(server).find((c) => c.instanceId === sourceInstanceId);
  if (
    !server ||
    !card ||
    !sourceInstanceId ||
    !sourceDefinitionId ||
    card.definitionId !== sourceDefinitionId ||
    card.known !== true ||
    card.owner !== "corp" ||
    card.controller !== "corp" ||
    input.playerView.timingPoint !== "access.resolve_card" ||
    run?.accessedCard?.instanceId !== sourceInstanceId ||
    (run.accessServerOverride ?? run.attackedServerId) !== server.id ||
    run.position?.kind !== "server" ||
    run.position.serverId !== run.attackedServerId
  )
    return undefined;
  const hint = AI_HINTS_BY_CARD.get(sourceDefinitionId);
  if (
    !(
      hint?.strategyAnchors?.includes("corp.ambush_bluff") ||
      hint?.lineSupport?.includes("corp.ambush_bluff")
    ) ||
    !hint.targetProfiles?.some(
      (p) =>
        "purpose" in p &&
        (p.purpose === "trash_installed_runner_programs" ||
          p.purpose === "trash_visible_runner_hardware_on_access"),
    )
  )
    return undefined;
  const projection = projectKnownCorpCardAccessEffect({
    input,
    sourceDefinitionId,
    sourceCard: card,
  });
  const targetCardType =
    projection.installedHardwareTrash && !projection.installedProgramTrash
      ? "hardware"
      : projection.installedProgramTrash && !projection.installedHardwareTrash
        ? "program"
        : undefined;
  const projectedCount =
    targetCardType === "hardware"
      ? projection.installedHardwareTrash
      : projection.installedProgramTrash;
  if (
    projection.status !== "complete" ||
    !targetCardType ||
    projectedCount !== choice.minSelections
  )
    return undefined;
  const location = { card, serverId: server.id };
  const resolveCandidates = candidates.filter(
    (candidate) =>
      candidate.actorSide === "corp" &&
      candidate.semanticActionType === "choice.resolve" &&
      candidate.actionType === "resolve_choice",
  );
  if (resolveCandidates.length !== 1) return undefined;
  const resolveCandidate = resolveCandidates[0]!;
  const resolveAction = exactCurrentChoiceAction(input, choice);
  if (!resolveAction || resolveAction.actionId !== resolveCandidate.actionId)
    return undefined;
  const selectableOptions = selectableChoiceOptions(choice.options);
  if (selectableOptions.length < choice.minSelections) return undefined;
  const visibleTargets = new Map(
    visibleAccessTrashTargetCards(input, targetCardType, projection).map(
      (card) => [card.instanceId, card] as const,
    ),
  );
  const optionBindings = selectableOptions.map((option) => ({
    optionId: option.id,
    cardId: typeof option.value === "string" ? option.value : undefined,
  }));
  if (
    optionBindings.length !== visibleTargets.size ||
    new Set(optionBindings.map((b) => b.cardId)).size !==
      optionBindings.length ||
    optionBindings.some(
      (binding) =>
        !binding.cardId ||
        binding.optionId !== `target_${binding.cardId}` ||
        !visibleTargets.has(binding.cardId),
    )
  ) {
    return undefined;
  }
  const rankedTargets = optionBindings
    .map((binding) => ({
      ...binding,
      card: visibleTargets.get(binding.cardId!)!,
    }))
    .sort(
      (left, right) =>
        installedTrashTargetScore(right.card) -
          installedTrashTargetScore(left.card) ||
        left.optionId.localeCompare(right.optionId),
    );
  let coverageStatus: "complete" | "unknown" | undefined;
  if (targetCardType === "program") {
    const losses = programTrashCoverageLosses(
      input,
      rankedTargets.map((entry) => entry.card),
    );
    coverageStatus = [...losses.values()].every(
      (loss) => loss.status === "complete",
    )
      ? "complete"
      : "unknown";
    if (coverageStatus === "complete")
      rankedTargets.sort((left, right) => {
        const leftLoss = losses.get(left.card.instanceId)!;
        const rightLoss = losses.get(right.card.instanceId)!;
        if (leftLoss.status !== "complete" || rightLoss.status !== "complete")
          throw Error("program_trash_coverage_status_mismatch");
        return (
          rightLoss.lostAffordableIce - leftLoss.lostAffordableIce ||
          rightLoss.additionalCredits - leftLoss.additionalCredits
        );
      });
  }
  const selected =
    targetCardType === "hardware"
      ? rankHardwareTrashOptionsByLoss(
          rankedTargets,
          input.playerView.opponent.rig ?? [],
          choice.maxSelections,
          installedTrashTargetScore,
        )
      : rankedTargets.slice(0, choice.maxSelections);
  return {
    commitmentVersion: "corp_ambush_commitment_v1",
    ambushId: `access-installed-trash:${choice.choiceId}`,
    sourceDefinitionId,
    sourceInstanceId,
    actionIds: [resolveAction.actionId],
    serverId: location.serverId,
    phase: "trigger",
    purposeCode: `resolve_access_${targetCardType}_trash:${sourceInstanceId}`,
    assignedDomainPlanIds: ["corp.ambush_bluff"],
    duplicateAlreadyInstalled: false,
    affordableOrSupportable: true,
    plannedAtStateVersion: input.playerView.stateVersion,
    plannedAdvancementTarget: Math.max(
      0,
      location.card.advancementCounters ?? 0,
    ),
    value: 1_000,
    evidenceCode: `corp_ambush_access_${targetCardType}_trash_owned:${sourceInstanceId}`,
    accessInstalledTrashChoiceBinding: {
      targetCardType,
      actionId: resolveAction.actionId,
      choiceId: choice.choiceId,
      choiceSource: choice.source,
      observedAtStateVersion: input.playerView.stateVersion,
      selectedOptionIds: selected.map((entry) => entry.optionId),
      targetCardInstanceIds: selected.map((entry) => entry.cardId!),
      evidenceCodes: [
        "corp_ambush_installed_trash_choice_owned_by_ambush_plan",
        "corp_ambush_installed_trash_bound_to_current_engine_choice",
        "corp_ambush_installed_trash_targets_ranked_by_visible_board_value",
        ...(coverageStatus
          ? [`corp_ambush_program_trash_coverage_${coverageStatus}`]
          : []),
      ],
    },
  };
}

/** Bound choices and the owner verify the same side-safe eligible set. */
export function visibleAccessTrashTargetCards(
  input: AiDecisionInput,
  targetCardType: "program" | "hardware",
  projection: ReturnType<typeof projectKnownCorpCardAccessEffect>,
): VisibleCard[] {
  return (input.playerView.opponent.rig ?? []).filter(
    (card) =>
      card.known === true &&
      card.owner === "runner" &&
      card.controller === "runner" &&
      card.type === targetCardType &&
      (projection.counterQualifiedProgramTargetIds === undefined ||
        projection.counterQualifiedProgramTargetIds.includes(card.instanceId)),
  );
}

function installedTrashTargetScore(card: VisibleCard): number {
  const counters = Object.values(card.counters ?? {}).reduce(
    (sum, value) => sum + (typeof value === "number" ? value : 0),
    0,
  );
  const isIcebreaker = card.subtypes?.some(
    (subtype) => subtype.toLocaleLowerCase() === "icebreaker",
  );
  return (
    (isIcebreaker ? 100_000 : 0) +
    counters * 1_000 +
    Math.max(0, card.installCost ?? 0) * 10 +
    Math.max(0, card.memoryCost ?? 0)
  );
}
