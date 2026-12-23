import { isChoiceSourceOf, isBoundChoiceSource } from "@netgrid/shared";
import { planningCardByDefinitionId } from "@netgrid/cards/planning";
import type { AiDecisionInput, LegalAction } from "@netgrid/shared";
import type { ActionSemanticCandidate } from "../../action-semantic-candidate-types";
import type { ResidentPlanPortfolio } from "../../plans/resident-plan-portfolio";
import {
  exactCurrentChoiceAction,
  unresolvedChoiceFailure,
} from "../../runtime/plan-bound-choice-contract";
import {
  selectScoredHqIceInstall,
  type ScoredIceInstallSelection,
} from "../defense/scored-ice-install";
import type { CorpHandManagementSignal } from "./hand-management-types";
import type { HandState } from "./hand-management-plan-module";
import { validateCorpDrawChoiceQuote } from "../../actions/corp-draw-choice-quote";

function facts(input: AiDecisionInput, action: LegalAction) {
  const choice = input.playerView.pendingChoice;
  const source = input.playerView.own.scoreArea.find(
    (c) => c.instanceId === choice?.sourceCardInstanceId,
  );
  const spec =
    source?.definitionId === undefined
      ? undefined
      : planningCardByDefinitionId(source.definitionId)?.engine.scoredAgenda;
  const fail = (): never => {
    throw unresolvedChoiceFailure(
      input,
      action,
      "Bind the score reward to its current own agenda, complete Engine offers, exact action and state version.",
    );
  };
  if (
    input.side !== "corp" ||
    !choice ||
    choice.side !== "corp" ||
    choice.kind !== "select_option" ||
    choice.visibility !== "hidden_info_barrier" ||
    choice.stateVersion !== input.playerView.stateVersion ||
    choice.minSelections !== 1 ||
    choice.maxSelections !== 1 ||
    !source?.known ||
    !source.definitionId ||
    source.definitionId !== choice.sourceCardDefinitionId ||
    !isBoundChoiceSource(choice.source, "scored_agenda.draw_or_install", {
      sourceCardId: source.instanceId,
    }) ||
    spec?.kind !== "score_draw_or_install_hq_non_agenda" ||
    exactCurrentChoiceAction(input, choice)?.actionId !== action.actionId
  )
    return fail();
  const draw = choice.options.find((o) => o.id === "draw");
  if (draw?.value !== "draw" || draw.metadata?.amount !== spec.drawCount)
    return fail();
  const drawQuote = validateCorpDrawChoiceQuote(choice, draw);
  if (
    !drawQuote ||
    drawQuote.nextMandatoryBaseDrawCount !==
      input.playerView.corpMandatoryBaseDrawQuote?.baseCount
  )
    return fail();
  const installs = choice.options
    .filter((o) => o.id !== "draw")
    .map((o) => {
      const card = input.playerView.own.gripOrHq.find(
        (c) => c.instanceId === o.value,
      );
      const serverId = o.metadata?.targetServerId,
        credits = o.metadata?.creditCost;
      if (
        !card?.known ||
        !card.definitionId ||
        !["ice", "asset", "upgrade"].includes(card.type!) ||
        typeof serverId !== "string" ||
        !(
          serverId === "new_remote" ||
          input.playerView.servers.some((s) => s.id === serverId)
        ) ||
        !Number.isSafeInteger(credits) ||
        credits! < 0 ||
        credits! > input.playerView.own.credits
      )
        return fail();
      return {
        kind: "install" as const,
        optionId: o.id,
        cardId: card.instanceId,
        definitionId: card.definitionId,
        serverId,
        credits: credits!,
        type: card.type,
        replaces: o.metadata?.secondaryAmount !== undefined,
      };
    });
  const fingerprint = JSON.stringify(
    choice.options.map((o) => [
      o.id,
      o.value,
      o.metadata?.amount,
      o.metadata?.targetServerId,
      o.metadata?.creditCost,
      o.metadata?.secondaryAmount,
      o.corpDrawChoiceQuote,
    ]),
  );
  return { choice, source, drawQuote, installs, fingerprint };
}

