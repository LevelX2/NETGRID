import { isCardDefinitionId, type PublicGameEvent } from "@netgrid/shared";
import { payloadAbilityId } from "../../actions/action-payload";

/** Combines the public card play and its ICE selection only for display. */
export function coalesceForcedRezTargetPresentationEvents(
  events: readonly PublicGameEvent[],
): PublicGameEvent[] {
  const result: PublicGameEvent[] = [];
  for (let index = 0; index < events.length; index += 1) {
    const play = events[index]!;
    const target = events[index + 1];
    const playPayload = play.publicPayload;
    const targetPayload = target?.publicPayload;
    if (
      (playPayload.actionType ?? play.type) !== "play_event" ||
      playPayload.actor !== "runner" ||
      payloadAbilityId(playPayload) !== "force_rez_or_trash_ice" ||
      !isCardDefinitionId(playPayload.cardDefinitionId) ||
      !target ||
      target.eventId !== play.eventId + 1 ||
      target.stateVersionBefore !== play.stateVersionAfter ||
      (targetPayload?.actionType ?? target.type) !== "resolve_choice" ||
      targetPayload?.actor !== "runner" ||
      payloadAbilityId(targetPayload) !== "force_rez_or_trash_ice" ||
      targetPayload.corpDecision !== undefined ||
      targetPayload.targetVisibility !== "installed_ice_position" ||
      typeof targetPayload.targetIcePositionLabel !== "string" ||
      !targetPayload.targetIcePositionLabel.trim() ||
      (targetPayload.resolvedEffects?.length ?? 0) > 0 ||
      (targetPayload.creditChanges?.length ?? 0) > 0
    ) {
      result.push(play);
      continue;
    }

    result.push({
      ...play,
      stateVersionAfter: target.stateVersionAfter,
      ...(target.historyRevision !== undefined
        ? { historyRevision: target.historyRevision }
        : {}),
      publicPayload: {
        ...playPayload,
        targetIcePositionLabel: targetPayload.targetIcePositionLabel,
        targetVisibility: targetPayload.targetVisibility,
        ...(typeof targetPayload.targetServerLabel === "string"
          ? { targetServerLabel: targetPayload.targetServerLabel }
          : {}),
      },
    });
    index += 1;
  }
  return result;
}
