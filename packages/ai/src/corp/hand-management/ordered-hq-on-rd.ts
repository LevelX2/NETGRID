import type { AiDecisionInput, VisibleChoiceOption } from "@netgrid/shared";
import { planningCardByDefinitionId } from "@netgrid/cards/planning";

/** Protect agendas in the HQ when possible. The top card is the first exposed,
 * so prefer the least costly leak if an early R&D run is not clearly blocked. */
export function orderedHqOnRdChoices(
  input: AiDecisionInput,
  options: readonly VisibleChoiceOption[],
): string[] {
  const choice = input.playerView.pendingChoice;
  if (
    !choice?.sourceCardDefinitionId ||
    choice.source !== "corp.ordered_hq_on_rd" ||
    choice.selectionOrdering !== "ordered" ||
    choice.deckTopOrderPresentation?.deck !== "rd" ||
    choice.minSelections !== choice.maxSelections
  )
    throw Error("ordered_hq_on_rd_engine_binding_invalid");
  const profile = planningCardByDefinitionId(choice.sourceCardDefinitionId)
    ?.engine.corpUtility;
  if (
    profile?.kind !== "draw_corp_cards_then_order_hq_on_rd" ||
    profile.putBackCount !== choice.maxSelections
  )
    throw Error("ordered_hq_on_rd_source_profile_stale");
  const rank = (o: VisibleChoiceOption) => {
    const card = input.playerView.own.gripOrHq.find(
      (c) => c.instanceId === o.value && c.known,
    );
    if (!card || o.id !== `card_${card.instanceId}`)
      throw Error("ordered_hq_on_rd_private_target_unbound");
    const copies = input.playerView.own.gripOrHq.filter(
      (c) => c.known && c.definitionId === card.definitionId,
    ).length;
    const playCost = card.cost ?? card.installCost ?? card.rezCost ?? 0;
    const value =
      card.type === "agenda"
        ? 100 + (card.agendaPoints ?? 0) * 10
        : card.type === "ice"
          ? 25
          : card.type === "operation"
            ? 12
            : 7;
    // Keep one copy of an important card, but shelve expensive surplus first.
    return value - Math.min(7, playCost) - Math.min(5, copies - 1) * 2;
  };
  return options
    .map((o) => ({ o, v: rank(o) }))
    .sort((a, b) => a.v - b.v || a.o.id.localeCompare(b.o.id))
    .slice(0, profile.putBackCount)
    .map((x) => x.o.id);
}
