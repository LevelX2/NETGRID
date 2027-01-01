import { actionClickCost, actionCreditCost } from "../../runtime/action-cost";
import { planningCardByDefinitionId } from "@netgrid/cards/planning";
import type {
  AiDecisionInput,
  CorpArchivesRootInstallQuote,
  VisibleCard,
} from "@netgrid/shared";
import type { ActionSemanticCandidate } from "../../action-semantic-candidate-types";
import type { CorpGenericDefenseSignal } from "../../plans/corp-defense-contracts";
import type { CorpCentralDefenseAllocation } from "./corp-central-defense-allocation";
import { corpSpendConsumesKnownCentralRezReserve } from "./corp-defense-domain-signals";
import {
  exactCurrentChoiceAction,
  unresolvedChoiceFailure,
} from "../../runtime/plan-bound-choice-contract";
import { PlanResolutionFailure } from "../../plans/plan-resolution-failure";
import { corpHandArchivePreparationValue } from "../hand-management/hand-archive-preparation-value";

/** A staged consumable strength burst is useful only with a real funded ICE target.
 * This is preparation, never a certificate that the future run will be denied. */
function fundedStrengthSupport(
  input: AiDecisionInput,
  card: VisibleCard,
  serverId: string,
  deploymentCredits: number,
  allocation?: CorpCentralDefenseAllocation,
): number | undefined {
  if (
    !card.known ||
    card.type !== "upgrade" ||
    card.owner !== "corp" ||
    card.controller !== "corp" ||
    card.definitionId === undefined
  )
    return undefined;
  const canonical = planningCardByDefinitionId(card.definitionId);
  const profiles =
    canonical?.engine.abilities?.flatMap((ability) => {
      if (
        ability.kind !== "activated" ||
        ability.timing !== "corp_during_run" ||
        ability.effects.length !== 1 ||
        ability.condition ||
        ability.limit ||
        ability.costs.some(
          (cost) => cost.kind !== "credit" && cost.kind !== "trash_source",
        )
      )
        return [];
      const effect = ability.effects[0];
      if (
        effect?.kind !== "double_chosen_ice_strength_until_end_of_turn" ||
        effect.target !== "chosen_installed_ice" ||
        !Number.isSafeInteger(effect.maxStrength) ||
        effect.maxStrength <= 0
      )
        return [];
      const credits = ability.costs.reduce(
        (sum, cost) => sum + (cost.kind === "credit" ? cost.amount : 0),
        0,
      );
      return [{ cap: effect.maxStrength, credits }];
    }) ?? [];
  if (profiles.length !== 1) return undefined;
  const profile = profiles[0]!;
  const server = input.playerView.servers.find(
    (entry) => entry.id === serverId,
  );
  if (!server) return undefined;
  const deltas = server.ice.flatMap((ice) =>
    ice.known &&
    ice.rezzed &&
    typeof ice.strength === "number" &&
    Number.isSafeInteger(ice.strength) &&
    ice.strength > 0 &&
    ice.strength < profile.cap
      ? [Math.min(profile.cap, ice.strength * 2) - ice.strength]
      : [],
  );
  const restricted = input.playerView.own.installRezOnlyCredits ?? 0;
  const obligation = input.playerView.own.corpEndTurnCreditObligation;
  if (
    obligation &&
    (obligation.expiresAtStateVersion !== input.playerView.stateVersion ||
      !Number.isSafeInteger(obligation.creditsDue) ||
      obligation.creditsDue < 0)
  )
    return undefined;
  const durableAfterDeployment =
    input.playerView.own.credits -
    Math.max(restricted, deploymentCredits) -
    (obligation?.creditsDue ?? 0);
  if (
    !deltas.length ||
    !Number.isSafeInteger(restricted) ||
    restricted < 0 ||
    restricted > input.playerView.own.credits ||
    durableAfterDeployment < profile.credits ||
    corpSpendConsumesKnownCentralRezReserve(
      input,
      allocation,
      durableAfterDeployment - profile.credits,
      Math.max(0, input.playerView.own.clicks - 1),
    )
  )
    return undefined;
  return Math.max(...deltas);
}

