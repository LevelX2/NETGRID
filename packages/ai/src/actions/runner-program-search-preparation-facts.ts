import {
  canonicalCapabilityId,
  planningCardByDefinitionId,
  planningCardFactsByDefinitionId,
} from "@netgrid/cards/planning";
import { isSingleUseProgramSearchSource } from "./single-use-program-search-profile";
import type { LegalAction } from "@netgrid/shared";
import { PlanResolutionFailure } from "../plans/plan-resolution-failure";
const count = (n: unknown): n is number =>
  typeof n === "number" && Number.isSafeInteger(n) && n >= 0;
const closed = (value: object, keys: readonly string[]) =>
  Object.keys(value).every((k) => keys.includes(k));
const fields = [
  "creditsAfterPreparation",
  "clicksAfterPreparation",
  "handCountAfterSearch",
  "handLimitAfterSearch",
  "handCountAfterPreparation",
  "handLimitAfterPreparation",
  "memoryUsedAfterPreparation",
  "memoryLimitAfterPreparation",
] as const;
export function validateRunnerProgramSearchPreparationQuote(
  action: LegalAction,
  expectedSourceDefinitionId?: number,
) {
  const q = action.runnerProgramSearchPreparationQuote;
  if (q === undefined) return;
  const fail = (): never => {
    throw new PlanResolutionFailure("engine_quote_contract_failed", {
      side: action.side,
      stateVersion: action.expiresAtStateVersion,
      timingPoint: action.timingPoint,
      legalActionTypes: [action.type],
      unresolvedActionIds: [action.actionId],
      owner: "action_semantics",
      removalCondition:
        "Bind the consumable tutor setup and paid target installation to the current native source, capability, action and version.",
    });
  };
  const binding = [
    "schemaVersion",
    "actionId",
    "stateVersion",
    "sourceCardInstanceId",
    "sourceDefinitionId",
    "capabilityKey",
    "assumption",
    "complete",
  ];
  if (
    !q ||
    action.side !== "runner" ||
    !["install_card", "activated_card_ability"].includes(action.type) ||
    q.schemaVersion !== 1 ||
    q.actionId !== action.actionId ||
    q.stateVersion !== action.expiresAtStateVersion ||
    !count(q.stateVersion) ||
    q.sourceCardInstanceId !== action.source ||
    !count(q.sourceDefinitionId) ||
    !q.sourceDefinitionId ||
    typeof q.capabilityKey !== "string" ||
    !q.capabilityKey ||
    q.assumption !==
      "declared_target_to_grip_before_shuffle_then_normal_install" ||
    !closed(q, [
      ...binding,
      ...(q.complete === true ? ["options"] : ["reason"]),
    ]) ||
    (q.complete !== true &&
      (q.complete !== false ||
        !["source_response_required", "search_unavailable"].includes(q.reason)))
  )
    return fail();
  const source = planningCardByDefinitionId(q.sourceDefinitionId);
  const ability = source?.engine.abilities?.[0];
  if (
    !isSingleUseProgramSearchSource(q.sourceDefinitionId) ||
    !ability ||
    ability.capabilityKey !== q.capabilityKey ||
    (expectedSourceDefinitionId !== undefined &&
      expectedSourceDefinitionId !== q.sourceDefinitionId) ||
    (action.type === "activated_card_ability" &&
      (action.abilityRef?.sourceCardInstanceId !== action.source ||
        action.abilityRef?.sourceAbilityId !==
          canonicalCapabilityId(q.sourceDefinitionId, ability.capabilityKey)))
  )
    return fail();
  const filter = ability.effects[0];
  const targetMatches = (id: number) => {
    const facts = planningCardFactsByDefinitionId(id);
    return (
      facts?.type === "program" &&
      (filter?.kind !== "search_stack_to_grip" ||
        filter.filter !== "non_icebreaker_program" ||
        !facts.subtypes?.some((s) => s.toLowerCase() === "icebreaker"))
    );
  };
  if (!q.complete) return { ...q };
  if (
    !Array.isArray(q.options) ||
    q.options.some((o) => !o) ||
    new Set(q.options.map((o) => o.targetDefinitionId)).size !==
      q.options.length ||
    q.options.some(
      (o) =>
        !o ||
        !count(o.targetDefinitionId) ||
        !o.targetDefinitionId ||
        !targetMatches(o.targetDefinitionId) ||
        (o.complete === true
          ? !closed(o, ["targetDefinitionId", "complete", ...fields]) ||
            !fields.every((k) => count(o[k])) ||
            o.memoryUsedAfterPreparation > o.memoryLimitAfterPreparation
          : o.complete !== false ||
            !closed(o, ["targetDefinitionId", "complete", "reason"]) ||
            ![
              "target_install_unavailable",
              "target_response_required",
              "target_instance_dependent",
            ].includes(o.reason)),
    )
  )
    return fail();
  return structuredClone(q);
}
