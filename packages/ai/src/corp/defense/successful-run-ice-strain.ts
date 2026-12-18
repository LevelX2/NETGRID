import { planningCardByDefinitionId } from "@netgrid/cards/planning";
import { isRunId, type AiDecisionInput, type LegalAction } from "@netgrid/shared";
import type { ActionSemanticCandidate } from "../../action-semantic-candidate-types";
import type { CorpGenericDefenseSignal } from "../../plans/corp-defense-contracts";
import type { ResidentPlanPortfolio } from "../../plans/resident-plan-portfolio";
import { exactCurrentChoiceAction, unresolvedChoiceFailure } from "../../runtime/plan-bound-choice-contract";

const choiceSource = "successful_run.corp_ice_strain";

function facts(input: AiDecisionInput) {
  const view = input.playerView;
  const choice = view.pendingChoice;
  if (input.side !== "corp" || choice?.source !== choiceSource) return;
  const action = exactCurrentChoiceAction(input, choice);
  const run = view.run;
  const runId = run?.runId;
  const fort = view.servers.find((s) => s.id === run?.attackedServerId);
  const card = view.servers.flatMap((s) => s.root).find((c) => c.instanceId === choice.sourceCardInstanceId);
  const rule = card?.definitionId !== undefined
    ? planningCardByDefinitionId(card.definitionId)?.engine.successfulRunFollowups?.find(
        (f) => f.kind === "corp_global_strain_ice_then_credit_loss_or_trace",
      )
    : undefined;
  if (!action || !fort || !isRunId(runId) || !card?.known || !card.rezzed ||
      card.definitionId === undefined || card.definitionId !== choice.sourceCardDefinitionId ||
      !rule || choice.kind !== "select_option" || choice.side !== "corp" ||
      choice.minSelections !== 1 || choice.maxSelections !== 1 || choice.stateVersion !== view.stateVersion)
    throw Error("corp_successful_run_ice_strain_offer_invalid");
  const targets = choice.options.flatMap((option) => {
    if (option.selectable === false) throw Error("corp_successful_run_ice_strain_option_disabled");
    if (option.id === "decline" && option.value === "decline") return [];
    const ice = fort.ice.find((c) => c.instanceId === option.value);
    const mode = ice && option.id === `credit:${ice.instanceId}` ? "credit" : ice && option.id === `trace:${ice.instanceId}` ? "trace" : undefined;
    if (!ice?.known || !ice.rezzed || !mode || ice.definitionId === undefined)
      throw Error("corp_successful_run_ice_strain_option_unbound");
    return [{ ice, option, mode }];
  });
  const distinct = new Set(targets.map((target) => target.ice.instanceId));
  if (!distinct.size || targets.length !== distinct.size * 2 || choice.options.length !== targets.length + 1)
    throw Error("corp_successful_run_ice_strain_options_incomplete");
  return { choice, action, runId, fort, card, targets, rule };
}

export function corpSuccessfulRunIceStrainSignal(
  input: AiDecisionInput,
  candidates: readonly ActionSemanticCandidate[],
): CorpGenericDefenseSignal | undefined {
  const f = facts(input);
  if (!f) return;
  if (!candidates.some((candidate) => candidate.actionId === f.action.actionId && candidate.semanticActionType === "choice.resolve"))
    throw Error("corp_successful_run_ice_strain_action_missing");
  const runner = input.playerView.opponent;
  const tags = runner.tags ?? 0;
  // Judge a public option without treating an unplayed Trace as a guaranteed Tag.
  const ranked = f.targets.map(({ ice, option, mode }) => {
    const currentStrength = ice.strength;
    if (typeof currentStrength !== "number" || !Number.isSafeInteger(currentStrength))
      throw Error("corp_successful_run_ice_strain_visible_strength_missing");
    const strengthLoss = Math.min(f.rule.strainCount, currentStrength);
    const strengthFloorLoss = currentStrength - strengthLoss <= 0 ? 9 : 0;
    const preserving = f.fort.ice.length === 1 ? 7 : 0;
    const payoff = mode === "credit"
      ? 15 * Math.min(f.rule.runnerCreditLoss, runner.credits)
      : runner.credits === 0
        ? tags > 0 ? 12 : 26
        : runner.credits < f.rule.traceLimit && tags === 0 ? 18 : 6;
    return { option, value: payoff - strengthLoss * 9 - preserving - strengthFloorLoss };
  }).sort((a, b) => b.value - a.value || String(a.option.id).localeCompare(String(b.option.id)));
  const selectedOptionId = ranked[0] && ranked[0].value > 0 ? String(ranked[0].option.id) : "decline";
  return {
    kind: "generic",
    defenseId: `successful-run-ice-strain:${f.choice.choiceId}`,
    serverId: f.fort.id,
    phase: "resolve_global_ice_strain",
    sourceDefinitionIds: [f.card.definitionId!],
    actionIds: [f.action.actionId],
    urgent: true,
    value: 1000,
    evidenceCode: selectedOptionId === "decline" ? "corp_persists_defense_strength" : "corp_binds_global_successful_run_ice_strain",
    choiceResolution: {
      kind: "global_ice_strain",
      choiceSource,
      choiceId: f.choice.choiceId,
      sourceStateVersion: input.playerView.stateVersion,
      sourceCardId: f.card.instanceId,
      runId: f.runId,
      selectedOptionId,
    },
  };
}

export function selectedCorpSuccessfulRunIceStrain(
  input: AiDecisionInput,
  action: LegalAction,
  portfolio?: ResidentPlanPortfolio,
): string[] {
  const f = facts(input);
  const executor = portfolio?.instances.find((instance) =>
    instance.instanceId === portfolio.executorInstanceId &&
    instance.moduleId === "corp.defend_servers" && instance.executionState === "executor",
  );
  const state = executor?.moduleState as { kind?: string; signals?: CorpGenericDefenseSignal[] } | undefined;
  const signal = state?.signals?.find((current) =>
    current.phase === "resolve_global_ice_strain" && current.actionIds?.length === 1 &&
    current.actionIds[0] === action.actionId,
  );
  const receipt = signal?.choiceResolution;
  if (!f || portfolio?.stateVersion !== input.playerView.stateVersion || state?.kind !== "defense" ||
    signal?.serverId !== f.fort.id || receipt?.kind !== "global_ice_strain" ||
    f.action.actionId !== action.actionId || receipt.choiceSource !== choiceSource ||
    receipt.choiceId !== f.choice.choiceId || receipt.sourceStateVersion !== input.playerView.stateVersion ||
    receipt.sourceCardId !== f.card.instanceId || receipt.runId !== f.runId ||
    !f.choice.options.some((o) => o.id === receipt.selectedOptionId && o.selectable !== false))
    throw unresolvedChoiceFailure(input, action, "Preserve the Defense executor's current bound strain and payoff choice.");
  return [receipt.selectedOptionId];
}
