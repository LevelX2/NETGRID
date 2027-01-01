import { actionCreditCost } from "../../runtime/action-cost";
import { visibleInstalledRoot } from "../../runtime/visible-server-cards";
import type {
  AiDecisionInput,
  LegalAction,
  VisibleCorpEncounterStrengthQuote,
} from "@netgrid/shared";
import { planningCardByDefinitionId } from "@netgrid/cards/planning";
import { actionMatchesCurrentDecision } from "../../actions/current-legal-action";
import { PlanResolutionFailure } from "../../plans/plan-resolution-failure";
import { sanitizeVisibleEffectiveIceRunQuote } from "../../actions/visible-effective-ice-run-quote";

const integer = (value: unknown): value is number =>
  Number.isSafeInteger(value) && Number(value) >= 0;
const text = (value: unknown): value is string =>
  typeof value === "string" && value.length > 0;
const record = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" &&
  value !== null &&
  !Array.isArray(value) &&
  Object.getPrototypeOf(value) === Object.prototype;
const closed = (value: object, keys: string[]) =>
  Object.keys(value).every((key) => keys.includes(key));

export function sameStructure(left: unknown, right: unknown): boolean {
  if (Array.isArray(left))
    return (
      Array.isArray(right) &&
      left.length === right.length &&
      left.every((value, index) => sameStructure(value, right[index]))
    );
  if (record(left)) {
    if (!record(right)) return false;
    const keys = Object.keys(left).sort(),
      other = Object.keys(right).sort();
    return (
      keys.length === other.length &&
      keys.every(
        (key, index) =>
          key === other[index] && sameStructure(left[key], right[key]),
      )
    );
  }
  return Object.is(left, right);
}

/** Validation of the Engine packet, not a reimplementation of its break rules. */
export function validateCurrentEncounterStrengthQuote(
  value: unknown,
): VisibleCorpEncounterStrengthQuote {
  const invalid = (): never => {
    throw new Error("invalid_current_encounter_strength_quote");
  };
  if (!record(value)) return invalid();
  const keys = [
    "kind",
    "schemaVersion",
    "actionId",
    "capabilityKey",
    "sourceCardInstanceId",
    "sourceDefinitionId",
    "sourceServerId",
    "targetIceInstanceId",
    "targetDefinitionId",
    "targetServerId",
    "runId",
    "stateVersion",
    "creditCost",
    "sourceTrashed",
    "expires",
    "remainingEndTheRunCount",
    "choiceOptionId",
    "complete",
  ];
  if (
    !closed(value, [
      ...keys,
      ...(value.complete === true
        ? [
            "corpCreditsAfter",
            "beforeChoice",
            "before",
            "after",
            "beforeExchange",
            "afterExchange",
            "encounterEndCounter",
          ]
        : ["reason"]),
    ]) ||
    (value.kind !== "ice_strength" &&
      value.kind !== "ice_strength_protection" &&
      value.kind !== "ice_subroutine_augmentation") ||
    value.schemaVersion !== 1 ||
    typeof value.sourceTrashed !== "boolean" ||
    value.expires !== "encounter_end" ||
    ![
      "actionId",
      "capabilityKey",
      "sourceCardInstanceId",
      "sourceServerId",
      "targetIceInstanceId",
      "targetServerId",
    ].every((key) => text(value[key])) ||
    !["sourceDefinitionId", "targetDefinitionId", "runId"].every(
      (key) => integer(value[key]) && Number(value[key]) > 0,
    ) ||
    !["stateVersion", "creditCost", "remainingEndTheRunCount"].every((key) =>
      integer(value[key]),
    ) ||
    (value.choiceOptionId !== undefined &&
      (typeof value.choiceOptionId !== "string" ||
        !value.choiceOptionId.startsWith("copy_ice_") ||
        value.kind !== "ice_strength" ||
        value.sourceTrashed)) ||
    value.sourceServerId !== value.targetServerId ||
    (value.complete !== true && value.complete !== false)
  )
    return invalid();
  if (value.complete === false) {
    if (!text(value.reason)) return invalid();
  } else {
    if (!integer(value.corpCreditsAfter)) return invalid();
    validateEncounterStrengthLifecycle(value, invalid);
    if (value.kind === "ice_subroutine_augmentation") {
      const before = sanitizeVisibleEffectiveIceRunQuote(value.before);
      const after = sanitizeVisibleEffectiveIceRunQuote(value.after);
      if (!before || !after) return invalid();
      const count = (quote: typeof before) =>
        quote.subroutines.filter((s) => s.type === "end_the_run").length;
      const counts = [count(before), count(after)] as const;
      if (value.remainingEndTheRunCount !== counts[0]) return invalid();
      validateEncounterStrengthProjection(value, invalid, counts);
    } else validateEncounterStrengthProjection(value, invalid);
  }
  return structuredClone(value) as unknown as VisibleCorpEncounterStrengthQuote;
}

