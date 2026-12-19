import type {
  BoardCardOrder,
  BoardCardOrders,
  VisibleCard,
} from "@netgrid/shared";
import type { PlayerView } from "./presented-player-view";

export function orderedCards(cards: VisibleCard[], order?: BoardCardOrder) {
  if (!order) return cards;
  const { positions } = order;
  if (
    positions.length !== cards.length ||
    new Set(positions).size !== cards.length ||
    positions.some((index) => !Number.isInteger(index) || !cards[index])
  )
    throw new Error("invalid_board_card_positions");
  return positions.map((index) => cards[index]!);
}

export function displayedHand(view: PlayerView) {
  return orderedCards(view.own.gripOrHq, view.cardOrders?.hand);
}

export function topLevelRigCards(cards: VisibleCard[]) {
  const ids = new Set(cards.map((card) => card.instanceId));
  return cards.filter((card) => !card.hostedOn || !ids.has(card.hostedOn));
}

// Position-based action labels follow the visible slots. Instance numbers
// and actual target references continue to use the unchanged native array.
export function displayedRig(cards: VisibleCard[], orders?: BoardCardOrders) {
  if (!orders) return cards;
  const roots = topLevelRigCards(cards);
  const replacements = new Map<VisibleCard, VisibleCard>();
  for (const zone of ["program", "hardware", "resource"] as const) {
    if (!orders[zone]) continue;
    const row = roots.filter((card) => card.type === zone);
    orderedCards(row, orders[zone]).forEach((item, i) =>
      replacements.set(row[i]!, item),
    );
  }
  return cards.map((card) => replacements.get(card) ?? card);
}
