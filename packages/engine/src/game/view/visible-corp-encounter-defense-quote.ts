import { actionCreditCost } from "../../mechanics/action-cost";
import { ENCOUNTER_STRENGTH_COPY_SOURCE } from "../run/encounter-strength-copy";
import type {
  GameState,
  LegalAction,
  VisibleCard,
  VisibleCorpEncounterDefenseQuote,
  VisibleCorpEncounterStrengthQuote,
  VisibleEffectiveIceRunQuote,
} from "@netgrid/shared";
import { CARD_DEFINITIONS_BY_ID } from "../../card-definitions";
import { activatedAbilityBindingForLegalAction } from "../../ability-engine/card-capability-binding";
import { visibleCurrentIceBreakExchange } from "./visible-runner-break-exchange";
import { visibleEffectiveIceRunQuote } from "./visible-run-quote";
import { cardImplementationForDefinitionId } from "../../card-implementations/registry";
import { validateEncounterIceStrengthAction } from "../../ability-engine/encounter-ice-strength";
import {
  closedEncounterStrengthResponse,
  sameEncounterStrengthResponse,
} from "../../ability-engine/encounter-strength-response-definition";
import { projectCurrentActivatedAbilityForQuote } from "../legal-actions";
import { hasUnprovenInstalledRunnerVisibility } from "./post-install-rez-background";
import { visibleCorpCard } from "./card-view";
import { visibleEncounterAugmentationQuote } from "./visible-encounter-augmentation-quote";

export function visibleCorpEncounterDefenseQuotes(
  state: GameState,
  ice: VisibleCard,
  actions: readonly LegalAction[],
): VisibleCorpEncounterDefenseQuote[] {
  // A pending augmentation can precede normal encounter timing, but both
  // paths require the same current encounter and ICE.
  const run = state.run;
  if (run?.phase !== "encounter_ice" || run.encounteredIceId !== ice.instanceId)
    return [];
  const augmentation = actions.flatMap((action) => {
    const choice = state.pendingChoice;
    if (choice?.source === ENCOUNTER_STRENGTH_COPY_SOURCE)
      return choice.options
        .filter((o) => o.id !== "decline" && o.selectable !== false)
        .flatMap((o) => {
          const q = visibleEncounterAugmentationQuote(state, ice, action, o.id);
          return q ? [q] : [];
        });
    const quote = visibleEncounterAugmentationQuote(state, ice, action);
    return quote ? [quote] : [];
  });
  if (augmentation.length) return augmentation;
  if (
    state.timingPoint !== "run.encounter_ice" ||
    !ice.known ||
    !ice.rezzed ||
    !ice.definitionId
  )
    return [];
  const definition = CARD_DEFINITIONS_BY_ID[ice.definitionId];
  const current = visibleEffectiveIceRunQuote(state, ice.instanceId, ice);
  if (!definition || !current)
    throw new Error("Paid encounter defense has no current ICE authority.");
  const existingUnbrokenEndTheRunCount = current.subroutines.filter(
    (subroutine, index) =>
      subroutine.type === "end_the_run" &&
      !run.brokenSubroutineIndexes.includes(index) &&
      !run.resolvedSubroutineIndexes.includes(index) &&
      !run.ignoredSubroutineIndexes?.includes(index),
  ).length;
  return actions.flatMap<VisibleCorpEncounterDefenseQuote>((action) => {
    if (
      action.side !== "corp" ||
      action.type !== "activated_card_ability" ||
      action.expiresAtStateVersion !== state.stateVersion ||
      action.payload?.cardImplementationAbilityTiming !== "corp_encounter"
    )
      return [];
    const source = state.cardInstances[action.source];
    const sourceDefinition =
      source && CARD_DEFINITIONS_BY_ID[source.definitionId];
    if (!sourceDefinition)
      throw new Error("Encounter ability has no source definition.");
    const { ability } = activatedAbilityBindingForLegalAction(
      sourceDefinition,
      action,
    );
    if (
      ability.effects[0]?.kind === "add_current_encounter_ice_strength" ||
      ability.effects[0]?.kind === "ignore_runner_ice_strength_reductions"
    )
      return [
        currentEncounterStrengthQuote(
          state,
          ice,
          action,
          current,
          existingUnbrokenEndTheRunCount,
        ),
      ];
    if (
      action.source !== ice.instanceId ||
      ability.effects.length !== 1 ||
      ability.effects[0]?.kind !==
        "add_current_encounter_additional_subroutine" ||
      ability.effects[0].subroutine.kind !== "end_the_run" ||
      ability.effects[0].target !== "encountered_ice_self" ||
      ability.costs.some((cost) => cost.kind !== "credit")
    )
      return [];
    const creditCost = ability.costs.reduce(
      (sum, cost) => sum + (cost.kind === "credit" ? cost.amount : 0),
      0,
    );
    if (!Number.isSafeInteger(creditCost) || creditCost < 0)
      throw new Error("Paid encounter defense has an invalid credit cost.");
    const exchange = visibleCurrentIceBreakExchange(
      state,
      ice.instanceId,
      ice,
      current,
      1,
    );
    return [
      {
        kind: "add_end_the_run",
        actionId: action.actionId,
        creditCost,
        existingUnbrokenEndTheRunCount,
        exchange,
      },
    ];
  });
}

function closed(value: object, keys: readonly string[]): boolean {
  return Object.keys(value).every((key) => keys.includes(key));
}

