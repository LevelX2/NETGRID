import {
  type CardDefinitionId,
  type CardInstanceId,
  type GameState,
  type PurgeableRunnerVirusCounterType,
} from "@netgrid/shared";
import { mustInstance } from "../state/card-server-lookup";
import { CARD_IMPLEMENTATIONS } from "../../card-implementations/registry";
import type { CardVirusCounterImplementation } from "../../ability-engine/definition-types";

import type { CardImplementationDefinition } from "../../card-implementations/types";
import type {
  CounterTurnRuntimePort,
  IncubatorStartCounterRule,
} from "./counter-turn-runtime-port";

type RegistryEntry = Pick<
  CardImplementationDefinition,
  "cardDefinitionId" | "virusCounter"
>;

type SharedCorpPoolOwner<Rule> = {
  sourceDefinitionId: CardDefinitionId;
  counterKind: PurgeableRunnerVirusCounterType;
  rule: Rule;
};

/** Resolve the same declared owner and rule in one registry traversal. The
 * shared pool ownership condition and the effect predicate are independent
 * of currently installed copies or the current marker count. */
function resolveSharedCorpPoolOwner<Rule>(
  registry: readonly RegistryEntry[],
  effect: (virusCounter: CardVirusCounterImplementation) => Rule | undefined,
  label: "Cockroach" | "Incubator",
): SharedCorpPoolOwner<Rule> {
  let owner: SharedCorpPoolOwner<Rule> | undefined;
  let count = 0;
  for (const implementation of registry) {
    const virusCounter = implementation.virusCounter;
    if (
      virusCounter?.addOnSuccessfulRun?.counterScope.kind !== "shared_corp_pool"
    )
      continue;
    const rule = effect(virusCounter);
    if (rule === undefined) continue;
    count += 1;
    owner = {
      sourceDefinitionId: implementation.cardDefinitionId,
      counterKind: virusCounter.counterKind as PurgeableRunnerVirusCounterType,
      rule,
    };
  }
  if (count !== 1 || !owner)
    throw new Error(
      `Expected exactly one shared Corp-pool ${label} effect owner; received ${count}.`,
    );
  return owner;
}

function readIncubatorOwner(registry: readonly RegistryEntry[]) {
  return resolveSharedCorpPoolOwner(
    registry,
    (virus) =>
      virus.startOfRunnerTurn?.kind === "incubator_duplicate_virus_counter"
        ? virus.startOfRunnerTurn
        : undefined,
    "Incubator",
  );
}

function readCockroachOwner(registry: readonly RegistryEntry[]) {
  return resolveSharedCorpPoolOwner(
    registry,
    (virus) =>
      virus.continuousEffect?.kind === "randomize_corp_hq_discards_at_threshold"
        ? virus.continuousEffect
        : undefined,
    "Cockroach",
  );
}

/** Rules are shared, values are never retained after this read. */
function currentSharedCorpPoolTotal(
  state: GameState,
  counterKind: PurgeableRunnerVirusCounterType,
): number {
  return Math.max(
    0,
    Math.floor(state.purgeableRunnerVirusCounters?.corp?.[counterKind] ?? 0),
  );
}

export function readCockroachCounterTotal(
  state: GameState,
  registry: readonly RegistryEntry[] = CARD_IMPLEMENTATIONS,
): number {
  return currentSharedCorpPoolTotal(
    state,
    readCockroachOwner(registry).counterKind,
  );
}

export function readIncubatorCounterTotal(
  state: GameState,
  registry: readonly RegistryEntry[] = CARD_IMPLEMENTATIONS,
): number {
  return currentSharedCorpPoolTotal(
    state,
    readIncubatorOwner(registry).counterKind,
  );
}

/** The broad owner must be unique before reading the current pool. The
 * former strict positive-only lookup can only match that very owner.
 * Keeping that second validation after the zero return preserves both
 * diagnostic order and the distinct roll contract. */
export function readIncubatorStartCounterRule(
  state: GameState,
  registry: readonly RegistryEntry[] = CARD_IMPLEMENTATIONS,
): IncubatorStartCounterRule {
  const owner = readIncubatorOwner(registry);
  const counterTotal = currentSharedCorpPoolTotal(state, owner.counterKind);
  if (counterTotal <= 0) return { kind: "empty", counterTotal };
  if (owner.rule.rollPerCounter !== true || owner.rule.successDieValue !== 6)
    throw new Error(
      "Expected exactly one installed virus-counter owner for incubator_duplicate_virus_counter; received 0.",
    );
  return {
    kind: "positive",
    counterTotal,
    sourceDefinitionId: owner.sourceDefinitionId,
  };
}

export function createCounterTurnRuntimeServices(
  runtime: Pick<
    import("./lookup-runtime-port").LookupRuntimePort,
    | "installedVirusCounterTotalForDefinition"
    | "virusCounterImplementationForCard"
  >,
): CounterTurnRuntimePort {
  function installedRunnerVirusSourceIds(
    state: GameState,
    predicate?: (implementation: CardVirusCounterImplementation) => boolean,
  ): CardInstanceId[] {
    return state.runner.rig.programs
      .slice()
      .sort()
      .filter((cardId) => {
        const implementation = runtime.virusCounterImplementationForCard(
          state,
          cardId,
        );
        return (
          implementation !== undefined &&
          state.cardInstances[cardId]?.maintenance !== true &&
          (!predicate || predicate(implementation))
        );
      });
  }

  function cockroachRandomHqDiscardActive(state: GameState): boolean {
    return readCockroachCounterTotal(state) >= 2;
  }

  function isVisibleVirusCounterCardForRunner(
    state: GameState,
    cardId: CardInstanceId,
  ): boolean {
    const instance = mustInstance(state.cardInstances, cardId);
    if (instance.owner === "runner") return true;
    if (instance.rezzed) return true;
    if (state.corp.scoreArea.includes(cardId)) return true;
    if (state.corp.archives.includes(cardId) && instance.faceup) return true;
    if (state.run?.accessedCardId === cardId) return true;
    return false;
  }

  return {
    installedRunnerVirusSourceIds,
    cockroachCounterTotal: readCockroachCounterTotal,
    incubatorCounterTotal: readIncubatorCounterTotal,
    incubatorStartCounterRule: readIncubatorStartCounterRule,
    cockroachRandomHqDiscardActive,
    isVisibleVirusCounterCardForRunner,
  };
}
