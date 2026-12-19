import { planningCardByDefinitionId } from "@netgrid/cards/planning";

// Independent of action quotes, AI projections and the resulting pool balance.
// Only for printed values. Apply scenario-specific discounts and costs in the test.
export function printedCard(id: number) {
  const card = planningCardByDefinitionId(id);
  if (!card) throw Error("Missing test card " + id);
  return card.engine;
}
function numericCost(id: number, field: "installCost" | "rezCost") {
  const amount = printedCard(id).characteristics.numeric[field];
  if (typeof amount !== "number")
    throw Error("Missing " + field + " for " + id);
  return amount;
}
export const printedRez = (id: number) => numericCost(id, "rezCost");
export const printedInstall = (id: number) => numericCost(id, "installCost");
export function printedPlay(id: number) {
  const cost = printedCard(id).characteristics.playCost;
  if (cost?.kind !== "fixed") throw Error("Expected fixed play cost for " + id);
  return cost.credits;
}

export function moveFee(id: number) {
  const rule = printedCard(id).fortRunWindows![0]!;
  if (
    rule.kind !== "swap_rezzed_ice_between_forts_at_run_start" &&
    rule.kind !== "move_rezzed_ice_from_other_fort_to_outermost_at_run_start"
  )
    throw Error("Missing movement window");
  const fee = rule.costs.find((c) => c.kind === "credit");
  if (!fee) throw Error("Missing movement cost");
  return fee.amount;
}

/** Only a single unconditional effect on the controller. */
export function printedGain(id: number) {
  const gains = printedCard(id)
    .abilities?.filter((a) => a.kind === "on_play")
    .flatMap((a) => a.effects)
    .filter((e) => e.kind === "gain_credits");
  const gain = gains?.[0];
  if (
    gains?.length !== 1 ||
    !gain ||
    gain.recipient !== "controller" ||
    ("condition" in gain && gain.condition) ||
    typeof gain.amount !== "number"
  )
    throw Error("Expected one fixed on-play gain for " + id);
  return gain.amount;
}
