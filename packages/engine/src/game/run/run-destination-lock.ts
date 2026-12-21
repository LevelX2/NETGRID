import type {
  CardDefinitionId,
  CardInstanceId,
  CounterType,
  GameState,
  LegalAction,
  ResolvedGameEffect,
  ServerId,
} from "@netgrid/shared";
import { CARD_DEFINITIONS_BY_ID } from "../../card-definitions";
import { publicCounterMutation } from "../../mechanics/public-counter-mutations";
import { successfulRunServerId } from "./run-server-identities";

type Fort = Exclude<ServerId, "new_remote">;
type Lock = NonNullable<GameState["runnerRunDestinationLock"]>;

/** Persistent destination legality, independent of turn grants and prices. */
export function canRunOnFort(state: GameState, serverId: Fort): boolean {
  const lock = state.runnerRunDestinationLock;
  return (
    (!lock || lock.serverId === serverId) &&
    state.corp.servers.some((server) => server.id === serverId)
  );
}

export function placeAccessedFortRunDestinationLock(
  state: GameState,
  sourceId: CardInstanceId,
  sourceDefinitionId: CardDefinitionId,
  sourceAbilityId: string,
  counterType: Extract<CounterType, "jar">,
  effectId: string,
): ResolvedGameEffect | undefined {
  const run = state.run;
  const card = state.cardInstances[sourceId];
  const entry = run?.breach?.queue[run.breach.currentIndex];
  const zone = card?.zone;
  if (
    !run ||
    run.accessedCardId !== sourceId ||
    card?.definitionId !== sourceDefinitionId ||
    entry?.cardInstanceId !== sourceId ||
    zone?.side !== "corp" ||
    zone.zone !== "serverRoot" ||
    entry.serverId !== zone.serverId ||
    !state.corp.servers.some(
      (server) => server.id === zone.serverId && server.root.includes(sourceId),
    )
  )
    throw Error("run_destination_lock_access_binding_invalid");

  if (state.runnerRunDestinationLock) return;
  const lock: Lock = {
    serverId: zone.serverId,
    sourceDefinitionId,
    sourceAbilityId,
    counterType,
    placedDuringRunId: run.runId,
  };
  state.runnerRunDestinationLock = lock;
  return lockEffect(lock, effectId, true);
}

export function releaseRunDestinationLockOnSuccess(
  state: GameState,
  run: NonNullable<GameState["run"]>,
  action?: LegalAction,
): void {
  const lock = state.runnerRunDestinationLock;
  if (
    !lock ||
    lock.placedDuringRunId === run.runId ||
    lock.serverId !== successfulRunServerId(run)
  )
    return;
  delete state.runnerRunDestinationLock;
  if (action)
    (action.resolvedEffects ??= []).push(
      lockEffect(lock, `${run.runId}.run_destination_lock_released`, false),
    );
}

function lockEffect(
  lock: Lock,
  effectId: string,
  placing: boolean,
): ResolvedGameEffect {
  return {
    effectId,
    kind: "counter_change",
    visibility: "public",
    side: "runner",
    reason: placing
      ? "run_destination_lock_placed"
      : "run_destination_lock_released",
    counterMutation: publicCounterMutation({
      operation: placing ? "add" : "remove",
      counterType: lock.counterType,
      scope: { kind: "server", serverId: lock.serverId },
      before: placing ? 0 : 1,
      after: placing ? 1 : 0,
    }),
    counterType: lock.counterType,
    serverId: lock.serverId,
    sourceDefinitionId: lock.sourceDefinitionId,
    sourceTitle: CARD_DEFINITIONS_BY_ID[lock.sourceDefinitionId]!.title,
  };
}
