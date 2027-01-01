import { actionClickCost, actionCreditCost } from "../runtime/action-cost";
import { planningCardByDefinitionId } from "@netgrid/cards/planning";
import type { AiDecisionInput, LegalAction } from "@netgrid/shared";
import { PlanResolutionFailure } from "../plans/plan-resolution-failure";
import { actionMatchesCurrentDecision } from "./current-legal-action";
const count = (n: unknown): n is number =>
  typeof n === "number" && Number.isSafeInteger(n) && n >= 0;
function fail(action: LegalAction): never {
  throw new PlanResolutionFailure("engine_quote_contract_failed", {
    side: action.side,
    stateVersion: action.expiresAtStateVersion,
    timingPoint: action.timingPoint,
    legalActionTypes: [action.type],
    unresolvedActionIds: [action.actionId],
    owner: "action_semantics",
    removalCondition:
      "Supply the current native discount installation prefixes, exact costs and entitled Grip receivers.",
  });
}
export function validateRunnerInstallDiscountQuote(action: LegalAction) {
  const q = action.runnerInstallDiscountQuote;
  if (q === undefined) return;
  if (
    !q ||
    action.side !== "runner" ||
    action.type !== "install_card" ||
    q.schemaVersion !== 1 ||
    q.actionId !== action.actionId ||
    !count(q.stateVersion) ||
    q.stateVersion !== action.expiresAtStateVersion ||
    q.sourceCardInstanceId !== action.source ||
    ![
      "native_source_install_then_known_grip_programs",
      "native_source_install_then_known_grip_hardware",
    ].includes(q.assumption) ||
    (q.complete !== true &&
      (q.complete !== false ||
        ![
          "installation_response_required",
          "receiver_response_required",
          "search_budget_exhausted",
        ].includes(q.reason))) ||
    (q.complete &&
      (!q.sourceCost ||
        ![q.sourceCost.clicks, q.sourceCost.credits].every(count) ||
        q.sourceCost.clicks !==
          actionClickCost(action) ||
        q.sourceCost.credits !==
          actionCreditCost(action) ||
        !Array.isArray(q.options) ||
        q.options.some(
          (o) =>
            !o ||
            !Array.isArray(o.receivers) ||
            !o.receivers.length ||
            o.receivers.length > 3 ||
            ![
              o.savedCredits,
              o.creditsAfterPreparation,
              o.clicksAfterPreparation,
            ].every(count) ||
            o.receivers.some(
              (r) =>
                !r ||
                typeof r.cardId !== "string" ||
                r.cardId === action.source ||
                ![r.baseCredits, r.credits, r.clicks].every(count) ||
                r.baseCredits <= r.credits,
            ) ||
            new Set(o.receivers.map((r) => r.cardId)).size !==
              o.receivers.length ||
            o.savedCredits !==
              o.receivers.reduce((n, r) => n + r.baseCredits - r.credits, 0),
        )))
  )
    return fail(action);
  const binding = {
    schemaVersion: q.schemaVersion,
    actionId: q.actionId,
    stateVersion: q.stateVersion,
    sourceCardInstanceId: q.sourceCardInstanceId,
    assumption: q.assumption,
  };
  return q.complete
    ? {
        ...binding,
        complete: true as const,
        sourceCost: {
          clicks: q.sourceCost.clicks,
          credits: q.sourceCost.credits,
        },
        options: q.options.map((o) => ({
          receivers: o.receivers.map((r) => ({
            cardId: r.cardId,
            baseCredits: r.baseCredits,
            credits: r.credits,
            clicks: r.clicks,
          })),
          savedCredits: o.savedCredits,
          creditsAfterPreparation: o.creditsAfterPreparation,
          clicksAfterPreparation: o.clicksAfterPreparation,
        })),
      }
    : { ...binding, complete: false as const, reason: q.reason };
}
export function currentRunnerInstallDiscountQuote(
  input: AiDecisionInput,
  action: LegalAction,
) {
  const q = validateRunnerInstallDiscountQuote(action);
  if (
    input.side !== "runner" ||
    !actionMatchesCurrentDecision(input, action) ||
    input.playerView.run ||
    input.playerView.pendingChoice ||
    input.playerView.timingPoint !== "runner_action.main"
  )
    return;
  const source = input.playerView.own.gripOrHq.find(
    (c) => c.instanceId === action.source,
  );
  const modifiers = source?.definitionId
    ? (planningCardByDefinitionId(
        source.definitionId,
      )?.engine.modifiers?.flatMap((modifier) =>
        modifier.kind === "runner_install_cost" &&
        modifier.operation === "reduce"
          ? [modifier.appliesTo]
          : [],
      ) ?? [])
    : [];
  if (!q) {
    if (action.type === "install_card" && modifiers.length > 0)
      return fail(action);
    return;
  }
  const receiverType =
    q.assumption === "native_source_install_then_known_grip_programs"
      ? "program"
      : "hardware";
  const filters = modifiers.filter(
    (filter) => filter.cardType === receiverType,
  );
  if (!source?.known || !filters.length) return fail(action);
  if (q.complete)
    for (const option of q.options)
      for (const receiver of option.receivers) {
        const card = input.playerView.own.gripOrHq.find(
          (c) => c.instanceId === receiver.cardId,
        );
        const canonical = card?.definitionId
          ? planningCardByDefinitionId(card.definitionId)
          : undefined;
        if (
          !card?.known ||
          card.controller !== "runner" ||
          card.type !== receiverType ||
          canonical?.cardType !== receiverType ||
          !filters.some((filter) => {
            if (filter.cardType === "program")
              return filter.fromZone === "grip";
            const subtypes = canonical.engine.characteristics.subtypes;
            return (
              subtypes.includes(filter.requiredSubtype) &&
              (filter.excludedSubtype === undefined ||
                !subtypes.includes(filter.excludedSubtype))
            );
          })
        )
          return fail(action);
      }
  return q;
}
