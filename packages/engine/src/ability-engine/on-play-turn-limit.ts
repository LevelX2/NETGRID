import type { CardDefinitionId, GameState } from "@netgrid/shared";
import type { OnPlayCardAbilityImplementation } from "./definition-types";

/** Copies share the printed limit; the public play journal is the only count. */
export function onPlayTurnLimitReached(
  state: Pick<GameState, "eventLog" | "turnSerial">,
  definitionId: CardDefinitionId,
  ability: OnPlayCardAbilityImplementation,
): boolean {
  const maximum = ability.maximumPlaysPerTurn;
  if (maximum === undefined) return false;
  const serial = state.turnSerial ?? 0;
  let played = 0;
  for (let i = state.eventLog.length - 1; i >= 0; i--) {
    const event = state.eventLog[i]!;
    if (event.turnSerial === undefined) continue;
    if (event.turnSerial < serial) break;
    if (
      event.turnSerial === serial &&
      (event.type === "play_event" || event.type === "play_operation") &&
      event.publicPayload.cardDefinitionId === definitionId
    )
      played++;
  }
  return played >= maximum;
}