/** Only a current Engine-certified, uninterrupted liquid gain can fund the same window. */
function guaranteedIncomeValue(
  input: AiDecisionInput,
  outcome: CorpArchivesRootInstallQuote["normalRezCreditOutcome"],
  deploymentCredits: number,
  clicks: number,
  allocation?: CorpCentralDefenseAllocation,
): number | undefined {
  if (
    !outcome ||
    outcome.resolution !== "guaranteed" ||
    !Number.isSafeInteger(outcome.grossCreditGain) ||
    !Number.isSafeInteger(outcome.netCreditGain) ||
    outcome.grossCreditGain <= 0 ||
    outcome.netCreditGain <= 0 ||
    input.playerView.own.credits < deploymentCredits ||
    outcome.netCreditGain - clicks <= 0
  )
    return undefined;
  const restricted = input.playerView.own.installRezOnlyCredits ?? 0;
  const durableAfter =
    input.playerView.own.credits -
    Math.max(restricted, deploymentCredits) +
    outcome.grossCreditGain;
  if (
    corpSpendConsumesKnownCentralRezReserve(
      input,
      allocation,
      durableAfter,
      Math.max(0, input.playerView.own.clicks - clicks),
    )
  )
    return undefined;
  return outcome.netCreditGain - clicks;
}

export function corpArchivesRootRecoverySignal(
  input: AiDecisionInput,
  candidate: ActionSemanticCandidate,
  allocation?: CorpCentralDefenseAllocation,
): CorpGenericDefenseSignal | undefined {
  if (
    input.side !== "corp" ||
    input.playerView.timingPoint !== "corp_action.main" ||
    candidate.semanticActionType !== "corp.restore_root"
  )
    return undefined;
  const action = input.legalActions.find(
    (entry) => entry.actionId === candidate.actionId,
  );
  const quote = action?.corpArchivesRootInstallQuote;
  const target = input.playerView.own.heapOrArchives.find(
    (card) => card.instanceId === quote?.targetCardInstanceId,
  );
  if (
    !action ||
    !quote ||
    !target?.known ||
    target.definitionId !== quote.targetDefinitionId ||
    quote.sourceCardInstanceId !== candidate.sourceCardInstanceId ||
    quote.actionId !== action.actionId ||
    quote.expiresAtStateVersion !== input.playerView.stateVersion ||
    action.expiresAtStateVersion !== input.playerView.stateVersion ||
    action.timingPoint !== input.playerView.timingPoint ||
    input.playerView.servers.some(
      (server) =>
        server.id !== "archives" &&
        server.root.some((card) => card.definitionId === target.definitionId),
    )
  )
    return undefined;
  const rez = quote.normalRezCostQuote;
  if (
    rez.context !== "post_install" ||
    !rez.complete ||
    rez.costKind !== "fixed" ||
    rez.cardId !== target.instanceId ||
    rez.targetServerId !== quote.targetServerId ||
    rez.expiresAtStateVersion !== input.playerView.stateVersion ||
    rez.mandatoryAdditionalCosts.agendaPoints !== 0
  )
    return undefined;
  const deployment = quote.normalInstallCredits + rez.finalCredits;
  const delta = fundedStrengthSupport(
    input,
    target,
    quote.targetServerId,
    deployment,
    allocation,
  );
  const income = guaranteedIncomeValue(
    input,
    quote.normalRezCreditOutcome,
    deployment,
    1,
    allocation,
  );
  const handArchive =
    candidate.costProfile.costKnownStatus === "known" &&
    typeof candidate.costProfile.clickCost === "number" &&
    typeof candidate.costProfile.creditCost === "number" &&
    action.costs.every((cost) =>
      Object.keys(cost).every((key) => key === "credits" || key === "clicks"),
    )
      ? corpHandArchivePreparationValue(input, target, {
          clicks: candidate.costProfile.clickCost,
          credits: candidate.costProfile.creditCost + rez.finalCredits,
        })
      : undefined;
  if (
    (delta === undefined &&
      income === undefined &&
      handArchive === undefined) ||
    candidate.sourceDefinitionId === undefined
  )
    return undefined;
  return {
    kind: "generic",
    phase: "install_defense_support",
    defenseId: `restore-root:${action.actionId}`,
    serverId: quote.targetServerId,
    sourceDefinitionIds: [candidate.sourceDefinitionId],
    actionIds: [action.actionId],
    urgent: false,
    ...(handArchive ? { handArchiveDrawHorizon: handArchive.horizon } : {}),
    value: handArchive?.value ?? (delta === undefined ? income! : 8 + delta),
    evidenceCode: handArchive
      ? "corp_archives_recovery_restores_mandatory_draw_horizon"
      : delta === undefined
        ? "corp_archives_recovery_has_exact_immediate_positive_income"
        : "corp_archives_recovery_stages_funded_visible_strength_support",
  };
}

