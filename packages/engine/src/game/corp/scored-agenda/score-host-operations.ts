import { engineCardByDefinitionId } from "@netgrid/cards/engine";
import type {
  CardInstanceId,
  ChoiceOption,
  ChoiceRequest,
  GameState,
  LegalAction,
} from "@netgrid/shared";
import { scoredAgendaOperationHost } from "../../../mechanics/corp-operation-origin";
import { selectedChoiceIds } from "../../choices/choice-validation";
import type { ScoredAgendaFlowHost } from "./scored-agenda-flow-host";

export const SCORED_AGENDA_HOST_OPERATIONS = "scored_agenda.host_operations";
type Receipt = NonNullable<ChoiceRequest["scoredAgendaHostOperations"]>;

function currentCandidates({ state, cards }: ScoredAgendaFlowHost) {
  return (["hq", "archives"] as const).flatMap((zone) =>
    state.corp[zone].flatMap((id, index) => {
      const instance = state.cardInstances[id];
      if (
        !instance ||
        instance.owner !== "corp" ||
        instance.controller !== "corp" ||
        instance.zone.side !== "corp" ||
        instance.zone.zone !== zone
      )
        return [];
      const card = cards.definitionFor(id);
      return card.type === "operation" ? [{ id, index, zone, card }] : [];
    }),
  );
}

function options(host: ScoredAgendaFlowHost): ChoiceOption[] {
  return currentCandidates(host).map(({ id, index, zone, card }) => ({
    id: `host:${id}`,
    value: id,
    label: `${card.title} (${zone === "hq" ? "HQ" : "Archiv"} ${index + 1})`,
    metadata: {
      optionKind: zone,
      amount: index + 1,
      targetDefinitionId: card.id,
      targetCardInstanceId: id,
    },
  }));
}

export function scoredAgendaHostOperationAllowancePayload(
  state: GameState,
  id: CardInstanceId,
  difficulty: number,
) {
  const instance = state.cardInstances[id];
  const rule =
    instance &&
    engineCardByDefinitionId(instance.definitionId)?.engine.scoredAgenda;
  if (
    !instance ||
    rule?.kind !== "score_host_operations_per_excess_advancement"
  )
    return {};
  if (
    !Number.isSafeInteger(rule.perExcessAdvancementCounters) ||
    rule.perExcessAdvancementCounters <= 0 ||
    !Number.isSafeInteger(difficulty) ||
    difficulty < 0 ||
    !Number.isSafeInteger(instance.advancementCounters) ||
    instance.advancementCounters < difficulty
  )
    throw Error("scored_agenda_operation_host_score_cost_unbound");
  return {
    scoreHostedOperationAllowance: Math.floor(
      (instance.advancementCounters - difficulty) /
        rule.perExcessAdvancementCounters,
    ),
  };
}

export function startScoredAgendaHostOperations(
  flow: ScoredAgendaFlowHost,
  agendaId: CardInstanceId,
  difficulty: number,
  advancements: number,
  action: LegalAction,
) {
  const { state } = flow;
  const host = scoredAgendaOperationHost(state, agendaId);
  // The score action is the original, version-bound command even when
  // a Runner reaction commits one state transition before this choice.
  const scoreVersion = action.expiresAtStateVersion + 1;
  const choiceVersion = state.stateVersion + 1;
  if (
    !host ||
    (scoreVersion !== choiceVersion && scoreVersion !== choiceVersion - 1) ||
    host.agenda.scoredAtStateVersion !== scoreVersion ||
    !Number.isSafeInteger(difficulty) ||
    difficulty < 0 ||
    !Number.isSafeInteger(advancements) ||
    advancements < difficulty
  )
    throw Error("scored_agenda_operation_host_score_unbound");
  const maximum = Math.floor(
    (advancements - difficulty) / host.rule.perExcessAdvancementCounters,
  );
  if (!maximum) return;
  if (state.pendingChoice)
    throw Error("scored_agenda_operation_host_choice_collision");
  const choices = options(flow);
  // Keep the offer indistinguishable to Runner even if the private pool is empty.
  const receipt: Receipt = {
    agendaId,
    agendaDefinitionId: host.agenda.definitionId,
    scoreVersion,
    scoreDifficulty: difficulty,
    advancementCounters: advancements,
    maximum,
  };
  state.pendingChoice = {
    choiceId: `${SCORED_AGENDA_HOST_OPERATIONS}:${choiceVersion}`,
    stateVersion: choiceVersion,
    side: "corp",
    source: SCORED_AGENDA_HOST_OPERATIONS,
    sourceCardInstanceId: agendaId,
    sourceCardDefinitionId: host.agenda.definitionId,
    kind: "select_cards",
    presentationKey: "scored_agenda_host_operations",
    prompt: "Operationen aus HQ oder Archiv hosten",
    minSelections: 0,
    maxSelections: Math.min(maximum, choices.length),
    options: choices,
    visibility: "hidden_info_barrier",
    scoredAgendaHostOperations: receipt,
  };
  action.payload = {
    ...action.payload,
    scoredAgendaHostedOperationStage: "offered",
    scoredAgendaHostedOperationHostDefinitionId: host.agenda.definitionId,
    // Printed excess allowance, not the number of hidden eligible cards.
    scoredAgendaHostedOperationMaximum: maximum,
    hiddenZoneBarrier: true,
  };
}

