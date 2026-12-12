import { type ResolvedGameEffect } from "@netgrid/shared";

export function sanitizeResolvedGameEffect<Id extends string | number>(
  effect: ResolvedGameEffect<Id>,
): ResolvedGameEffect<Id> {
  return {
    effectId: effect.effectId,
    kind: effect.kind,
    visibility: effect.visibility,
    ...(effect.side ? { side: effect.side } : {}),
    ...(effect.amount !== undefined ? { amount: effect.amount } : {}),
    ...(effect.reason ? { reason: effect.reason } : {}),
    ...(effect.counterType ? { counterType: effect.counterType } : {}),
    ...(effect.removedCounterAmount !== undefined
      ? { removedCounterAmount: effect.removedCounterAmount }
      : {}),
    ...(effect.remainingCounters !== undefined
      ? { remainingCounters: effect.remainingCounters }
      : {}),
    ...(effect.addedCounterAmount !== undefined
      ? { addedCounterAmount: effect.addedCounterAmount }
      : {}),
    ...(effect.runnerTagsAfter !== undefined
      ? { runnerTagsAfter: effect.runnerTagsAfter }
      : {}),
    ...(effect.redactedKind ? { redactedKind: effect.redactedKind } : {}),
    ...(effect.sourceDefinitionId
      ? { sourceDefinitionId: effect.sourceDefinitionId }
      : {}),
    // Start-of-turn income from the public Runner rig belongs to one copy.
    ...(effect.kind === "gain_credits" &&
    effect.side === "runner" &&
    effect.visibility === "public" &&
    effect.reason === "start_of_turn" &&
    typeof effect.sourceCardInstanceId === "string" &&
    effect.sourceCardInstanceId.length > 0
      ? { sourceCardInstanceId: effect.sourceCardInstanceId }
      : {}),
    ...(effect.sourceTitle ? { sourceTitle: effect.sourceTitle } : {}),
    ...(effect.cardDefinitionId
      ? { cardDefinitionId: effect.cardDefinitionId }
      : {}),
    ...(effect.cardTitle ? { cardTitle: effect.cardTitle } : {}),
    ...(effect.runId ? { runId: effect.runId } : {}),
    ...(effect.accessServerId ? { accessServerId: effect.accessServerId } : {}),
    ...(effect.serverId ? { serverId: effect.serverId } : {}),
    ...(effect.serverLabel ? { serverLabel: effect.serverLabel } : {}),
    ...(effect.subroutineType ? { subroutineType: effect.subroutineType } : {}),
    ...(effect.subroutineIndex !== undefined
      ? { subroutineIndex: effect.subroutineIndex }
      : {}),
    ...(effect.bypassScheduled !== undefined
      ? { bypassScheduled: effect.bypassScheduled }
      : {}),
    ...(effect.icePosition !== undefined
      ? { icePosition: effect.icePosition }
      : {}),
  };
}
