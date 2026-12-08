import {
  canonicalCapabilityId,
  planningCardByDefinitionId,
} from "@netgrid/cards/planning";
import type { AiDecisionInput, LegalAction } from "@netgrid/shared";
import type { ActionSemanticCandidate } from "../../action-semantic-candidate-types";
import type { ResidentPlanPortfolio } from "../../plans/resident-plan-portfolio";
import {
  exactCurrentChoiceAction,
  unresolvedChoiceFailure,
} from "../../runtime/plan-bound-choice-contract";
import type { CorpHandManagementSignal } from "./hand-management-types";
import type { HandState } from "./hand-management-plan-module";
import { corpCandidatePreservesVoluntaryDrawHorizon } from "../../runtime/corp-draw-action-facts";
import { corpDrawCandidatePreservesHandCapacity } from "./hand-overflow";
import { assessCorpUpgradeInstallChoice } from "../defense/upgrade-install-choice-assessment";
import type { CorpScoreProjectSignal } from "../../plans/corp-score-contracts";
import type { CorpCentralDefenseAllocation } from "../defense/corp-central-defense-allocation";
import { PlanResolutionFailure } from "../../plans/plan-resolution-failure";

export const hqUpgradeSource = "corp.install_hq_upgrades_same_fort";

function shape(input: AiDecisionInput) {
  const own = input.playerView.own;
  return {
    agendaCount: own.gripOrHq.filter((c) => c.type === "agenda").length,
    handSize: own.gripOrHq.length,
    maximumHandSize: own.maxHandSize,
  };
}

export function hqUpgradeActivationSignals(
  input: AiDecisionInput,
  candidates: readonly ActionSemanticCandidate[],
): CorpHandManagementSignal[] {
  if (input.side !== "corp" || input.playerView.pendingChoice) return [];
  const byActionId = new Map(
    input.legalActions.map((action) => [action.actionId, action]),
  );
  const bySource = new Map<string, string[]>();
  for (const candidate of candidates) {
    const action = byActionId.get(candidate.actionId);
    if (
      !action ||
      action.type !== "activated_card_ability" ||
      !candidate.sourceDefinitionId ||
      candidate.abilityBindingMethod !== "canonical_capability_id"
    )
      continue;
    const ability = planningCardByDefinitionId(
      candidate.sourceDefinitionId,
    )?.engine.abilities?.find(
      (a) =>
        canonicalCapabilityId(
          candidate.sourceDefinitionId!,
          a.capabilityKey,
        ) === candidate.abilityId,
    );
    const effect = ability?.effects[0];
    if (
      ability?.kind !== "activated" ||
      ability.effects.length !== 1 ||
      effect?.kind !== "install_hq_upgrades_same_fort_then_draw"
    )
      continue;
    // The Engine authorizes at least one affordable installation. This bounded
    // hand-development route claims no protective or economic value for an upgrade.
    if (!candidate.corpDrawHorizonQuote)
      throw new PlanResolutionFailure("engine_quote_contract_failed", {
        side: input.side,
        stateVersion: input.playerView.stateVersion,
        timingPoint: input.playerView.timingPoint,
        legalActionTypes: [action.type],
        unresolvedActionIds: [action.actionId],
        owner: "rules_contract",
        removalCondition:
          "Bind the current compound installation/draw route to its Engine draw-horizon quote.",
      });
    if (
      !corpCandidatePreservesVoluntaryDrawHorizon(input, candidate) ||
      !corpDrawCandidatePreservesHandCapacity(input, candidate)
    )
      continue;
    const existing = bySource.get(action.source);
    if (existing) existing.push(action.actionId);
    else bySource.set(action.source, [action.actionId]);
  }
  const hand = shape(input);
  return [...bySource].map(([source, actionIds]) => ({
    ...hand,
    handPlanId: `hq-upgrades:${source}`,
    phase: "hq_upgrade_activation",
    actionIds,
    routeValues: Object.fromEntries(actionIds.map((id) => [id, 250])),
    exactActionRoute: true,
    routeAllowed: true,
    priorityClass: "P5",
    value: 250,
    evidenceCode: "corp_hq_upgrade_install_and_refill",
    concretePurposeCode:
      "Develop HQ upgrades with the current legal installation bundle, then observe the draw.",
  }));
}

