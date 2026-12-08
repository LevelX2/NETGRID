import type {
  CorpAccessRecoveryQuote,
  CorpArchivesRecyclingBudget,
  LegalAction,
} from "@netgrid/shared";
import { PlanResolutionFailure } from "../plans/plan-resolution-failure";

const integer = (n: unknown): n is number =>
  typeof n === "number" && Number.isSafeInteger(n) && n >= 0;
const text = (s: unknown): s is string => typeof s === "string" && s.length > 0;
const closed = (v: unknown, keys: readonly string[]) =>
  !!v &&
  typeof v === "object" &&
  !Array.isArray(v) &&
  Object.keys(v).every((k) => keys.includes(k));
function validBudget(b: CorpArchivesRecyclingBudget) {
  return (
    closed(b, [
      "rdCount",
      "mandatoryDrawCount",
      "drawsBeforeActionWindow",
      "netDrawsBeforeActionWindow",
      "availableActions",
      "generalCredits",
      "basicCreditGain",
      "creditsDue",
      "handSize",
      "maximumHandSize",
      "archiveTargetCount",
      "sources",
    ]) &&
    [
      b.rdCount,
      b.mandatoryDrawCount,
      b.drawsBeforeActionWindow,
      b.netDrawsBeforeActionWindow,
      b.availableActions,
      b.generalCredits,
      b.basicCreditGain,
      b.creditsDue,
      b.handSize,
      b.maximumHandSize,
      b.archiveTargetCount,
    ].every(integer) &&
    b.mandatoryDrawCount > 0 &&
    b.netDrawsBeforeActionWindow <= b.drawsBeforeActionWindow &&
    Array.isArray(b.sources) &&
    b.sources.every(
      (s) =>
        closed(s, [
          "cardInstanceId",
          "definitionId",
          "activation",
          "restoration",
        ]) &&
        text(s.cardInstanceId) &&
        integer(s.definitionId) &&
        s.definitionId > 0 &&
        [s.activation, s.restoration].every(
          (c) =>
            closed(c, ["clicks", "credits"]) &&
            integer(c.clicks) &&
            integer(c.credits),
        ),
    )
  );
}

/** Validates facts only; optional recovery remains a Hand-owner decision. */
export function validateCorpAccessRecoveryQuote(action: LegalAction) {
  const q = action.corpAccessRecoveryQuote;
  if (q === undefined) return;
  const fail = (): never => {
    throw new PlanResolutionFailure("engine_quote_contract_failed", {
      side: action.side,
      stateVersion: action.expiresAtStateVersion,
      timingPoint: action.timingPoint,
      legalActionTypes: [action.type],
      owner: "rules_contract",
      removalCondition:
        "Supply a complete, current, source- and choice-bound corp_access_recovery_quote with valid prices and consequences.",
    });
  };
  if (
    !closed(q, [
      "schemaVersion",
      "visibility",
      "scope",
      "actionId",
      "stateVersion",
      "choiceId",
      "runId",
      "sourceCardInstanceId",
      "sourceDefinitionId",
      "capabilityId",
      "targetCardInstanceId",
      "targetDefinitionId",
      "creditCost",
      "temporaryCreditsPaid",
      "sourceEntersMaintenance",
      "complete",
      ...(q.complete ? ["before", "after"] : ["reason"]),
    ]) ||
    q.schemaVersion !== "corp-access-recovery-quote-v1" ||
    q.visibility !== "corp_private" ||
    q.scope !== "current_board_normal_repair_and_basic_income" ||
    action.side !== "corp" ||
    action.type !== "resolve_choice" ||
    q.actionId !== action.actionId ||
    q.stateVersion !== action.expiresAtStateVersion ||
    !integer(q.stateVersion) ||
    !text(q.choiceId) ||
    q.choiceId !== action.choiceRequirements?.[0]?.choiceId ||
    !integer(q.runId) ||
    !text(q.sourceCardInstanceId) ||
    !integer(q.sourceDefinitionId) ||
    q.sourceDefinitionId === 0 ||
    !integer(q.capabilityId) ||
    !text(q.targetCardInstanceId) ||
    !integer(q.targetDefinitionId) ||
    q.targetDefinitionId === 0 ||
    q.sourceCardInstanceId === q.targetCardInstanceId ||
    !integer(q.creditCost) ||
    !integer(q.temporaryCreditsPaid) ||
    q.temporaryCreditsPaid > q.creditCost ||
    q.sourceEntersMaintenance !== true
  )
    return fail();
  if (q.complete === true) {
    if (
      !validBudget(q.before) ||
      !validBudget(q.after) ||
      q.before.rdCount !== q.after.rdCount ||
      q.before.generalCredits - q.creditCost + q.temporaryCreditsPaid !==
        q.after.generalCredits ||
      q.after.handSize !== q.before.handSize + 1 ||
      q.after.archiveTargetCount !== q.before.archiveTargetCount - 1
    )
      return fail();
  } else if (
    q.complete !== false ||
    !["payment_continuation_required", "income_continuation_required"].includes(
      q.reason,
    )
  )
    return fail();
  return structuredClone(q) as CorpAccessRecoveryQuote;
}
