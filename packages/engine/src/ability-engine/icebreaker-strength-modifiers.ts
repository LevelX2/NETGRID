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
import { runnerInstalledCardTypeThisTurn } from "../mechanics/runner-installation-history";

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
            m.condition.kind === "encountered_ice_counter_at_least" &&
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
    modifier.condition.kind !== "encountered_ice_counter_at_least" ||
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
  scope: "all" | "encounter" = "all",
): IcebreakerStrengthContribution[] {
  const ice = encounteredIceId
    ? state.cardInstances[encounteredIceId]
    : undefined;
  if (
    encounteredIceId &&
    (!ice || cardDefinitionForInstance(state, encounteredIceId).type !== "ice")
  )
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
    const amount =
      modifier.condition.kind === "installed_card_this_turn"
        ? scope === "all" &&
          !modifier.condition.triggerPerInstallation &&
          runnerInstalledCardTypeThisTurn(state, modifier.condition.cardType)
          ? modifier.amount
          : undefined
        : ice
          ? conditionalIcebreakerStrengthAmountForCounters(
              modifier,
              ice.counters,
            )
          : undefined;
    if (amount === undefined) continue;
    for (const targetCardInstanceId of state.runner.rig.programs) {
      if (
        (modifier.target === "source_active_installed_icebreaker" &&
          targetCardInstanceId !== sourceCardInstanceId) ||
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

function sumIcebreakerStrengthContributions(
  contributions: readonly IcebreakerStrengthContribution[],
  breakerId: CardInstanceId,
): number {
  return contributions.reduce(
    (sum, entry) =>
      sum + (entry.targetCardInstanceId === breakerId ? entry.amount : 0),
    0,
  );
}

/** One unchanged read owner only. The first target lazily builds the same
 * ordered list as the independent scalar lookup. Never keep across states,
 * receiver projections, encounter boundaries or scopes. */
export function icebreakerStrengthModifierReader(
  state: GameState,
  encounteredIceId?: CardInstanceId,
  scope: "all" | "encounter" = "all",
): (breakerId: CardInstanceId) => number {
  let contributions: IcebreakerStrengthContribution[] | undefined;
  return (breakerId) =>
    sumIcebreakerStrengthContributions(
      (contributions ??= icebreakerStrengthContributions(
        state,
        encounteredIceId,
        scope,
      )),
      breakerId,
    );
}

export function icebreakerStrengthModifier(
  state: GameState,
  breakerId: CardInstanceId,
  encounteredIceId?: CardInstanceId,
  scope: "all" | "encounter" = "all",
): number {
  return sumIcebreakerStrengthContributions(
    icebreakerStrengthContributions(state, encounteredIceId, scope),
    breakerId,
  );
}
