import {
  planningCardByDefinitionId,
  runnerTrashCostReduction,
} from "@netgrid/cards/planning";
import {
  isCardDefinitionId,
  type AiDecisionInput,
  type LegalAction,
  type RunnerTrashCostReductionQuote,
} from "@netgrid/shared";
import { PlanResolutionFailure } from "../plans/plan-resolution-failure";
import { actionMatchesCurrentDecision } from "./current-legal-action";

export function hasRunnerTrashCostReduction(definitionId: number | undefined) {
  return (
    definitionId !== undefined &&
    planningCardByDefinitionId(definitionId)?.engine.modifiers?.some((rule) =>
      runnerTrashCostReduction(rule),
    ) === true
  );
}

export function onlyRunnerTrashCostReduction(definitionId: number | undefined) {
  const engine =
    definitionId === undefined
      ? undefined
      : planningCardByDefinitionId(definitionId)?.engine;
  return (
    !!engine?.modifiers?.length &&
    engine.modifiers.every((rule) => runnerTrashCostReduction(rule)) &&
    Object.keys(engine).every((key) =>
      [
        "schemaVersion",
        "characteristics",
        "modifiers",
        "corpTrashInstalledRunnerSource",
      ].includes(key),
    )
  );
}

const count = (value: unknown): value is number =>
  typeof value === "number" && Number.isSafeInteger(value) && value >= 0;
const id = (value: unknown): value is string =>
  typeof value === "string" && value.length > 0;
function fail(action: LegalAction): never {
  throw new PlanResolutionFailure("engine_quote_contract_failed", {
    side: action.side,
    stateVersion: action.expiresAtStateVersion,
    timingPoint: action.timingPoint,
    legalActionTypes: [action.type],
    unresolvedActionIds: [action.actionId],
    owner: "action_semantics",
    removalCondition:
      "Supply the bound native Runner installation price and only publicly known before/after trash receivers.",
  });
}

export function validateRunnerTrashCostReductionQuote(
  action: LegalAction,
): RunnerTrashCostReductionQuote | undefined {
  const raw = action.payload?.runnerTrashCostReductionQuoteJson;
  if (raw === undefined) return;
  if (typeof raw !== "string") return fail(action);
  let q: RunnerTrashCostReductionQuote;
  try {
    q = JSON.parse(raw) as RunnerTrashCostReductionQuote;
  } catch {
    return fail(action);
  }
  if (
    !q ||
    q.schemaVersion !== 1 ||
    action.side !== "runner" ||
    action.type !== "install_card" ||
    action.timingPoint !== "runner_action.main" ||
    q.actionId !== action.actionId ||
    q.stateVersion !== action.expiresAtStateVersion ||
    !count(q.stateVersion) ||
    q.sourceCardInstanceId !== action.source ||
    !isCardDefinitionId(q.sourceDefinitionId) ||
    q.assumption !== "native_source_install_then_public_installed_targets" ||
    (q.complete !== true &&
      (q.complete !== false || q.reason !== "installation_response_required"))
  )
    return fail(action);
  const binding = {
    schemaVersion: q.schemaVersion,
    actionId: q.actionId,
    stateVersion: q.stateVersion,
    sourceCardInstanceId: q.sourceCardInstanceId,
    sourceDefinitionId: q.sourceDefinitionId,
    assumption: q.assumption,
  };
  if (!q.complete) return { ...binding, complete: false, reason: q.reason };
  if (
    !q.sourceCost ||
    ![
      q.sourceCost.clicks,
      q.sourceCost.credits,
      q.creditsAfterInstall,
      q.clicksAfterInstall,
    ].every(count) ||
    q.sourceCost.clicks !==
      action.costs.reduce((sum, cost) => sum + (cost.clicks ?? 0), 0) ||
    q.sourceCost.credits !==
      action.costs.reduce((sum, cost) => sum + (cost.credits ?? 0), 0) ||
    !Array.isArray(q.receivers) ||
    q.receivers.some(
      (r) =>
        !r ||
        !id(r.cardId) ||
        !isCardDefinitionId(r.definitionId) ||
        !id(r.serverId) ||
        ![r.beforeCredits, r.afterCredits].every(count) ||
        r.beforeCredits <= r.afterCredits,
    ) ||
    new Set(q.receivers.map((r) => r.cardId)).size !== q.receivers.length
  )
    return fail(action);
  return {
    ...binding,
    complete: true,
    sourceCost: { clicks: q.sourceCost.clicks, credits: q.sourceCost.credits },
    creditsAfterInstall: q.creditsAfterInstall,
    clicksAfterInstall: q.clicksAfterInstall,
    receivers: q.receivers.map((r) => ({
      cardId: r.cardId,
      definitionId: r.definitionId,
      serverId: r.serverId,
      beforeCredits: r.beforeCredits,
      afterCredits: r.afterCredits,
    })),
  };
}

export function currentRunnerTrashCostReductionQuote(
  input: AiDecisionInput,
  action: LegalAction,
) {
  if (!actionMatchesCurrentDecision(input, action)) return;
  const source = input.playerView.own.gripOrHq.find(
    (card) => card.instanceId === action.source,
  );
  const q = validateRunnerTrashCostReductionQuote(action);
  if (!hasRunnerTrashCostReduction(source?.definitionId)) {
    if (q) return fail(action);
    return;
  }
  if (!q || !source?.known || source.definitionId !== q.sourceDefinitionId)
    return fail(action);
  if (q.complete)
    for (const receiver of q.receivers) {
      const target = input.playerView.servers
        .find((server) => server.id === receiver.serverId)
        ?.root.find((card) => card.instanceId === receiver.cardId);
      if (
        !target?.known ||
        target.definitionId !== receiver.definitionId ||
        !["asset", "upgrade"].includes(target.type ?? "")
      )
        return fail(action);
    }
  return q;
}
