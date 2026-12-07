import type { CardInstanceId, GameState } from "@netgrid/shared";
import {
  activeCardImplementationModifiersForRunnerInstalled,
  cardDefinitionForInstance,
  effectiveCardHasNormalizedSubtype,
  isPublicRunnerInstalledModifier,
} from "./card-implementation-modifiers";
import { isInstalledRunnerCard } from "../mechanics/maintenance-state";
import { cardImplementationForDefinitionId } from "../card-implementations/registry";
import { runnerInstalledCardIds } from "../mechanics/runner-installed-cards";
import type { CardModifierImplementation } from "./definition-types";

/** Public installed sources, including currently inactive copies. */
export function conditionalIcebreakerStrengthSourceIds(state: GameState) {
  return runnerInstalledCardIds(state)
    .filter((id) => {
      const source = state.cardInstances[id]!;
      return (
        source.faceup &&
        source.controller === "runner" &&
        cardImplementationForDefinitionId(source.definitionId)?.modifiers?.some(
          (m) =>
            m.kind === "icebreaker_strength" &&
            isPublicRunnerInstalledModifier(m),
        )
      );
    })
    .sort();
}

export type IcebreakerStrengthContribution = {
  sourceCardInstanceId: CardInstanceId;
  targetCardInstanceId: CardInstanceId;
  amount: number;
};

function activeRunnerInstallation(
  state: GameState,
  id: CardInstanceId,
): boolean {
  const instance = state.cardInstances[id];
  return (
    isInstalledRunnerCard(state, id) &&
    instance?.controller === "runner" &&
    instance.faceup &&
    instance.rezzed &&
    !instance.maintenance
  );
}

/** Shared canonical condition for live encounters and public rig projections. */
export function conditionalIcebreakerStrengthAmountForCounters(
  modifier: CardModifierImplementation,
  counters: Readonly<Record<string, number>> | undefined,
): number | undefined {
  if (
    modifier.kind !== "icebreaker_strength" ||
    !isPublicRunnerInstalledModifier(modifier) ||
    (counters?.[modifier.condition.counterType] ?? 0) <
      modifier.condition.minimum
  )
    return undefined;
  return modifier.amount;
}

/** The optional ICE binding is only for an explicitly requested encounter quote.
 * Live consumers use the current encounter, never an approach or remembered ICE. */
export function icebreakerStrengthContributions(
  state: GameState,
  encounteredIceId: CardInstanceId | undefined = state.run?.phase ===
  "encounter_ice"
    ? state.run.encounteredIceId
    : undefined,
): IcebreakerStrengthContribution[] {
  if (!encounteredIceId) return [];
  const ice = state.cardInstances[encounteredIceId];
  if (!ice || cardDefinitionForInstance(state, encounteredIceId).type !== "ice")
    throw new Error("icebreaker_strength_encounter_ice_missing");
  const contributions: IcebreakerStrengthContribution[] = [];
  for (const active of activeCardImplementationModifiersForRunnerInstalled(
    state,
    "icebreaker_strength",
  )) {
    const { modifier, sourceCardInstanceId } = active;
    if (
      !isPublicRunnerInstalledModifier(modifier) ||
      !activeRunnerInstallation(state, sourceCardInstanceId)
    )
      continue;
    const amount = conditionalIcebreakerStrengthAmountForCounters(
      modifier,
      ice.counters,
    );
    if (amount === undefined) continue;
    for (const targetCardInstanceId of state.runner.rig.programs) {
      if (
        !activeRunnerInstallation(state, targetCardInstanceId) ||
        !effectiveCardHasNormalizedSubtype(
          state,
          targetCardInstanceId,
          "icebreaker",
        )
      )
        continue;
      contributions.push({
        sourceCardInstanceId,
        targetCardInstanceId,
        amount,
      });
    }
  }
  return contributions;
}

export function icebreakerStrengthModifier(
  state: GameState,
  breakerId: CardInstanceId,
  encounteredIceId?: CardInstanceId,
): number {
  return icebreakerStrengthContributions(state, encounteredIceId).reduce(
    (sum, entry) =>
      sum + (entry.targetCardInstanceId === breakerId ? entry.amount : 0),
    0,
  );
}
