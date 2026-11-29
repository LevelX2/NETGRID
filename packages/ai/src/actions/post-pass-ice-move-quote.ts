import type {
  AiDecisionInput,
  CorpPostPassIceMoveQuote,
  LegalAction,
} from "@netgrid/shared";
import { sanitizeVisibleEffectiveIceRunQuote } from "./visible-effective-ice-run-quote";
import { PlanResolutionFailure } from "../plans/plan-resolution-failure";
import { parseCanonicalCapabilityId } from "@netgrid/cards/planning";

const KIND = "move_rezzed_ice_from_other_fort_to_innermost";
const FIELDS = [
  "schemaVersion",
  "stateVersion",
  "actionId",
  "runId",
  "passedIceId",
  "sourceCardId",
  "sourceDefinitionId",
  "iceInstanceId",
  "iceDefinitionId",
  "sourceServerId",
  "targetServerId",
  "sourceIceIndex",
  "targetIceIndex",
  "creditCost",
  "corpCreditsAfterMove",
  "sourceMaintenanceAfter",
  "targetIceBeforeIds",
  "targetIceAfterIds",
  "originIceBeforeIds",
  "originIceAfterIds",
  "remainingIceBeforeIds",
  "remainingIceAfterIds",
  "movedIce",
];
const whole = (n: unknown): n is number =>
  typeof n === "number" && Number.isSafeInteger(n) && n >= 0;
const ids = (v: unknown): v is string[] =>
  Array.isArray(v) && v.every((x) => typeof x === "string" && x.length > 0);
const equal = (a: readonly string[], b: readonly string[]) =>
  a.length === b.length && a.every((x, i) => x === b[i]);

