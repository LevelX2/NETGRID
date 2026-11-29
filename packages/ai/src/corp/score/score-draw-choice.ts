import {
  canonicalCapabilityId,
  planningCardByDefinitionId,
} from "@netgrid/cards/planning";
import type { AiDecisionInput, LegalAction } from "@netgrid/shared";
import type { ResidentPlanPortfolio } from "../../plans/resident-plan-portfolio";
import { residentPlanPortfolioSnapshot } from "../../plans/resident-plan-portfolio-memory";
import {
  exactCurrentChoiceAction,
  unresolvedChoiceFailure,
  type PendingChoice,
  type PendingChoiceOptions,
} from "../../runtime/plan-bound-choice-contract";

export type CorpScoreDrawBinding = Readonly<{
  sourceCapabilityId: number;
  maximum: number;
  selectedAmount: number;
}>;

function profile(definitionId: number | undefined) {
  const card =
    definitionId === undefined
      ? undefined
      : planningCardByDefinitionId(definitionId);
  const scored = card?.engine.scoredAgenda;
  if (
    card?.side !== "corp" ||
    card.cardType !== "agenda" ||
    scored?.kind !== "optional_draw_on_score"
  )
    return undefined;
  if (
    !Number.isSafeInteger(scored.maximum) ||
    scored.maximum < 0 ||
    scored.visibility !== "public"
  )
    throw new Error("CORP_SCORE_DRAW_PROFILE_INVALID");
  return {
    maximum: scored.maximum,
    sourceCapabilityId: canonicalCapabilityId(
      card.cardDefinitionId,
      scored.capabilityKey,
    ),
  };
}

/** The selected score owner binds its own follow-up before scoring. This modest
 * policy refills free HQ capacity and preserves one mandatory R&D draw. Neither
 * condition changes the Engine's legal 0..maximum choices. */
export function corpScoreDrawBinding(
  input: AiDecisionInput,
  definitionId: number | undefined,
): CorpScoreDrawBinding | undefined {
  const scored = profile(definitionId);
  if (!scored) return undefined;
  const rd = input.playerView.own.stackOrRdCount;
  const capacity = input.playerView.own.maxHandSize;
  if (
    !Number.isSafeInteger(rd) ||
    rd < 0 ||
    !Number.isSafeInteger(capacity) ||
    capacity < 0
  )
    throw new Error("CORP_SCORE_DRAW_FACTS_INVALID");
  return {
    ...scored,
    selectedAmount: Math.min(
      scored.maximum,
      Math.max(0, capacity - input.playerView.own.gripOrHq.length),
      Math.max(0, rd - 1),
    ),
  };
}

export function selectedCorpScoreDrawOption(
  input: AiDecisionInput,
  action: LegalAction,
  choice: PendingChoice,
  options: PendingChoiceOptions,
  currentPortfolio?: ResidentPlanPortfolio,
): string[] {
  const match = /^scored_agenda\.score_draw:([^:]+):([0-9]+)$/.exec(
    choice.source,
  );
  const sourceId = match?.[1],
    version = Number(match?.[2]);
  const source = input.playerView.own.scoreArea.find(
    (card) =>
      card.instanceId === sourceId && card.known && card.type === "agenda",
  );
  const expected = profile(source?.definitionId);
  const portfolio = currentPortfolio ?? residentPlanPortfolioSnapshot(input);
  const executor = portfolio?.instances.find(
    (instance) =>
      instance.instanceId === portfolio.executorInstanceId &&
      instance.moduleId === "corp.score_agenda" &&
      instance.executionState === "executor",
  );
  const state = executor?.moduleState as
    | {
        kind?: unknown;
        signal?: { agendaInstanceId?: unknown };
        choiceContinuation?: {
          family?: unknown;
          targetCardId?: unknown;
          selectedActionId?: unknown;
          selectedAtStateVersion?: unknown;
          scoreDrawChoiceBinding?: CorpScoreDrawBinding;
        };
      }
    | undefined;
  const origin = state?.choiceContinuation,
    binding = origin?.scoreDrawChoiceBinding;
  if (
    input.side !== "corp" ||
    !source ||
    !expected ||
    !binding ||
    state?.kind !== "score" ||
    state.signal?.agendaInstanceId !== sourceId ||
    origin?.family !== "corp_scored_agenda_on_score" ||
    origin.targetCardId !== sourceId ||
    typeof origin.selectedActionId !== "string" ||
    origin.selectedActionId.length === 0 ||
    !portfolio ||
    portfolio.side !== "corp" ||
    portfolio.stateVersion !== input.playerView.stateVersion - 1 ||
    origin.selectedAtStateVersion !== portfolio.stateVersion ||
    binding.sourceCapabilityId !== expected.sourceCapabilityId ||
    binding.maximum !== expected.maximum ||
    !Number.isSafeInteger(binding.selectedAmount) ||
    binding.selectedAmount < 0 ||
    binding.selectedAmount > expected.maximum ||
    choice.side !== "corp" ||
    choice.kind !== "select_option" ||
    choice.visibility !== "public" ||
    choice.minSelections !== 1 ||
    choice.maxSelections !== 1 ||
    version !== input.playerView.stateVersion ||
    choice.stateVersion !== version ||
    choice.choiceId !== `score_draw_${sourceId}_${version}` ||
    exactCurrentChoiceAction(input, choice) !== action ||
    options.length !== expected.maximum + 1 ||
    options.some(
      (option, amount) =>
        option.id !== `draw_${amount}` || option.value !== amount,
    )
  )
    throw unresolvedChoiceFailure(
      input,
      action,
      "Bind the on-score draw amount to its exact prior resident score executor, canonical source capability and complete current Engine option set.",
    );
  return [`draw_${binding.selectedAmount}`];
}
