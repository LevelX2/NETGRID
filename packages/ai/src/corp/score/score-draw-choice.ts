import {
  canonicalCapabilityId,
  planningCardByDefinitionId,
} from "@netgrid/cards/planning";
import {
  readCompleteChoiceBindings,
  type AiDecisionInput,
  type LegalAction,
  type CorpDrawCountFacts,
} from "@netgrid/shared";
import { validateCorpScoreDrawQuote } from "../../actions/corp-score-draw-quote";
import { validateCorpDrawChoiceQuote } from "../../actions/corp-draw-choice-quote";
import { copyCorpDrawCountFacts } from "../../actions/corp-installed-draw-quote";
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
  expectedChoiceStateVersion: number;
  drawFacts: CorpDrawCountFacts;
  handCount: number;
  handLimit: number;
  rdCount: number;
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

/** The selected Score owner binds native post-score capacity and the complete
 * draw horizon before scoring. Zero is the explicit decline, never a safe-draw claim. */
export function corpScoreDrawBinding(
  input: AiDecisionInput,
  definitionId: number | undefined,
  action: LegalAction,
): CorpScoreDrawBinding | undefined {
  const scored = profile(definitionId);
  if (!scored) return undefined;
  const q = validateCorpScoreDrawQuote(action);
  if (
    !q?.complete ||
    input.side !== "corp" ||
    q.sourceDefinitionId !== definitionId ||
    q.stateVersion !== input.playerView.stateVersion ||
    q.rdCount !== input.playerView.own.stackOrRdCount ||
    q.handCount !== input.playerView.own.gripOrHq.length
  )
    throw unresolvedChoiceFailure(
      input,
      action,
      "Bind optional score drawing to its complete current native preparation quote.",
    );
  const eligible = q.options.filter(
    (o) =>
      o.baseDrawCount === 0 ||
      (o.netRdConsumption <= Math.max(0, q.handLimit - q.handCount) &&
        o.requiredRdCount <= q.rdCount),
  );
  const selected = eligible[eligible.length - 1]!;
  return {
    ...scored,
    selectedAmount: selected.baseDrawCount,
    expectedChoiceStateVersion:
      q.stateVersion +
      (q.assumption === "after_runner_score_bonus_pass_before_draw" ? 2 : 1),
    drawFacts: copyCorpDrawCountFacts(selected),
    handCount: q.handCount,
    handLimit: q.handLimit,
    rdCount: q.rdCount,
  };
}

export function selectedCorpScoreDrawOption(
  input: AiDecisionInput,
  action: LegalAction,
  choice: PendingChoice,
  options: PendingChoiceOptions,
  currentPortfolio?: ResidentPlanPortfolio,
): string[] {
  const sourceBinding = readCompleteChoiceBindings(
    choice.source,
    "scored_agenda.score_draw",
  );
  const sourceId = sourceBinding?.sourceCardId,
    version = sourceBinding?.stateVersion;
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
    binding.expectedChoiceStateVersion !== input.playerView.stateVersion ||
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
  const selected = options.find(
    (o) => o.id === `draw_${binding.selectedAmount}`,
  )!;
  const quote = validateCorpDrawChoiceQuote(choice, selected);
  if (
    !quote ||
    !binding.drawFacts ||
    binding.handCount !== input.playerView.own.gripOrHq.length ||
    binding.handLimit !== input.playerView.own.maxHandSize ||
    binding.rdCount !== input.playerView.own.stackOrRdCount ||
    quote.nextMandatoryBaseDrawCount !==
      input.playerView.corpMandatoryBaseDrawQuote?.baseCount ||
    Object.entries(copyCorpDrawCountFacts(quote)).some(
      ([key, value]) =>
        binding.drawFacts[key as keyof CorpDrawCountFacts] !== value,
    )
  )
    throw unresolvedChoiceFailure(
      input,
      action,
      "Require the unchanged native draw amount, post-score hand capacity and complete mandatory horizon bound by the Score executor.",
    );
  return [selected.id];
}
