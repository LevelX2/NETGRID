import {
  PUBLIC_COUNTER_MUTATION_SCHEMA_VERSION,
  type LegalAction,
  type PublicCounterMutation,
  type PublicCounterType,
  type PublicCounterMutationScope,
  type PublicCounterThresholdVisibilityTransition,
  type PublicInstalledCorpCardIdentity,
} from "@netgrid/shared";
import { counterThresholdDeactivated } from "../game/counters/counter-thresholds";

export type PublicCounterMutationInput = {
  operation: PublicCounterMutation["operation"];
  counterType: PublicCounterType;
  scope: PublicCounterMutationScope;
  before: number;
  after: number;
};

export function publicCounterMutation(
  input: PublicCounterMutationInput,
): PublicCounterMutation {
  const before = counterAmount(input.before, "before");
  const after = counterAmount(input.after, "after");
  const amount = Math.abs(after - before);
  assertOperationDirection(input.operation, before, after);
  return {
    schemaVersion: PUBLIC_COUNTER_MUTATION_SCHEMA_VERSION,
    operation: input.operation,
    counterType: input.counterType,
    scope: input.scope,
    before,
    amount,
    after,
  };
}

export function appendPublicCounterMutation(
  legalAction: LegalAction,
  mutation: PublicCounterMutation,
): void {
  legalAction.counterMutations = mergePublicCounterMutations([
    ...(legalAction.counterMutations ?? []),
    mutation,
  ]);
}

export function appendCounterThresholdVisibilityEnded(
  legalAction: LegalAction,
  input: Omit<PublicCounterThresholdVisibilityTransition, "kind" | "cards"> & {
    cards: readonly PublicInstalledCorpCardIdentity[];
  },
): void {
  if (
    !counterThresholdDeactivated(
      input.before,
      input.after,
      input.activeAtOrAbove,
    )
  )
    throw new Error(
      "Sichtbarkeitsende benötigt einen aktiven-zu-inaktiven Counterschwellen-Uebergang.",
    );
  const cards = [...input.cards].sort((left, right) =>
    `${left.serverId}:${left.area}:${left.positionKey}:${left.definitionId}`.localeCompare(
      `${right.serverId}:${right.area}:${right.positionKey}:${right.definitionId}`,
    ),
  );
  const transition: PublicCounterThresholdVisibilityTransition = {
    kind: "counter_threshold_identity_visibility_ended",
    counterType: input.counterType,
    scope: input.scope,
    activeAtOrAbove: input.activeAtOrAbove,
    before: input.before,
    after: input.after,
    cards,
  };
  legalAction.publicVisibilityTransitions = [
    ...(legalAction.publicVisibilityTransitions ?? []),
    transition,
  ].sort((left, right) =>
    `${left.scope.serverId}:${left.counterType}:${left.activeAtOrAbove}`.localeCompare(
      `${right.scope.serverId}:${right.counterType}:${right.activeAtOrAbove}`,
    ),
  );
}

/** Groups by scope and counter type and keeps the steps of one counter in the
 * order they happened. Several sources may report the same step: a later source
 * only adds what the earlier ones did not report. */
export function mergePublicCounterMutations(
  ...sources: readonly (readonly PublicCounterMutation[])[]
): PublicCounterMutation[] {
  const merged = new Map<string, PublicCounterMutation[]>();
  for (const source of sources) {
    const added = new Map<string, PublicCounterMutation[]>();
    for (const mutation of source) {
      const counter = counterKey(mutation);
      if (merged.get(counter)?.some((known) => isSameStep(known, mutation)))
        continue;
      const steps = added.get(counter) ?? [];
      // A counter cannot repeat a step directly: this is a second report.
      if (!steps.length || !isSameStep(steps.at(-1)!, mutation))
        steps.push(mutation);
      added.set(counter, steps);
    }
    for (const [counter, steps] of added)
      merged.set(counter, [...(merged.get(counter) ?? []), ...steps]);
  }
  return [...merged]
    .sort(([left], [right]) => left.localeCompare(right))
    .flatMap(([, steps]) => steps);
}

function counterKey(mutation: PublicCounterMutation): string {
  return `${publicCounterScopeKey(mutation.scope)}:${mutation.counterType}:`;
}

function isSameStep(
  left: PublicCounterMutation,
  right: PublicCounterMutation,
): boolean {
  return (
    left.operation === right.operation &&
    left.before === right.before &&
    left.after === right.after
  );
}

export function publicCounterScopeKey(
  scope: PublicCounterMutationScope,
): string {
  switch (scope.kind) {
    case "public_card":
      return `public_card:${scope.side}:${scope.cardInstanceId}`;
    case "installed_corp_card":
      return `installed_corp_card:${scope.serverId}:${scope.area}:${scope.positionKey}`;
    case "server":
      return `server:${scope.serverId}`;
    case "side":
      return `side:${scope.side}`;
    case "shared_pool":
      return `shared_pool:${scope.ownerSide}`;
    case "game":
      return "game";
  }
}

function counterAmount(value: number, field: "before" | "after"): number {
  if (!Number.isSafeInteger(value) || value < 0)
    throw new Error(`Counter-Mutation benötigt ${field} als Ganzzahl >= 0.`);
  return value;
}

function assertOperationDirection(
  operation: PublicCounterMutation["operation"],
  before: number,
  after: number,
): void {
  if (operation === "add" && after < before)
    throw new Error("Counter-Add darf den Counterwert nicht senken.");
  if ((operation === "remove" || operation === "purge") && after > before)
    throw new Error("Counter-Entfernung darf den Counterwert nicht erhöhen.");
}
