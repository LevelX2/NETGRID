import {
  isRemoteServerId,
  type AiDecisionInput,
  type LegalAction,
} from "@netgrid/shared";
import { actionMatchesCurrentDecision } from "../../actions/current-legal-action";
import type { ActionSemanticCandidate } from "../../action-semantic-candidate-types";
import { readCorpCounterBankPreparationQuote } from "../../plans/corp-counter-bank-preparation-quote";
import type { CorpScoreProjectSignal } from "../../plans/corp-score-contracts";
import type { CorpAmbushSignal } from "../../plans/corp-tactical-plan-contracts";
import { actionClickCost, actionCreditCost } from "../../runtime/action-cost";
import { withCorpSameTurnScoreDefenseReserve } from "./score-reserve-restoration";

type CounterCashout = CorpScoreProjectSignal & { actionIds: [string] };

/** Keep one project per agenda. Only an admitted cashout displaces the
 * advance. A rejected one must not lend its payout to the direct route. */
export function admitCorpScoreWithCounterCashout(
  input: AiDecisionInput,
  candidates: readonly ActionSemanticCandidate[],
  project: CorpScoreProjectSignal,
  counterBankProjects: readonly CorpScoreProjectSignal[],
  ambushes: readonly CorpAmbushSignal[],
): CorpScoreProjectSignal {
  const proposed = proposeCounterCashout(
    input,
    candidates,
    project,
    counterBankProjects,
    ambushes,
  );
  if (!proposed) return withCorpSameTurnScoreDefenseReserve(input, project);
  const assessed = withCorpSameTurnScoreDefenseReserve(input, proposed);
  if (assessed.feasible) return assessed;

  return {
    ...withCorpSameTurnScoreDefenseReserve(input, project),
    rejectedCounterCashout: {
      stateVersion: input.playerView.stateVersion,
      actionId: proposed.actionIds[0],
      evidenceCode: assessed.evidenceCode,
    },
  };
}

