import { canonicalCapabilityId } from "@netgrid/cards/planning";
import type { AiDecisionInput, LegalAction } from "@netgrid/shared";
import { AI_HINTS_BY_CARD } from "../ai-hints";
import { runnerSparePartMemoryProfile } from "../runner-canonical-hint-semantics";
import { PlanResolutionFailure } from "../plans/plan-resolution-failure";

type Quote = NonNullable<LegalAction["runnerSparePartMemoryQuote"]>;
const fields = {
  schemaVersion: true,
  boundary: true,
  actionId: true,
  stateVersion: true,
  sourceCardId: true,
  sourceDefinitionId: true,
  targetCardId: true,
  targetDefinitionId: true,
  capabilityId: true,
  memoryLimitBefore: true,
  memoryLimitAfter: true,
  memoryUsed: true,
} satisfies Record<keyof Quote, true>;
const integer = (value: unknown): value is number =>
  typeof value === "number" && Number.isSafeInteger(value) && value >= 0;
function invalid(action: LegalAction): never {
  throw new PlanResolutionFailure("engine_quote_contract_failed", {
    side: action.side,
    stateVersion: action.expiresAtStateVersion,
    timingPoint: action.timingPoint,
    legalActionTypes: [action.type],
    unresolvedActionIds: [action.actionId],
    owner: "action_semantics",
    removalCondition:
      "Supply the current source, heap target and complete native memory reserve quote.",
  });
}

export function validateRunnerSparePartMemoryQuote(action: LegalAction) {
  const q = action.runnerSparePartMemoryQuote;
  if (
    !q &&
    action.payload?.cardImplementationEffectKind !==
      "reserve_heap_card_for_memory"
  )
    return;
  if (
    !q ||
    Object.keys(q).length !== Object.keys(fields).length ||
    Object.keys(q).some((k) => !(k in fields)) ||
    q.schemaVersion !== "runner-spare-part-memory-v1" ||
    q.boundary !== "after_current_reserve_placement" ||
    q.actionId !== action.actionId ||
    q.stateVersion !== action.expiresAtStateVersion ||
    action.side !== "runner" ||
    action.type !== "activated_card_ability" ||
    action.payload?.cardImplementationEffectKind !==
      "reserve_heap_card_for_memory" ||
    action.payload?.sparePartTargetDefinitionId !== q.targetDefinitionId ||
    q.sourceCardId !== action.source ||
    q.sourceCardId !== action.payload?.cardId ||
    q.targetCardId !== action.payload?.targetCardId ||
    action.abilityRef?.sourceCardInstanceId !== q.sourceCardId ||
    action.abilityRef?.sourceAbilityId !== q.capabilityId ||
    action.payload?.cardImplementationAbilityId !== q.capabilityId ||
    ![
      q.stateVersion,
      q.sourceDefinitionId,
      q.targetDefinitionId,
      q.capabilityId,
      q.memoryLimitBefore,
      q.memoryLimitAfter,
      q.memoryUsed,
    ].every(integer) ||
    typeof q.sourceCardId !== "string" ||
    !q.sourceCardId ||
    typeof q.targetCardId !== "string" ||
    !q.targetCardId ||
    q.sourceCardId === q.targetCardId
  )
    invalid(action);
  const p = runnerSparePartMemoryProfile(
    AI_HINTS_BY_CARD.get(q.sourceDefinitionId),
  );
  if (
    !p ||
    q.capabilityId !==
      canonicalCapabilityId(q.sourceDefinitionId, p.capabilityKey) ||
    action.payload?.sparePartMemoryBonus !== p.memoryBonus ||
    action.payload?.cardImplementationAbilityKey !== p.capabilityKey ||
    action.costs.length !== 1 ||
    action.costs[0]?.clicks !== p.actions ||
    Object.keys(action.costs[0]).some((k) => k !== "clicks") ||
    q.memoryLimitAfter <= q.memoryLimitBefore
  )
    invalid(action);
  return structuredClone(q);
}

export function currentRunnerSparePartMemoryFacts(
  input: AiDecisionInput,
  action: LegalAction,
) {
  const q = validateRunnerSparePartMemoryQuote(action);
  if (!q) return;
  const source = input.playerView.own.rig?.find(
    (c) => c.instanceId === q.sourceCardId,
  );
  const target = input.playerView.own.heapOrArchives.find(
    (c) => c.instanceId === q.targetCardId,
  );
  const p = runnerSparePartMemoryProfile(
    AI_HINTS_BY_CARD.get(q.sourceDefinitionId),
  )!;
  if (
    input.side !== "runner" ||
    input.playerView.stateVersion !== q.stateVersion ||
    input.playerView.timingPoint !== "runner_action.main" ||
    input.playerView.run ||
    !source?.known ||
    !source.faceup ||
    source.maintenance ||
    source.definitionId !== q.sourceDefinitionId ||
    !target?.known ||
    target.definitionId !== q.targetDefinitionId ||
    target.type !== p.target ||
    q.memoryLimitBefore !== input.playerView.own.memoryLimit ||
    q.memoryUsed !== input.playerView.own.memoryUsed ||
    input.playerView.specialZones?.setAside.some(
      (c) => c.programReserve?.sourceCardId === q.sourceCardId,
    )
  )
    invalid(action);
  return { quote: q, source, target, profile: p };
}
