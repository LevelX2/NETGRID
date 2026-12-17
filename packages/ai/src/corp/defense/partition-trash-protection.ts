import type { AiDecisionInput } from "@netgrid/shared";
import { planningCardByDefinitionId } from "@netgrid/cards/planning";
import type { ActionSemanticCandidate } from "../../action-semantic-candidate-types";
import type { CorpGenericDefenseSignal } from "../../plans/corp-defense-contracts";
import { actionMatchesCurrentDecision } from "../../actions/current-legal-action";

/** Price insurance only when the exact positive offer can put a currently
 * affordable, active fort asset out of the opponent's visible credit pool.
 * This is conditional preparation, not a claim that the next run is denied. */
export function partitionTrashProtectionSignal(
  input: AiDecisionInput,
  candidate: ActionSemanticCandidate,
): CorpGenericDefenseSignal | undefined {
  if (
    input.side !== "corp" ||
    candidate.actionType !== "play_operation" ||
    input.playerView.run
  )
    return;
  const action = input.legalActions.find(
    (a) => a.actionId === candidate.actionId,
  );
  const p = action?.payload;
  if (!action || !p || !actionMatchesCurrentDecision(input, action)) return;
  const source = input.playerView.own.gripOrHq.find(
    (c) => c.known && c.instanceId === action.source,
  );
  const rule =
    source?.definitionId === undefined
      ? undefined
      : planningCardByDefinitionId(source.definitionId)?.engine.corpUtility;
  if (!source?.definitionId || rule?.kind !== "pay_to_add_partition_counters")
    return;

  const fort = input.playerView.servers.find((s) =>
    s.root.some((c) => c.instanceId === p.partitionTargetCardId),
  );
  const target = fort?.root.find(
    (c) =>
      c.known &&
      c.rezzed &&
      c.instanceId === p.partitionTargetCardId &&
      c.definitionId === p.partitionTargetDefinitionId,
  );
  const amount = p.xValue;
  const before = p.partitionCurrentTrashCost;
  const after = p.partitionProjectedTrashCost;
  const base = p.partitionBasePlayCost;
  const extra = p.partitionAdditionalCreditCost;
  const cost = candidate.costProfile.creditCost;
  const runner = input.playerView.opponent.credits;
  if (
    !fort ||
    !target ||
    (target.type !== "asset" && target.type !== "upgrade") ||
    typeof amount !== "number" ||
    !Number.isSafeInteger(amount) ||
    amount < 1 ||
    amount > rule.maximum ||
    typeof before !== "number" ||
    before < 0 ||
    typeof after !== "number" ||
    after <= runner ||
    before > runner ||
    after - before > amount ||
    typeof base !== "number" ||
    extra !== amount * rule.creditsPerCounter ||
    typeof cost !== "number" ||
    cost !== base + extra + Number(p.corpOperationSurchargeAmount ?? 0) ||
    input.playerView.own.credits - cost < 3
  )
    return;
  return {
    kind: "generic",
    phase: "prepare_access_protection",
    defenseId: `partition-trash-protection:${source.instanceId}:${target.instanceId}:${amount}`,
    serverId: fort.id,
    sourceDefinitionIds: [source.definitionId],
    sourceCardInstanceId: source.instanceId,
    actionIds: [action.actionId],
    urgent: false,
    value: 172 - 12 * amount,
    evidenceCode: `corp_partition_conditional_liquid_trash_tax:${fort.id}:${before}:${after}`,
  };
}
