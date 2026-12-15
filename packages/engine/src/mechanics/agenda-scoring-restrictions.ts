import type { CardInstanceId, GameState } from "@netgrid/shared";
import { cardImplementationForDefinitionId } from "../card-implementations/registry";

/** A turn includes either player's turn, independent of temporary priority. */
export function agendaScoreRestrictionMet(
  state: Pick<GameState, "cardInstances" | "corp" | "turnSerial">,
  cardId: CardInstanceId,
): boolean {
  const instance = state.cardInstances[cardId];
  if (!instance) throw Error("agenda_score_restriction_source_missing");
  const restriction = cardImplementationForDefinitionId(
    instance.definitionId,
  )?.scoreRestriction;
  if (!restriction) return true;
  if (restriction.kind !== "not_installed_this_turn")
    throw Error("agenda_score_restriction_unsupported");
  const installedAt = instance.installedAtTurnSerial;
  if (
    instance.zone.side !== "corp" ||
    instance.zone.zone !== "serverRoot" ||
    !state.corp.servers.some((server) => server.root.includes(cardId)) ||
    !Number.isSafeInteger(state.turnSerial) ||
    state.turnSerial! < 0 ||
    !Number.isSafeInteger(installedAt) ||
    installedAt! < 0 ||
    installedAt! > state.turnSerial!
  )
    throw Error("agenda_installation_turn_receipt_invalid");
  return installedAt! < state.turnSerial!;
}
