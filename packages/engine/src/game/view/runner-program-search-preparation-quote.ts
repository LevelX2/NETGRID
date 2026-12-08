import {
  canonicalCapabilityId,
  engineCardByDefinitionId,
} from "@netgrid/cards/engine";
import type { GameState, LegalAction } from "@netgrid/shared";
import {
  maxHandSize,
  runnerMemoryLimit,
} from "../../ability-engine/effective-values";
import {
  projectLegalActionForQuote,
  installationQuotePrivateBoundaryCrossed,
} from "../action-quote-projection";
import { applyResolvedSearchToGripMove } from "../hidden-zone/search-choice-move-intents";
import { removeFromAllZones } from "../state/zone-mutation";

/** Runs the real setup and source costs. The declared receiver move reuses the
 * search mutation owner, explicitly before shuffle; only order-independent
 * installation costs/capacity are projected. No random outcome is predicted. */
export function visibleRunnerProgramSearchPreparationQuote(
  state: GameState,
  action: LegalAction,
  actionsFor: (s: GameState) => LegalAction[],
): LegalAction["runnerProgramSearchPreparationQuote"] {
  if (
    action.side !== "runner" ||
    state.run ||
    state.pendingChoice ||
    state.timingPoint !== "runner_action.main" ||
    !["install_card", "activated_card_ability"].includes(action.type)
  )
    return;
  const source = state.cardInstances[action.source];
  const engine =
    source && engineCardByDefinitionId(source.definitionId)?.engine;
  const ability = engine?.abilities?.[0];
  if (
    !source ||
    !engine ||
    engine.abilities?.length !== 1 ||
    engine.modifiers?.length ||
    engine.lifecycle ||
    engine.icebreakerAbilities?.length ||
    engine.normalMaintenanceReward ||
    engine.restrictedHostedCreditSource ||
    ability?.kind !== "activated" ||
    ability.effects.length !== 1 ||
    ability.effects[0]!.kind !== "search_stack_to_grip" ||
    !["program", "non_icebreaker_program"].includes(
      ability.effects[0]!.filter,
    ) ||
    !ability.costs.some((c) => c.kind === "trash_source")
  )
    return;
  const binding = {
    schemaVersion: 1 as const,
    actionId: action.actionId,
    stateVersion: state.stateVersion,
    sourceCardInstanceId: source.instanceId,
    sourceDefinitionId: source.definitionId,
    capabilityKey: ability.capabilityKey,
    assumption:
      "declared_target_to_grip_before_shuffle_then_normal_install" as const,
  };
  const unknown = (
    reason: "source_response_required" | "search_unavailable",
  ) => ({ ...binding, complete: false as const, reason });
  const plain = (a: LegalAction) =>
    !a.choiceRequirements?.length &&
    !a.payload?.runnerProgramTrashBeforeInstall &&
    !a.payload?.hostOnCardId &&
    a.costs.every((c) =>
      Object.keys(c).every((k) => k === "clicks" || k === "credits"),
    );
  if (!plain(action)) return unknown("source_response_required");
  let prepared = state;
  if (action.type === "install_card") {
    prepared = projectLegalActionForQuote(state, action);
    if (
      prepared.pendingChoice ||
      prepared.winner ||
      prepared.eventModificationWindow ||
      installationQuotePrivateBoundaryCrossed(
        state,
        prepared,
        source.instanceId,
      )
    )
      return unknown("source_response_required");
  }
  const search =
    action.type === "activated_card_ability"
      ? action
      : actionsFor(prepared).find(
          (a) =>
            a.type === "activated_card_ability" &&
            a.source === source.instanceId &&
            a.abilityRef?.sourceAbilityId ===
              canonicalCapabilityId(source.definitionId, ability.capabilityKey),
        );
  if (!search) return unknown("search_unavailable");
  if (!plain(search)) return unknown("source_response_required");
  const paid = projectLegalActionForQuote(prepared, search),
    choice = paid.pendingChoice;
  if (
    !choice ||
    choice.sourceCardInstanceId !== source.instanceId ||
    choice.cardSearchPresentation?.sourceZone !== "stack" ||
    choice.cardSearchPresentation.destination !== "grip" ||
    choice.maxSelections !== 1 ||
    paid.winner ||
    paid.eventModificationWindow ||
    paid.randomCounter !== prepared.randomCounter
  )
    return unknown("source_response_required");
  type Q = Extract<
    NonNullable<LegalAction["runnerProgramSearchPreparationQuote"]>,
    { complete: true }
  >;
  const options: Q["options"] = [];
  for (const option of choice.options) {
    const id = typeof option.value === "string" ? option.value : undefined;
    const target = id && paid.cardInstances[id];
    if (!id || !target || option.selectable === false) continue;
    const receiving = structuredClone(paid);
    applyResolvedSearchToGripMove({
      selection: {
        sourceCardId: source.instanceId,
        sourceDefinitionId: source.definitionId,
        selectedCardId: id,
        sourceZone: "stack",
        filter: ability.effects[0]!.filter,
        revealToCorp: ability.effects[0]!.revealToCorp,
        shuffleNeeded: true,
      },
      sourceCardIds: receiving.runner.stack,
      sourceDefinition: {
        id: source.definitionId,
        type: engineCardByDefinitionId(source.definitionId)!.cardType,
      },
      selectedCardDefinitionId: target.definitionId,
      installedRunnerResourceIds: receiving.runner.rig.resources,
      cardInstances: receiving.cardInstances,
      removeFromAllZones: (cardId) => removeFromAllZones(receiving, cardId),
      addToGrip: (cardId) => receiving.runner.grip.push(cardId),
    });
    delete receiving.pendingChoice;
    const handCountAfterSearch = receiving.runner.grip.length,
      handLimitAfterSearch = maxHandSize(receiving, "runner");
    const install = actionsFor(receiving).find(
      (a) => a.type === "install_card" && a.source === id && plain(a),
    );
    if (!install) {
      options.push({
        targetDefinitionId: target.definitionId,
        complete: false,
        reason: "target_install_unavailable",
      });
      continue;
    }
    const after = projectLegalActionForQuote(receiving, install);
    if (
      after.pendingChoice ||
      after.winner ||
      after.eventModificationWindow ||
      installationQuotePrivateBoundaryCrossed(receiving, after, id)
    ) {
      options.push({
        targetDefinitionId: target.definitionId,
        complete: false,
        reason: "target_response_required",
      });
      continue;
    }
    options.push({
      targetDefinitionId: target.definitionId,
      complete: true,
      creditsAfterPreparation: after.runner.credits,
      clicksAfterPreparation: after.runner.clicks,
      handCountAfterSearch,
      handLimitAfterSearch,
      handCountAfterPreparation: after.runner.grip.length,
      handLimitAfterPreparation: maxHandSize(after, "runner"),
      memoryUsedAfterPreparation: after.runner.memoryUsed,
      memoryLimitAfterPreparation: runnerMemoryLimit(after),
    });
  }
  // A definition-level commitment must fit every still-selectable copy. Never
  // make an implicit choice of a private Stack instance or its position.
  const byDefinition = new Map<number, Q["options"][number]>();
  for (const option of options) {
    const old = byDefinition.get(option.targetDefinitionId);
    byDefinition.set(
      option.targetDefinitionId,
      old && JSON.stringify(old) !== JSON.stringify(option)
        ? {
            targetDefinitionId: option.targetDefinitionId,
            complete: false,
            reason: "target_instance_dependent",
          }
        : option,
    );
  }
  return {
    ...binding,
    complete: true,
    options: [...byDefinition.values()].sort(
      (a, b) => a.targetDefinitionId - b.targetDefinitionId,
    ),
  };
}