export function corpScoreBuildChoiceSignal(
  input: AiDecisionInput,
  candidates: readonly ActionSemanticCandidate[],
): CorpHandManagementSignal | undefined {
  const choice = input.playerView.pendingChoice;
  if (
    input.side !== "corp" ||
    !isChoiceSourceOf(choice?.source, "scored_agenda.draw_or_install")
  )
    return;
  const action = exactCurrentChoiceAction(input, choice);
  if (!action) throw Error("score_build_current_action_missing");
  const f = facts(input, action);
  if (
    !candidates.some(
      (c) =>
        c.actionId === action.actionId &&
        c.semanticActionType === "choice.resolve",
    )
  )
    throw unresolvedChoiceFailure(
      input,
      action,
      "Materialize the exact Hand score-reward route.",
    );
  const own = input.playerView.own;
  if (
    !Number.isSafeInteger(own.stackOrRdCount) ||
    !Number.isSafeInteger(own.maxHandSize)
  )
    throw Error("score_build_hand_facts_missing");
  const drawFits =
    own.gripOrHq.length + f.drawQuote.netRdConsumption <= own.maxHandSize &&
    own.stackOrRdCount >= f.drawQuote.requiredRdCount;
  const avoidDeckout = own.stackOrRdCount < f.drawQuote.requiredRdCount;
  const ice = drawFits
    ? undefined
    : selectScoredHqIceInstall(
        input,
        f.source.instanceId,
        f.installs.filter((o) => o.type === "ice") as Extract<
          ScoredIceInstallSelection,
          { kind: "install" }
        >[],
        avoidDeckout,
      );
  // A bounded build choice: refill free hand capacity first; otherwise use the
  // Defense allocation or an affordable non-destructive root installation.
  // This claims no future economy payout, protective upgrade value or optimal setup.
  const root = f.installs
    .filter((o) => o.type !== "ice" && (!o.replaces || avoidDeckout))
    .sort(
      (a, b) =>
        Number(a.replaces) - Number(b.replaces) ||
        a.credits - b.credits ||
        a.optionId.localeCompare(b.optionId),
    )[0];
  const selected = drawFits
    ? "draw"
    : (ice?.optionId ?? root?.optionId ?? "draw");
  return {
    handPlanId: `score-build:${choice.choiceId}`,
    phase: "score_build_window",
    actionIds: [action.actionId],
    exactActionRoute: true,
    agendaCount: own.gripOrHq.filter((c) => c.type === "agenda").length,
    handSize: own.gripOrHq.length,
    maximumHandSize: own.maxHandSize,
    concretePurposeCode:
      "Resolve the compulsory score reward with bounded hand capacity, draw horizon and Defense-owned ICE allocation.",
    priorityClass: "P3",
    routeAllowed: true,
    value: 1000,
    evidenceCode:
      selected === "draw"
        ? "corp_score_reward_draw"
        : "corp_score_reward_install",
    scoreBuildChoiceBinding: {
      actionId: action.actionId,
      choiceId: choice.choiceId,
      stateVersion: choice.stateVersion,
      sourceId: f.source.instanceId,
      fingerprint: f.fingerprint,
      selectedOptionId: selected,
    },
  };
}

export function selectedCorpScoreBuildChoice(
  input: AiDecisionInput,
  action: LegalAction,
  portfolio?: ResidentPlanPortfolio,
): string[] {
  const f = facts(input, action);
  const executor = portfolio?.instances.find(
    (i) => i.instanceId === portfolio.executorInstanceId,
  );
  const state = executor?.moduleState as HandState | undefined;
  const binding =
    state?.kind === "hand" && state.signal?.phase === "score_build_window"
      ? state.signal.scoreBuildChoiceBinding
      : undefined;
  if (
    executor?.moduleId !== "corp.hand_and_agenda_management" ||
    executor.executionState !== "executor" ||
    portfolio?.stateVersion !== input.playerView.stateVersion ||
    !binding ||
    binding.actionId !== action.actionId ||
    binding.choiceId !== f.choice.choiceId ||
    binding.stateVersion !== f.choice.stateVersion ||
    binding.sourceId !== f.source.instanceId ||
    binding.fingerprint !== f.fingerprint ||
    !f.choice.options.some(
      (o) => o.id === binding.selectedOptionId && o.selectable !== false,
    )
  )
    throw unresolvedChoiceFailure(
      input,
      action,
      "Complete only the selected Hand executor's exact score-reward binding.",
    );
  return [binding.selectedOptionId];
}
