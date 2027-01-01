import { runnerDrawTaxCreditsRequired, visibleRunnerDrawTaxSourceCosts } from "@netgrid/engine";
import { planningCardByDefinitionId } from "@netgrid/cards/planning";
import type { AiDecisionInput, LegalAction } from "@netgrid/shared";
import type { ActionSemanticCandidate } from "../../action-semantic-candidate-types";
import type { ResidentPlanPortfolio } from "../../plans/resident-plan-portfolio";
import { exactCurrentChoiceAction, unresolvedChoiceFailure } from "../../runtime/plan-bound-choice-contract";
import type { DevelopmentState, RunnerDevelopmentSignal } from "./development-types";

const SOURCE = "runner.on_play_hardware_reveal";
function facts(input: AiDecisionInput) {
  const view = input.playerView;
  const choice = view.pendingChoice;
  if (input.side !== "runner" || choice?.source !== SOURCE) return;
  const action = exactCurrentChoiceAction(input, choice);
  const card = view.own.heapOrArchives.find((candidate) => candidate.instanceId === choice.sourceCardInstanceId);
  const effect = card?.definitionId === undefined ? undefined
    : planningCardByDefinitionId(card.definitionId)?.engine.abilities?.flatMap((ability) =>
        ability.kind === "on_play" ? ability.effects.slice(-1) : [],
      ).find((entry) => entry.kind === "optional_reveal_grip_hardware_for_reward");
  const decline = choice.options.find((option) => option.id === "decline");
  const targets = choice.options.filter((option) => option.id !== "decline");
  if (!action || !card?.known || !effect || card.definitionId !== choice.sourceCardDefinitionId ||
      choice.kind !== "select_cards" || choice.visibility !== "hidden_info_barrier" ||
      choice.minSelections !== 1 || choice.maxSelections !== 1 ||
      decline?.value !== "decline" || decline.selectable === false || !targets.length ||
      targets.some((option) =>
        option.selectable === false || option.value !== option.id ||
        !option.card?.known || option.card.instanceId !== option.id ||
        option.card.type !== "hardware" || !option.runnerDrawProjection ||
        option.metadata?.amount !== effect.drawCount || option.metadata?.creditAmount !== effect.credits ||
        !view.own.gripOrHq.some((held) => held.instanceId === option.id && held.type === "hardware")))
    throw Error("runner_hardware_reveal_engine_binding_invalid");
  return { choice, action, card, effect, targets };
}

export function hardwareRevealDevelopments(
  input: AiDecisionInput,
  candidates: readonly ActionSemanticCandidate[],
): RunnerDevelopmentSignal[] {
  const f = facts(input);
  if (!f) return [];
  if (!candidates.some((candidate) => candidate.actionId === f.action.actionId && candidate.semanticActionType === "choice.resolve"))
    throw Error("runner_hardware_reveal_semantics_missing");
  // Prefer disclosing a cheap tool already represented in our rig. The
  // optional draw only counts after its current known tax can be paid.
  const rank = (option: (typeof f.targets)[number]) =>
    (option.card?.installCost ?? 0) - (input.playerView.own.rig?.some(
      (installed) => installed.definitionId === option.card?.definitionId,
    ) ? 100 : 0);
  const chosen = [...f.targets].filter((option) => {
    const quote = option.runnerDrawProjection!;
    const tax = runnerDrawTaxCreditsRequired(quote.projectedGrossDrawCount, visibleRunnerDrawTaxSourceCosts(input.playerView.servers));
    return tax <= input.playerView.own.credits + f.effect.credits &&
      (quote.projectedNetHandDelta > 0 || f.effect.credits > tax);
  }).sort((a, b) => rank(a) - rank(b) || a.id.localeCompare(b.id))[0];
  return [{
    developmentId: `hardware-reveal:${f.choice.choiceId}`,
    targetKind: "capability", definitionId: f.card.definitionId!, phase: "execute",
    purposeCode: "resolve_current_optional_hardware_reveal", assignedDomainPlanIds: [],
    duplicateAlreadyInstalled: false, affordableOrSupportable: true,
    semanticActionTypes: ["choice.resolve"], actionIds: [f.action.actionId],
    priorityClass: "P3", value: 1000,
    evidenceCode: chosen ? "hardware_reveal_funded_after_visible_tax" : "hardware_reveal_no_funded_payoff",
    hardwareRevealChoice: {
      choiceId: f.choice.choiceId, actionId: f.action.actionId,
      stateVersion: input.playerView.stateVersion, sourceCardId: f.card.instanceId,
      selectedOptionId: chosen?.id ?? "decline",
    },
  }];
}

export function selectedHardwareReveal(
  input: AiDecisionInput,
  action: LegalAction,
  portfolio?: ResidentPlanPortfolio,
): string[] {
  const f = facts(input);
  const executor = portfolio?.instances.find((instance) =>
    instance.instanceId === portfolio.executorInstanceId &&
    instance.moduleId === "runner.develop_board_and_hand" && instance.executionState === "executor",
  );
  const current = executor?.moduleState as DevelopmentState | undefined;
  const binding = current?.signal?.hardwareRevealChoice;
  if (!f || current?.kind !== "development" ||
      portfolio?.stateVersion !== input.playerView.stateVersion ||
      binding?.stateVersion !== input.playerView.stateVersion ||
      binding.actionId !== action.actionId || action.actionId !== f.action.actionId ||
      binding.choiceId !== f.choice.choiceId || binding.sourceCardId !== f.card.instanceId ||
      !f.choice.options.some((option) => option.id === binding.selectedOptionId && option.selectable !== false))
    throw unresolvedChoiceFailure(input, action,
      "Bind the current hardware reveal and its exact hand card or decline to the selected Development plan.");
  return [binding.selectedOptionId];
}