function currentEncounterStrengthQuote(
  state: GameState,
  ice: VisibleCard,
  action: LegalAction,
  before: VisibleEffectiveIceRunQuote,
  remainingEndTheRunCount: number,
): VisibleCorpEncounterStrengthQuote {
  const target = validateEncounterIceStrengthAction(
    state,
    action,
    action.source,
  );
  const source = state.cardInstances[action.source]!;
  const definition = CARD_DEFINITIONS_BY_ID[source.definitionId]!;
  const { ability, capabilityKey } = activatedAbilityBindingForLegalAction(
    definition,
    action,
  );
  const creditCost = actionCreditCost(action);
  const protection =
    ability.effects[0]?.kind === "ignore_runner_ice_strength_reductions";
  const binding = {
    kind: (protection ? "ice_strength_protection" : "ice_strength") as
      | "ice_strength"
      | "ice_strength_protection",
    schemaVersion: 1 as const,
    actionId: action.actionId,
    capabilityKey,
    sourceCardInstanceId: action.source,
    sourceDefinitionId: source.definitionId,
    sourceServerId: target.sourceServerId,
    targetIceInstanceId: target.targetIceId,
    targetDefinitionId: target.targetDefinitionId,
    targetServerId: target.sourceServerId,
    runId: target.runId,
    stateVersion: state.stateVersion,
    creditCost,
    sourceTrashed: ability.costs.some((cost) => cost.kind === "trash_source"),
    expires: "encounter_end" as const,
    remainingEndTheRunCount,
  };
  const incomplete = (reason: string): VisibleCorpEncounterStrengthQuote => ({
    ...binding,
    complete: false,
    reason,
  });
  // Opposing installed identities are never inspected to decide their visibility.
  if (hasUnprovenInstalledRunnerVisibility(state))
    return incomplete("installed_runner_visibility_unproven");
  const implementation = cardImplementationForDefinitionId(
    source.definitionId,
  )!;
  const response = closedEncounterStrengthResponse(implementation);
  if (
    !response ||
    !sameEncounterStrengthResponse(response, ability) ||
    ability.costs.reduce(
      (sum, cost) => sum + (cost.kind === "credit" ? cost.amount : 0),
      0,
    ) !== creditCost ||
    action.costs.some(
      (cost) =>
        !closed(cost, ["credits"]) ||
        !Number.isSafeInteger(cost.credits) ||
        cost.credits! < 0,
    ) ||
    (action.payload?.cardImplementationTrashSourceCost === true) !==
      binding.sourceTrashed ||
    Object.values(state.cardInstances).some(
      (card) => card.hostedOn === action.source,
    )
  )
    return incomplete("source_cost_or_lifecycle_projection_required");
  const projected = projectCurrentActivatedAbilityForQuote(state, action);
  const effect = response.effects[0];
  const encounterEndCounter =
    effect?.kind === "add_current_encounter_ice_strength"
      ? (effect.encounterEndCounter ?? null)
      : null;
  const projectedSource = projected.cardInstances[action.source];
  const expectedCounters = [
    ...(state.run?.encounterEndIceCounters ?? []),
    ...(encounterEndCounter
      ? [
          {
            runId: target.runId,
            sourceCardInstanceId: action.source,
            sourceDefinitionId: source.definitionId,
            targetIceId: target.targetIceId,
            targetDefinitionId: target.targetDefinitionId,
            activationStateVersion: state.stateVersion,
            counterType: encounterEndCounter.counterType,
            amount: encounterEndCounter.amount,
          },
        ]
      : []),
  ];
  if (
    projected.randomCounter !== state.randomCounter ||
    projected.pendingChoice ||
    projected.imminentEvent ||
    projected.eventModificationWindow ||
    projected.replacementWindow ||
    projected.winner ||
    projected.stateVersion !== state.stateVersion ||
    projected.run?.runId !== target.runId ||
    projected.run.phase !== "encounter_ice" ||
    projected.run.encounteredIceId !== target.targetIceId ||
    projected.corp.credits !== state.corp.credits - creditCost ||
    JSON.stringify(projected.run.encounterEndIceCounters ?? []) !==
      JSON.stringify(expectedCounters) ||
    (binding.sourceTrashed
      ? projectedSource?.zone.zone !== "archives" ||
        !projected.corp.archives.includes(action.source)
      : !projectedSource?.rezzed ||
        projectedSource.maintenance === true ||
        JSON.stringify(projectedSource.zone) !== JSON.stringify(source.zone) ||
        !projected.corp.servers
          .find((s) => s.id === target.sourceServerId)
          ?.root.includes(action.source))
  )
    return incomplete("non_immediate_activation_projection");
  const afterIce = visibleCorpCard(
    projected,
    target.targetIceId,
    "corp",
    "ice",
  );
  const after = visibleEffectiveIceRunQuote(
    projected,
    target.targetIceId,
    afterIce,
  );
  if (!after)
    throw new Error("Encounter strength activation has no fresh target quote.");
  return {
    ...binding,
    complete: true,
    corpCreditsAfter: projected.corp.credits,
    encounterEndCounter: structuredClone(encounterEndCounter),
    before,
    after,
    beforeExchange:
      remainingEndTheRunCount === 0
        ? null
        : visibleCurrentIceBreakExchange(
            state,
            target.targetIceId,
            ice,
            before,
            remainingEndTheRunCount,
          ),
    afterExchange:
      remainingEndTheRunCount === 0
        ? null
        : visibleCurrentIceBreakExchange(
            projected,
            target.targetIceId,
            afterIce,
            after,
            remainingEndTheRunCount,
          ),
  };
}