function proposeCounterCashout(
  input: AiDecisionInput,
  candidates: readonly ActionSemanticCandidate[],
  project: CorpScoreProjectSignal,
  counterBankProjects: readonly CorpScoreProjectSignal[],
  ambushes: readonly CorpAmbushSignal[],
): CounterCashout | undefined {
  const view = input.playerView;
  const cost = project.sameTurnConversionResourceCost;
  const agendaId = project.agendaInstanceId;
  if (
    input.side !== "corp" ||
    view.activeSide !== "corp" ||
    view.timingPoint !== "corp_action.main" ||
    view.run ||
    project.phase !== "advance_agenda" ||
    !project.feasible ||
    !project.sameTurnCloseout ||
    project.terminalScore ||
    project.sameTurnConversionProof !== "engine_quoted_path" ||
    (project.fundingMilestone?.remainingGap ?? project.fundingGap ?? 0) > 0 ||
    !agendaId ||
    project.actionIds?.length !== 1 ||
    cost?.stateVersion !== view.stateVersion ||
    cost.clicks !== view.own.clicks ||
    cost.clicks < 1 ||
    (view.own.installRezOnlyCredits ?? 0) > 0 ||
    cost.credits > view.own.credits
  )
    return undefined;

  const advance = currentAction(input, project.actionIds[0]!);
  if (
    advance?.type !== "advance_card" ||
    advance.source !== agendaId ||
    !hasOnlyFixedCosts(advance, 1, 1)
  )
    return undefined;

  // The existing Score bank projects already exclude protected investments,
  // transfers claimed by a current score and unexposed decoys.
  for (const bankProject of counterBankProjects) {
    const bank = bankProject.counterBank;
    if (
      !bankProject.feasible ||
      !bank ||
      bank.advancementCounters !== 1 ||
      bank.quoteStateVersion !== view.stateVersion ||
      bank.serverId === project.serverId ||
      bankProject.actionIds?.length !== 1
    )
      continue;
    const action = currentAction(input, bankProject.actionIds[0]!);
    if (!action || action.source !== bank.sourceCardInstanceId) continue;
    const cash =
      bankProject.phase === "liquidate_counter_bank" &&
      action.type === "activated_card_ability" &&
      action.payload?.cardImplementationAdvancementCounterCost === 1 &&
      action.payload?.gainCreditsAmount === 1;
    const expose =
      bankProject.phase === "rez_counter_bank_for_liquidation" &&
      action.type === "rez_card" &&
      action.payload?.serverId === bank.serverId;
    if ((!cash && !expose) || !hasOnlyFixedCosts(action, 0, 0)) continue;
    return cashPreservingScoreHead(
      project,
      action,
      advance.actionId,
      cash ? "economy.gain_credit" : "corp_window.rez",
      view.own.credits - cost.credits + 1,
      "corp_score_liquidate_counter_before_last_advance",
    );
  }

  // Placing the marker spends one ordinary advance. The extra card must
  // already be in an overfull HQ, and the payout must fit before the last click.
  if (cost.clicks < 2 || view.own.gripOrHq.length <= view.own.maxHandSize)
    return undefined;
  const bankIds = view.servers.flatMap((server) => {
    if (
      !isRemoteServerId(server.id) ||
      server.id === project.serverId ||
      server.ice.length !== 0
    )
      return [];
    return server.root.flatMap((card) => {
      const quote = readCorpCounterBankPreparationQuote(
        input,
        card,
        "installed_root",
        server.id,
      );
      if (
        quote?.advancementCounters !== 0 ||
        ambushes.some(
          (ambush) =>
            ambush.patternKind === "score_decoy" &&
            ambush.sourceInstanceId === card.instanceId &&
            ambush.serverId === server.id,
        )
      )
        return [];
      return card.rezzed ||
        input.legalActions.some(
          (action) =>
            actionMatchesCurrentDecision(input, action) &&
            action.type === "rez_card" &&
            action.source === card.instanceId &&
            action.payload?.serverId === server.id &&
            hasOnlyFixedCosts(action, 0, 0),
        )
        ? [card.instanceId]
        : [];
    });
  });
  if (bankIds.length !== 1) return undefined;

  const operation = candidates.find((candidate) => {
    if (candidate.semanticActionType !== "score_conversion.place_advancement")
      return false;
    const action = currentAction(input, candidate.actionId);
    const payload = action?.payload;
    return (
      action?.type === "play_operation" &&
      payload?.scoreConversionCapability === "place_advancement" &&
      payload.scoreConversionAdvancementMode ===
        "up_to_distinct_targets_one_each" &&
      payload.scoreConversionAdvancementAmount === 2 &&
      payload.scoreConversionTargetMode === "installed_advanceable_cards" &&
      payload.scoreConversionTiming === "immediate" &&
      hasOnlyFixedCosts(action, 1, 1)
    );
  });
  if (!operation) return undefined;
  const action = currentAction(input, operation.actionId)!;
  return {
    ...cashPreservingScoreHead(
      project,
      action,
      advance.actionId,
      operation.semanticActionType,
      view.own.credits - cost.credits + 1,
      "corp_score_distribute_advancement_to_liquid_counter_bank",
    ),
    advancementCounterChoiceBinding: {
      kind: "place_advancement",
      placements: [
        { targetCardId: agendaId, amount: 1 },
        { targetCardId: bankIds[0]!, amount: 1 },
      ],
    },
  };
}

function currentAction(
  input: AiDecisionInput,
  id: string,
): LegalAction | undefined {
  return input.legalActions.find(
    (action) =>
      action.actionId === id && actionMatchesCurrentDecision(input, action),
  );
}

function hasOnlyFixedCosts(
  action: LegalAction,
  clicks: number,
  credits: number,
): boolean {
  return (
    action.targetRequirements.length === 0 &&
    (action.choiceRequirements?.length ?? 0) === 0 &&
    actionClickCost(action) === clicks &&
    actionCreditCost(action) === credits &&
    action.costs.every((cost) =>
      Object.keys(cost).every((key) => key === "clicks" || key === "credits"),
    )
  );
}

function cashPreservingScoreHead(
  project: CorpScoreProjectSignal,
  action: LegalAction,
  advanceActionId: string,
  semanticActionType: ActionSemanticCandidate["semanticActionType"],
  creditsBeforeScorePayout: number,
  evidenceCode: string,
): CounterCashout {
  const { sameTurnConversionResourceCost: _fixedRouteCost, ...score } = project;
  return {
    ...score,
    phase: "convert_agenda",
    actionIds: [action.actionId],
    routeSemanticActionTypes: [semanticActionType],
    sameTurnConversionCreditHorizon: {
      stateVersion: action.expiresAtStateVersion,
      creditsBeforeScorePayout,
    },
    sameTurnCounterCashout: {
      stateVersion: action.expiresAtStateVersion,
      replacedAdvanceActionId: advanceActionId,
    },
    evidenceCode,
  };
}
