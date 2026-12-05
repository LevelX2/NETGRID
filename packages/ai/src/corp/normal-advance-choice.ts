import { planningCardByDefinitionId } from "@netgrid/cards/planning";
import type { AiDecisionInput, LegalAction } from "@netgrid/shared";
import type { ActionSemanticCandidate } from "../action-semantic-candidate-types";
import type { CorpScoreProjectSignal } from "../plans/corp-score-contracts";
import type { CorpAmbushSignal } from "../plans/corp-tactical-plan-contracts";
import type { CorpEconomyNormalAdvanceSignal } from "./economy/economy-types";
import type { ResidentPlanPortfolio } from "../plans/resident-plan-portfolio";
import {
  exactCurrentChoiceAction,
  unresolvedChoiceFailure,
} from "../runtime/plan-bound-choice-contract";

export const NORMAL_ADVANCE_CHOICE_SOURCE = "corp.normal_root_advance_reward";
export type NormalAdvanceChoiceBinding = {
  actionId: string;
  choiceId: string;
  stateVersion: number;
  sourceCardId: string;
  targetCardId: string;
  selectedOptionId: "pay" | "decline";
};

function facts(input: AiDecisionInput) {
  const choice = input.playerView.pendingChoice;
  if (input.side !== "corp" || choice?.source !== NORMAL_ADVANCE_CHOICE_SOURCE)
    return;
  const action = exactCurrentChoiceAction(input, choice);
  const pay = choice.options.find((o) => o.id === "pay" && o.value === "pay");
  const decline = choice.options.find(
    (o) => o.id === "decline" && o.value === "decline",
  );
  const m = pay?.metadata;
  const server = input.playerView.servers.find(
    (s) => s.id === m?.targetServerId,
  );
  const target = server?.root.find(
    (c) => c.instanceId === m?.targetCardInstanceId,
  );
  const source = server?.root.find(
    (c) => c.instanceId === choice.sourceCardInstanceId,
  );
  const reward =
    source?.definitionId === undefined
      ? undefined
      : planningCardByDefinitionId(source.definitionId)?.engine
          .normalAdvanceReward;
  if (
    !action ||
    !m ||
    !target?.known ||
    !source?.known ||
    !reward ||
    source.definitionId !== choice.sourceCardDefinitionId ||
    choice.kind !== "select_option" ||
    choice.minSelections !== 1 ||
    choice.maxSelections !== 1 ||
    choice.visibility !== "hidden_info_barrier" ||
    choice.options.length !== 2 ||
    !decline ||
    decline.selectable === false ||
    reward.amount !== m.amount ||
    reward.creditCost !== m.creditCost ||
    server!.root.indexOf(target) + 1 !== m.sourceRootPosition ||
    decline.metadata?.targetCardInstanceId !== target.instanceId
  )
    throw Error("corp_normal_advance_reward_binding_invalid");
  return { choice, action, pay: pay!, target, source, server: server!, reward };
}

/** The destination is already fixed by the paid basic action. These current-window
 * signals belong to the existing Score, Ambush or Economy owner; no new target
 * or future action is selected. An ordinary bonus saves an advancement click.
 * A completed agenda without an overadvancement benefit does not need it. */
