import {
  PURGEABLE_RUNNER_VIRUS_COUNTER_TYPES,
  type CardDefinitionId,
  type GameState,
  type LegalAction,
  type PurgeableRunnerVirusCounterType,
} from "@netgrid/shared";
import { CARD_IMPLEMENTATIONS } from "../../card-implementations/registry";
import {
  purgeableRunnerVirusCounterAmount,
  setPurgeableRunnerVirusCounterAmount,
} from "../turn/turn-basic-execution";

const rezCostOwners = CARD_IMPLEMENTATIONS.filter(
  (implementation) => implementation.virusCounter?.iceRezCost,
);

export type CorpVirusRezCost = {
  counterType: PurgeableRunnerVirusCounterType;
  sourceDefinitionId: CardDefinitionId;
  label: string;
  amountBefore: number;
  credits: number;
  consumed: number;
};

/** The pool's printed rule remains authoritative after its program leaves play. */
export function corpVirusRezCosts(state: GameState): CorpVirusRezCost[] {
  const result: CorpVirusRezCost[] = [];
  const seen = new Set<string>();
  for (const implementation of rezCostOwners) {
    const virus = implementation.virusCounter;
    const cost = virus?.iceRezCost;
    if (!virus || !cost) continue;
    if (
      seen.has(virus.counterKind) ||
      !PURGEABLE_RUNNER_VIRUS_COUNTER_TYPES.some(
        (kind) => kind === virus.counterKind,
      ) ||
      virus.addOnSuccessfulRun?.counterScope.kind !== "shared_corp_pool" ||
      cost.kind !== "pay_per_counter_group_then_remove_groups" ||
      cost.counterSource !== "corp_purgeable_runner_virus_counter" ||
      cost.perCounters !== 2 ||
      cost.creditsPerGroup !== 1 ||
      cost.visibility !== "public"
    )
      throw new Error("CORP_VIRUS_REZ_COST_CONTRACT_INVALID");
    seen.add(virus.counterKind);
    const counterType = virus.counterKind as PurgeableRunnerVirusCounterType;
    const amountBefore = purgeableRunnerVirusCounterAmount(
      state.purgeableRunnerVirusCounters?.corp,
      counterType,
    );
    const groups = Math.floor(amountBefore / cost.perCounters);
    if (groups === 0) continue;
    result.push({
      counterType,
      sourceDefinitionId: implementation.cardDefinitionId,
      label: virus.publicLabel ?? counterType,
      amountBefore,
      credits: groups * cost.creditsPerGroup,
      consumed: groups * cost.perCounters,
    });
  }
  return result;
}

export function corpVirusRezSurchargeCredits(state: GameState): number {
  return corpVirusRezCosts(state).reduce((sum, cost) => sum + cost.credits, 0);
}

/** Called exactly once after payment and rez, before on-rez lifecycle effects. */
export function consumeCorpVirusRezCounters(
  state: GameState,
  legalAction?: LegalAction,
): void {
  for (const cost of corpVirusRezCosts(state)) {
    const bucket = state.purgeableRunnerVirusCounters?.corp;
    if (!bucket) throw new Error("CORP_VIRUS_REZ_POOL_MISSING");
    const remaining = cost.amountBefore - cost.consumed;
    setPurgeableRunnerVirusCounterAmount(bucket, cost.counterType, remaining);
    if (legalAction) {
      legalAction.resolvedEffects = [
        ...(legalAction.resolvedEffects ?? []),
        {
          effectId: `rez.${state.stateVersion}.${cost.counterType}`,
          kind: "counter_change",
          visibility: "public",
          side: "corp",
          amount: remaining,
          counterType: cost.counterType,
          removedCounterAmount: cost.consumed,
          remainingCounters: remaining,
          sourceDefinitionId: cost.sourceDefinitionId,
          reason: "corp_ice_rez_counter_group_cost",
        },
      ];
    }
  }
  const counters = state.purgeableRunnerVirusCounters;
  if (counters?.corp && Object.keys(counters.corp).length === 0)
    delete counters.corp;
  if (counters && Object.keys(counters).length === 0)
    delete state.purgeableRunnerVirusCounters;
}
