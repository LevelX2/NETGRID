import type {
  AiDecisionInput,
  LegalAction,
  RunnerPrepaidRunQuote,
} from "@netgrid/shared";
import { isCanonicalCapabilityId } from "@netgrid/shared";
import type { ActionSemanticCandidate } from "../action-semantic-candidate-types";

const fields = [
  "schemaVersion",
  "stage",
  "actionId",
  "stateVersion",
  "sourceCardInstanceId",
  "sourceDefinitionId",
  "sourceAbilityId",
  "targetServerId",
  "activationCost",
  "maintenanceSourceCardId",
  "creditsBeforeActivation",
  "baseCreditGain",
  "creditedGain",
  "creditsAfterGain",
  "runStartCreditCost",
  "runStartAvailableWithoutSupport",
  "runStartTaxSourceDefinitionIds",
  "runStartCreditLoss",
  "runStartLossSourceDefinitionIds",
  "guaranteedNormalCreditsAfterStart",
];
const integer = (v: unknown): v is number =>
  Number.isSafeInteger(v) && Number(v) >= 0;
export function validateRunnerPrepaidRunQuote(
  action: LegalAction,
): RunnerPrepaidRunQuote | undefined {
  const q = action.runnerPrepaidRunQuote;
  if (q === undefined) return;
  const fail = (): never => {
    throw Object.assign(new Error("invalid_runner_prepaid_run_quote"), {
      actionId: action.actionId,
      owner: "rules_contract",
    });
  };
  if (
    !q ||
    typeof q !== "object" ||
    Object.keys(q).length !== fields.length ||
    Object.keys(q).some((k) => !fields.includes(k)) ||
    q.schemaVersion !== "runner-prepaid-run-quote-v1" ||
    action.type !== "activated_card_ability" ||
    action.side !== "runner" ||
    !["activation", "run_payment_continuation"].includes(q.stage) ||
    q.actionId !== action.actionId ||
    q.stateVersion !== action.expiresAtStateVersion ||
    !integer(q.stateVersion) ||
    q.sourceCardInstanceId !== action.source ||
    q.maintenanceSourceCardId !== action.source ||
    !integer(q.sourceDefinitionId) ||
    q.sourceDefinitionId === 0 ||
    !isCanonicalCapabilityId(q.sourceAbilityId) ||
    q.sourceAbilityId !== action.abilityRef?.sourceAbilityId ||
    q.sourceCardInstanceId !== action.abilityRef?.sourceCardInstanceId ||
    q.targetServerId !== action.payload?.serverId ||
    !/^(hq|rd|archives|r[1-9][0-9]*)$/.test(q.targetServerId) ||
    !q.activationCost ||
    Object.keys(q.activationCost).sort().join() !== "clicks,credits" ||
    !integer(q.activationCost.clicks) ||
    !integer(q.activationCost.credits) ||
    action.costs.some(
      (c) =>
        Object.keys(c).some(
          (key) =>
            !["clicks", "credits", "maintenanceSourceCardId"].includes(key),
        ) ||
        (c.maintenanceSourceCardId !== undefined &&
          c.maintenanceSourceCardId !== q.sourceCardInstanceId),
    ) ||
    q.activationCost.clicks !==
      action.costs.reduce((n, c) => n + (c.clicks ?? 0), 0) ||
    q.activationCost.credits !==
      action.costs.reduce((n, c) => n + (c.credits ?? 0), 0) ||
    (q.stage === "activation"
      ? action.costs.filter(
          (c) => c.maintenanceSourceCardId === q.sourceCardInstanceId,
        ).length !== 1 || q.baseCreditGain <= 0
      : action.costs.length !== 0 ||
        q.baseCreditGain !== 0 ||
        q.creditedGain !== 0 ||
        action.payload?.runnerCostPenaltySupportContinuation !== true) ||
    [
      q.creditsBeforeActivation,
      q.baseCreditGain,
      q.creditedGain,
      q.creditsAfterGain,
      q.runStartCreditCost,
      q.runStartAvailableWithoutSupport,
      q.runStartCreditLoss,
      q.guaranteedNormalCreditsAfterStart,
    ].some((n) => !integer(n)) ||
    q.creditsAfterGain !==
      q.creditsBeforeActivation - q.activationCost.credits + q.creditedGain ||
    q.runStartAvailableWithoutSupport < q.creditsAfterGain ||
    q.guaranteedNormalCreditsAfterStart !==
      Math.max(
        0,
        q.creditsAfterGain - q.runStartCreditCost - q.runStartCreditLoss,
      ) ||
    q.creditedGain !== action.payload?.gainCreditsAmount ||
    q.runStartCreditCost !== action.payload?.runStartTaxCredits ||
    q.runStartCreditLoss !== action.payload?.runStartLossCredits ||
    [q.runStartTaxSourceDefinitionIds, q.runStartLossSourceDefinitionIds].some(
      (ids) =>
        !Array.isArray(ids) || ids.some((id) => !integer(id) || id === 0),
    )
  )
    return fail();
  return structuredClone(q);
}
export function currentRunnerPrepaidRunQuote(
  input: AiDecisionInput,
  action: LegalAction,
) {
  const q = validateRunnerPrepaidRunQuote(action);
  if (!q) return;
  const source = input.playerView.own.rig?.find(
    (c) => c.instanceId === q.sourceCardInstanceId,
  );
  if (
    input.side !== "runner" ||
    input.playerView.activeSide !== "runner" ||
    input.playerView.timingPoint !== "runner_action.main" ||
    input.playerView.run ||
    input.playerView.pendingChoice ||
    input.playerView.stateVersion !== q.stateVersion ||
    input.playerView.own.credits !== q.creditsBeforeActivation ||
    !source?.known ||
    source.controller !== "runner" ||
    source.definitionId !== q.sourceDefinitionId ||
    (source.maintenance === true) !==
      (q.stage === "run_payment_continuation") ||
    !input.playerView.servers.some((s) => s.id === q.targetServerId)
  )
    throw Error("runner_prepaid_run_actor_binding_failed");
  return q;
}
export function applyRunnerPrepaidRunFacts(
  candidate: ActionSemanticCandidate,
  action: LegalAction,
): ActionSemanticCandidate {
  const q = validateRunnerPrepaidRunQuote(action);
  if (!q) return candidate;
  return {
    ...candidate,
    semanticActionType: "run.make_run",
    primaryProjectionStatus: "projected",
    confidence: "high",
    // The complete action opens a run and may open a normal bank-payment
    // window. Its income prefix is not independently spendable turn liquidity.
    ...(candidate.economyProjection
      ? {
          economyProjection: {
            ...candidate.economyProjection,
            reliability: "conditional" as const,
          },
        }
      : {}),
    projectionIssues: candidate.projectionIssues.filter(
      (issue) =>
        !["ability_unresolved", "card_semantics_unavailable"].includes(issue),
    ),
    evidence: [
      ...candidate.evidence,
      "Engine binds source shutdown, income and one fully payable current run target before activation.",
    ],
  };
}
