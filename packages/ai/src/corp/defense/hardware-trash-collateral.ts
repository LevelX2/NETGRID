import { planningCardByDefinitionId } from "@netgrid/cards/planning";
import type { VisibleCard } from "@netgrid/shared";

/** A seen hardware source can have additional compulsory trash consequences. */
export function visibleHardwareTrashCollateral(
  source: VisibleCard,
  rig: readonly VisibleCard[],
) {
  if (
    source.known !== true ||
    source.type !== "hardware" ||
    source.definitionId === undefined ||
    planningCardByDefinitionId(source.definitionId)?.engine
      .runnerHardwareCollateralOnTrash?.kind !==
      "trash_decks_and_non_cybernetic_hardware"
  )
    return [];
  return rig.filter(
    (card) =>
      card.instanceId !== source.instanceId &&
      card.known === true &&
      card.type === "hardware" &&
      card.owner === "runner" &&
      card.definitionId !== undefined &&
      (planningCardByDefinitionId(card.definitionId)?.engine.hardwareDeck ===
        true ||
        (card.subtypes !== undefined &&
          !card.subtypes.includes("cybernetics"))),
  );
}

/** Rank marginal loss, so mutually redundant collateral from multiple chosen sources is not counted twice. */
export function rankHardwareTrashOptionsByLoss<
  T extends { optionId: string; card: VisibleCard },
>(
  options: readonly T[],
  rig: readonly VisibleCard[],
  count: number,
  value: (card: VisibleCard) => number,
): T[] {
  const chosen: T[] = [];
  const expectedLoss = new Set<string>();
  const remaining = [...options];
  while (remaining.length && chosen.length < count) {
    const effects = (candidate: T) => [
      candidate.card,
      ...visibleHardwareTrashCollateral(candidate.card, rig),
    ];
    const marginal = (candidate: T) =>
      effects(candidate).reduce(
        (sum, card) =>
          sum + (expectedLoss.has(card.instanceId) ? 0 : value(card)),
        0,
      );
    remaining.sort(
      (a, b) =>
        marginal(b) - marginal(a) || a.optionId.localeCompare(b.optionId),
    );
    const selected = remaining.shift()!;
    chosen.push(selected);
    for (const card of effects(selected)) expectedLoss.add(card.instanceId);
  }
  return chosen;
}
