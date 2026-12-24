import type { MaintenanceEntryFacts } from "@netgrid/shared";
import { visibleBreakerEncounterQuote } from "@netgrid/engine";
import { sanitizeVisibleEffectiveIceRunQuote } from "./visible-effective-ice-run-quote";

const integer = (v: unknown): v is number =>
  Number.isSafeInteger(v) && Number(v) >= 0;
const text = (v: unknown): v is string => typeof v === "string" && v.length > 0;
const fields = (v: unknown, keys: string[]): v is Record<string, unknown> =>
  typeof v === "object" &&
  v !== null &&
  !Array.isArray(v) &&
  Object.getPrototypeOf(v) === Object.prototype &&
  Object.keys(v).length === keys.length &&
  Object.keys(v).every((k) => keys.includes(k));
const unique = (v: unknown, check: (x: unknown) => boolean): v is unknown[] =>
  Array.isArray(v) && v.every(check) && new Set(v).size === v.length;
const uniqueText = (v: unknown): v is string[] => unique(v, text);
function same(a: unknown, b: unknown): boolean {
  if (Array.isArray(a))
    return (
      Array.isArray(b) &&
      a.length === b.length &&
      a.every((x, i) => same(x, b[i]))
    );
  if (a && typeof a === "object")
    return (
      !!b &&
      typeof b === "object" &&
      !Array.isArray(b) &&
      Object.keys(a).length === Object.keys(b).length &&
      Object.entries(a).every(
        ([k, v]) =>
          Object.hasOwn(b, k) && same(v, (b as Record<string, unknown>)[k]),
      )
    );
  return Object.is(a, b);
}

