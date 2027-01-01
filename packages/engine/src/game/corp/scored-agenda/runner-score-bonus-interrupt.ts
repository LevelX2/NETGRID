import { directScoreCreditGain } from "./score-credit-gain";
import { engineCardByDefinitionId } from "@netgrid/cards/engine";
import type { ChoiceRequest } from "@netgrid/shared";
import { overadvanceAgendaPointBonus } from "../../../ability-engine/overadvance-agenda-points";
import { selectedChoiceIds } from "../../choices/choice-validation";
import type { ScoredAgendaFlowHost } from "./scored-agenda-flow-host";

const prefix = "scored_agenda.runner_bonus_response";
const pass = "pass";
type ScoreReceipt = NonNullable<ChoiceRequest["scoredAgendaRunnerResponse"]>;

function legalSources(host: ScoredAgendaFlowHost) {
  const reaction = host.runnerResponse;
  return (reaction?.availableHiddenResources() ?? []).flatMap((cardId) => {
    const definition = host.cards.definitionFor(cardId);
    const rule = engineCardByDefinitionId(definition.id)?.engine
      .runnerScoreBonusInterrupt;
    return rule && reaction && reaction.availableCredits() >= rule.creditCost
      ? [{ cardId, definition, creditCost: rule.creditCost }]
      : [];
  });
}

/** Whether there is a payable interrupt is private. The public trigger uses
 * the credit pool and presence of any concealed resource, even a different
 * one: a pass must not imply that Hollow Victory has been installed. */
export function offerRunnerScoreBonusResponse(
  host: ScoredAgendaFlowHost,
  receipt: ScoreReceipt,
): boolean {
  const reaction = host.runnerResponse;
  if (
    !reaction ||
    reaction.availableCredits() < 6 ||
    !reaction.availableHiddenResources().length
  )
    return false;
  if (host.state.pendingChoice) throw Error("SCORE_BONUS_CHOICE_ALREADY_OPEN");
  const version = host.state.stateVersion + 1;
  const agenda = receipt.agendaBefore.instanceId;
  const definition = host.cards.definitionFor(agenda);
  const bonus = host.cards.scoredAgendaForDefinition(definition);
  const bonusPoints =
    bonus?.kind === "overadvance_bonus_agenda_points"
      ? overadvanceAgendaPointBonus(
          receipt.agendaBefore.advancementCounters,
          receipt.requiredDifficulty,
          bonus.perExcessAdvancementCounters,
        )
      : bonus?.kind === "fixed_bonus_agenda_points_on_score"
        ? bonus.amount
        : 0;
  const immediateCredits = directScoreCreditGain(host.state, agenda, bonus) ?? 0;
  const optionalDraw =
    bonus?.kind === "optional_draw_on_score" ? bonus.maximum : 0;
  host.state.pendingChoice = {
    choiceId: `${prefix}:${version}:${agenda}`,
    source: prefix,
    sourceCardInstanceId: agenda,
    sourceCardDefinitionId: host.cards.definitionFor(agenda).id,
    side: "runner",
    visibility: "private_to_side",
    kind: "select_option",
    presentationKey: "scored_agenda_runner_response",
    prompt: "Auf die gerade gewertete Agenda reagieren?",
    minSelections: 1,
    maxSelections: 1,
    stateVersion: version,
    scoredAgendaRunnerResponse: receipt,
    options: [
      { id: pass, label: "Nicht reagieren" },
      ...legalSources(host).map(({ cardId, definition, creditCost }) => ({
        id: `interrupt:${cardId}`,
        label: definition.title,
        value: cardId,
        metadata: {
          sourceDefinitionId: definition.id,
          amount: creditCost,
          secondaryAmount: bonusPoints,
          creditAmount: immediateCredits,
          scoreBonusOptionalDraw: optionalDraw,
        },
      })),
    ],
  };
  return true;
}

export function resolveRunnerScoreBonusResponse(
  host: ScoredAgendaFlowHost,
): { receipt: ScoreReceipt; prevented: boolean } | undefined {
  const choice = host.state.pendingChoice;
  if (choice?.source !== prefix) return undefined;
  const receipt = choice.scoredAgendaRunnerResponse;
  const action = host.legalAction;
  const selected = selectedChoiceIds(host.playerAction?.selectedChoices);
  if (
    !receipt ||
    !action ||
    !host.runnerResponse ||
    action.side !== "runner" ||
    choice.side !== "runner" ||
    selected.length !== 1 ||
    choice.stateVersion !== host.state.stateVersion
  )
    throw Error("SCORE_BONUS_CHOICE_BINDING_INVALID");
  const agenda = receipt.agendaBefore.instanceId;
  const current = host.cards.mustInstance(agenda);
  if (
    choice.choiceId !== `${prefix}:${choice.stateVersion}:${agenda}` ||
    choice.sourceCardInstanceId !== agenda ||
    choice.sourceCardDefinitionId !== current.definitionId ||
    current.definitionId !== receipt.agendaBefore.definitionId ||
    receipt.scoreAction.expiresAtStateVersion + 1 !== choice.stateVersion ||
    current.scoredAtStateVersion !== choice.stateVersion ||
    current.controller !== "corp" ||
    !host.state.corp.scoreArea.includes(agenda)
  )
    throw Error("SCORE_BONUS_AGENDA_STALE");
  if (selected[0] === pass) {
    delete host.state.pendingChoice;
    return { receipt, prevented: false };
  }
  const offered = choice.options.find(({ id }) => id === selected[0]);
  const source = legalSources(host).find(
    ({ cardId }) => cardId === offered?.value,
  );
  if (!source || offered?.id !== `interrupt:${source.cardId}`)
    throw Error("SCORE_BONUS_SOURCE_STALE");
  delete host.state.pendingChoice;
  host.runnerResponse.spendCredits(source.creditCost);
  if (!host.runnerResponse.trashSource(source.cardId, action))
    throw Error("SCORE_BONUS_COST_NOT_PAID");
  (action.resolvedEffects ??= []).push({
    effectId: `${prefix}:${choice.stateVersion}:${agenda}`,
    kind: "prevent_scored_agenda_bonus",
    visibility: "public",
    side: "runner",
    sourceDefinitionId: source.definition.id,
    sourceTitle: source.definition.title,
    targetCardDefinitionId: current.definitionId,
    targetCardInstanceId: agenda,
    amount: source.creditCost,
  });
  return { receipt, prevented: true };
}
