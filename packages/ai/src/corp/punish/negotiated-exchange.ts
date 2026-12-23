import {
  isChoiceSourceOf,
  type AiDecisionInput,
  type LegalAction,
} from "@netgrid/shared";
import type { ActionSemanticCandidate } from "../../action-semantic-candidate-types";
import { compactCampaignId } from "../../plans/compact-plan-identity";
import type { ResidentPlanPortfolio } from "../../plans/resident-plan-portfolio";
import {
  bindNegotiatedOption,
  bindNegotiatedOptions,
  negotiatedChoiceFacts,
  negotiatedRule,
  requireBoundNegotiatedSelection,
  visibleNegotiationReplacementCost,
} from "../../actions/negotiated-choice-facts";
import type { CorpPunishCampaignSignal, PunishState } from "./punish-types";

function pressureTargets(input: AiDecisionInput) {
  return (input.playerView.opponent.rig ?? [])
    .filter((c) => c.known && c.type !== "agenda")
    .map((card) => ({
      card,
      value: visibleNegotiationReplacementCost(card),
      amount: Math.max(1, visibleNegotiationReplacementCost(card) + 1),
    }))
    .sort(
      (a, b) =>
        b.value - a.value || a.card.instanceId.localeCompare(b.card.instanceId),
    );
}

function boardExposureTargets(input: AiDecisionInput) {
  return input.playerView.servers.flatMap((server) =>
    [
      ...server.ice,
      ...(server.id === "archives"
        ? (server.archivesInstalledRoot ?? [])
        : server.root),
    ].filter((card) => card.known && !card.rezzed && !card.faceup),
  );
}

function exposureDisclosureCost(
  card: Parameters<typeof visibleNegotiationReplacementCost>[0],
): number {
  return (
    (card.type === "agenda" ? 6 : 1) +
    Math.min(3, card.advancementCounters ?? 0) +
    (card.type === "ice" ? Math.min(2, Math.floor((card.rezCost ?? 0) / 4)) : 0)
  );
}

export function negotiatedPunishPlaySignal(
  input: AiDecisionInput,
  candidate: ActionSemanticCandidate,
  action: LegalAction,
): CorpPunishCampaignSignal | undefined {
  const definitionId = candidate.sourceDefinitionId;
  if (
    input.side !== "corp" ||
    action.type !== "play_operation" ||
    definitionId === undefined ||
    action.expiresAtStateVersion !== input.playerView.stateVersion
  )
    return;
  const rule = negotiatedRule(definitionId);
  if (!rule) return;
  const targets = pressureTargets(input);
  const target = targets[0];
  const usingAgendaPoint =
    rule.transfer === "initiator_agenda_point_to_responder";
  const usingExposure =
    rule.transfer === "bank_credits_per_exposure_to_initiator";
  const exposureCandidates = usingExposure
    ? boardExposureTargets(input).filter(
        (card) => exposureDisclosureCost(card) < rule.creditsPerExposure,
      )
    : [];
  const value = usingExposure
    ? Math.min(rule.maximumTargets, exposureCandidates.length) *
      rule.creditsPerExposure
    : usingAgendaPoint
      ? targets
          .slice(0, rule.maximumTargets)
          .reduce((sum, item) => sum + item.value, 0)
      : (target?.value ?? 0);
  if (
    usingExposure
      ? value === 0
      : !target ||
        (usingAgendaPoint
          ? value < 4 ||
            input.playerView.own.agendaPoints < 1 ||
            (!input.playerView.runnerAgendaWinBlocked &&
              input.playerView.opponent.agendaPoints + 1 >=
                input.playerView.agendaPointsToWin)
          : value === 0 || target.amount > input.playerView.own.credits)
  )
    return;
  const identity = {
    ownerModuleId: "corp.punish_campaign" as const,
    objectiveKey: `negotiate-public-board-removal:${action.source}`,
  };
  return {
    campaignId: compactCampaignId(identity),
    identity,
    phase: "damage",
    sourceDefinitionIds: [definitionId],
    actionIds: [action.actionId],
    initiatingSemanticActionType: candidate.semanticActionType,
    feasible: true,
    guarantee: "speculative",
    visibleTerminalProjection: false,
    priorityClass: "P4",
    value: 100 + value * 35 - (usingAgendaPoint ? 40 : 0),
    evidenceCode: "negotiated_visible_installation_pressure",
  };
}

