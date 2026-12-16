import { cardCounter } from "../game/state/turn-flags-counters";
/**
 * Quotes access trash costs from CardImplementation modifiers.
 *
 * The helper reads current server/root state and returns a public quote for the
 * existing access-trash action path, including run-bound contributions left
 * by an active source. Mutation remains in the trash lifecycle owner.
 */
import type {
  CardDefinition,
  CardInstanceId,
  GameState,
} from "@netgrid/shared";
import {
  activeCardImplementationModifiersForCorpRoot,
  activeCardImplementationModifiersForRunnerInstalled,
  cardDefinitionMatchesModifierAppliesTo,
  corpServerIdForInstalledCard,
  isPublicRezzedCorpRootModifier,
} from "./card-implementation-modifiers";
import type { CardTrashCostModifierImplementation } from "./definition-types";
import { runnerTrashCostReduction } from "@netgrid/cards/engine";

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

/** A stored card keeps its actual zone during access. Never infer its origin
 * from the attacked fort (redirected/additional accesses can differ). */
export function trashCostTargetServerId(
  state: GameState,
  targetCardInstanceId: CardInstanceId,
  scope: CardTrashCostModifierImplementation["targetScope"],
) {
  const zone = state.cardInstances[targetCardInstanceId]?.zone;
  if (scope === "stored_and_installed" && zone?.side === "corp") {
    if (zone.zone === "hq") return "hq";
    if (zone.zone === "rd") return "rd";
    if (zone.zone === "archives") return "archives";
  }
  return corpServerIdForInstalledCard(state, targetCardInstanceId);
}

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
  const targetServerId = trashCostTargetServerId(
    state,
    targetCardInstanceId,
    modifier.targetScope,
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
  for (const match of activeCardImplementationModifiersForRunnerInstalled(
    state,
    "trash_cost",
  )) {
    const reduction = runnerTrashCostReduction(match.modifier);
    if (
      !reduction ||
      !cardDefinitionMatchesModifierAppliesTo(
        targetDefinition,
        reduction.appliesTo,
      )
    )
      continue;
    modifiers.push({
      sourceCardInstanceId: match.sourceCardInstanceId,
      sourceDefinitionId: match.sourceDefinitionId,
      sourceTitle: match.sourceDefinition.title,
      amount: -reduction.amount,
    });
  }
  for (const match of activeCardImplementationModifiersForCorpRoot(
    state,
    "trash_cost",
  )) {
    if (
      match.sourceCardInstanceId === targetCardInstanceId &&
      match.modifier.includeSource !== true
    )
      continue;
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
  for (const snapshot of state.run?.trashCostModifierSnapshots ?? []) {
    if (snapshot.runId !== state.run?.runId)
      throw Error("trash_cost_snapshot_run_mismatch");
    if (
      snapshot.appliesToCardType !== targetDefinition.type ||
      (!snapshot.includeSource &&
        snapshot.sourceCardInstanceId === targetCardInstanceId) ||
      trashCostTargetServerId(
        state,
        targetCardInstanceId,
        snapshot.targetScope,
      ) !== snapshot.serverId
    )
      continue;
    modifiers.push({
      sourceCardInstanceId: snapshot.sourceCardInstanceId,
      sourceDefinitionId: snapshot.sourceDefinitionId,
      sourceTitle: snapshot.sourceTitle,
      amount: snapshot.amount,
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
  const targetZone = state.cardInstances[targetCardInstanceId]?.zone;
  const partition = cardCounter(state, targetCardInstanceId, "partition");
  if (
    partition > 0 && targetZone?.side === "corp" && targetZone.zone === "serverRoot" &&
    (targetDefinition.type === "asset" || targetDefinition.type === "upgrade")
  )
    modifiers.push({
      sourceCardInstanceId: targetCardInstanceId,
      sourceDefinitionId: targetDefinition.id,
      sourceTitle: targetDefinition.title,
      amount: partition,
    });
  modifiers.sort((left, right) =>
    `${left.sourceDefinitionId}:${left.sourceCardInstanceId}`.localeCompare(
      `${right.sourceDefinitionId}:${right.sourceCardInstanceId}`,
    ),
  );
  const modifier = modifiers.reduce((sum, match) => sum + match.amount, 0);
  return {
    baseCost,
    modifier,
    totalCost: Math.max(0, baseCost + modifier),
    modifiers,
  };
}
