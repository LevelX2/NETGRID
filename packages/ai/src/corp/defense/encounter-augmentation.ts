import { planningCardByDefinitionId } from "@netgrid/cards/planning";
import {
  isRunId,
  type AiDecisionInput,
  type LegalAction,
} from "@netgrid/shared";
import type { ActionSemanticCandidate } from "../../action-semantic-candidate-types";
import type { CorpGenericDefenseSignal } from "../../plans/corp-defense-contracts";
import type { ResidentPlanPortfolio } from "../../plans/resident-plan-portfolio";
import {
  exactCurrentChoiceAction,
  unresolvedChoiceFailure,
} from "../../runtime/plan-bound-choice-contract";

import { assessEncounterAugmentationStrength } from "./encounter-augmentation-strength";

const source = "ice_encounter.optional_counter_subroutine";
const strengthSource = "ice_encounter.optional_strength_counter";

function facts(input: AiDecisionInput) {
  const choice = input.playerView.pendingChoice;
  if (
    input.side !== "corp" ||
    (choice?.source !== source && choice?.source !== strengthSource)
  )
    return;
  const action = exactCurrentChoiceAction(input, choice);
  const run = input.playerView.run,
    ice = run?.encounteredIce,
    runId = run?.runId;
  const effect =
    ice?.definitionId === undefined
      ? undefined
      : planningCardByDefinitionId(ice.definitionId)?.engine.iceEncounter;
  if (
    !action ||
    !run ||
    !isRunId(runId) ||
    run.phase !== "encounter_ice" ||
    !ice?.known ||
    ice.instanceId !== choice.sourceCardInstanceId ||
    ice.definitionId !== choice.sourceCardDefinitionId ||
    (effect?.kind !== "optional_counter_for_subroutine" &&
      effect?.kind !== "optional_strength_with_encounter_end_counter") ||
    (choice.source === strengthSource) !==
      (effect.kind === "optional_strength_with_encounter_end_counter") ||
    choice.kind !== "select_option" ||
    choice.visibility !== "public" ||
    choice.minSelections !== 1 ||
    choice.maxSelections !== 1 ||
    choice.stateVersion !== input.playerView.stateVersion ||
    choice.options.length !== 2 ||
    choice.options.find((o) => o.id === "use")?.metadata?.amount !==
      (effect.kind === "optional_counter_for_subroutine"
        ? effect.amount
        : effect.effect.encounterEndCounter.amount) ||
    (effect.kind === "optional_strength_with_encounter_end_counter" &&
      choice.options.find((o) => o.id === "use")?.metadata?.strength !==
        effect.effect.amount) ||
    ["use", "decline"].some(
      (id) =>
        !choice.options.some(
          (o) => o.id === id && o.value === id && o.selectable !== false,
        ),
    )
  )
    throw Error("corp_encounter_augmentation_engine_binding_invalid");
  return { choice, action, run, runId, ice, effect };
}

/** Bounded Defense policy: threaten an exposed program; preserve strength when
 * there is no public target. It claims neither an unbroken routine nor a kill. */
export function corpEncounterAugmentationSignal(
  input: AiDecisionInput,
  candidates: readonly ActionSemanticCandidate[],
): CorpGenericDefenseSignal | undefined {
  const f = facts(input);
  if (!f) return;
  if (
    !candidates.some(
      (c) =>
        c.actionId === f.action.actionId &&
        c.semanticActionType === "choice.resolve",
    )
  )
    throw Error("corp_encounter_augmentation_semantics_missing");
  const strength =
    f.effect.kind === "optional_strength_with_encounter_end_counter"
      ? assessEncounterAugmentationStrength(input, f.action)
      : undefined;
  const target = strength
    ? strength.productive
    : (input.playerView.opponent.rig ?? []).some(
        (c) =>
          c.known &&
          c.faceup === true &&
          c.controller === "runner" &&
          (c.type === "program" || c.installedAsRunnerProgram !== undefined),
      );
  return {
    kind: "generic",
    defenseId: `encounter-augmentation:${f.choice.choiceId}`,
    serverId: f.run.attackedServerId,
    phase: "resolve_encounter_augmentation",
    sourceDefinitionIds: [f.ice.definitionId!],
    actionIds: [f.action.actionId],
    urgent: true,
    value: 1000,
    evidenceCode: strength
      ? `corp_encounter_augmentation_strength_${strength.reason}`
      : target
        ? "corp_encounter_augmentation_public_program_threat"
        : "corp_encounter_augmentation_preserve_strength_without_target",
    choiceResolution: {
      kind: "encounter_augmentation",
      choiceId: f.choice.choiceId,
      choiceSource: f.choice.source as typeof source | typeof strengthSource,
      sourceStateVersion: input.playerView.stateVersion,
      sourceCardId: f.ice.instanceId,
      runId: f.runId,
      selectedOptionId: target ? "use" : "decline",
    },
  };
}

/** Only transfers the selected Defense step's bound option. */
export function selectedDefenseEncounterAugmentation(
  input: AiDecisionInput,
  action: LegalAction,
  portfolio?: ResidentPlanPortfolio,
): string[] {
  const f = facts(input);
  const executor = portfolio?.instances.find(
    (i) =>
      i.instanceId === portfolio.executorInstanceId &&
      i.moduleId === "corp.defend_servers" &&
      i.executionState === "executor",
  );
  const state = executor?.moduleState as
    | { kind?: string; signals?: CorpGenericDefenseSignal[] }
    | undefined;
  const signal = state?.signals?.find(
    (s) =>
      s.phase === "resolve_encounter_augmentation" &&
      s.actionIds?.length === 1 &&
      s.actionIds[0] === action.actionId,
  );
  const r = signal?.choiceResolution;
  if (
    !f ||
    portfolio?.stateVersion !== input.playerView.stateVersion ||
    state?.kind !== "defense" ||
    f.action.actionId !== action.actionId ||
    signal?.serverId !== f.run.attackedServerId ||
    r?.kind !== "encounter_augmentation" ||
    r.runId !== f.run.runId ||
    r.choiceId !== f.choice.choiceId ||
    r.choiceSource !== f.choice.source ||
    r.sourceStateVersion !== input.playerView.stateVersion ||
    r.sourceCardId !== f.ice.instanceId ||
    !f.choice.options.some(
      (o) => o.id === r.selectedOptionId && o.selectable !== false,
    ) ||
    !action.choiceRequirements?.some(
      (q) =>
        q.choiceId === r.choiceId && q.optionIds.includes(r.selectedOptionId),
    )
  )
    throw unresolvedChoiceFailure(
      input,
      action,
      "Bind augmentation to the selected Defense executor, route and current Engine option.",
    );
  return [r.selectedOptionId];
}