/** Strict nested DTO surface. A malformed packet is not an unavailable model. */
export function validMaintenanceEntryFacts(
  value: unknown,
): value is MaintenanceEntryFacts {
  if (fields(value, ["complete", "reason"]))
    return (
      value.complete === false &&
      text(value.reason) &&
      [
        "multiple_unrezzed_ice",
        "uncertified_rez_composition",
        "unsupported_entry_mechanics",
        "unsupported_breaker_effect",
        "unproven_runner_visibility",
        "entry_domain_limit",
      ].includes(value.reason)
    );
  if (
    !fields(value, [
      "complete",
      "domain",
      "condition",
      "runnerHandCount",
      "badPublicityCredits",
      "identities",
      "preparedRootOrder",
      "rig",
      "ice",
      "rezComposition",
      "profiles",
    ]) ||
    value.complete !== true ||
    value.domain !==
      "static_fixed_rez_profiles_etr_damage_paystop_next_lock_v2" ||
    value.condition !==
      "same_prepared_board_rig_and_cash_no_intervening_actions" ||
    !integer(value.runnerHandCount) ||
    !integer(value.badPublicityCredits) ||
    !unique(value.preparedRootOrder, text) ||
    !Array.isArray(value.rig) ||
    !Array.isArray(value.ice) ||
    !fields(value.identities, ["corp", "runner"])
  )
    return false;
  for (const c of [value.identities.corp, value.identities.runner])
    if (
      !fields(c, ["instanceId", "definitionId", "counters"]) ||
      !text(c.instanceId) ||
      !integer(c.definitionId) ||
      c.definitionId === 0 ||
      typeof c.counters !== "object" ||
      c.counters === null ||
      Array.isArray(c.counters) ||
      Object.getPrototypeOf(c.counters) !== Object.prototype ||
      !Object.values(c.counters).every(integer)
    )
      return false;
  for (const c of value.rig) {
    if (
      !fields(c, [
        "instanceId",
        "definitionId",
        "strength",
        "strengthAfterEncounter",
        "hostedOn",
        "subtypes",
        "pools",
      ]) ||
      !text(c.instanceId) ||
      !integer(c.definitionId) ||
      c.definitionId === 0 ||
      !(c.strength === null || integer(c.strength)) ||
      !(
        c.strengthAfterEncounter === null || integer(c.strengthAfterEncounter)
      ) ||
      !(c.hostedOn === null || text(c.hostedOn)) ||
      !unique(c.subtypes, text) ||
      !Array.isArray(c.pools)
    )
      return false;
    for (const p of c.pools)
      if (
        !fields(p, [
          "id",
          "amount",
          "kind",
          "capacity",
          "requiresHostedBreaker",
          "requiresSelf",
          "uses",
          "refresh",
        ]) ||
        !text(p.id) ||
        !integer(p.amount) ||
        !["restricted_credit", "recurring_credit"].includes(String(p.kind)) ||
        !(p.capacity === null || integer(p.capacity)) ||
        p.requiresHostedBreaker !== false ||
        p.requiresSelf !== false ||
        !unique(p.uses, (u) =>
          [
            "using_icebreaker_during_run",
            "using_icebreaker_during_run_non_noisy",
            "using_killer_during_run",
          ].includes(String(u)),
        ) ||
        p.uses.length !== 1 ||
        !(
          p.refresh === null ||
          (fields(p.refresh, ["timing", "behavior"]) &&
            p.refresh.timing === "start_of_runner_turn" &&
            p.refresh.behavior === "refill_to_capacity_if_used" &&
            integer(p.capacity))
        )
      )
        return false;
    if (new Set(c.pools.map((p) => p.id)).size !== c.pools.length) return false;
  }
  if (
    new Set(value.rig.map((c) => c.instanceId)).size !== value.rig.length ||
    new Set(value.ice.map((c) => c?.instanceId)).size !== value.ice.length
  )
    return false;
  for (const ice of value.ice) {
    if (
      !fields(ice, [
        "instanceId",
        "definitionId",
        "subtypes",
        "runQuote",
        "breakers",
        "currentRezzed",
        "fixedRez",
      ]) ||
      typeof ice.currentRezzed !== "boolean" ||
      !text(ice.instanceId) ||
      !integer(ice.definitionId) ||
      ice.definitionId === 0 ||
      !uniqueText(ice.subtypes) ||
      !Array.isArray(ice.breakers)
    )
      return false;
    const run = sanitizeVisibleEffectiveIceRunQuote(ice.runQuote);
    const iceSubtypes = ice.subtypes;
    if (
      !run ||
      !same(run, ice.runQuote) ||
      run.iceInstanceId !== ice.instanceId ||
      run.iceDefinitionId !== ice.definitionId ||
      run.effectiveStrength !== run.encounterStrength ||
      run.subroutines.length > 10 ||
      Object.keys(run).some(
        (k) =>
          ![
            "iceInstanceId",
            "iceDefinitionId",
            "effectiveStrength",
            "encounterStrength",
            "iceGeometry",
            "subroutines",
          ].includes(k),
      ) ||
      new Set(run.subroutines.map((s) => s.id)).size !==
        run.subroutines.length ||
      run.subroutines.some(
        (s) =>
          Object.keys(s).some(
            (k) =>
              ![
                "id",
                "type",
                "amount",
                "damageType",
                "preventable",
                "sourceDefinitionId",
                "sourceTitle",
                "textSource",
                "unbrokenRunEffect",
              ].includes(k),
          ) ||
          (s.preventable !== undefined &&
            (s.type !== "do_damage" || typeof s.preventable !== "boolean")) ||
          (s.unbrokenRunEffect !== undefined &&
            !(
              (s.type === "do_damage" &&
                fields(s.unbrokenRunEffect, ["causesDamageOrProgramTrash"]) &&
                s.unbrokenRunEffect.causesDamageOrProgramTrash === true) ||
              (s.type === "set_next_encounter_no_break_subroutines" &&
                fields(s.unbrokenRunEffect, ["preventsFutureBreaking"]) &&
                s.unbrokenRunEffect.preventsFutureBreaking === true)
            )) ||
          !(s.type === "set_next_encounter_no_break_subroutines"
            ? s.amount === undefined &&
              s.damageType === undefined &&
              s.unbrokenRunEffect?.preventsFutureBreaking === true
            : s.type === "end_the_run"
              ? s.amount === undefined && s.damageType === undefined
              : s.type === "do_damage"
                ? integer(s.amount) &&
                  ["net", "core"].includes(s.damageType ?? "")
                : s.type === "end_the_run_unless_runner_pays" &&
                  integer(s.amount) &&
                  s.damageType === undefined),
      )
    )
      return false;
    if (
      ice.currentRezzed
        ? ice.fixedRez !== null
        : !validFixedRez(ice.fixedRez, ice, run)
    )
      return false;
    if (
      new Set(ice.breakers.map((b) => b.instanceId)).size !==
      ice.breakers.length
    )
      return false;
    for (const b of ice.breakers) {
      if (
        !fields(b, [
          "instanceId",
          "definitionId",
          "effectiveStrength",
          "subtypes",
          "pumps",
          "breaks",
        ]) ||
        !text(b.instanceId) ||
        !integer(b.definitionId) ||
        !integer(b.effectiveStrength) ||
        !unique(b.subtypes, text) ||
        !Array.isArray(b.pumps) ||
        !Array.isArray(b.breaks) ||
        !value.rig.some(
          (c) =>
            c.instanceId === b.instanceId &&
            c.definitionId === b.definitionId &&
            c.strength !== null &&
            visibleBreakerEncounterQuote({
              breakerDefinitionId: c.definitionId,
              breakerInstanceId: c.instanceId,
              breakerStrength: c.strength,
              iceDefinitionId: run.iceDefinitionId,
              iceInstanceId: run.iceInstanceId,
              iceGeometry: run.iceGeometry,
              iceSubtypes,
              subroutines: run.subroutines,
            })?.effectiveStrength === b.effectiveStrength &&
            same(c.subtypes, b.subtypes),
        )
      )
        return false;
      if (
        b.pumps.some(
          (p) =>
            !fields(p, ["creditCost", "strengthGain"]) ||
            !integer(p.creditCost) ||
            !integer(p.strengthGain) ||
            p.strengthGain === 0,
        ) ||
        b.breaks.some(
          (p) =>
            !fields(p, ["indexes", "creditCost", "maximumSubroutinesPerUse"]) ||
            !unique(
              p.indexes,
              (i) => integer(i) && i < run.subroutines.length,
            ) ||
            !integer(p.creditCost) ||
            !integer(p.maximumSubroutinesPerUse) ||
            p.maximumSubroutinesPerUse === 0,
        )
      )
        return false;
    }
  }
  const unrez = value.ice.filter((i) => i.currentRezzed === false);
  if (unrez.length > 1 || !Array.isArray(value.profiles)) return false;
  const expected = [
    { kind: "current", rezIceInstanceId: null, additionalRezCredits: 0 },
    ...(unrez.length
      ? [
          {
            kind: "fixed_rez",
            rezIceInstanceId: unrez[0].instanceId,
            additionalRezCredits: unrez[0].fixedRez.costQuote.finalCredits,
          },
        ]
      : []),
  ];
  return (
    same(value.profiles, expected) &&
    same(
      value.rezComposition,
      unrez.length ? { status: "independent_fixed_branches" } : null,
    )
  );
}