/** A retained source must declare its delayed strength debt, rather than being
 * valued as an unlimited free boost. No future run outcome is certified here. */
export function validateEncounterStrengthLifecycle(
  value: Record<string, unknown>,
  invalid: () => never,
): void {
  const c = value.encounterEndCounter;
  if (
    value.sourceTrashed === true ||
    value.kind === "ice_subroutine_augmentation" ||
    value.choiceOptionId !== undefined
  ) {
    if (c !== null) invalid();
    return;
  }
  if (
    !record(c) ||
    !closed(c, ["counterType", "amount", "counterEffect"]) ||
    c.counterType !== "strain" ||
    !integer(c.amount) ||
    c.amount === 0 ||
    !record(c.counterEffect) ||
    !closed(c.counterEffect, ["kind", "amountPerCounter", "minimumStrength"]) ||
    c.counterEffect.kind !== "ice_strength" ||
    !Number.isSafeInteger(c.counterEffect.amountPerCounter) ||
    Number(c.counterEffect.amountPerCounter) >= 0 ||
    c.counterEffect.minimumStrength !== 0
  )
    invalid();
}

/** Shared deep run/break facts for actual and explicitly conditional Engine quotes. */
export function validateEncounterStrengthProjection(
  value: Record<string, unknown>,
  invalid: () => never = () => {
    throw new Error("invalid_encounter_strength_projection");
  },
  exchangeCounts?: readonly [number, number],
): void {
  const runQuote = (q: unknown) => {
    const sanitized = sanitizeVisibleEffectiveIceRunQuote(q);
    return (
      sanitized !== undefined &&
      sameStructure(q, sanitized) &&
      sanitized.iceInstanceId === value.targetIceInstanceId &&
      sanitized.iceDefinitionId === value.targetDefinitionId
    );
  };
  if (
    !runQuote(value.before) ||
    !runQuote(value.after) ||
    (value.beforeChoice !== undefined && !runQuote(value.beforeChoice))
  )
    return invalid();
  for (const [index, exchange] of [
    value.beforeExchange,
    value.afterExchange,
  ].entries()) {
    const expectedCount = exchangeCounts
      ? exchangeCounts[index]
      : value.remainingEndTheRunCount;
    if (expectedCount === 0) {
      if (exchange !== null) return invalid();
      continue;
    }
    if (
      !record(exchange) ||
      (exchange.context !== "installed" &&
        exchange.context !== "temporary_encounter") ||
      (exchange.context === "temporary_encounter" &&
        exchange.runId !== value.runId) ||
      exchange.cardId !== value.targetIceInstanceId ||
      exchange.targetServerId !== value.targetServerId ||
      exchange.projectedServerId !== value.targetServerId ||
      exchange.expiresAtStateVersion !== value.stateVersion
    )
      return invalid();
    const base = [
      ...(exchange.context === "temporary_encounter" ? ["runId"] : []),
      "context",
      "cardId",
      "targetServerId",
      "projectedServerId",
      "expiresAtStateVersion",
      "complete",
    ];
    if (exchange.complete === false) {
      if (
        !closed(exchange, [...base, "reason"]) ||
        ![
          "not_current_approached_ice",
          "current_encounter_bypassed",
          "effective_run_projection_unavailable",
          "no_hard_end_the_run_subroutine",
          "unsupported_encounter_cost_projection",
          "visible_runner_break_projection_unknown",
        ].includes(String(exchange.reason))
      )
        return invalid();
      continue;
    }
    if (
      exchange.complete !== true ||
      exchange.hardEndTheRunSubroutineCount !== expectedCount
    )
      return invalid();
    if (exchange.runnerBreakUnavailable !== undefined) {
      const unavailable = exchange.runnerBreakUnavailable;
      if (
        !closed(exchange, [
          ...base,
          "hardEndTheRunSubroutineCount",
          "runnerBreakUnavailable",
        ]) ||
        !record(unavailable) ||
        !closed(unavailable, ["reason", "evidenceSource"]) ||
        unavailable.reason !== "no_visible_eligible_breaker" ||
        unavailable.evidenceSource !== "engine_icebreaker_ability"
      )
        return invalid();
      continue;
    }
    const payment = exchange.runnerBreak;
    if (
      !closed(exchange, [
        ...base,
        "hardEndTheRunSubroutineCount",
        "runnerBreak",
      ]) ||
      !record(payment) ||
      !closed(payment, [
        "breakerCardId",
        "breakerDefinitionId",
        "requiredCredits",
        "pumpCredits",
        "breakCredits",
        "breakUses",
        "normalCreditsRequired",
        "nonNormalRunCreditsApplied",
        "canPayFromCurrentCredits",
        "paymentEvidenceSource",
        "consumedCards",
        "randomConsequences",
      ]) ||
      !text(payment.breakerCardId) ||
      !integer(payment.breakerDefinitionId) ||
      payment.breakerDefinitionId <= 0 ||
      ![
        "requiredCredits",
        "pumpCredits",
        "breakCredits",
        "breakUses",
        "normalCreditsRequired",
        "nonNormalRunCreditsApplied",
      ].every((key) => integer(payment[key])) ||
      Number(payment.breakUses) <= 0 ||
      payment.requiredCredits !==
        Number(payment.pumpCredits) + Number(payment.breakCredits) ||
      payment.requiredCredits !==
        Number(payment.normalCreditsRequired) +
          Number(payment.nonNormalRunCreditsApplied) ||
      typeof payment.canPayFromCurrentCredits !== "boolean" ||
      payment.paymentEvidenceSource !== "engine_icebreaker_ability" ||
      !Array.isArray(payment.consumedCards) ||
      payment.consumedCards.some(
        (card) =>
          !record(card) ||
          !closed(card, ["cardId", "definitionId", "kind", "evidenceSource"]) ||
          card.cardId !== payment.breakerCardId ||
          card.definitionId !== payment.breakerDefinitionId ||
          card.kind !== "trash_at_run_end_after_break" ||
          card.evidenceSource !== "engine_icebreaker_ability",
      ) ||
      (payment.randomConsequences !== undefined &&
        (!Array.isArray(payment.randomConsequences) ||
          payment.randomConsequences.some(
            (entry) =>
              !record(entry) ||
              !closed(entry, [
                "cardId",
                "definitionId",
                "kind",
                "numerator",
                "denominator",
                "evidenceSource",
              ]) ||
              entry.cardId !== payment.breakerCardId ||
              entry.definitionId !== payment.breakerDefinitionId ||
              entry.kind !== "post_encounter_self_trash_check" ||
              entry.evidenceSource !== "engine_icebreaker_ability" ||
              !integer(entry.numerator) ||
              !integer(entry.denominator) ||
              entry.numerator <= 0 ||
              entry.denominator <= 0 ||
              entry.numerator > entry.denominator,
          )))
    )
      return invalid();
  }
}

