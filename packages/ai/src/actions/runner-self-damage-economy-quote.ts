import type { LegalAction } from "@netgrid/shared";
import {
  canonicalCapabilityId,
  planningCardByDefinitionId,
} from "@netgrid/cards/planning";
import { engineQuoteContractFailure } from "./engine-quote-contract-failure";
export function currentSelfDamageEconomyQuote(action: LegalAction) {
  const q = action.runnerSelfDamageEconomyQuote;
  if (!q) return;
  const fail = (): never => {
    throw engineQuoteContractFailure(
      action,
      "Supply the exact current source/capability-bound native self-damage economy quote.",
    );
  };
  const closed = (value: object, keys: string[]) =>
    Object.keys(value).length === keys.length &&
    keys.every((k) => Object.hasOwn(value, k));
  const count = (n: unknown) => Number.isSafeInteger(n) && Number(n) >= 0;
  if (
    !closed(q, [
      "schemaVersion",
      "actionId",
      "stateVersion",
      "sourceCardInstanceId",
      "sourceDefinitionId",
      "capabilityId",
      "damageAmount",
      "complete",
      ...(q.complete === true ? ["outcomes"] : ["reason"]),
    ])
  )
    return fail();
  const ability = planningCardByDefinitionId(
    q.sourceDefinitionId,
  )?.engine.abilities?.find(
    (a) =>
      canonicalCapabilityId(q.sourceDefinitionId, a.capabilityKey) ===
      q.capabilityId,
  );
  const effect = ability?.effects[0];
  if (
    q.schemaVersion !== 1 ||
    !count(q.stateVersion) ||
    !count(q.damageAmount) ||
    q.damageAmount === 0 ||
    ability?.kind !== "on_play" ||
    effect?.kind !== "damage" ||
    effect.recipient !== "runner" ||
    ability.effects.length < 2 ||
    ability.effects
      .slice(1)
      .some(
        (e) =>
          e.kind !== "gain_credits" ||
          e.per !== undefined ||
          e.recipient !== "controller" ||
          e.condition !== undefined,
      ) ||
    action.side !== "runner" ||
    action.type !== "play_event" ||
    q.actionId !== action.actionId ||
    q.stateVersion !== action.expiresAtStateVersion ||
    q.sourceCardInstanceId !== action.source ||
    effect?.kind !== "damage" ||
    effect.amount !== q.damageAmount
  )
    return fail();
  if (!q.complete) {
    if (
      q.complete !== false ||
      ![
        "response_required",
        "projection_budget_exhausted",
        "nonuniform_resource_outcomes",
      ].includes(q.reason)
    )
      return fail();
    return structuredClone(q);
  }
  if (
    q.complete !== true ||
    !Array.isArray(q.outcomes) ||
    !q.outcomes.length ||
    q.outcomes.some(
      (o) =>
        !closed(o, [
          "responses",
          "flatline",
          "handAfter",
          "creditsAfter",
          "creditCost",
          "creditGain",
          "damage",
          "after",
        ]) ||
        !o.after?.own ||
        !Array.isArray(o.after.servers) ||
        ![
          o.handAfter,
          o.creditsAfter,
          o.creditCost,
          o.creditGain,
          o.damage,
        ].every((n) => Number.isSafeInteger(n) && n >= 0) ||
        typeof o.flatline !== "boolean" ||
        o.creditsAfter !== o.after.own.credits ||
        !Array.isArray(o.responses) ||
        o.responses.some(
          (r) =>
            !closed(r, [
              "amount",
              ...(r.sourceCardInstanceId !== undefined
                ? ["sourceCardInstanceId"]
                : []),
            ]) ||
            (r.sourceCardInstanceId !== undefined &&
              (typeof r.sourceCardInstanceId !== "string" ||
                !r.sourceCardInstanceId)) ||
            !Number.isSafeInteger(r.amount) ||
            r.amount < 0 ||
            (!r.sourceCardInstanceId && r.amount !== 0),
        ) ||
        (o.flatline && o.creditGain !== 0),
    )
  )
    return fail();
  return structuredClone(q);
}
