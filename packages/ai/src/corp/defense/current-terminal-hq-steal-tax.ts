import {
  planningCardByDefinitionId,
  planningCardFactsByDefinitionId,
} from "@netgrid/cards/planning";
import { quoteAgendaDefinitionSelfStealCreditCost } from "@netgrid/engine";
import type {
  AiDecisionInput,
  LegalAction,
  VisibleCard,
} from "@netgrid/shared";
import { actionMatchesCurrentDecision } from "../../actions/current-legal-action";
import { currentRunEncounterPath } from "../../run-analysis/current-run-path-context";
import { readExactCurrentInstalledCorpIceRezQuote } from "../../runtime/corp-exact-ice-rez-route";
import {
  assessCorpScoreProtection,
  type CorpScoreProtectionAssessment,
} from "../../runtime/corp-score-protection-assessment";
import { isFiniteNonNegativeInteger } from "../../runtime/exact-action-cost-facts";
import { readCorpCurrentCentralAgendaExposure } from "./corp-central-defense-facts-adapter";

/** The last affordable choice between two competing, fixed rez actions. */
export function certifyCurrentTerminalHqStealTaxRez(
  input: AiDecisionInput,
  action: LegalAction,
  sourceCard: VisibleCard,
): string | undefined {
  const view = input.playerView;
  const { run } = view;
  const hq = view.servers.find((server) => server.id === "hq");
  const pointsToWin = view.agendaPointsToWin - view.opponent.agendaPoints;
  const exposure = readCorpCurrentCentralAgendaExposure(input, "hq");
  if (
    input.side !== "corp" ||
    !hq ||
    view.timingPoint !== "run.approach_ice" ||
    run?.phase !== "approach_ice" ||
    run.attackedServerId !== "hq" ||
    run.position?.kind !== "ice" ||
    run.position.serverId !== "hq" ||
    run.position.iceIndex <= 0 ||
    run.bypassFirstIceRemaining ||
    run.pendingAutoPassIceId ||
    run.nextApproachBypassIceIds?.length ||
    run.prohibitNoisyIcebreakers ||
    run.nextEncounterNoBreakSubroutines ||
    (run.encounterTaxForFutureIce ?? 0) !== 0 ||
    (run.badPublicityCredits ?? 0) !== 0 ||
    (run.runnerRunTemporaryCredits?.remaining ?? 0) !== 0 ||
    (run.runnerCreditGainOnCorpRez ?? 0) !== 0 ||
    !Number.isSafeInteger(pointsToWin) ||
    pointsToWin <= 0 ||
    !exposure ||
    exposure.maximumPoints < pointsToWin ||
    !actionMatchesCurrentDecision(input, action) ||
    action.type !== "rez_card" ||
    action.source !== sourceCard.instanceId ||
    action.payload?.cardId !== sourceCard.instanceId ||
    action.payload?.serverId !== "hq" ||
    action.payload?.rootRez !== true ||
    !sourceCard.known ||
    sourceCard.owner !== "corp" ||
    sourceCard.controller !== "corp" ||
    sourceCard.rezzed !== false ||
    !hq.root.some(
      (card) =>
        card.instanceId === sourceCard.instanceId &&
        card.definitionId === sourceCard.definitionId &&
        card.known &&
        card.owner === "corp" &&
        card.controller === "corp" &&
        card.rezzed === false,
    ) ||
    hq.root.some(
      (card) => card.rezzed && persistentAgendaStealTaxes(card).length,
    )
  ) {
    return undefined;
  }
  const modifiers = persistentAgendaStealTaxes(sourceCard);
  const tax = modifiers.length === 1 ? modifiers[0] : undefined;
  const taxRezCredits = fixedRezCreditCost(action);
  const ice = hq.ice[run.position.iceIndex];
  const iceActions = input.legalActions.filter(
    (candidate) =>
      actionMatchesCurrentDecision(input, candidate) &&
      candidate.type === "rez_ice" &&
      candidate.source === ice?.instanceId,
  );
  const iceAction = iceActions.length === 1 ? iceActions[0] : undefined;
  if (!ice || !iceAction || !isFiniteNonNegativeInteger(tax) || tax === 0) {
    return undefined;
  }
  const iceRezCredits = fixedRezCreditCost(iceAction);
  const cost = readExactCurrentInstalledCorpIceRezQuote({
    input,
    sourceCard: ice,
    targetServerId: "hq",
  })?.quote;
  const postRez = ice.effectivePostRezRunQuote;
  if (
    taxRezCredits === undefined ||
    iceRezCredits === undefined ||
    cost?.costKind !== "fixed" ||
    cost.mandatoryAdditionalCosts.agendaPoints !== 0 ||
    cost.finalCredits !== iceRezCredits ||
    taxRezCredits >= iceRezCredits ||
    iceRezCredits > view.own.credits ||
    taxRezCredits + iceRezCredits <= view.own.credits ||
    postRez?.complete !== true ||
    postRez.context !== "installed_post_rez" ||
    postRez.cardId !== ice.instanceId ||
    postRez.iceDefinitionId !== ice.definitionId ||
    postRez.targetServerId !== "hq" ||
    postRez.projectedServerId !== "hq" ||
    postRez.expiresAtStateVersion !== view.stateVersion ||
    ice.effectivePostRezActionRunQuotes?.length
  ) {
    return undefined;
  }
  // The competing ICE is the only unrezzed layer still ahead. Compare the
  // Engine-quoted fixed encounters and give the Runner their best visible path.
  const remaining = currentRunEncounterPath(input, "hq", hq.ice);
  if (
    remaining.length < 2 ||
    remaining.some(
      (layer) => layer.instanceId !== ice.instanceId && !layer.rezzed,
    ) ||
    !view.opponent.rig
  ) {
    return undefined;
  }
  const inputs = {
    serverRoot: hq.root,
    runnerRig: view.opponent.rig,
    runnerCredits: view.opponent.credits,
    maximumRunnerAccessSuccessProbability: { numerator: 0, denominator: 1 },
  };
  const withoutIce = assessCorpScoreProtection({
    ...inputs,
    serverIce: remaining,
  });
  const creditsWithoutIce = creditsOnGuaranteedAccess(withoutIce);
  if (creditsWithoutIce === undefined || creditsWithoutIce >= tax) {
    return undefined;
  }
  const withIce = assessCorpScoreProtection({
    ...inputs,
    serverIce: remaining.map((layer) =>
      layer.instanceId === ice.instanceId
        ? {
            ...layer,
            rezzed: true,
            effectiveRunQuote: postRez.effectiveRunQuote,
          }
        : layer,
    ),
  });
  const creditsWithIce = creditsOnGuaranteedAccess(withIce);
  if (creditsWithIce === undefined) return undefined;
  const canStealTerminalAgenda = view.own.gripOrHq.some((card) => {
    if (!card.known || card.type !== "agenda" || !card.definitionId)
      return false;
    const facts = planningCardFactsByDefinitionId(card.definitionId);
    const selfCost = quoteAgendaDefinitionSelfStealCreditCost(
      card.definitionId,
      "hq",
    );
    return (
      facts?.agendaPoints !== undefined &&
      facts.agendaPoints >= pointsToWin &&
      selfCost !== undefined &&
      selfCost <= creditsWithIce
    );
  });
  return canStealTerminalAgenda
    ? `corp_rez_agenda_steal_tax_blocks_current_terminal_hq:tax_${tax}:available_${creditsWithoutIce}`
    : undefined;
}

