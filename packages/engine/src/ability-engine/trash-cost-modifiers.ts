/**
 * Quotes access trash costs from CardImplementation modifiers.
 *
 * The helper reads current server/root state and returns a public quote for the
 * existing access-trash action path. It does not trash cards or persist costs
 * after a source leaves play.
 */
import type {
  CardDefinition,
  CardInstanceId,
  GameState,
} from "@netgrid/shared";
import {
  activeCardImplementationModifiersForCorpRoot,
  cardDefinitionMatchesModifierAppliesTo,
  corpServerIdForInstalledCard,
  isPublicRezzedCorpRootModifier,
} from "./card-implementation-modifiers";
import type { CardTrashCostModifierImplementation } from "./definition-types";

import { currentAccessIdentity } from "../mechanics/access-identity";

export type TrashCostModifierQuote = {
  sourceCardInstanceId: CardInstanceId;
  sourceDefinitionId: CardDefinition["id"];
  sourceTitle: string;
  amount: number;
};

export type AccessTrashCostQuote = {
  baseCost: number;
  modifier: number;
  totalCost: number;
  modifiers: TrashCostModifierQuote[];
};

function trashCostModifierAppliesToCard(
  state: GameState,
  modifier: CardTrashCostModifierImplementation,
  sourceCardInstanceId: CardInstanceId,
  targetCardInstanceId: CardInstanceId,
  targetDefinition: CardDefinition,
): boolean {
  if (
    modifier.operation !== "increase" ||
    modifier.side !== "corp" ||
    !isPublicRezzedCorpRootModifier(modifier)
  )
    return false;
  if (
    !cardDefinitionMatchesModifierAppliesTo(
      targetDefinition,
      modifier.appliesTo,
    )
  )
    return false;
  if (!modifier.sameServerAsSource) return true;
  const targetServerId = corpServerIdForInstalledCard(
    state,
    targetCardInstanceId,
  );
  return (
    Boolean(targetServerId) &&
    corpServerIdForInstalledCard(state, sourceCardInstanceId) === targetServerId
  );
}

/**
 * Calculates the effective access trash cost for one accessed card.
 *
 * Callers are responsible for rebuilding this quote during revalidation before
 * runner credits are spent.
 */
export type ResolvedTrashContribution = Omit<
  NonNullable<
    NonNullable<GameState["run"]>["accessTrashContributions"]
  >[number],
  "accessId"
>;

export function quoteAccessTrashCost(
  state: GameState,
  targetCardInstanceId: CardInstanceId,
  targetDefinition: CardDefinition,
  baseCost: number,
): AccessTrashCostQuote {
  const accessId = currentAccessIdentity(state);
  const contributions: ResolvedTrashContribution[] = [];
  for (const contribution of state.run?.accessTrashContributions ?? []) {
    if (contribution.accessId !== accessId)
      throw Error("access_trash_contribution_stale");
    if (contribution.targetCardInstanceId === targetCardInstanceId)
      contributions.push(contribution);
  }
  return quoteTrashCostWithResolvedContributions(
    state,
    targetCardInstanceId,
    targetDefinition,
    baseCost,
    contributions,
  );
}

/** Pure price evaluation for an explicitly Engine-bound contribution context.
 * Live access and conditional preparation share this calculation; a caller
 * cannot create a PlayerAction or authorize a future access with this quote. */
export function quoteTrashCostWithResolvedContributions(
  state: GameState,
  targetCardInstanceId: CardInstanceId,
  targetDefinition: CardDefinition,
  baseCost: number,
  contributions: readonly ResolvedTrashContribution[],
): AccessTrashCostQuote {
  const modifiers: TrashCostModifierQuote[] = [];
  for (const match of activeCardImplementationModifiersForCorpRoot(
    state,
    "trash_cost",
  )) {
    if (match.sourceCardInstanceId === targetCardInstanceId) continue;
    if (
      !trashCostModifierAppliesToCard(
        state,
        match.modifier,
        match.sourceCardInstanceId,
        targetCardInstanceId,
        targetDefinition,
      )
    )
      continue;
    modifiers.push({
      sourceCardInstanceId: match.sourceCardInstanceId,
      sourceDefinitionId: match.sourceDefinitionId,
      sourceTitle: match.sourceDefinition.title,
      amount: match.modifier.amount,
    });
  }
  for (const contribution of contributions) {
    if (
      contribution.targetCardInstanceId !== targetCardInstanceId ||
      corpServerIdForInstalledCard(state, targetCardInstanceId) !==
        contribution.serverId
    )
      throw Error("access_trash_target_moved");
    modifiers.push({
      sourceCardInstanceId: contribution.sourceCardInstanceId,
      sourceDefinitionId: contribution.sourceDefinitionId,
      sourceTitle: contribution.sourceTitle,
      amount: contribution.amount,
    });
  }
  modifiers.sort((left, right) =>
    `${left.sourceDefinitionId}:${left.sourceCardInstanceId}`.localeCompare(
      `${right.sourceDefinitionId}:${right.sourceCardInstanceId}`,
    ),
  );
  const modifier = modifiers.reduce((sum, match) => sum + match.amount, 0);
  return {
    baseCost,
    modifier,
    totalCost: baseCost + modifier,
    modifiers,
  };
}
