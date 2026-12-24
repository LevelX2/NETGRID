import type { CardInstanceId, GameState } from "@netgrid/shared";
import { CARD_DEFINITIONS_BY_ID } from "../../card-definitions";
import { hiddenVisibleCardId } from "../view/hidden-card-slot";

export function delayedAgendaAccessStartSourceIds(
  state: GameState,
): CardInstanceId[] {
  return (state.delayedAccessEffects ?? [])
    .filter(
      (entry) =>
        entry.kind === "delayed_agenda_access_replacement" &&
        entry.resolveAt === "runner_start_turn" &&
        delayedAgendaAccessEntryIsDue(state, entry),
    )
    .map((entry) => entry.agendaId)
    .sort();
}

export function delayedAgendaAccessEntryIsDue(
  state: GameState,
  entry: NonNullable<GameState["delayedAccessEffects"]>[number],
): boolean {
  if (entry.kind !== "delayed_agenda_access_replacement") return false;
  const instance = state.cardInstances[entry.agendaId];
  const server = state.corp.servers.find(
    (candidate) => candidate.id === entry.serverId,
  );
  return Boolean(
    instance &&
    instance.zone.side === "corp" &&
    instance.zone.zone === "serverRoot" &&
    instance.zone.serverId === entry.serverId &&
    server?.root.includes(entry.agendaId) &&
    CARD_DEFINITIONS_BY_ID[instance.definitionId]?.type === "agenda",
  );
}

/** A delayed agenda stays in the Corp root. Its choice names the slot, and
 * the Engine resolves it only among agendas still due in this window. */
export function delayedAgendaAtSlot(state: GameState, slot: unknown) {
  return delayedAgendaAccessStartSourceIds(state).find(
    (id) => hiddenVisibleCardId(state, id) === slot,
  );
}
