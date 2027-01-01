import {
  CARD_VIRUS_COUNTER_TYPES,
  PURGEABLE_RUNNER_VIRUS_COUNTER_TYPES,
  type CardInstanceId,
  type CounterType,
  type GameState,
  type LegalAction,
  type PublicCounterMutation,
  type PublicCounterMutationScope,
  type ServerId,
} from "@netgrid/shared";
import { installedCorpPosition } from "./installed-corp-position";
import {
  mergePublicCounterMutations,
  publicCounterMutation,
  publicCounterScopeKey,
} from "./public-counter-mutations";

type InstalledServerId = Exclude<ServerId, "new_remote">;

/** Every counter change one action made public. A resolver either reports the
 * mutation itself or only the changed and remaining amounts in the payload or
 * in a resolved effect; purges are read from both states. */
export function publicCounterMutationsForEvent(
  previousState: GameState,
  state: GameState,
  legalAction: LegalAction,
): PublicCounterMutation[] {
  return mergePublicCounterMutations(
    legalAction.counterMutations ?? [],
    payloadCounterMutations(previousState, state, legalAction),
    purgeCounterMutations(previousState, state, legalAction),
    (legalAction.resolvedEffects ?? []).flatMap((effect) => {
      if (effect.counterMutation) return [effect.counterMutation];
      if (effect.visibility !== "public") return [];
      const scope = effect.sourceCardInstanceId
        ? publicScopeForCard(previousState, state, effect.sourceCardInstanceId)
        : effect.side
          ? { kind: "side" as const, side: effect.side }
          : undefined;
      return counterMutationFromAmounts(
        effect.counterType,
        effect.addedCounterAmount,
        effect.removedCounterAmount,
        effect.remainingCounters,
        scope,
      );
    }),
  );
}

function payloadCounterMutations(
  previousState: GameState,
  state: GameState,
  legalAction: LegalAction,
): PublicCounterMutation[] {
  if (legalAction.visibility !== "public") return [];
  const payload = legalAction.payload;
  if (!payload) return [];
  const scope = serverScope(payload.serverId) ??
    publicScopeForCandidateCards(previousState, state, [
      payload.cardId,
      payload.targetCardId,
      legalAction.source,
    ]) ?? { kind: "side" as const, side: legalAction.side };
  return counterMutationFromAmounts(
    payload.counterType,
    payload.addedCounterAmount,
    payload.removedCounterAmount,
    payload.remainingCounters,
    scope,
  );
}

function counterMutationFromAmounts(
  counterType: unknown,
  added: unknown,
  removed: unknown,
  remaining: unknown,
  scope: PublicCounterMutationScope | undefined,
): PublicCounterMutation[] {
  if (
    typeof counterType !== "string" ||
    counterType.length === 0 ||
    !scope ||
    !Number.isSafeInteger(remaining) ||
    Number(remaining) < 0
  )
    return [];
  const addedAmount = positiveInteger(added);
  const removedAmount = positiveInteger(removed);
  if ((addedAmount === undefined) === (removedAmount === undefined)) return [];
  const after = Number(remaining);
  const before =
    addedAmount !== undefined ? after - addedAmount : after + removedAmount!;
  if (before < 0) return [];
  return [
    publicCounterMutation({
      operation: addedAmount !== undefined ? "add" : "remove",
      counterType: counterType as CounterType,
      scope,
      before,
      after,
    }),
  ];
}

function publicScopeForCandidateCards(
  previousState: GameState,
  state: GameState,
  candidates: readonly unknown[],
): PublicCounterMutationScope | undefined {
  for (const candidate of candidates) {
    if (typeof candidate !== "string") continue;
    const scope = publicScopeForCard(
      previousState,
      state,
      candidate as CardInstanceId,
    );
    if (scope) return scope;
  }
  return undefined;
}

function publicScopeForCard(
  previousState: GameState,
  state: GameState,
  cardInstanceId: CardInstanceId,
): PublicCounterMutationScope | undefined {
  const instance =
    state.cardInstances[cardInstanceId] ??
    previousState.cardInstances[cardInstanceId];
  if (!instance) return undefined;
  const installed =
    installedCorpPosition(state, cardInstanceId) ??
    installedCorpPosition(previousState, cardInstanceId);
  if (installed) return installed;
  return {
    kind: "public_card",
    side: instance.controller,
    cardInstanceId,
  };
}

function serverScope(value: unknown): PublicCounterMutationScope | undefined {
  return typeof value === "string" && value.length > 0 && value !== "new_remote"
    ? {
        kind: "server",
        serverId: value as InstalledServerId,
      }
    : undefined;
}

function purgeCounterMutations(
  previousState: GameState,
  state: GameState,
  legalAction: LegalAction,
): PublicCounterMutation[] {
  if (legalAction.type === "purge_virus_counters")
    return [
      ...standardVirusPurgeMutations(previousState, state),
      ...purgeablePoolMutations(previousState, state),
    ];
  // Code Viral Cache may resolve the purge only after its public choice ends.
  if (
    legalAction.type === "resolve_choice" &&
    typeof legalAction.payload?.preservedCounterAmount === "number" &&
    legalAction.payload.purgedCounterType === "virus"
  )
    return standardVirusPurgeMutations(previousState, state).filter(
      (mutation) => mutation.counterType === "bug",
    );
  if (
    legalAction.type === "purge_runner_virus_counters" ||
    positiveInteger(legalAction.payload?.runnerVirusCountersPurged) !==
      undefined
  )
    return purgeablePoolMutations(previousState, state);
  return [];
}

