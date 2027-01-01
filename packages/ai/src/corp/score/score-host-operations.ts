import { planningCardByDefinitionId } from "@netgrid/cards/planning";
import type { AiDecisionInput, LegalAction, VisibleCard } from "@netgrid/shared";
import { exactCurrentChoiceAction, unresolvedChoiceFailure, type PendingChoice } from "../../runtime/plan-bound-choice-contract";
import type { ResidentPlanPortfolio } from "../../plans/resident-plan-portfolio";

export const SCORED_AGENDA_HOST_OPERATIONS = "scored_agenda.host_operations";
type ChoiceRow = { optionId: string; cardId: string; definitionId: number; zone: "hq" | "archives" };
export type ScoredAgendaOperationHostingBinding = {
  sourceDefinitionId: number;
  allowance: number;
  currentOptions: ChoiceRow[];
  selectedOptionIds: string[];
};

function options(input: AiDecisionInput): ChoiceRow[] {
  return (["hq","archives"] as const).flatMap(zone=>
    (zone==="hq" ? input.playerView.own.gripOrHq : input.playerView.own.heapOrArchives)
      .flatMap(card=>card.known && card.type==="operation" && card.definitionId!==undefined
        ? [{ optionId:`host:${card.instanceId}`, cardId:card.instanceId,
            definitionId:card.definitionId, zone }]
        : []),
  );
}

function valueForOperation(card: VisibleCard, input: AiDecisionInput) {
  if (card.definitionId === undefined || card.playCost?.kind !== "fixed" ||
      card.playCost.credits > input.playerView.own.credits) return 0;
  const engine = planningCardByDefinitionId(card.definitionId)?.engine;
  if (!engine) return 0;
  const play = engine.abilities?.find(a=>a.kind==="on_play");
  if (play?.condition) return 0;
  const gain = (play?.effects ?? []).reduce((value,effect)=>
    value+(effect.kind==="gain_credits" && effect.per === undefined ? effect.amount : 0),0);
  const draws = (play?.effects ?? []).reduce((value,effect)=>
    value+(effect.kind==="draw_cards" ? effect.amount : 0),0);
  // Don't select an apparent economy card whose ordinary draw would lose the game.
  if (draws >= input.playerView.own.stackOrRdCount && draws > 0) return 0;
  const immediate = gain + draws - card.playCost.credits;
  const reactive = engine.runEncounterInterventions?.some(e=>e.kind==="paid_break_prevention_trace");
  if (reactive) return Math.max(immediate,2);
  return Math.max(0,immediate);
}

export function scoreOperationHostingBinding(
  input: AiDecisionInput,
  definitionId: number | undefined,
  action: LegalAction | undefined,
): ScoredAgendaOperationHostingBinding | undefined {
  const limit = action?.payload?.scoreHostedOperationAllowance;
  if (input.side !== "corp" || definitionId === undefined || action?.type !== "score_agenda" ||
      typeof limit !== "number" || !Number.isSafeInteger(limit) || limit<=0 ||
      planningCardByDefinitionId(definitionId)?.engine.scoredAgenda?.kind !== "score_host_operations_per_excess_advancement") return;
  const currentOptions = options(input);
  const cards = new Map([...input.playerView.own.gripOrHq,...input.playerView.own.heapOrArchives]
    .map(c=>[c.instanceId,c]));
  const ranked = currentOptions.map(option=>({
    option, value:valueForOperation(cards.get(option.cardId)!,input),
  })).filter(row=>row.value>0)
    .sort((a,b)=>b.value-a.value || a.option.optionId.localeCompare(b.option.optionId));
  const preferred = ranked.filter(x=>x.option.zone==="archives");
  // HQ hosting only earns its reveal cost when it saves useful cards from discard.
  const excess = Math.max(0,input.playerView.own.gripOrHq.length-input.playerView.own.maxHandSize);
  return {
    sourceDefinitionId:definitionId,
    allowance:limit,
    currentOptions,
    selectedOptionIds:[...preferred,...ranked.filter(x=>x.option.zone==="hq").slice(0,excess)]
      .slice(0,limit).map(x=>x.option.optionId),
  };
}

export function boundScoredAgendaOperationHostingChoices(
  input: AiDecisionInput,
  action: LegalAction,
  choice: PendingChoice,
  portfolio: ResidentPlanPortfolio | undefined,
) {
  const executor = portfolio?.instances.find(i=>i.instanceId===portfolio.executorInstanceId &&
    i.moduleId==="corp.score_agenda" && i.executionState==="executor");
  const owner = executor?.moduleState as { kind?: string; choiceContinuation?: {
    family?: string; selectedAtStateVersion?: number; selectedActionId?: string;
    targetCardId?: string; scoreOperationHostingBinding?: ScoredAgendaOperationHostingBinding;
  }} | undefined;
  const origin = owner?.choiceContinuation;
  const binding = origin?.scoreOperationHostingBinding;
  const source = input.playerView.own.scoreArea.find(c=>c.instanceId===origin?.targetCardId && c.known && c.type==="agenda");
  const current = options(input);
  const version = input.playerView.stateVersion;
  if (!binding || !source || source.definitionId !== binding.sourceDefinitionId ||
      owner?.kind !== "score" || origin?.family !== "corp_scored_agenda_on_score" ||
      !origin.selectedActionId || origin.selectedAtStateVersion !== version-1 ||
      portfolio?.stateVersion !== version-1 || choice.source !== SCORED_AGENDA_HOST_OPERATIONS ||
      choice.kind !== "select_cards" || choice.visibility !== "hidden_info_barrier" ||
      choice.sourceCardInstanceId !== source.instanceId || choice.sourceCardDefinitionId !== source.definitionId ||
      choice.choiceId !== `${SCORED_AGENDA_HOST_OPERATIONS}:${version}` ||
      choice.minSelections !== 0 || choice.maxSelections !== Math.min(current.length,binding.allowance) ||
      JSON.stringify(current) !== JSON.stringify(binding.currentOptions) ||
      choice.options.length !== current.length ||
      current.some(row=>!choice.options.some(o=>o.id===row.optionId && o.value===row.cardId &&
        o.selectable!==false)) || !binding.selectedOptionIds.every(id=>current.some(row=>row.optionId===id)) ||
      exactCurrentChoiceAction(input,choice) !== action)
    throw unresolvedChoiceFailure(input,action,"Bind the Vault search to the prior Score executor and exact still-current HQ/Archives options.");
  return binding.selectedOptionIds;
}