export function resolveScoredAgendaHostOperations(host: ScoredAgendaFlowHost) {
  const { state, legalAction: action, playerAction: player } = host;
  const choice = state.pendingChoice;
  const receipt = choice?.scoredAgendaHostOperations;
  if (
    !choice ||
    !receipt ||
    !action ||
    !player ||
    choice.source !== SCORED_AGENDA_HOST_OPERATIONS ||
    choice.kind !== "select_cards" ||
    choice.visibility !== "hidden_info_barrier" ||
    choice.side !== "corp" ||
    action.side !== "corp" ||
    player.side !== "corp" ||
    action.payload?.choiceId !== choice.choiceId ||
    choice.stateVersion !== state.stateVersion ||
    (receipt.scoreVersion !== choice.stateVersion &&
      receipt.scoreVersion !== choice.stateVersion - 1) ||
    choice.choiceId !==
      `${SCORED_AGENDA_HOST_OPERATIONS}:${choice.stateVersion}` ||
    choice.sourceCardInstanceId !== receipt.agendaId ||
    choice.sourceCardDefinitionId !== receipt.agendaDefinitionId
  )
    throw Error("scored_agenda_operation_host_receipt_unbound");
  const source = scoredAgendaOperationHost(state, receipt.agendaId);
  const currentOptions = options(host);
  if (
    !source ||
    source.agenda.scoredAtStateVersion !== receipt.scoreVersion ||
    source.agenda.definitionId !== receipt.agendaDefinitionId ||
    receipt.maximum !==
      Math.floor(
        (receipt.advancementCounters - receipt.scoreDifficulty) /
          source.rule.perExcessAdvancementCounters,
      ) ||
    choice.minSelections !== 0 ||
    choice.maxSelections !== Math.min(currentOptions.length, receipt.maximum) ||
    JSON.stringify(currentOptions) !== JSON.stringify(choice.options)
  )
    throw Error("scored_agenda_operation_host_terms_changed");
  const selection = selectedChoiceIds(player.selectedChoices);
  if (
    selection.length > choice.maxSelections ||
    new Set(selection).size !== selection.length
  )
    throw Error("scored_agenda_operation_host_selection_unbound");
  const candidates = currentCandidates(host);
  const picked = selection.map((optionId) => {
    const row = candidates.find((row) => `host:${row.id}` === optionId);
    if (!row) throw Error("scored_agenda_operation_host_card_not_available");
    return row;
  });
  for (const { id } of picked)
    host.zones.hostOperationOnScoredAgenda(id, receipt.agendaId);
  delete state.pendingChoice;
  action.payload = {
    ...action.payload,
    scoredAgendaHostedOperationStage: picked.length ? "stored" : "declined",
    scoredAgendaHostedOperationHostDefinitionId: receipt.agendaDefinitionId,
    scoredAgendaHostedOperationCount: picked.length,
    scoredAgendaHostedOperationDefinitionIds: picked
      .map((row) => row.card.id)
      .join(","),
    hiddenZoneBarrier: true,
  };
}
