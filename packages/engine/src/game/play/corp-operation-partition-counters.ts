import { quoteTrashCostWithResolvedContributions } from "../../ability-engine/trash-cost-modifiers";
import { PUBLIC_COUNTER_MUTATION_SCHEMA_VERSION } from "@netgrid/shared";
import type {
  CardDefinition,
  CardInstanceId,
  GameState,
  LegalAction,
} from "@netgrid/shared";
import type { CardCorpUtilityImplementation } from "../../ability-engine/definition-types";
import { fixedPlayCostCredits } from "../payment/play-cost";
import { corpOperationCreditAvailability } from "../payment/corp-operation-surcharge";
import { definitionFor } from "../state/card-server-lookup";
import { addCardCounter, cardCounter } from "../state/turn-flags-counters";

type Rule = Extract<
  CardCorpUtilityImplementation,
  { kind: "pay_to_add_partition_counters" }
>;
type Build = (
  state: GameState,
  side: "corp",
  type: "play_operation",
  label: string,
  source: LegalAction["source"],
  costs: LegalAction["costs"],
  payload?: LegalAction["payload"],
) => LegalAction;

export function partitionCounterTargets(state: GameState): CardInstanceId[] {
  return state.corp.servers
    .flatMap((server) => server.root)
    .filter((id) => {
      const target = state.cardInstances[id];
      if (
        !target?.rezzed ||
        !target.faceup ||
        target.controller !== "corp" ||
        target.zone.side !== "corp" ||
        target.zone.zone !== "serverRoot"
      )
        return false;
      const type = definitionFor(state, id).type;
      return type === "asset" || type === "upgrade";
    })
    .sort();
}

export function partitionCounterOperationOffers(
  state: GameState,
  build: Build,
  source: CardInstanceId,
  definition: CardDefinition,
  rule: Rule,
): LegalAction[] {
  const base = fixedPlayCostCredits(definition);
  const max = Math.min(
    rule.maximum,
    Math.floor(
      (corpOperationCreditAvailability(state) - base) / rule.creditsPerCounter,
    ),
  );
  if (state.corp.clicks < 1 || max < 0) return [];
  return partitionCounterTargets(state).flatMap((target) => {
    const targetDefinition = definitionFor(state, target);
    const current = quoteTrashCostWithResolvedContributions(
      state,
      target,
      targetDefinition,
      targetDefinition.trashCost ?? 0,
      [],
    );
    return Array.from({ length: max + 1 }, (_, x) => {
      const after = Math.max(0, current.baseCost + current.modifier + x);
      const action = build(
        state,
        "corp",
        "play_operation",
        `${definition.title}: ${targetDefinition.title}, X=${x}`,
        source,
        [{ clicks: 1, credits: base + x * rule.creditsPerCounter }],
        {
          cardId: source,
          corpUtilityAbility: rule.kind,
          partitionTargetCardId: target,
          partitionTargetDefinitionId: targetDefinition.id,
          partitionBasePlayCost: base,
          partitionCurrentTrashCost: current.totalCost,
          partitionProjectedTrashCost: after,
          xValue: x,
          partitionAdditionalCreditCost: x * rule.creditsPerCounter,
        },
      );
      action.actionId += `:${target}:${x}`;
      return action;
    });
  });
}

/** Bind the exact currently rezzed installation and total before any payment. */
export function assertPartitionCounterOperationOffer(
  state: GameState,
  definition: CardDefinition,
  action: LegalAction,
  rule: Rule,
  surcharge: number,
): { target: CardInstanceId; amount: number } {
  const p = action.payload;
  const target = p?.partitionTargetCardId;
  const amount = p?.xValue;
  const base = fixedPlayCostCredits(definition);
  if (
    action.side !== "corp" ||
    action.type !== "play_operation" ||
    action.source !== p?.cardId ||
    state.cardInstances[action.source]?.definitionId !== definition.id ||
    p.corpUtilityAbility !== rule.kind ||
    typeof target !== "string" ||
    !partitionCounterTargets(state).includes(target) ||
    p.partitionTargetDefinitionId !== definitionFor(state, target).id ||
    typeof amount !== "number" ||
    !Number.isSafeInteger(amount) ||
    amount < 0 ||
    amount > rule.maximum ||
    p.partitionBasePlayCost !== base ||
    p.partitionAdditionalCreditCost !== amount * rule.creditsPerCounter ||
    action.costs[0]?.credits !==
      base + amount * rule.creditsPerCounter + surcharge ||
    action.costs[0]?.clicks !== 1
  )
    throw Error("partition_counter_operation_offer_changed");
  const targetDefinition = definitionFor(state, target);
  const current = quoteTrashCostWithResolvedContributions(
    state,
    target,
    targetDefinition,
    targetDefinition.trashCost ?? 0,
    [],
  );
  if (
    p.partitionCurrentTrashCost !== current.totalCost ||
    p.partitionProjectedTrashCost !==
      Math.max(0, current.baseCost + current.modifier + amount)
  )
    throw Error("partition_counter_target_cost_changed");
  return { target, amount };
}

export function resolvePartitionCounterOperation(
  state: GameState,
  definition: CardDefinition,
  action: LegalAction,
  rule: Rule,
) {
  const { target, amount } = assertPartitionCounterOperationOffer(
    state,
    definition,
    action,
    rule,
    Number(action.payload?.corpOperationSurchargeAmount ?? 0),
  );
  if (amount === 0) return;
  const fort = state.corp.servers.find((server) =>
    server.root.includes(target),
  );
  const position = fort?.root.indexOf(target);
  if (!fort || position === undefined || position < 0)
    throw Error("partition_counter_target_address_missing");
  const before = cardCounter(state, target, "partition");
  addCardCounter(state, target, "partition", amount);
  (action.resolvedEffects ??= []).push({
    effectId: `${action.actionId}:partition`,
    kind: "counter_change",
    side: "corp",
    visibility: "public",
    reason: "partition_counter",
    sourceDefinitionId: definition.id,
    sourceTitle: definition.title,
    cardDefinitionId: definitionFor(state, target).id,
    cardTitle: definitionFor(state, target).title,
    paidCredits: amount * rule.creditsPerCounter,
    counterMutation: {
      schemaVersion: PUBLIC_COUNTER_MUTATION_SCHEMA_VERSION,
      operation: "add",
      scope: {
        kind: "installed_corp_card",
        serverId: fort.id,
        area: "root",
        positionKey: `root:${position}`,
      },
      counterType: "partition",
      amount,
      before,
      after: before + amount,
    },
    counterType: "partition",
    amount,
    addedCounterAmount: amount,
    remainingCounters: cardCounter(state, target, "partition"),
  });
}
