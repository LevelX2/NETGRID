import { requireRunnerTurnRunHistory } from "../../mechanics/runner-turn-run-history";
import { programReserveBinding } from "../install/program-reserve-state";
import type {
  CardDefinition,
  CardInstanceId,
  GameState,
} from "@netgrid/shared";
import {
  activeCardImplementationModifiersForRunnerInstalled,
  activeCardImplementationModifiersForCorpRoot,
  isPublicRezzedCorpRootModifier,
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
  publicSources?: CardInstanceId[],
): number {
  const instance = state.cardInstances[cardId];
  if (!instance) throw new Error("RUNNER_INSTALL_COST_TARGET_MISSING");
  if (definition.id !== instance.definitionId)
    throw new Error("RUNNER_INSTALL_COST_DEFINITION_MISMATCH");
  const reserve = programReserveBinding(state, cardId);
  const base = creditPriceAfterReserve(definition, reserve, excludedSourceId);
  if (
    definition.type === "resource" &&
    instance.controller === "runner" &&
    instance.zone.side === "runner"
  )
    return (
      base + runnerResourceInstallSurcharge(state, excludedSourceId).amount
    );
  if (reserve && definition.type !== "hardware") return base;
  if (
    instance.controller !== "runner" ||
    instance.zone.side !== "runner" ||
    (definition.type !== "program" && definition.type !== "hardware")
  )
    return base;
  let reduction = 0;
  let firstInstallReduction = 0;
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
      !Number.isSafeInteger(modifier.amount) ||
      modifier.amount < 0
    )
      throw new Error("RUNNER_INSTALL_COST_MODIFIER_INVALID");
    const filter = modifier.appliesTo;
    if (filter.cardType !== definition.type) continue;
    if (filter.cardType === "program") {
      if (filter.fromZone !== "grip")
        throw Error("RUNNER_INSTALL_COST_MODIFIER_INVALID");
      if (instance.zone.zone !== "grip" || !state.runner.grip.includes(cardId))
        continue;
      if (filter.oncePerOwnTurnFirstInstall) {
        if (
          state.firstRunnerGripProgramInstallTurnSerial === state.turnSerial ||
          requireRunnerTurnRunHistory(state).current === null
        )
          continue;
        if (modifier.amount > firstInstallReduction) {
          if (reduction + firstInstallReduction < base)
            publicSources?.push(sourceCardInstanceId);
          firstInstallReduction = modifier.amount;
        }
        continue;
      }
    } else {
      if (
        !filter.requiredSubtype ||
        (filter.excludedSubtype !== undefined &&
          (!filter.excludedSubtype ||
            filter.requiredSubtype === filter.excludedSubtype))
      )
        throw Error("RUNNER_INSTALL_COST_SUBTYPE_FILTER_INVALID");
      if (
        !definition.subtypes.includes(filter.requiredSubtype) ||
        (filter.excludedSubtype !== undefined &&
          definition.subtypes.includes(filter.excludedSubtype))
      )
        continue;
    }
    if (reduction < base && modifier.amount > 0)
      publicSources?.push(sourceCardInstanceId);
    reduction += modifier.amount;
    if (!Number.isSafeInteger(reduction))
      throw new Error("RUNNER_INSTALL_COST_REDUCTION_OVERFLOW");
  }
  return Math.max(0, base - reduction - firstInstallReduction);
}

/** Public active Corp sources only; no facedown card or resource identity is published. */
export function runnerResourceInstallSurcharge(
  state: GameState,
  excludedSourceId?: CardInstanceId,
) {
  const sources: { definitionId: CardDefinition["id"]; amount: number }[] = [];
  if (state.runner.tags > 0) {
    for (const match of activeCardImplementationModifiersForCorpRoot(
      state,
      "runner_install_cost",
    )) {
      const { modifier } = match;
      if (
        match.sourceCardInstanceId === excludedSourceId ||
        modifier.operation !== "increase" ||
        modifier.appliesTo.cardType !== "resource" ||
        modifier.appliesTo.runnerTagged !== true ||
        !isPublicRezzedCorpRootModifier(modifier)
      )
        continue;
      if (!Number.isSafeInteger(modifier.amount) || modifier.amount <= 0)
        throw Error("RUNNER_RESOURCE_INSTALL_SURCHARGE_INVALID");
      sources.push({
        definitionId: match.sourceDefinition.id,
        amount: modifier.amount,
      });
    }
  }
  return {
    sources,
    amount: sources.reduce((sum, source) => sum + source.amount, 0),
  };
}

function creditPriceAfterReserve(
  definition: CardDefinition,
  reserve: ReturnType<typeof programReserveBinding>,
  excludedSourceId?: CardInstanceId,
): number {
  const grantedReduction =
    reserve && reserve.sourceCardId !== excludedSourceId
      ? reserve.installDiscount
      : 0;
  return Math.max(0, (definition.installCost ?? 0) - grantedReduction);
}

/** Effective continuous hardware savings, separately from any one-shot grants. */
export function runnerHardwareInstallCreditQuote(
  state: GameState,
  cardId: CardInstanceId,
  definition: CardDefinition,
) {
  if (definition.type !== "hardware")
    throw Error("RUNNER_HARDWARE_INSTALL_QUOTE_INVALID");
  const sourceCardIds: CardInstanceId[] = [];
  const price = runnerInstallCreditCostWithSourceFilter(
    state,
    cardId,
    definition,
    undefined,
    sourceCardIds,
  );
  return {
    price,
    reduction:
      creditPriceAfterReserve(
        definition,
        programReserveBinding(state, cardId),
      ) - price,
    sourceDefinitionIds: [...new Set(sourceCardIds)].map(
      (id) => state.cardInstances[id]!.definitionId,
    ),
  };
}