/** Exact current Engine facts, with no defensive utility or target selection. */
export function validatePostPassIceMoveQuote(
  input: AiDecisionInput,
  action: LegalAction,
): CorpPostPassIceMoveQuote | undefined {
  if (action.payload?.fortRunWindowAbility !== KIND) return undefined;
  const fail = (): never => {
    throw new PlanResolutionFailure("missing_action_semantics", {
      side: input.side,
      stateVersion: input.playerView.stateVersion,
      timingPoint: input.playerView.timingPoint,
      legalActionTypes: input.legalActions.map((a) => a.type),
      unresolvedActionIds: [action.actionId],
      owner: "rules_contract",
      removalCondition:
        "Bind one complete current post-pass ICE movement quote to source, target, costs and action.",
    });
  };
  const raw = action.payload?.corpPostPassIceMoveQuoteJson;
  if (raw === undefined) return undefined;
  let q: CorpPostPassIceMoveQuote;
  try {
    if (typeof raw !== "string") return fail();
    q = JSON.parse(raw) as CorpPostPassIceMoveQuote;
  } catch {
    return fail();
  }
  if (
    !q ||
    typeof q !== "object" ||
    Object.keys(q).length !== FIELDS.length ||
    Object.keys(q).some((k) => !FIELDS.includes(k)) ||
    q.schemaVersion !== "corp-post-pass-ice-move-v1" ||
    ![
      q.stateVersion,
      q.runId,
      q.sourceDefinitionId,
      q.iceDefinitionId,
      q.sourceIceIndex,
      q.creditCost,
      q.corpCreditsAfterMove,
    ].every(whole) ||
    ![
      q.targetIceBeforeIds,
      q.targetIceAfterIds,
      q.originIceBeforeIds,
      q.originIceAfterIds,
      q.remainingIceBeforeIds,
      q.remainingIceAfterIds,
    ].every(ids)
  )
    return fail();
  const view = input.playerView,
    run = view.run;
  const target = view.servers.find((s) => s.id === q.targetServerId);
  const origin = view.servers.find((s) => s.id === q.sourceServerId);
  const source = target?.root.find((c) => c.instanceId === q.sourceCardId);
  const ice = origin?.ice[q.sourceIceIndex];
  const costRows = action.costs.filter((c) => c.credits !== undefined);
  const maintenanceRows = action.costs.filter(
    (c) => c.maintenanceSourceCardId !== undefined,
  );
  if (
    input.side !== "corp" ||
    action.side !== "corp" ||
    action.type !== "trigger_ability" ||
    view.timingPoint !== "run.jack_out_window" ||
    action.timingPoint !== view.timingPoint ||
    q.stateVersion !== view.stateVersion ||
    action.expiresAtStateVersion !== q.stateVersion ||
    q.actionId !== action.actionId ||
    q.sourceCardId !== action.source ||
    action.abilityRef?.sourceCardInstanceId !== q.sourceCardId ||
    !run ||
    run.runId !== q.runId ||
    run.attackedServerId !== q.targetServerId ||
    run.position?.kind !== "server" ||
    run.position.serverId !== q.targetServerId ||
    run.phase !== "movement" ||
    run.successful ||
    !target ||
    !origin ||
    origin.id === target.id ||
    !source?.known ||
    !source.rezzed ||
    source.maintenance ||
    source.definitionId !== q.sourceDefinitionId ||
    ice?.instanceId !== q.iceInstanceId ||
    !ice.known ||
    !ice.rezzed ||
    ice.maintenance ||
    ice.definitionId !== q.iceDefinitionId ||
    q.targetIceIndex !== 0 ||
    q.sourceMaintenanceAfter !== true ||
    action.payload!.targetCardId !== q.iceInstanceId ||
    action.payload!.sourceServerId !== origin.id ||
    action.payload!.targetServerId !== target.id ||
    action.payload!.sourceIceIndex !== q.sourceIceIndex ||
    action.payload!.targetIceIndex !== 0 ||
    action.payload!.passedIceId !== q.passedIceId ||
    action.payload!.creditCost !== q.creditCost ||
    action.payload!.sourceDefinitionId !== q.sourceDefinitionId ||
    action.payload!.cardImplementationCapabilityBindingKind !==
      "card_spec_capability_key" ||
    action.payload!.cardImplementationAbilityId !==
      action.abilityRef?.sourceAbilityId ||
    action.payload!.runId !== q.runId ||
    !q.targetIceBeforeIds.includes(q.passedIceId) ||
    !equal(
      q.targetIceBeforeIds,
      target.ice.map((c) => c.instanceId),
    ) ||
    !equal(q.targetIceAfterIds, [q.iceInstanceId, ...q.targetIceBeforeIds]) ||
    !equal(
      q.originIceBeforeIds,
      origin.ice.map((c) => c.instanceId),
    ) ||
    !equal(
      q.originIceAfterIds,
      q.originIceBeforeIds.filter((id) => id !== q.iceInstanceId),
    ) ||
    !equal(q.remainingIceBeforeIds, []) ||
    !equal(q.remainingIceAfterIds, [q.iceInstanceId]) ||
    costRows.length > 1 ||
    costRows.some((c) => !whole(c.credits) || c.credits !== q.creditCost) ||
    (q.creditCost > 0 && costRows.length !== 1) ||
    maintenanceRows.length !== 1 ||
    maintenanceRows[0]!.maintenanceSourceCardId !== source.instanceId ||
    action.costs.some((c) =>
      Object.keys(c).some(
        (k) => !["credits", "maintenanceSourceCardId"].includes(k),
      ),
    ) ||
    q.corpCreditsAfterMove !== view.own.credits - q.creditCost ||
    !q.movedIce ||
    q.movedIce.instanceId !== q.iceInstanceId ||
    q.movedIce.definitionId !== q.iceDefinitionId ||
    q.movedIce.known !== true ||
    q.movedIce.rezzed !== true ||
    q.movedIce.type !== "ice"
  )
    return fail();
  if (!action.abilityRef) return fail();
  const capability = parseCanonicalCapabilityId(
    action.abilityRef.sourceAbilityId,
  );
  if (
    capability.cardDefinitionId !== q.sourceDefinitionId ||
    capability.capabilityKey !== action.payload!.cardImplementationAbilityKey
  )
    return fail();
  const effective = sanitizeVisibleEffectiveIceRunQuote(
    q.movedIce.effectiveRunQuote,
  );
  if (
    !effective ||
    effective.iceInstanceId !== q.iceInstanceId ||
    effective.iceDefinitionId !== q.iceDefinitionId
  )
    return fail();
  return { ...q, movedIce: { ...q.movedIce, effectiveRunQuote: effective } };
}
