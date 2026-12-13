import type { AiDecisionInput, VisibleCard } from "@netgrid/shared";
import { planningCardByDefinitionId } from "@netgrid/cards/planning";
import { deckTactic, reinstallationRun } from "../../deck-tactics";

function mechanics(card: VisibleCard) {
  return card.known && card.definitionId
    ? planningCardByDefinitionId(card.definitionId)?.engine
    : undefined;
}

// Budget for a conditional next-turn plan only. Its actual reinstallation
// and run are decided against fresh Engine offers in their own windows.
export function workshopFollowUp(
  input: AiDecisionInput,
  target: VisibleCard,
  discount: number,
  setupCredits: number,
) {
  const { own, opponent } = input.playerView;
  if (
    own.tags !== 0 ||
    (opponent.handCount < 2 && opponent.deckCount < 2) ||
    deckTactic(input) !== "workshop_reinstallation"
  )
    return false;
  const price = mechanics(target)?.characteristics.numeric.installCost;
  if (price == null) return false;
  return own.gripOrHq.some((event) => {
    const cost = mechanics(event)?.characteristics.playCost;
    return (
      !!event.definitionId &&
      cost?.kind === "fixed" &&
      reinstallationRun(event.definitionId) &&
      own.credits >= setupCredits + Math.max(0, price - discount) + cost.credits
    );
  });
}

export function keepWorkshopChip(input: AiDecisionInput, card: VisibleCard) {
  const { own, pendingChoice } = input.playerView;
  if (
    input.side !== "runner" ||
    pendingChoice?.source !== "discard_phase" ||
    !card.subtypes?.includes("chip") ||
    deckTactic(input) !== "workshop_reinstallation"
  )
    return false;
  const chips = own.gripOrHq.filter((c) => c.subtypes?.includes("chip"));
  if (chips.length !== 1 || chips[0]?.instanceId !== card.instanceId)
    return false;
  const rig = own.rig ?? [];
  return [...rig, ...own.gripOrHq].some((source) => {
    const e = mechanics(source),
      p = e?.runnerReserveTrade;
    if (
      !e ||
      !p ||
      source.maintenance ||
      p.fromZone !== "heap" ||
      p.trashGripSubtype !== "chip"
    )
      return false;
    const installed = rig.includes(source);
    if (
      !installed &&
      rig.some((c) => !c.maintenance && mechanics(c)?.runnerReserveTrade)
    )
      return false;
    const setup = installed ? 0 : e.characteristics.numeric.installCost;
    if (setup == null) return false;
    return own.heapOrArchives.some(
      (target) =>
        target.known &&
        target.type === "hardware" &&
        p.target.includes(target.type) &&
        workshopFollowUp(input, target, p.installDiscount, setup),
    );
  });
}