function validFixedRez(
  value: unknown,
  ice: Record<string, unknown>,
  run: unknown,
): boolean {
  if (!fields(value, ["costQuote", "postRezQuote"])) return false;
  const cost = value.costQuote,
    post = value.postRezQuote;
  if (!cost || typeof cost !== "object" || Array.isArray(cost)) return false;
  const optional = [
    "reductionSourceDefinitionIds",
    "increaseSourceDefinitionIds",
  ].filter((k) => Object.hasOwn(cost, k));
  if (
    !fields(cost, [
      "context",
      "cardId",
      "targetServerId",
      "projectedServerId",
      "expiresAtStateVersion",
      "complete",
      "baseCredits",
      "finalCredits",
      "mandatoryAdditionalCosts",
      "costKind",
      ...optional,
    ]) ||
    cost.context !== "installed" ||
    cost.complete !== true ||
    cost.costKind !== "fixed" ||
    cost.cardId !== ice.instanceId ||
    !text(cost.targetServerId) ||
    cost.projectedServerId !== cost.targetServerId ||
    !integer(cost.expiresAtStateVersion) ||
    !integer(cost.baseCredits) ||
    !integer(cost.finalCredits) ||
    !fields(cost.mandatoryAdditionalCosts, ["agendaPoints"]) ||
    cost.mandatoryAdditionalCosts.agendaPoints !== 0 ||
    optional.some(
      (k) =>
        !Array.isArray(cost[k]) ||
        !(cost[k] as unknown[]).every((id) => integer(id) && id > 0),
    ) ||
    (optional.length === 0 && cost.baseCredits !== cost.finalCredits)
  )
    return false;
  return (
    fields(post, [
      "context",
      "cardId",
      "iceDefinitionId",
      "targetServerId",
      "projectedServerId",
      "expiresAtStateVersion",
      "complete",
      "effectiveRunQuote",
    ]) &&
    post.context === "installed_post_rez" &&
    post.complete === true &&
    post.cardId === ice.instanceId &&
    post.iceDefinitionId === ice.definitionId &&
    post.targetServerId === cost.targetServerId &&
    post.projectedServerId === cost.projectedServerId &&
    post.expiresAtStateVersion === cost.expiresAtStateVersion &&
    same(post.effectiveRunQuote, run)
  );
}
