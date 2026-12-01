import {
  CARD_VIRUS_COUNTER_TYPES,
  PURGEABLE_RUNNER_VIRUS_COUNTER_TYPES,
  type CardInstanceId,
  type CounterType,
  type GameState,
  type LegalAction,
  type PublicCounterMutationScope,
  type PurgeableRunnerVirusCounterBucket,
  type ServerId,
} from "@netgrid/shared";
import { definitionFor } from "../state/card-server-lookup";
import {
  appendPublicCounterMutation,
  publicCounterMutation,
} from "./public-counter-mutations";

export type CorpVirusLocation =
  | { kind: "corp" }
  | { kind: "ice"; cardId: CardInstanceId }
  | { kind: "server"; serverId: Exclude<ServerId, "new_remote"> };

export function corpVirusLocations(state: GameState): CorpVirusLocation[] {
  return [
    { kind: "corp" },
    ...state.corp.servers.flatMap((server): CorpVirusLocation[] => [
      { kind: "server", serverId: server.id },
      ...server.ice
        .filter((id) => {
          const c = state.cardInstances[id];
          return (
            c?.owner === "corp" &&
            c.controller === "corp" &&
            c.zone.side === "corp" &&
            c.zone.zone === "serverIce" &&
            definitionFor(state, id).type === "ice"
          );
        })
        .map((cardId) => ({ kind: "ice" as const, cardId })),
    ]),
  ];
}

/** Operation-effect removal: deliberately never invokes action-forfeit preservation. */
export function purgeCorpVirusLocation(
  state: GameState,
  action: LegalAction,
  target: CorpVirusLocation,
): number {
  if (
    !corpVirusLocations(state).some(
      (entry) => JSON.stringify(entry) === JSON.stringify(target),
    )
  )
    throw Error("corp_virus_location_target_unavailable");
  const totals = new Map<CounterType, number>();
  const remove = (type: CounterType, value: number | undefined) => {
    const amount = value ?? 0;
    if (!Number.isSafeInteger(amount) || amount < 0)
      throw Error("corp_virus_location_counter_invalid");
    if (amount) totals.set(type, (totals.get(type) ?? 0) + amount);
  };
  const clearBucket = (
    bucket: PurgeableRunnerVirusCounterBucket | undefined,
  ) => {
    if (!bucket) return;
    for (const type of PURGEABLE_RUNNER_VIRUS_COUNTER_TYPES) {
      remove(type, bucket[type]);
      delete bucket[type];
    }
  };
  let scope: PublicCounterMutationScope;
  if (target.kind === "ice") {
    const server = state.corp.servers.find((s) =>
      s.ice.includes(target.cardId),
    )!;
    scope = {
      kind: "installed_corp_card",
      serverId: server.id,
      area: "ice",
      positionKey: `ice:${server.ice.indexOf(target.cardId)}`,
    };
    const counters = state.cardInstances[target.cardId]!.counters;
    for (const type of CARD_VIRUS_COUNTER_TYPES) {
      remove(type, counters?.[type]);
      if (counters) delete counters[type];
    }
  } else {
    scope =
      target.kind === "corp"
        ? { kind: "side", side: "corp" }
        : { kind: "server", serverId: target.serverId };
    const pools = state.purgeableRunnerVirusCounters;
    clearBucket(
      target.kind === "corp" ? pools?.corp : pools?.servers?.[target.serverId],
    );
    for (const [id, effect] of Object.entries(pools?.effects ?? {})) {
      if (
        target.kind === "corp"
          ? effect.serverId === undefined
          : effect.serverId === target.serverId
      ) {
        remove(effect.counterType, effect.amount);
        delete pools!.effects![id];
      }
    }
    if (target.kind === "server") {
      remove("virus", state.poxCountersByServer?.[target.serverId]);
      remove(
        "virus",
        state.serverAgendaCostCountersByServer?.[target.serverId],
      );
      if (state.poxCountersByServer)
        delete state.poxCountersByServer[target.serverId];
      if (state.serverAgendaCostCountersByServer)
        delete state.serverAgendaCostCountersByServer[target.serverId];
    }
  }
  for (const [counterType, before] of totals)
    appendPublicCounterMutation(
      action,
      publicCounterMutation({
        operation: "purge",
        counterType,
        scope,
        before,
        after: 0,
      }),
    );
  return [...totals.values()].reduce((sum, amount) => sum + amount, 0);
}
