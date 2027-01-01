import { actionClickCost, actionCreditCost } from "../../mechanics/action-cost";
import type { CardInstanceId, GameState, LegalAction } from "@netgrid/shared";
import type { ActivatedCardAbilityImplementation } from "../../ability-engine/definition-types";
import type { CardImplementationRuntimeDependencies } from "../../ability-engine/card-implementation-runtime-dependency-types";
import {
  activatedAbilityLegalActionCosts,
  payActivatedCardImplementationCosts,
} from "../../ability-engine/card-implementation-runtime-activated-costs";
import { prepaidRunEffect } from "../../ability-engine/prepaid-run-profile";
import { bindPrepaidRunQuote } from "../../ability-engine/prepaid-run-profile";
import {
  activatedAbilityBindingForPersistedIdentity,
  abilityRefForActivatedBinding,
} from "../../ability-engine/card-capability-binding";
import { activatedAbilityPayload } from "../../ability-engine/card-implementation-runtime-activated-targets";
import { CARD_DEFINITIONS_BY_ID } from "../../card-definitions";
import { isInstalledRunnerCard } from "../../mechanics/maintenance-state";
import { buildLegalAction } from "../turn/action-builders";
import { startRunForCardImplementation } from "./card-implementation-run-deps";
import type { GameCardImplementationRuntimeDepsHost } from "./card-implementation-runtime-deps-types";
import { cloneGameStateForAction } from "../apply-action-state";
import { evaluateRunStartEligibility } from "../run/run-start-eligibility";
import {
  runStartCreditLossForServer,
  runStartTaxForCorpRootAssets,
} from "../run/run-start-cost-facts";
import {
  availableRunnerRunStartCredits,
  runnerRunRecurringCredits,
  runDurationPaymentHost,
} from "../run/run-duration-payment";

export function prepaidRunRoutes(
  deps: CardImplementationRuntimeDependencies,
  state: GameState,
  sourceId: CardInstanceId,
  ability: ActivatedCardAbilityImplementation,
) {
  const run = prepaidRunEffect(ability);
  if (!run) return;
  if (
    state.run ||
    state.pendingChoice ||
    state.activeSide !== "runner" ||
    state.timingPoint !== "runner_action.main"
  )
    return [];
  const prepared = cloneGameStateForAction(state);
  const source = prepared.cardInstances[sourceId]!;
  const costs = activatedAbilityLegalActionCosts(ability, sourceId);
  const clicks = actionClickCost({ costs });
  const credits = actionCreditCost({ costs });
  const costContext = buildLegalAction(
    prepared,
    "runner",
    "activated_card_ability",
    "Aktivierungspreis prüfen",
    sourceId,
    costs,
  );
  payActivatedCardImplementationCosts(
    deps,
    prepared,
    costContext,
    "runner",
    sourceId,
    ability,
  );
  let baseCreditGain = 0,
    creditedGain = 0,
    ordinal = 0;
  for (const effect of ability.effects.slice(0, -1)) {
    if (effect.kind !== "gain_credits")
      throw Error("unsupported_prepaid_run_prefix");
    baseCreditGain += effect.amount;
    creditedGain += deps.gainCredits(prepared, {
      side: "runner",
      amount: effect.amount,
      sourceCardId: sourceId,
      sourceDefinitionId: source.definitionId,
      gainOrdinal: ++ordinal,
      kind: "standard",
      reason: "card_resolver",
    }).creditedAmount;
  }
  const tax = runStartTaxForCorpRootAssets(prepared);
  if (
    availableRunnerRunStartCredits(runDurationPaymentHost(prepared)) <
    tax.amount
  )
    return [];
  return state.corp.servers
    .filter(
      (server) =>
        !(
          run.target.kind === "chosen_server" &&
          run.target.remoteOnly &&
          server.kind !== "remote"
        ) &&
        (run.target.kind === "central_server"
          ? run.target.server === server.id
          : !run.target.allowedServers ||
            run.target.allowedServers.some((id) => id === server.id)) &&
        evaluateRunStartEligibility(state, server.id).allowed &&
        evaluateRunStartEligibility(prepared, server.id).allowed,
    )
    .map((server) => {
      const loss = runStartCreditLossForServer(prepared, server.id);
      return {
        schemaVersion: "runner-prepaid-run-quote-v1" as const,
        stage: "activation" as const,
        stateVersion: state.stateVersion,
        sourceCardInstanceId: sourceId,
        sourceDefinitionId: source.definitionId,
        targetServerId: server.id,
        activationCost: { clicks, credits },
        maintenanceSourceCardId: sourceId,
        creditsBeforeActivation: state.runner.credits,
        baseCreditGain,
        creditedGain,
        creditsAfterGain: prepared.runner.credits,
        runStartCreditCost: tax.amount,
        runStartAvailableWithoutSupport:
          prepared.runner.credits +
          runnerRunRecurringCredits(runDurationPaymentHost(prepared)),
        runStartTaxSourceDefinitionIds: tax.sourceDefinitionIds,
        runStartCreditLoss: loss.amount,
        runStartLossSourceDefinitionIds: loss.sourceDefinitionIds,
        guaranteedNormalCreditsAfterStart: Math.max(
          0,
          prepared.runner.credits - tax.amount - loss.amount,
        ),
      };
    });
}

