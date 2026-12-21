import type { GameState, ServerId } from "@netgrid/shared";
import { cardImplementationForDefinitionId } from "../card-implementations/registry";

/** Effective public bonus on current Fort membership. Paid cards never expose
 * the ordinary passive bonus from the moment they are scored. */
export function scoredFortIceStrengthBonus(
  state: GameState,
  serverId: ServerId | undefined,
): number {
  if (!serverId) return 0;
  let amount = 0;
  for (const id of state.corp.scoreArea) {
    const source = state.cardInstances[id];
    if (!source || source.selectedServerId !== serverId) continue;
    const agenda = cardImplementationForDefinitionId(
      source.definitionId,
    )?.scoredAgenda;
    if (agenda?.kind !== "choose_fort_ice_strength_bonus") continue;
    if (agenda.timing === "paid_corp_end_of_turn_next_runner_turn") continue;
    amount += agenda.amount;
  }
  return (
    amount +
    (state.paidScoredFortIceStrength ?? []).reduce(
      (total, modifier) =>
        modifier.serverId === serverId &&
        modifier.turnSerial === (state.turnSerial ?? 0)
          ? total + modifier.amount
          : total,
      0,
    )
  );
}
