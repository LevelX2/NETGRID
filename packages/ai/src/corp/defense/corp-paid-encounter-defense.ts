import { actionCreditCost } from "../../runtime/action-cost";
import { visibleInstalledRoot } from "../../runtime/visible-server-cards";
import type { AiDecisionInput, LegalAction } from "@netgrid/shared";
import { actionMatchesCurrentDecision } from "../../actions/current-legal-action";
import { PlanResolutionFailure } from "../../plans/plan-resolution-failure";
import { assessCurrentEncounterStrength } from "./current-encounter-strength-quote";
import { planningCardByDefinitionId } from "@netgrid/cards/planning";
import { CORP_DEFENSE_PORTFOLIO_INSTANCE_ID } from "../../plans/compact-plan-identity";

/** Facts and valuation for the existing corp.defend_servers owner. */
export function assessCorpPaidEncounterDefense(
  input: AiDecisionInput,
  action: LegalAction,
) {
  if (
    action.side !== "corp" ||
    action.type !== "activated_card_ability" ||
    action.timingPoint !== "run.encounter_ice"
  )
    return undefined;
  const rootSource = input.playerView.servers
    .flatMap(visibleInstalledRoot)
    .find(
      (card) =>
        card.instanceId === action.source &&
        card.known &&
        card.definitionId !== undefined,
    );
  const sourceAbility =
    rootSource?.definitionId === undefined
      ? undefined
      : planningCardByDefinitionId(
          rootSource.definitionId,
        )?.engine.abilities?.find(
          (ability) =>
            ability.capabilityKey ===
            action.payload?.cardImplementationAbilityKey,
        );
  if (
    sourceAbility?.effects[0]?.kind === "add_current_encounter_ice_strength" ||
    sourceAbility?.effects[0]?.kind === "ignore_runner_ice_strength_reductions"
  )
    return assessCurrentEncounterStrength(input, action);
  const run = input.playerView.run;
  const source = input.playerView.servers
    .find((server) => server.id === run?.attackedServerId)
    ?.ice.find((card) => card.instanceId === action.source);
  const quote = source?.currentEncounterDefenseQuotes?.find(
    (entry) =>
      entry.kind === "add_end_the_run" && entry.actionId === action.actionId,
  );
  if (
    !run ||
    run.phase !== "encounter_ice" ||
    run.encounteredIce?.instanceId !== action.source ||
    !actionMatchesCurrentDecision(input, action) ||
    !quote ||
    quote.kind !== "add_end_the_run" ||
    quote.exchange.expiresAtStateVersion !== input.playerView.stateVersion ||
    quote.exchange.cardId !== action.source ||
    quote.exchange.targetServerId !== run.attackedServerId ||
    quote.creditCost !==
      actionCreditCost(action)
  ) {
    throw new PlanResolutionFailure("missing_plan_module_coverage", {
      side: input.side,
      stateVersion: input.playerView.stateVersion,
      timingPoint: input.playerView.timingPoint,
      legalActionTypes: input.legalActions.map((entry) => entry.type),
      unresolvedActionIds: [action.actionId],
      owner: "plan_module",
      planInstanceId: CORP_DEFENSE_PORTFOLIO_INSTANCE_ID,
      removalCondition:
        "Bind the exact legal paid encounter ability to its current Engine defense quote in corp.defend_servers.",
    });
  }
  const result = (productive: boolean, reason: string, value = 0) => ({
    productive,
    serverId: run.attackedServerId,
    value,
    evidenceCode: `${reason}:${run.attackedServerId}:${action.actionId}`,
  });
  if (quote.existingUnbrokenEndTheRunCount > 0)
    return result(false, "corp_paid_encounter_existing_unbroken_etr");
  const exchange = quote.exchange;
  if (!exchange.complete)
    return result(
      false,
      `corp_paid_encounter_exchange_unresolved:${exchange.reason}`,
    );
  if (
    exchange.runnerBreakUnavailable ||
    !exchange.runnerBreak.canPayFromCurrentCredits
  )
    return result(
      true,
      "corp_paid_encounter_stops_current_visible_break_route",
      1000,
    );
  if (
    exchange.runnerBreak.normalCreditsRequired >= quote.creditCost ||
    exchange.runnerBreak.consumedCards.length > 0
  )
    return result(
      true,
      "corp_paid_encounter_productive_visible_resource_exchange",
      100 + exchange.runnerBreak.normalCreditsRequired,
    );
  return result(false, "corp_paid_encounter_break_cheaper_than_activation");
}