export function corpArchivesRootRezChoiceSignal(
  input: AiDecisionInput,
  candidates: readonly ActionSemanticCandidate[],
): CorpGenericDefenseSignal | undefined {
  const choice = input.playerView.pendingChoice;
  if (
    input.side !== "corp" ||
    choice?.source !== "corp.archives_root_install_rez"
  )
    return undefined;
  const action = exactCurrentChoiceAction(input, choice);
  const continuation = choice.continuation;
  if (!action)
    throw new PlanResolutionFailure("missing_action_semantics", {
      side: input.side,
      stateVersion: input.playerView.stateVersion,
      timingPoint: input.playerView.timingPoint,
      legalActionTypes: input.legalActions.map((entry) => entry.type),
      owner: "rules_contract",
      removalCondition:
        "Expose the current Engine action for the exact Archives install rez choice.",
    });
  const fail = (): never => {
    throw unresolvedChoiceFailure(
      input,
      action,
      "Bind the Archives install continuation, actual installed root, current payment quote and Defense choice route.",
    );
  };
  if (
    !action ||
    choice.side !== "corp" ||
    choice.kind !== "select_option" ||
    continuation?.family !== "corp_archives_root_install_rez" ||
    !candidates.some(
      (candidate) =>
        candidate.actionId === action.actionId &&
        candidate.semanticActionType === "choice.resolve",
    )
  )
    return fail();
  const source = input.playerView.own.scoreArea.find(
    (card) => card.instanceId === continuation.sourceCardInstanceId,
  );
  const target = input.playerView.servers
    .find((server) => server.id === continuation.targetServerId)
    ?.root.find(
      (card) => card.instanceId === continuation.targetCardInstanceId,
    );
  const decline = choice.options.find(
    (option) =>
      option.id === "decline" &&
      option.value === "decline" &&
      option.selectable !== false,
  );
  const rez = choice.options.find(
    (option) =>
      option.id === "rez" &&
      option.value === "rez" &&
      option.selectable !== false,
  );
  if (
    !source?.known ||
    source.definitionId !== continuation.sourceCardDefinitionId ||
    !target?.known ||
    target.definitionId !== continuation.targetCardDefinitionId ||
    target.rezzed ||
    !decline
  )
    return fail();
  let selected = decline.id;
  const quote = rez?.corpArchivesRootRezQuote;
  if (
    rez &&
    (!quote ||
      quote.targetCardId !== target.instanceId ||
      quote.targetDefinitionId !== target.definitionId ||
      quote.targetServerId !== continuation.targetServerId ||
      quote.expiresAtStateVersion !== input.playerView.stateVersion ||
      quote.regularCreditsAvailable !== input.playerView.own.credits ||
      quote.costs[0]?.credits === undefined)
  )
    return fail();
  const income =
    quote &&
    (quote.costPayload.agendaPointCost === undefined ||
      quote.costPayload.agendaPointCost === 0)
      ? guaranteedIncomeValue(
          input,
          quote.creditOutcome,
          quote.costs[0]!.credits!,
          0,
        )
      : undefined;
  const handArchive =
    quote &&
    (quote.costPayload.agendaPointCost === undefined ||
      quote.costPayload.agendaPointCost === 0) &&
    quote.costs.every((cost) =>
      Object.keys(cost).every((key) => key === "credits" || key === "clicks"),
    )
      ? corpHandArchivePreparationValue(input, target, {
          clicks: actionClickCost({
            actionId: action.actionId,
            costs: quote.costs,
          }),
          credits: actionCreditCost({
            actionId: action.actionId,
            costs: quote.costs,
          }),
        })
      : undefined;
  if (
    rez &&
    quote &&
    (fundedStrengthSupport(
      input,
      target,
      continuation.targetServerId,
      quote.costs[0]!.credits!,
    ) !== undefined ||
      income !== undefined ||
      handArchive !== undefined)
  )
    selected = rez.id;
  return {
    kind: "generic",
    phase: "resolve_archives_root_rez",
    defenseId: `restore-root-rez:${choice.choiceId}`,
    serverId: continuation.targetServerId,
    sourceDefinitionIds: [continuation.sourceCardDefinitionId],
    actionIds: [action.actionId],
    urgent: true,
    value: 1,
    evidenceCode:
      selected === "rez"
        ? handArchive
          ? "corp_restored_root_funded_mandatory_draw_horizon"
          : income === undefined
            ? "corp_restored_strength_support_funded_rez"
            : "corp_restored_root_exact_positive_income"
        : "corp_restored_root_decline_unproved_rez_value",
    choiceResolution: {
      kind: "archives_root_rez",
      choiceId: choice.choiceId,
      choiceSource: choice.source,
      sourceStateVersion: input.playerView.stateVersion,
      selectedOptionId: selected,
      targetCardInstanceId: target.instanceId,
    },
  };
}
