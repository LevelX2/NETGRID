import type { AiDecisionInput, LegalAction } from "@netgrid/shared";
import {
  planningCardByDefinitionId,
  planningCardFactsByDefinitionId,
} from "@netgrid/cards/planning";
import { corpActionZoneTransitionProjectionStatus } from "../../actions/action-economy-projection";
import { knownCorpRdDefinitionCounts } from "../defense/corp-central-defense-facts-adapter";
import { fixedIncomeOpportunity } from "../economy/economy-alternatives";

// Only unconditional, unreplaced draws. Other effects must be priced by
// their owner before these numbers can stand for the whole operation.
export function plainDraw(input: AiDecisionInput, action: LegalAction) {
  const v = input.playerView;
  if (
    action.type === "draw_card" &&
    action.source === "basic_action" &&
    action.costs.length === 1 &&
    action.costs[0]?.clicks === 1 &&
    !action.costs[0].credits &&
    !action.targetRequirements.length &&
    !action.choiceRequirements?.length
  )
    return { count: 1, delta: 1, cost: 0 };
  if (
    action.type !== "play_operation" ||
    action.choiceRequirements?.length ||
    action.targetRequirements.length
  )
    return;
  const review = corpActionZoneTransitionProjectionStatus(action);
  if (review.status !== "guaranteed") return;
  const q = review.projection;
  const source = v.own.gripOrHq.find(
    (c) =>
      c.instanceId === action.source &&
      c.known &&
      c.definitionId === q.sourceDefinitionId,
  );
  const spec =
    source?.definitionId && planningCardByDefinitionId(source.definitionId);
  const abilities = spec ? spec.engine.abilities : undefined;
  const a = abilities?.[0],
    effect = a?.effects?.[0];
  const payment = action.costs[0];
  if (
    !source ||
    q.kind !== "draw_cards" ||
    q.netRdConsumption !== q.grossDrawCount ||
    q.netHqDelta !== q.grossDrawCount - 1 ||
    q.visibleDrawReplacementSourceCount ||
    q.stateVersion !== v.stateVersion ||
    q.sourceCardInstanceId !== source.instanceId ||
    abilities?.length !== 1 ||
    a?.kind !== "on_play" ||
    a.condition ||
    a.effects.length !== 1 ||
    effect?.kind !== "draw_cards" ||
    effect.condition ||
    effect.recipient !== "controller" ||
    effect.amount !== q.grossDrawCount ||
    action.costs.length !== 1 ||
    payment?.clicks !== 1 ||
    Object.keys(payment).some((k) => k !== "credits" && k !== "clicks")
  )
    return;
  return {
    count: q.grossDrawCount,
    delta: q.netHqDelta,
    cost: payment.credits ?? 0,
  };
}

export function drawInventory(input: AiDecisionInput) {
  const inventory = knownCorpRdDefinitionCounts(input);
  if (!inventory) return;
  let agendas = 0,
    points = 0,
    stock = 0,
    ice = 0;
  const incomes: { copies: number; cost: number; net: number }[] = [];
  const agendaValues: number[] = [];
  for (const [id, copies] of inventory) {
    if (!copies) continue;
    const facts = planningCardFactsByDefinitionId(id);
    if (!facts) return;
    stock += copies;
    if (facts.type === "agenda") {
      if (facts.agendaPoints === undefined) return;
      agendas += copies;
      points += copies * facts.agendaPoints;
      for (let n = 0; n < copies; n++) agendaValues.push(facts.agendaPoints);
    }
    if (facts.type === "ice") ice += copies;
    const income = fixedIncomeOpportunity(id);
    if (income) incomes.push({ copies, ...income });
  }
  if (stock !== input.playerView.own.stackOrRdCount || !stock) return;
  return {
    stock,
    ice,
    agendas,
    points,
    agendaValues: agendaValues.sort((a, b) => b - a),
    incomes: incomes.sort((a, b) => b.net - a.net || a.cost - b.cost),
  };
}
export type Inventory = NonNullable<ReturnType<typeof drawInventory>>;

// Probability of at least one hit, without replacement.
export function hitChance(stock: number, hits: number, count: number) {
  let miss = 1;
  for (let i = 0; i < count && miss > 0; i++)
    miss *= (stock - hits - i) / (stock - i);
  return 1 - miss;
}
