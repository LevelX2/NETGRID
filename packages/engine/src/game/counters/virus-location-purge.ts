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
} from "../../mechanics/public-counter-mutations";

type CorpVirusFort = {
  serverId: Exclude<ServerId, "new_remote">;
  label: string;
};

export type CorpVirusLocation =
  | { kind: "corp" }
  | ({ kind: "ice"; cardId: CardInstanceId; iceIndex: number } & CorpVirusFort)
  | ({ kind: "server" } & CorpVirusFort);

export function corpVirusLocations(state: GameState): CorpVirusLocation[] {
  return [
    { kind: "corp" },
    ...state.corp.servers.flatMap((server): CorpVirusLocation[] => [
      { kind: "server", serverId: server.id, label: server.label },
      ...server.ice.flatMap((cardId, iceIndex): CorpVirusLocation[] => {
        const card = state.cardInstances[cardId];
        return card?.owner === "corp" &&
          card.controller === "corp" &&
          card.zone.side === "corp" &&
          card.zone.zone === "serverIce" &&
          definitionFor(state, cardId).type === "ice"
          ? [
              {
                kind: "ice",
                cardId,
                iceIndex,
                serverId: server.id,
                label: server.label,
              },
            ]
          : [];
      }),
    ]),
  ];
}

function removableVirusCounterAmount(value: number | undefined): number {
  const amount = value ?? 0;
  if (!Number.isSafeInteger(amount) || amount < 0)
    throw Error("corp_virus_location_counter_invalid");
  return amount;
}

function clearPurgeableRunnerVirusBucket(
  bucket: PurgeableRunnerVirusCounterBucket | undefined,
  record?: (type: CounterType, amount: number) => void,
): void {
  if (!bucket) return;
  for (const type of PURGEABLE_RUNNER_VIRUS_COUNTER_TYPES) {
    const amount = removableVirusCounterAmount(bucket[type]);
    if (amount) record?.(type, amount);
    delete bucket[type];
  }
}

/** Only the Corp location clears the shared pool that feeds mandatory draws. */
export function corpSharedVirusPoolAfterLocalPurge(
  state: Pick<GameState, "purgeableRunnerVirusCounters">,
): PurgeableRunnerVirusCounterBucket | undefined {
  const current = state.purgeableRunnerVirusCounters?.corp;
  if (!current) return undefined;
  const after = { ...current };
  clearPurgeableRunnerVirusBucket(after);
  return after;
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
  const record = (type: CounterType, amount: number) => {
    totals.set(type, (totals.get(type) ?? 0) + amount);
  };
  const remove = (type: CounterType, value: number | undefined) => {
    const amount = removableVirusCounterAmount(value);
    if (amount) record(type, amount);
  };
  let scope: PublicCounterMutationScope;
  if (target.kind === "ice") {
    scope = {
      kind: "installed_corp_card",
      serverId: target.serverId,
      area: "ice",
      positionKey: `ice:${target.iceIndex}`,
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
    clearPurgeableRunnerVirusBucket(
      target.kind === "corp" ? pools?.corp : pools?.servers?.[target.serverId],
      record,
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
