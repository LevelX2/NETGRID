import type {
  ChoiceOption,
  GameState,
  LegalAction,
  PendingChoice,
} from "@netgrid/shared";
import { singleVirusCounterTargets } from "../../mechanics/single-virus-counter-removal";
import {
  appendPublicCounterMutation,
  publicCounterMutation,
} from "../../mechanics/public-counter-mutations";

type Receipt = NonNullable<PendingChoice["negotiatedExchange"]>;
type CounterBinding = NonNullable<Receipt["virusCounters"]>[number];
type Bucket = ReturnType<typeof singleVirusCounterTargets>[number];

function currentBuckets(state: GameState): Bucket[] {
  return singleVirusCounterTargets(state).filter((bucket) => {
    const scope = bucket.scope;
    if (scope.kind === "public_card") return false;
    if (scope.kind !== "installed_corp_card") return true;
    if (bucket.type === "bug") return true; // Visible even on concealed ICE.
    const server = state.corp.servers.find(
      (item) => item.id === scope.serverId,
    );
    const index = Number(scope.positionKey.split(":")[1]);
    const id = server?.[scope.area][index];
    const card = id === undefined ? undefined : state.cardInstances[id];
    return (
      !!card &&
      (card.rezzed || card.faceup || card.publiclyKnownInstallation === true)
    );
  });
}

export function negotiatedVirusOptions(
  state: GameState,
  max: number,
): ChoiceOption[] {
  return currentBuckets(state)
    .flatMap((bucket) =>
      Array.from({ length: Math.min(bucket.count, max) }, (_, index) => ({
        value: bucket.key,
        label: `${bucket.label} · ${bucket.type} ${index + 1}`,
        publicLabel: `${bucket.label} · ${bucket.type} ${index + 1}`,
        metadata: {
          amount: bucket.mandatoryDrawReduction,
          optionKind: bucket.type,
        },
      })),
    )
    .map((option, index) => ({ id: `virus_${index + 1}`, ...option }));
}

function keyCounts(keys: readonly string[]): Map<string, number> {
  const counts = new Map<string, number>();
  for (const key of keys) counts.set(key, (counts.get(key) ?? 0) + 1);
  return counts;
}

export function bindNegotiatedVirusCounters(
  state: GameState,
  keys: string[],
): CounterBinding[] {
  const buckets = new Map(
    currentBuckets(state).map((bucket) => [bucket.key, bucket]),
  );
  for (const [key, count] of keyCounts(keys)) {
    const target = buckets.get(key);
    if (!target || target.count < count)
      throw Error("negotiated_exchange_counter_binding_unavailable");
  }
  return keys.map((key) => {
    const bucket = buckets.get(key)!;
    return {
      backingKey: key,
      type: bucket.type,
      scope: bucket.scope,
      mandatoryDrawReduction: bucket.mandatoryDrawReduction,
    };
  });
}

export function revalidateNegotiatedVirusCounters(
  state: GameState,
  targets: CounterBinding[],
): void {
  const current = bindNegotiatedVirusCounters(
    state,
    targets.map((target) => target.backingKey),
  );
  if (JSON.stringify(current) !== JSON.stringify(targets))
    throw Error("negotiated_exchange_counter_binding_stale");
}

export function removeNegotiatedVirusCounters(
  state: GameState,
  action: LegalAction,
  targets: CounterBinding[],
): void {
  const buckets = currentBuckets(state);
  const scopeKey = (bucket: Pick<Bucket, "type" | "scope">) =>
    JSON.stringify([bucket.type, bucket.scope]);
  const publicRemovals = new Map<
    string,
    { before: number; count: number; bucket: Bucket }
  >();
  for (const [key, count] of keyCounts(
    targets.map((target) => target.backingKey),
  )) {
    const before = buckets.find((bucket) => bucket.key === key);
    if (!before || before.count < count)
      throw Error("negotiated_exchange_counter_unavailable");
    const publicKey = scopeKey(before);
    const aggregate = publicRemovals.get(publicKey) ?? {
      before: buckets
        .filter((bucket) => scopeKey(bucket) === publicKey)
        .reduce((sum, bucket) => sum + bucket.count, 0),
      count: 0,
      bucket: before,
    };
    aggregate.count += count;
    publicRemovals.set(publicKey, aggregate);
    for (let decrement = 0; decrement < count; decrement++) {
      const current = currentBuckets(state).find(
        (bucket) => bucket.key === key,
      );
      if (!current || current.count !== before.count - decrement)
        throw Error("negotiated_exchange_counter_changed");
      current.removeOne();
    }
  }
  for (const { before, count, bucket } of publicRemovals.values())
    appendPublicCounterMutation(
      action,
      publicCounterMutation({
        operation: "remove",
        counterType: bucket.type,
        scope: bucket.scope,
        before,
        after: before - count,
      }),
    );
}
