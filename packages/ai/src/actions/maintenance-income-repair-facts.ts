import { actionClickCost, actionCreditCost } from "../runtime/action-cost";
import {
  isCanonicalCapabilityId,
  runnerMaintenancePayment,
  type AiDecisionInput,
  type LegalAction,
  type MaintenanceIncomeRepairQuote,
} from "@netgrid/shared";
import type { ActionSemanticCandidate } from "../action-semantic-candidate-types";
import { currentMaintenanceRepairEffectFacts } from "./maintenance-repair-effect-facts";

const integer = (v: unknown): v is number =>
  Number.isSafeInteger(v) && Number(v) >= 0;
const closed = (v: unknown, keys: string[]): v is Record<string, unknown> =>
  Boolean(v) &&
  typeof v === "object" &&
  !Array.isArray(v) &&
  Object.keys(v!).sort().join() === keys.sort().join();
export function validateIncomeRepairQuote(
  action: LegalAction,
): MaintenanceIncomeRepairQuote | undefined {
  const q = action.maintenanceIncomeRepairQuote;
  if (q === undefined) return;
  const fail = (): never => {
    throw Error("invalid_income_repair_quote");
  };
  if (
    !closed(q, [
      "schemaVersion",
      "side",
      "actionId",
      "stateVersion",
      "sourceCardInstanceId",
      "sourceDefinitionId",
      "targetCardInstanceId",
      "targetDefinitionId",
      "currentCost",
      "creditsBeforeRepair",
      "creditsAfterRepair",
      "actionsAfterRepair",
      "currentIncomePerAction",
      "restoredIncome",
      "futureActivations",
    ]) ||
    q.schemaVersion !== "maintenance-income-repair-v2" ||
    (action.type !== "repair_card" &&
      !(
        action.side === "corp" &&
        action.type === "play_operation" &&
        action.payload?.cardImplementationEffectKind ===
          "repair_maintained_cards"
      )) ||
    q.side !== action.side ||
    q.actionId !== action.actionId ||
    q.stateVersion !== action.expiresAtStateVersion ||
    !integer(q.stateVersion) ||
    q.sourceCardInstanceId !== action.source ||
    action.payload?.cardId !== action.source ||
    !integer(q.sourceDefinitionId) ||
    q.sourceDefinitionId === 0 ||
    !integer(q.targetDefinitionId) ||
    q.targetDefinitionId === 0 ||
    typeof q.targetCardInstanceId !== "string" ||
    q.targetCardInstanceId !==
      (action.type === "repair_card"
        ? action.source
        : action.payload?.targetCardId) ||
    (action.type === "repair_card" &&
      q.targetDefinitionId !== q.sourceDefinitionId) ||
    !closed(q.currentCost, ["clicks", "credits"]) ||
    !integer(q.currentCost.clicks) ||
    !integer(q.currentCost.credits) ||
    action.costs.some((c) =>
      Object.keys(c).some((k) => !["clicks", "credits"].includes(k)),
    ) ||
    q.currentCost.clicks !==
      actionClickCost(action) ||
    q.currentCost.credits !==
      (runnerMaintenancePayment(action)?.poolCredits ??
        actionCreditCost(action)) ||
    [
      q.creditsBeforeRepair,
      q.creditsAfterRepair,
      q.actionsAfterRepair,
      q.currentIncomePerAction,
    ].some((n) => !integer(n)) ||
    q.creditsAfterRepair !== q.creditsBeforeRepair - q.currentCost.credits ||
    !closed(q.restoredIncome, [
      "sourceAbilityId",
      "actionCost",
      "baseCreditGain",
      "creditedGain",
    ]) ||
    !isCanonicalCapabilityId(q.restoredIncome.sourceAbilityId) ||
    q.restoredIncome.actionCost !== 1 ||
    !integer(q.restoredIncome.baseCreditGain) ||
    q.restoredIncome.baseCreditGain <= 0 ||
    !integer(q.restoredIncome.creditedGain) ||
    q.futureActivations !== "require_fresh_engine_offer"
  )
    return fail();
  return structuredClone(q);
}
export function currentIncomeRepairQuote(
  input: AiDecisionInput,
  action: LegalAction,
) {
  const q = validateIncomeRepairQuote(action);
  if (!q) return;
  const installed =
    input.side === "runner"
      ? (input.playerView.own.rig ?? [])
      : input.playerView.servers.flatMap((s) => s.root);
  const source = (
    action.type === "repair_card" ? installed : input.playerView.own.gripOrHq
  ).find((c) => c.instanceId === q.sourceCardInstanceId);
  const target = installed.find((c) => c.instanceId === q.targetCardInstanceId);
  const effect =
    action.type === "play_operation"
      ? currentMaintenanceRepairEffectFacts(input, action)
      : undefined;
  if (
    input.side !== q.side ||
    input.playerView.activeSide !== q.side ||
    input.playerView.run ||
    input.playerView.timingPoint !== `${q.side}_action.main` ||
    input.playerView.stateVersion !== q.stateVersion ||
    input.playerView.own.credits !== q.creditsBeforeRepair ||
    input.playerView.own.clicks - q.currentCost.clicks !==
      q.actionsAfterRepair ||
    !source?.known ||
    source.definitionId !== q.sourceDefinitionId ||
    !target?.known ||
    !target.maintenance ||
    target.rezzed !== true ||
    target.definitionId !== q.targetDefinitionId ||
    (action.type === "play_operation" &&
      (!effect ||
        effect.targets[0]?.card.instanceId !== q.targetCardInstanceId ||
        effect.cost.clicks !== q.currentCost.clicks ||
        effect.cost.credits !== q.currentCost.credits))
  )
    throw Error("income_repair_actor_binding_failed");
  return q;
}
export function applyIncomeRepairFacts(
  candidate: ActionSemanticCandidate,
  action: LegalAction,
): ActionSemanticCandidate {
  const q = validateIncomeRepairQuote(action);
  if (!q) return candidate;
  return {
    ...candidate,
    semanticActionType: "card_state.repair",
    confidence: "high",
    primaryProjectionStatus: "projected",
    projectionIssues: candidate.projectionIssues.filter(
      (issue) =>
        ![
          "ability_unresolved",
          "card_semantics_unavailable",
          "schema_gap",
        ].includes(issue),
    ),
    evidence: [
      ...candidate.evidence,
      "Engine binds current repair cost and restored repeatable income; later activations need fresh offers.",
    ],
  };
}

export function currentRunnerIncomeRepairQuote(
  input: AiDecisionInput,
  action: LegalAction,
) {
  return input.side === "runner"
    ? currentIncomeRepairQuote(input, action)
    : undefined;
}