function persistentAgendaStealTaxes(card: VisibleCard) {
  return card.known && card.definitionId !== undefined
    ? (
        planningCardByDefinitionId(card.definitionId)?.engine.modifiers ?? []
      ).flatMap((modifier) =>
        modifier.kind === "steal_cost" &&
        modifier.activeWhile === "rezzed" &&
        modifier.visibility === "public" &&
        modifier.sameServerAsSource &&
        modifier.persistsForCurrentAccessIfSourceTrashed
          ? [modifier.amount]
          : [],
      )
    : [];
}

function fixedRezCreditCost(action: LegalAction): number | undefined {
  const cost = action.costs.length === 1 ? action.costs[0] : undefined;
  return cost &&
    Object.keys(cost).every((key) => key === "credits") &&
    isFiniteNonNegativeInteger(cost.credits) &&
    (action.choiceRequirements?.length ?? 0) === 0 &&
    action.targetRequirements.length === 0
    ? cost.credits
    : undefined;
}

function creditsOnGuaranteedAccess(assessment: CorpScoreProtectionAssessment) {
  return assessment.knowledge === "known" &&
    assessment.runnerAccessSuccessProbability.numerator ===
      assessment.runnerAccessSuccessProbability.denominator
    ? assessment.runnerCreditsRemainingOnBestAccessPath
    : undefined;
}
