import { actionCreditCost } from "../../runtime/action-cost";
import { planningCardByDefinitionId } from "@netgrid/cards/planning";
import type { AiDecisionInput, LegalAction } from "@netgrid/shared";
import type { ActionSemanticCandidate } from "../../action-semantic-candidate-types";
import type { ResidentPlanPortfolio } from "../../plans/resident-plan-portfolio";
import type { CorpHandManagementSignal } from "./hand-management-types";
import type { HandState } from "./hand-management-plan-module";
import type { CorpScoreProjectSignal } from "../../plans/corp-score-contracts";
import type { CorpCentralDefenseAllocation } from "../defense/corp-central-defense-allocation";
import { assessCorpUpgradeInstallChoice } from "../defense/upgrade-install-choice-assessment";
import {
  exactCurrentChoiceAction,
  unresolvedChoiceFailure,
} from "../../runtime/plan-bound-choice-contract";

import {
  currentUpgradeExchangeFacts as facts,
  upgradeExchangeSource,
} from "./upgrade-exchange-facts";
export { upgradeExchangeSource } from "./upgrade-exchange-facts";
const shape = (input: AiDecisionInput) => ({
  agendaCount: input.playerView.own.gripOrHq.filter((c) => c.type === "agenda")
    .length,
  handSize: input.playerView.own.gripOrHq.length,
  maximumHandSize: input.playerView.own.maxHandSize,
});

/** A bounded search to replace an already disabled investment. No R&D identity
 * or guaranteed future installation is assumed before the private observation. */
export function upgradeExchangeSearchSignals(
  input: AiDecisionInput,
  candidates: readonly ActionSemanticCandidate[],
): CorpHandManagementSignal[] {
  if (input.side !== "corp" || input.playerView.pendingChoice) return [];
  return input.legalActions.flatMap((action) => {
    const source = input.playerView.own.gripOrHq.find(
      (c) => c.instanceId === action.source,
    );
    if (
      action.type !== "play_operation" ||
      !source?.definitionId ||
      planningCardByDefinitionId(source.definitionId)?.engine.corpUtility
        ?.kind !== "exchange_rezzed_upgrade_from_rd" ||
      !candidates.some((c) => c.actionId === action.actionId)
    )
      return [];
    const predecessor = input.playerView.servers
      .flatMap((s) => s.root)
      .find((c) => c.instanceId === action.payload?.targetCardId);
    if (!predecessor?.known || !predecessor.maintenance) return [];
    const price = actionCreditCost(action);
    if (input.playerView.own.credits <= price) return [];
    return [
      {
        ...shape(input),
        handPlanId: `upgrade-exchange:${source.instanceId}`,
        phase: "upgrade_exchange_search" as const,
        actionIds: [action.actionId],
        sourceDefinitionIds: [source.definitionId],
        sourceInstanceId: source.instanceId,
        exactActionRoute: true,
        routeAllowed: true,
        priorityClass: "P5" as const,
        value: 250,
        routeValues: { [action.actionId]: 250 },
        evidenceCode: "corp_upgrade_exchange_search_disabled_source",
        concretePurposeCode:
          "Search for a compatible replacement for an inactive upgrade, then reassess the actual private offers.",
      },
    ];
  });
}

export function upgradeExchangeChoiceSignal(
  input: AiDecisionInput,
  candidates: readonly ActionSemanticCandidate[],
  scoreProjects: readonly CorpScoreProjectSignal[],
  allocation?: CorpCentralDefenseAllocation,
): CorpHandManagementSignal | undefined {
  if (
    input.side !== "corp" ||
    input.playerView.pendingChoice?.source !== upgradeExchangeSource
  )
    return;
  const action = exactCurrentChoiceAction(
    input,
    input.playerView.pendingChoice,
  );
  const candidate = candidates.find((c) => c.actionId === action?.actionId);
  if (!action || !candidate)
    throw Error("upgrade_exchange_choice_action_missing");
  const f = facts(input, action);
  // Preserve a working predecessor unless a loss-aware functional comparison
  // is available. The current bounded route replaces disabled sources only.
  // Defense, not this payload resolver, assesses the actual replacement function.
  const selected = f.options
    .map((o) => ({
      ...o,
      value: o.predecessor.maintenance
        ? assessCorpUpgradeInstallChoice(
            input,
            action,
            o.id,
            candidate,
            scoreProjects,
            allocation,
          )
        : 0,
    }))
    .filter((o) => o.value > 0)
    .sort(
      (a, b) =>
        b.value - a.value || a.cost - b.cost || a.id.localeCompare(b.id),
    )[0];
  return {
    ...shape(input),
    handPlanId: `upgrade-exchange:${f.c.sourceCardInstanceId}`,
    phase: "upgrade_exchange_choice",
    actionIds: [action.actionId],
    exactActionRoute: true,
    priorityClass: "P3",
    routeAllowed: true,
    value: 1000,
    evidenceCode: selected
      ? "corp_upgrade_exchange_useful_replacement"
      : "corp_upgrade_exchange_preserve_investment",
    concretePurposeCode: selected
      ? "Replace the disabled predecessor with a currently useful affordable upgrade."
      : "Keep the predecessor: no certified marginal upgrade function justifies its loss and cost.",
    upgradeExchangeChoiceBinding: {
      actionId: action.actionId,
      choiceId: f.c.choiceId,
      stateVersion: f.c.stateVersion,
      sourceId: f.c.sourceCardInstanceId!,
      fingerprint: f.fingerprint,
      selectedOptionIds: selected ? [selected.id] : [],
    },
  };
}

export function selectedUpgradeExchange(
  input: AiDecisionInput,
  action: LegalAction,
  portfolio?: ResidentPlanPortfolio,
): string[] {
  const f = facts(input, action);
  const executor = portfolio?.instances.find(
    (i) => i.instanceId === portfolio.executorInstanceId,
  );
  const state = executor?.moduleState as HandState | undefined;
  const binding =
    state?.kind === "hand" && state.signal.phase === "upgrade_exchange_choice"
      ? state.signal.upgradeExchangeChoiceBinding
      : undefined;
  if (
    executor?.moduleId !== "corp.hand_and_agenda_management" ||
    executor.executionState !== "executor" ||
    portfolio?.stateVersion !== input.playerView.stateVersion ||
    !binding ||
    binding.actionId !== action.actionId ||
    binding.choiceId !== f.c.choiceId ||
    binding.stateVersion !== f.c.stateVersion ||
    binding.sourceId !== f.c.sourceCardInstanceId ||
    binding.fingerprint !== f.fingerprint ||
    binding.selectedOptionIds.length > 1 ||
    !binding.selectedOptionIds.every((id) => f.options.some((o) => o.id === id))
  )
    throw unresolvedChoiceFailure(
      input,
      action,
      "Execute only the current Hand owner's bound upgrade exchange.",
    );
  return binding.selectedOptionIds;
}