export function normalAdvanceChoiceSignals(
  input: AiDecisionInput,
  candidates: readonly ActionSemanticCandidate[],
) {
  const result: {
    score: CorpScoreProjectSignal[];
    ambush: CorpAmbushSignal[];
    economy: CorpEconomyNormalAdvanceSignal[];
  } = { score: [], ambush: [], economy: [] };
  const f = facts(input);
  if (!f) return result;
  if (
    !candidates.some(
      (c) =>
        c.actionId === f.action.actionId &&
        c.semanticActionType === "choice.resolve",
    )
  )
    throw Error("corp_normal_advance_reward_semantics_missing");
  const canonical = planningCardByDefinitionId(f.target.definitionId!);
  if (!canonical) throw Error("corp_normal_advance_target_facts_missing");
  const agenda = f.target.type === "agenda";
  const movesCounters =
    canonical.engine.abilities?.some((a) =>
      a.effects.some((e) => e.kind === "move_advancement_counters"),
    ) === true;
  const accessTarget = (canonical.engine.accessEffects?.length ?? 0) > 0;
  const requirement = f.target.advancementRequirement;
  const counters = f.target.advancementCounters;
  if (
    agenda &&
    (typeof requirement !== "number" || typeof counters !== "number")
  )
    throw Error("corp_normal_advance_agenda_progress_missing");
  const hasOveradvanceBenefit =
    canonical.engine.scoredAgenda !== undefined &&
    [
      "overadvance_bonus_agenda_points",
      "overadvance_start_of_corp_turn_credits",
      "overadvance_start_of_corp_turn_actions",
    ].includes(canonical.engine.scoredAgenda.kind);
  const useful = !agenda || counters! < requirement! || hasOveradvanceBenefit;
  const binding: NormalAdvanceChoiceBinding = {
    actionId: f.action.actionId,
    choiceId: f.choice.choiceId,
    stateVersion: input.playerView.stateVersion,
    sourceCardId: f.source.instanceId,
    targetCardId: f.target.instanceId,
    selectedOptionId: useful && f.pay.selectable !== false ? "pay" : "decline",
  };
  if (agenda || movesCounters) {
    result.score.push({
      projectId: `normal-advance:${f.target.instanceId}`,
      agendaDefinitionId: f.target.definitionId!,
      agendaInstanceId: f.target.instanceId,
      agendaPoints: f.target.agendaPoints ?? 0,
      serverId: f.server.id,
      actionIds: [f.action.actionId],
      routeSemanticActionTypes: ["choice.resolve"],
      phase: "convert_agenda",
      sameTurnCloseout: false,
      deadlinePressure: true,
      terminalScore: false,
      feasible: true,
      evidenceCode: "corp_current_normal_advance_bonus",
      normalAdvanceChoice: binding,
    });
  } else if (accessTarget) {
    result.ambush.push({
      commitmentVersion: "corp_ambush_commitment_v1",
      ambushId: `normal-advance:${f.target.instanceId}`,
      sourceDefinitionId: f.target.definitionId!,
      sourceInstanceId: f.target.instanceId,
      actionIds: [f.action.actionId],
      serverId: f.server.id,
      phase: "trigger",
      purposeCode: "resolve_current_advancement_bonus",
      assignedDomainPlanIds: ["corp.ambush_bluff"],
      duplicateAlreadyInstalled: false,
      affordableOrSupportable: true,
      plannedAtStateVersion: input.playerView.stateVersion,
      plannedAdvancementTarget: (counters ?? 0) + f.reward.amount,
      value: 100,
      evidenceCode: "corp_current_normal_advance_bonus",
      normalAdvanceChoice: binding,
    });
  } else {
    result.economy.push({
      kind: "resolve_normal_advance_reward",
      needId: `normal-advance:${f.target.instanceId}`,
      urgentForScore: false,
      evidenceCode: "corp_current_normal_advance_bonus",
      actionIds: [f.action.actionId],
      normalAdvanceChoice: binding,
    });
  }
  return result;
}

export function selectedNormalAdvanceChoice(
  input: AiDecisionInput,
  action: LegalAction,
  portfolio?: ResidentPlanPortfolio,
): string[] {
  const f = facts(input);
  const executor = portfolio?.instances.find(
    (i) =>
      i.instanceId === portfolio.executorInstanceId &&
      i.executionState === "executor",
  );
  const state = executor?.moduleState as
    | {
        kind?: string;
        signal?: {
          normalAdvanceChoice?: NormalAdvanceChoiceBinding;
          actionIds?: string[];
        };
      }
    | undefined;
  const binding = state?.signal?.normalAdvanceChoice;
  if (
    !f ||
    !binding ||
    !executor ||
    !["corp.score_agenda", "corp.ambush_and_bluff", "corp.economy"].includes(
      executor.moduleId,
    ) ||
    portfolio?.stateVersion !== input.playerView.stateVersion ||
    binding.stateVersion !== input.playerView.stateVersion ||
    binding.actionId !== action.actionId ||
    action.actionId !== f.action.actionId ||
    binding.choiceId !== f.choice.choiceId ||
    binding.sourceCardId !== f.source.instanceId ||
    binding.targetCardId !== f.target.instanceId ||
    !state?.signal?.actionIds?.includes(action.actionId) ||
    !f.choice.options.some(
      (o) => o.id === binding.selectedOptionId && o.selectable !== false,
    )
  )
    throw unresolvedChoiceFailure(
      input,
      action,
      "Bind the paid advancement bonus to its current domain plan, source, fixed target, exact action and options.",
    );
  return [binding.selectedOptionId];
}