function standardVirusPurgeMutations(
  previousState: GameState,
  state: GameState,
): PublicCounterMutation[] {
  const mutations: PublicCounterMutation[] = [];
  for (const cardId of Object.keys(previousState.cardInstances).sort()) {
    const instance = previousState.cardInstances[cardId as CardInstanceId];
    if (
      !instance ||
      (instance.controller !== "runner" &&
        !installedCorpPosition(previousState, cardId as CardInstanceId) &&
        !installedCorpPosition(state, cardId as CardInstanceId))
    )
      continue;
    for (const counterType of CARD_VIRUS_COUNTER_TYPES) {
      const before = instance.counters?.[counterType] ?? 0;
      const after =
        state.cardInstances[cardId as CardInstanceId]?.counters?.[
          counterType
        ] ?? 0;
      if (before === after) continue;
      const scope = publicScopeForCard(
        previousState,
        state,
        cardId as CardInstanceId,
      );
      if (!scope) continue;
      mutations.push(
        publicCounterMutation({
          operation: "purge",
          counterType,
          scope,
          before,
          after,
        }),
      );
    }
  }
  const serverIds = new Set([
    ...Object.keys(previousState.poxCountersByServer ?? {}),
    ...Object.keys(previousState.serverAgendaCostCountersByServer ?? {}),
    ...Object.keys(state.poxCountersByServer ?? {}),
    ...Object.keys(state.serverAgendaCostCountersByServer ?? {}),
  ]);
  for (const serverId of [...serverIds].sort()) {
    if (serverId === "new_remote") continue;
    const before = serverVirusPoolAmount(previousState, serverId);
    const after = serverVirusPoolAmount(state, serverId);
    if (before === after) continue;
    mutations.push(
      publicCounterMutation({
        operation: "purge",
        counterType: "virus",
        scope: {
          kind: "server",
          serverId: serverId as InstalledServerId,
        },
        before,
        after,
      }),
    );
  }
  return mutations;
}

function serverVirusPoolAmount(state: GameState, serverId: string): number {
  return (
    nonNegativeInteger(
      state.poxCountersByServer?.[serverId as InstalledServerId],
    ) +
    nonNegativeInteger(
      state.serverAgendaCostCountersByServer?.[serverId as InstalledServerId],
    )
  );
}

function purgeablePoolMutations(
  previousState: GameState,
  state: GameState,
): PublicCounterMutation[] {
  const before = aggregatePurgeablePools(previousState);
  const after = aggregatePurgeablePools(state);
  const keys = new Set([...before.keys(), ...after.keys()]);
  const mutations: PublicCounterMutation[] = [];
  for (const key of [...keys].sort()) {
    const beforeEntry = before.get(key);
    const afterEntry = after.get(key);
    const reference = beforeEntry ?? afterEntry;
    if (!reference || beforeEntry?.amount === afterEntry?.amount) continue;
    mutations.push(
      publicCounterMutation({
        operation: "purge",
        counterType: reference.counterType,
        scope: reference.scope,
        before: beforeEntry?.amount ?? 0,
        after: afterEntry?.amount ?? 0,
      }),
    );
  }
  return mutations;
}

type AggregatedPurgeablePool = {
  counterType: CounterType;
  scope: PublicCounterMutationScope;
  amount: number;
};

function aggregatePurgeablePools(
  state: GameState,
): Map<string, AggregatedPurgeablePool> {
  const result = new Map<string, AggregatedPurgeablePool>();
  const add = (
    counterType: CounterType,
    scope: PublicCounterMutationScope,
    amount: unknown,
  ) => {
    const normalized = nonNegativeInteger(amount);
    if (normalized <= 0) return;
    const key = `${publicCounterScopeKey(scope)}:${counterType}`;
    const existing = result.get(key);
    result.set(key, {
      counterType,
      scope,
      amount: (existing?.amount ?? 0) + normalized,
    });
  };
  const counters = state.purgeableRunnerVirusCounters;
  for (const counterType of PURGEABLE_RUNNER_VIRUS_COUNTER_TYPES)
    add(
      counterType,
      { kind: "side", side: "corp" },
      counters?.corp?.[counterType],
    );
  for (const [serverId, bucket] of Object.entries(counters?.servers ?? {}).sort(
    ([left], [right]) => left.localeCompare(right),
  )) {
    for (const counterType of PURGEABLE_RUNNER_VIRUS_COUNTER_TYPES)
      add(
        counterType,
        {
          kind: "server",
          serverId: serverId as InstalledServerId,
        },
        bucket?.[counterType],
      );
  }
  for (const effect of Object.values(counters?.effects ?? {})) {
    add(
      effect.counterType,
      effect.serverId
        ? { kind: "server", serverId: effect.serverId }
        : { kind: "game" },
      effect.amount,
    );
  }
  return result;
}

function nonNegativeInteger(value: unknown): number {
  return Number.isSafeInteger(value) && Number(value) >= 0 ? Number(value) : 0;
}

function positiveInteger(value: unknown): number | undefined {
  return Number.isSafeInteger(value) && Number(value) > 0
    ? Number(value)
    : undefined;
}