export function negotiatedPunishChoiceSignals(
  input: AiDecisionInput,
  candidates: readonly ActionSemanticCandidate[],
): CorpPunishCampaignSignal[] {
  if (input.side !== "corp") return [];
  const f = negotiatedChoiceFacts(input);
  if (!f) return [];
  if (
    !candidates.some(
      (c) =>
        c.actionId === f.action.actionId &&
        c.semanticActionType === "choice.resolve",
    )
  )
    throw Error("negotiated_punish_missing_semantic_choice");
  const target = pressureTargets(input)[0];
  const rule = negotiatedRule(f.definitionId)!;
  let multi: string[] | undefined;
  let option: string | undefined;
  if (
    isChoiceSourceOf(f.choice.source, "card_effect.negotiated_exchange.amount")
  ) {
    const amount =
      target && target.amount <= input.playerView.own.credits
        ? target.amount
        : 0;
    option = f.choice.options.find((item) => item.value === amount)?.id;
  } else if (
    isChoiceSourceOf(f.choice.source, "card_effect.negotiated_exchange.targets")
  ) {
    const selected = f.choice.options.find(
      (item) =>
        item.card?.known && item.card.instanceId === target?.card.instanceId,
    );
    // An already played offer can be completed without guessing hidden card text.
    // Prefer a known Runner installation, then own installation of least investment.
    const options = f.choice.options
      .flatMap((item) => {
        const seen = item.card?.known ? item.card : undefined;
        return seen
          ? [
              {
                id: item.id,
                score:
                  (seen.controller === "runner" ? 1 : -1) *
                  visibleNegotiationReplacementCost(seen),
              },
            ]
          : [];
      })
      .sort((a, b) => b.score - a.score || a.id.localeCompare(b.id));
    if (rule.transfer === "initiator_agenda_point_to_responder")
      multi = options
        .filter((item) => item.score > 0)
        .slice(0, f.choice.maxSelections)
        .map((item) => item.id);
    else if (rule.transfer === "bank_credits_per_exposure_to_initiator") {
      multi = f.choice.options
        .flatMap((item) =>
          item.card?.known
            ? [{ id: item.id, cost: exposureDisclosureCost(item.card) }]
            : [],
        )
        .filter((candidate) => candidate.cost < rule.creditsPerExposure)
        .sort((a, b) => a.cost - b.cost || a.id.localeCompare(b.id))
        .slice(0, f.choice.maxSelections)
        .map((candidate) => candidate.id);
    } else option = selected?.id ?? options[0]?.id;
  } else if (rule.transfer === "initiator_scored_points_to_responder") {
    const accept = f.choice.options.find((item) => item.value === "accept");
    const decline = f.choice.options.find((item) => item.value === "decline");
    const amount = accept?.metadata?.amount;
    if (
      !accept ||
      !decline ||
      amount === undefined ||
      !Number.isSafeInteger(amount) ||
      amount < 0 ||
      decline.metadata?.amount !== amount
    )
      throw Error("negotiated_exchange_corp_scored_terms_missing");
    const agendaWin =
      input.playerView.own.agendaPoints + amount >=
      input.playerView.agendaPointsToWin;
    const rdAfter = Math.max(
      0,
      input.playerView.own.stackOrRdCount - rule.maximumTrash,
    );
    option = amount > 0 && (agendaWin || rdAfter >= 3) ? accept.id : decline.id;
  } else if (
    rule.transfer === "counterparty_credits_to_initiator" &&
    rule.consideration === "remove_one_corp_bad_publicity"
  ) {
    const accept = f.choice.options.find((item) => item.value === "accept");
    const decline = f.choice.options.find((item) => item.value === "decline");
    const amount = accept?.metadata?.amount;
    const points =
      input.playerView.own.identity.counterDisplays?.find(
        (counter) => counter.counterType === "bad_publicity",
      )?.amount ?? 0;
    if (
      !accept ||
      !decline ||
      amount === undefined ||
      !Number.isSafeInteger(amount) ||
      amount < 0 ||
      points < 1 ||
      decline.metadata?.amount !== amount
    )
      throw Error("negotiated_exchange_corp_publicity_terms_missing");
    const safetyValue = points >= 5 ? 5 : points >= 3 ? 3 : 1;
    option =
      amount <= safetyValue && amount <= input.playerView.own.credits
        ? accept.id
        : decline.id;
  } else if (rule.transfer === "counterparty_credits_to_initiator") {
    const offer = f.choice.negotiatedVirusOffer;
    const accept = f.choice.options.find((o) => o.value === "accept");
    const decline = f.choice.options.find((o) => o.value === "decline");
    if (
      !offer ||
      !accept ||
      !decline ||
      accept.metadata?.amount !== offer.price
    )
      throw Error("negotiated_exchange_corp_terms_missing");
    const urgency = input.playerView.own.stackOrRdCount <= 2 ? 3 : 1;
    const benefit = offer.counters.reduce(
      (sum, counter) => sum + 1 + counter.mandatoryDrawReduction * urgency,
      0,
    );
    option =
      offer.price <= benefit && offer.price <= input.playerView.own.credits
        ? accept.id
        : decline.id;
  } else throw Error("negotiated_exchange_unowned_corp_response");

  const identity = {
    ownerModuleId: "corp.punish_campaign" as const,
    objectiveKey: `negotiate-public-board-removal:${f.choice.sourceCardInstanceId}`,
  };
  return [
    {
      campaignId: compactCampaignId(identity),
      identity,
      phase: "damage",
      sourceDefinitionIds: [f.definitionId],
      actionIds: [f.action.actionId],
      initiatingSemanticActionType: "choice.resolve",
      feasible: true,
      guarantee: "speculative",
      visibleTerminalProjection: false,
      priorityClass: "P5",
      value: 1000,
      evidenceCode: "negotiated_corp_bound_offer",
      negotiatedChoice: multi
        ? bindNegotiatedOptions(f, multi)
        : bindNegotiatedOption(f, option),
    },
  ];
}

export function selectedCorpNegotiatedChoice(
  input: AiDecisionInput,
  action: LegalAction,
  portfolio?: ResidentPlanPortfolio,
): string[] {
  const executor = portfolio?.instances.find(
    (i) =>
      i.instanceId === portfolio.executorInstanceId &&
      i.moduleId === "corp.punish_campaign" &&
      i.executionState === "executor",
  );
  const current = executor?.moduleState as PunishState | undefined;
  return requireBoundNegotiatedSelection(
    input,
    action,
    portfolio,
    current?.kind === "punish_campaign"
      ? current.signal.negotiatedChoice
      : undefined,
  );
}