/** A paid ability's mandatory run-payment tail, not another activation of the
 * now inactive source. The ordinary support window admits no unrelated action. */
export function prepaidRunPaymentContinuationAction(
  state: GameState,
): LegalAction | undefined {
  const window = state.runnerCostPenaltySupportWindow,
    c = window?.prepaidRunContinuation;
  if (!c) return;
  const source = state.cardInstances[c.sourceCardInstanceId];
  if (
    !source ||
    source.definitionId !== c.sourceDefinitionId ||
    source.controller !== "runner" ||
    !source.maintenance ||
    !isInstalledRunnerCard(state, source.instanceId) ||
    state.activeSide !== "runner" ||
    state.run ||
    state.pendingChoice ||
    state.timingPoint !== "runner_action.main" ||
    c.paidActivationStateVersion > state.stateVersion ||
    !evaluateRunStartEligibility(state, c.targetServerId).allowed
  )
    throw Error("prepaid_run_continuation_state_invalid");
  const binding = activatedAbilityBindingForPersistedIdentity(
    CARD_DEFINITIONS_BY_ID[c.sourceDefinitionId]!,
    c,
  );
  const run = prepaidRunEffect(binding.ability);
  if (
    !run ||
    (run.target.kind === "chosen_server" &&
      run.target.remoteOnly &&
      !state.corp.servers.some(
        (s) => s.id === c.targetServerId && s.kind === "remote",
      )) ||
    (run.target.kind === "central_server"
      ? run.target.server !== c.targetServerId
      : run.target.allowedServers &&
        !run.target.allowedServers.some((id) => id === c.targetServerId))
  )
    throw Error("prepaid_run_continuation_capability_invalid");
  const tax = runStartTaxForCorpRootAssets(state),
    loss = runStartCreditLossForServer(state, c.targetServerId);
  if (tax.amount !== window.amountDue)
    throw Error("prepaid_run_continuation_fee_drift");
  const action = buildLegalAction(
    state,
    "runner",
    "activated_card_ability",
    "Runstart nach Bank-Support fortsetzen",
    source.instanceId,
    [],
    {
      ...activatedAbilityPayload(
        source.instanceId,
        binding.ability,
        binding,
        state,
      ),
      serverId: c.targetServerId,
      gainCreditsAmount: 0,
      runStartTaxCredits: tax.amount,
      runStartLossCredits: loss.amount,
      runnerCostPenaltySupportContinuation: true,
      runnerCostPenaltySupportWindowId: window.windowId,
    },
    { abilityRef: abilityRefForActivatedBinding(source.instanceId, binding) },
  );
  if (action.actionId !== window.originalActionId)
    throw Error("prepaid_run_continuation_action_identity_drift");
  action.runnerPrepaidRunQuote = bindPrepaidRunQuote(action, {
    schemaVersion: "runner-prepaid-run-quote-v1",
    stage: "run_payment_continuation",
    stateVersion: state.stateVersion,
    sourceCardInstanceId: source.instanceId,
    sourceDefinitionId: source.definitionId,
    maintenanceSourceCardId: source.instanceId,
    targetServerId: c.targetServerId,
    activationCost: { clicks: 0, credits: 0 },
    creditsBeforeActivation: state.runner.credits,
    baseCreditGain: 0,
    creditedGain: 0,
    creditsAfterGain: state.runner.credits,
    runStartCreditCost: tax.amount,
    runStartAvailableWithoutSupport:
      state.runner.credits +
      runnerRunRecurringCredits(runDurationPaymentHost(state)),
    runStartTaxSourceDefinitionIds: tax.sourceDefinitionIds,
    runStartCreditLoss: loss.amount,
    runStartLossSourceDefinitionIds: loss.sourceDefinitionIds,
    guaranteedNormalCreditsAfterStart: Math.max(
      0,
      state.runner.credits - tax.amount - loss.amount,
    ),
  });
  return action;
}

export function resumePrepaidRunPayment(
  host: GameCardImplementationRuntimeDepsHost,
  state: GameState,
  action: LegalAction,
): boolean {
  const bound = prepaidRunPaymentContinuationAction(state);
  if (
    !bound ||
    action.actionId !== bound.actionId ||
    action.side !== "runner" ||
    action.expiresAtStateVersion !== state.stateVersion ||
    JSON.stringify(action.runnerPrepaidRunQuote) !==
      JSON.stringify(bound.runnerPrepaidRunQuote) ||
    JSON.stringify(action.costs) !== JSON.stringify(bound.costs) ||
    JSON.stringify(action.payload) !== JSON.stringify(bound.payload)
  )
    throw Error("prepaid_run_continuation_binding_invalid");
  const q = bound.runnerPrepaidRunQuote!;
  const binding = activatedAbilityBindingForPersistedIdentity(
    CARD_DEFINITIONS_BY_ID[q.sourceDefinitionId]!,
    { sourceAbilityId: q.sourceAbilityId },
  );
  const run = prepaidRunEffect(binding.ability)!;
  startRunForCardImplementation(host, state, action, q.targetServerId, {
    ...(run.target.kind === "central_server" ||
    run.successfulRunMustMatchChosenTarget
      ? { successfulRunEffectTargetServerId: q.targetServerId }
      : {}),
    ...(run.accessCount !== undefined ? { accessCount: run.accessCount } : {}),
  });
  return true;
}