export function assessCurrentEncounterStrength(
  input: AiDecisionInput,
  action: LegalAction,
) {
  const fail = (): never => {
    throw new PlanResolutionFailure("engine_quote_contract_failed", {
      side: input.side,
      stateVersion: input.playerView.stateVersion,
      timingPoint: input.playerView.timingPoint,
      legalActionTypes: input.legalActions.map((a) => a.type),
      unresolvedActionIds: [action.actionId],
      owner: "rules_contract",
      removalCondition:
        "Supply the exact current source/fort/target/run/version/cost-bound Engine encounter strength quote.",
    });
  };
  const run = input.playerView.run;
  const fort =
    run?.position?.kind === "ice" &&
    input.playerView.servers.find((s) => s.id === run.position!.serverId);
  const target =
    fort && run?.position?.kind === "ice"
      ? fort.ice[run.position.iceIndex]
      : undefined;
  const source = fort && visibleInstalledRoot(fort).find((c) => c.instanceId === action.source);
  const candidates =
    target?.currentEncounterDefenseQuotes?.filter(
      (q) => q.actionId === action.actionId,
    ) ?? [];
  if (candidates.length !== 1) return fail();
  let q: VisibleCorpEncounterStrengthQuote;
  try {
    q = validateCurrentEncounterStrengthQuote(candidates[0]);
  } catch {
    return fail();
  }
  if (
    input.side !== "corp" ||
    action.side !== "corp" ||
    action.type !== "activated_card_ability" ||
    !actionMatchesCurrentDecision(input, action) ||
    action.timingPoint !== "run.encounter_ice" ||
    run?.phase !== "encounter_ice" ||
    !fort ||
    !target ||
    !source ||
    source.known !== true ||
    source.rezzed !== true ||
    target.rezzed !== true ||
    run.encounteredIce?.instanceId !== target.instanceId ||
    q.actionId !== action.actionId ||
    q.capabilityKey !== action.payload?.cardImplementationAbilityKey ||
    q.sourceCardInstanceId !== action.source ||
    q.sourceDefinitionId !== source.definitionId ||
    q.sourceServerId !== fort.id ||
    q.sourceServerId !== action.payload?.encounterStrengthSourceServerId ||
    q.targetServerId !== fort.id ||
    q.targetIceInstanceId !== target.instanceId ||
    q.targetDefinitionId !== target.definitionId ||
    q.targetIceInstanceId !== action.payload?.targetCardId ||
    q.targetDefinitionId !== action.payload?.targetDefinitionId ||
    q.runId !== run.runId ||
    q.runId !== action.payload?.encounterStrengthRunId ||
    q.stateVersion !== input.playerView.stateVersion ||
    q.stateVersion !== action.payload?.encounterStrengthStateVersion ||
    action.costs.some((c) => !closed(c, ["credits"]) || !integer(c.credits)) ||
    q.creditCost !== actionCreditCost(action) ||
    q.sourceTrashed !==
      (action.payload?.cardImplementationTrashSourceCost === true)
  )
    return fail();
  const result = (productive: boolean, reason: string, value = 0) => ({
    productive,
    serverId: fort.id,
    value,
    evidenceCode: `corp_encounter_strength_${reason}:${fort.id}:${action.actionId}`,
  });
  if (!q.complete) return result(false, `unresolved_${q.reason}`);
  const declared = planningCardByDefinitionId(
    q.sourceDefinitionId,
  )?.engine.abilities?.find((a) => a.capabilityKey === q.capabilityKey)
    ?.effects[0];
  if (
    !declared ||
    q.beforeChoice !== undefined ||
    !sameStructure(
      q.encounterEndCounter,
      declared.kind === "add_current_encounter_ice_strength"
        ? (declared.encounterEndCounter ?? null)
        : null,
    ) ||
    q.corpCreditsAfter !== input.playerView.own.credits - q.creditCost ||
    !sameStructure(q.before, target.effectiveRunQuote)
  )
    return fail();
  const assessment = assessEncounterStrengthExchange(q);
  return result(assessment.productive, assessment.reason, assessment.value);
}

/** Shared Defense valuation: spend permanent strength only for new current denial. */
export function assessEncounterStrengthExchange(
  q: Extract<VisibleCorpEncounterStrengthQuote, { complete: true }>,
) {
  const result = (productive: boolean, reason: string, value = 0) => ({
    productive,
    reason,
    value,
  });
  if (q.remainingEndTheRunCount === 0)
    return result(false, "no_unbroken_end_the_run");
  const before = q.beforeExchange!,
    after = q.afterExchange!;
  if (!before.complete || !after.complete)
    return result(false, "break_exchange_unresolved");
  if (
    before.runnerBreakUnavailable ||
    !before.runnerBreak.canPayFromCurrentCredits
  )
    return result(false, "current_break_already_unavailable");
  if (
    after.runnerBreakUnavailable ||
    !after.runnerBreak.canPayFromCurrentCredits
  )
    return result(true, "denies_previously_payable_visible_break", 1000);
  return result(false, "no_new_visible_break_denial");
}
