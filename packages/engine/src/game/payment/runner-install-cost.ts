import { programReserveBinding } from "../install/program-reserve-state";
import type {
  CardDefinition,
  CardInstanceId,
  GameState,
} from "@netgrid/shared";
import {
  activeCardImplementationModifiersForRunnerInstalled,
  isPublicRunnerInstalledModifier,
} from "../../ability-engine/card-implementation-modifiers";
import { definitionFor } from "../state/card-server-lookup";

/** One source-zone-aware price for normal and explicitly granted hand installs. */
export function runnerInstallCreditCost(
  state: GameState,
  cardId: CardInstanceId,
  definition: CardDefinition = definitionFor(state, cardId),
): number {
  return runnerInstallCreditCostWithSourceFilter(state, cardId, definition);
}

/** Conditional price comparison through the same modifier derivation as payment. */
export function runnerInstallCreditCostWithoutSource(
  state: GameState,
  cardId: CardInstanceId,
  sourceId: CardInstanceId,
): number {
  return runnerInstallCreditCostWithSourceFilter(
    state,
    cardId,
    definitionFor(state, cardId),
    sourceId,
  );
}

function runnerInstallCreditCostWithSourceFilter(
  state: GameState,
  cardId: CardInstanceId,
  definition: CardDefinition,
  excludedSourceId?: CardInstanceId,
): number {
  const instance = state.cardInstances[cardId];
  if (!instance) throw new Error("RUNNER_INSTALL_COST_TARGET_MISSING");
  if (definition.id !== instance.definitionId)
    throw new Error("RUNNER_INSTALL_COST_DEFINITION_MISMATCH");
  const base = definition.installCost ?? 0;
  const reserve = programReserveBinding(state, cardId);
  if (reserve)
    return Math.max(
      0,
      base -
        (reserve.sourceCardId === excludedSourceId
          ? 0
          : reserve.installDiscount),
    );
  if (
    definition.type !== "program" ||
    instance.controller !== "runner" ||
    instance.zone.side !== "runner" ||
    instance.zone.zone !== "grip" ||
    !state.runner.grip.includes(cardId)
  )
    return base;
  let reduction = 0;
  for (const {
    modifier,
    sourceCardInstanceId,
  } of activeCardImplementationModifiersForRunnerInstalled(
    state,
    "runner_install_cost",
  )) {
    if (
      sourceCardInstanceId === excludedSourceId ||
      state.cardInstances[sourceCardInstanceId]?.controller !== "runner" ||
      !isPublicRunnerInstalledModifier(modifier)
    )
      continue;
    if (
      modifier.operation !== "reduce" ||
      modifier.appliesTo.cardType !== "program" ||
      modifier.appliesTo.fromZone !== "grip" ||
      !Number.isSafeInteger(modifier.amount) ||
      modifier.amount < 0
    )
      throw new Error("RUNNER_INSTALL_COST_MODIFIER_INVALID");
    reduction += modifier.amount;
    if (!Number.isSafeInteger(reduction))
      throw new Error("RUNNER_INSTALL_COST_REDUCTION_OVERFLOW");
  }
  return Math.max(0, base - reduction);
}