function choiceFacts(input: AiDecisionInput, action: LegalAction) {
  const c = input.playerView.pendingChoice;
  const fail = (): never => {
    throw unresolvedChoiceFailure(
      input,
      action,
      "Bind the exact HQ upgrade installation, private options, fort and current state version.",
    );
  };
  if (
    input.side !== "corp" ||
    !c ||
    c.source !== hqUpgradeSource ||
    c.side !== "corp" ||
    c.kind !== "select_option" ||
    c.stateVersion !== input.playerView.stateVersion ||
    c.visibility !== "hidden_info_barrier" ||
    c.maxSelections !== 1 ||
    (c.minSelections !== 0 && c.minSelections !== 1) ||
    !c.sourceCardInstanceId ||
    c.sourceCardDefinitionId === undefined ||
    exactCurrentChoiceAction(input, c)?.actionId !== action.actionId
  )
    return fail();
  const options = c.options.map((o) => {
    const card = input.playerView.own.gripOrHq.find(
      (card) => card.instanceId === o.value,
    );
    const serverId = o.metadata?.targetServerId,
      cost = o.metadata?.creditCost;
    const replaced = o.metadata?.secondaryAmount;
    if (
      !card?.known ||
      card.type !== "upgrade" ||
      card.definitionId !== o.metadata?.targetDefinitionId ||
      o.metadata?.targetCardInstanceId !== card.instanceId ||
      !serverId ||
      (serverId !== "new_remote" &&
        !input.playerView.servers.some((s) => s.id === serverId)) ||
      !Number.isSafeInteger(cost) ||
      cost! < 0 ||
      cost! > input.playerView.own.credits ||
      !Number.isSafeInteger(replaced) ||
      replaced! < 0
    )
      return fail();
    return { id: o.id, cost: cost!, replaced: replaced!, serverId };
  });
  const fingerprint = JSON.stringify([
    c.options.map((o) => [o.id, o.value, o.metadata]),
    action.corpRootInstallOptionQuotes,
  ]);
  return { c, options, fingerprint };
}

export function hqUpgradeChoiceSignal(
  input: AiDecisionInput,
  candidates: readonly ActionSemanticCandidate[],
  scoreProjects: readonly CorpScoreProjectSignal[] = [],
  allocation?: CorpCentralDefenseAllocation,
): CorpHandManagementSignal | undefined {
  const choice = input.playerView.pendingChoice;
  if (input.side !== "corp" || choice?.source !== hqUpgradeSource) return;
  const action = exactCurrentChoiceAction(input, choice);
  if (!action || !candidates.some((c) => c.actionId === action.actionId))
    throw Error("hq_upgrade_choice_action_missing");
  const f = choiceFacts(input, action);
  // Defense assesses function before Hand breaks equal values by actual price
  // and region replacement. An optional installation needs positive utility.
  const selected = f.options
    .map((o) => ({
      ...o,
      value: assessCorpUpgradeInstallChoice(
        input,
        action,
        o.id,
        candidates.find((c) => c.actionId === action.actionId)!,
        scoreProjects,
        allocation,
      ),
    }))
    .filter((o) => choice.minSelections > 0 || o.value > 0)
    .sort(
      (a, b) =>
        b.value - a.value ||
        a.replaced - b.replaced ||
        a.cost - b.cost ||
        Number(a.serverId === "new_remote") -
          Number(b.serverId === "new_remote") ||
        a.id.localeCompare(b.id),
    )[0];
  if (!selected && choice.minSelections > 0)
    throw Error("hq_upgrade_required_option_missing");
  return {
    ...shape(input),
    handPlanId: `hq-upgrades:${choice.sourceCardInstanceId}`,
    phase: "hq_upgrade_install",
    actionIds: [action.actionId],
    exactActionRoute: true,
    priorityClass: "P3",
    routeAllowed: true,
    value: 1000,
    evidenceCode: selected
      ? "corp_hq_upgrade_bound_install"
      : "corp_hq_upgrade_finish_after_install",
    concretePurposeCode:
      "Complete the paid same-fort upgrade bundle using exact Engine options, then draw.",
    hqUpgradeChoiceBinding: {
      actionId: action.actionId,
      choiceId: choice.choiceId,
      stateVersion: choice.stateVersion,
      sourceId: choice.sourceCardInstanceId!,
      fingerprint: f.fingerprint,
      selectedOptionIds: selected ? [selected.id] : [],
    },
  };
}

export function selectedHqUpgradeChoice(
  input: AiDecisionInput,
  action: LegalAction,
  portfolio?: ResidentPlanPortfolio,
): string[] {
  const f = choiceFacts(input, action);
  const executor = portfolio?.instances.find(
    (i) => i.instanceId === portfolio.executorInstanceId,
  );
  const state = executor?.moduleState as HandState | undefined;
  const binding =
    state?.kind === "hand" && state.signal?.phase === "hq_upgrade_install"
      ? state.signal.hqUpgradeChoiceBinding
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
    binding.selectedOptionIds.length < f.c.minSelections ||
    binding.selectedOptionIds.length > f.c.maxSelections ||
    new Set(binding.selectedOptionIds).size !==
      binding.selectedOptionIds.length ||
    !binding.selectedOptionIds.every((id) => f.options.some((o) => o.id === id))
  )
    throw unresolvedChoiceFailure(
      input,
      action,
      "Complete only the current Hand executor's bound upgrade installation.",
    );
  return binding.selectedOptionIds;
}
