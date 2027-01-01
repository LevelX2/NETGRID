import { actionClickCost, actionCreditCost } from "../../mechanics/action-cost";
import {
  ICE_RESERVE_SCORE,
  ICE_RESERVE_TURN,
  iceReserveInstallDestinations,
} from "../install/corp-ice-reserve-lifecycle";
import {
  corpIceRezPaymentRequiresChoice,
  quoteCorpIceRezPayment,
} from "../payment/corp-ice-rez-payment";
import { cloneGameStateForAction } from "../apply-action-state";
import {
  canonicalCapabilityId,
  engineCardByDefinitionId,
} from "@netgrid/cards/engine";
import {
  CORP_FORT_RUN_ICE_RESERVE_KIND,
  readCorpSuccessfulRunInterventionSource,
  type CorpIceReserveQuote,
  type GameState,
  type LegalAction,
} from "@netgrid/shared";
import {
  corpIceReserveRule,
  corpIceReserveTargetZone,
  corpIceReserveTargets,
  reservedIceIds,
  prepareCorpIceReserve,
} from "../install/corp-ice-reserve";
import { canInstallCorpIceInServer } from "../install/corp-ice-install-restrictions";
import { projectLegalActionForQuote } from "../action-quote-projection";
import { hasUnprovenInstalledRunnerVisibility } from "./post-install-rez-background";
import { corpBoardRunProjection } from "./corp-board-run-projection";
import { definitionFor } from "../state/card-server-lookup";
import { spendClick } from "../state/economy-mutation";
import { spendCorpInstallRezCredits } from "../payment/corp-install-rez-payment";
import {
  quoteCorpRezCost,
  quoteCorpRootRezCost,
  costQuoteToLegalActionCosts,
  costQuotePublicPayload,
} from "../payment";
import { buildLegalAction } from "../turn/action-builders";
import { cardImplementationForDefinitionId } from "../../card-implementations/registry";

export type ProjectionOwners = {
  reserveInstall: (
    state: GameState,
    sourceId: string,
    id: string,
    serverId: string,
    action: LegalAction,
  ) => void;
  reserveResolve: (
    state: GameState,
    action: LegalAction,
    selected: string[],
  ) => void;
  rezRoot: (state: GameState, id: string, action: LegalAction) => void;
  installCost: (state: GameState, id: string, serverId: string) => number;
  install: (
    state: GameState,
    id: string,
    serverId: string,
    action: LegalAction,
  ) => void;
  rezIce: (state: GameState, id: string, action: LegalAction) => void;
};

/** Execute native mutations on isolated branches, then rederive every receiver.
 * Preparation is conditional on the same board; a current choice certifies only
 * its own payment. It never certifies a future run or future available funds. */
export function visibleCorpIceReserveQuote(
  state: GameState,
  action: LegalAction,
  owners: ProjectionOwners,
): CorpIceReserveQuote | undefined {
  if (action.side !== "corp") return;
  const choice = state.pendingChoice;
  const intervention =
    choice && readCorpSuccessfulRunInterventionSource(choice.source);
  const scorePrepare =
    action.type === "resolve_choice" && choice?.source === ICE_RESERVE_SCORE;
  const turnInstall =
    action.type === "resolve_choice" && choice?.source === ICE_RESERVE_TURN;
  const lifecycle = scorePrepare || turnInstall;
  const resolve =
    action.type === "resolve_choice" &&
    (intervention?.kind === CORP_FORT_RUN_ICE_RESERVE_KIND || lifecycle);
  if (
    !resolve &&
    !["install_card", "rez_card", "repair_card", "trigger_ability"].includes(
      action.type,
    )
  )
    return;
  if (
    action.type === "trigger_ability" &&
    action.payload?.corpIceReserveAction !== "prepare"
  )
    return;
  const sourceId = resolve ? choice!.sourceCardInstanceId! : action.source;
  const source = state.cardInstances[sourceId];
  const rule = source && corpIceReserveRule(state, sourceId);
  if (
    !source ||
    !rule ||
    (rule.availability === "corp_score_area" &&
      !lifecycle &&
      action.payload?.corpIceReserveAction !== "prepare")
  )
    return;
  const context: CorpIceReserveQuote["context"] = scorePrepare
    ? "score_prepare"
    : turnInstall
      ? "turn_install"
      : resolve
        ? "resolve"
        : action.type === "install_card"
          ? "install"
          : action.type === "rez_card"
            ? "rez"
            : action.type === "repair_card"
              ? "repair"
              : "prepare";
  const sourceServerId =
    context === "install"
      ? action.payload?.serverId
      : source.zone.side === "corp" && source.zone.zone === "serverRoot"
        ? source.zone.serverId
        : null;
  const acrossForts = rule.installWindow === "start_of_owner_turn";
  if (sourceServerId === "new_remote" && !acrossForts) return;
  const serverId = sourceServerId === "new_remote" ? null : sourceServerId;
  if (
    (!acrossForts && typeof serverId !== "string") ||
    action.expiresAtStateVersion !== state.stateVersion
  )
    throw Error("ice_reserve_quote_binding_invalid");
  const frame: Omit<CorpIceReserveQuote, "targets"> = {
    schemaVersion: "corp-ice-reserve-v1",
    visibility: "corp_private",
    assumption: "same_board_after_reserve_install_and_separate_rez",
    actionId: action.actionId,
    stateVersion: state.stateVersion,
    runId: state.run?.runId ?? null,
    choiceId: resolve ? choice!.choiceId : null,
    sourceId,
    sourceDefinitionId: source.definitionId,
    capabilityId: canonicalCapabilityId(
      source.definitionId,
      engineCardByDefinitionId(source.definitionId)!.engine.corpIceReserve!
        .capabilityKey,
    ),
    context,
    serverId: serverId as string | null,
    capacity: rule.capacity,
    availability: rule.availability,
    preparation: rule.preparation,
    installWindow: rule.installWindow,
    installDiscount: rule.installDiscount,
    prepareActions: rule.prepareActions,
    currentCredits: actionCreditCost(action),
    currentClicks: actionClickCost(action),
  };
  const existing = reservedIceIds(state, sourceId);
  const ids = resolve
    ? choice!.options
        .filter((o) => o.value !== "decline")
        .map((o) => String(o.value))
    : context === "prepare"
      ? [String(action.payload!.targetCardId)]
      : existing.length
        ? existing
        : corpIceReserveTargets(state, rule.fromZone);
  const routes = lifecycle
    ? choice!.options
        .filter((o) => o.value !== "decline")
        .flatMap((o) =>
          scorePrepare
            ? iceReserveInstallDestinations(state, rule.fromZone === "hq").map(
                (d) => ({
                  targetId: String(o.value),
                  optionId: o.id,
                  serverId: d.serverId,
                }),
              )
            : [
                {
                  targetId: String(o.value),
                  optionId: o.id,
                  serverId: String(o.metadata!.targetServerId),
                },
              ],
        )
    : ids.flatMap((targetId) =>
        (acrossForts
          ? iceReserveInstallDestinations(state, rule.fromZone === "hq").map(
              (d) => d.serverId,
            )
          : [serverId as string]
        ).map((targetServerId) => ({
          targetId,
          optionId: resolve
            ? choice!.options.find((o) => o.value === targetId)!.id
            : null,
          serverId: targetServerId,
        })),
      );
  return {
    ...frame,
    targets: routes.map(({ targetId, optionId, serverId }) => {
      const sourceZone = scorePrepare
        ? corpIceReserveTargetZone(state, targetId, rule.fromZone)
        : undefined;
      if (
        scorePrepare &&
        (!sourceZone ||
          choice!.options.find((o) => o.id === optionId)?.metadata
            ?.iceReserveSourceZone !== sourceZone)
      )
        throw Error("ice_reserve_quote_source_invalid");
      const binding = {
        targetId,
        serverId,
        targetDefinitionId: definitionFor(state, targetId).id,
        optionId,
        ...(sourceZone ? { sourceZone } : {}),
      };
      const unknown = (
        reason: string,
      ): CorpIceReserveQuote["targets"][number] => ({
        ...binding,
        complete: false,
        reason,
      });
      if (serverId === "new_remote")
        return unknown("no_current_fort_to_protect");
      if (hasUnprovenInstalledRunnerVisibility(state))
        return unknown("unproven_runner_visibility");
      const definition = definitionFor(state, targetId);
      const impl = cardImplementationForDefinitionId(definition.id);
      // Variable prices and nested on-rez choices require their own current window.
      if (impl?.variableRez)
        return unknown("variable_rez_requires_current_window");
      const before = corpBoardRunProjection(state);
      const projected = lifecycle
        ? cloneGameStateForAction(state)
        : projectLegalActionForQuote(
            state,
            action,
            resolve
              ? { choiceId: choice!.choiceId, selectedOptionIds: [optionId!] }
              : undefined,
          );
      if (lifecycle)
        owners.reserveResolve(projected, structuredClone(action), [optionId!]);
      const currentCredits = state.corp.credits - projected.corp.credits;
      const afterHeadCredits = projected.corp.credits;
      const afterHeadClicks = projected.corp.clicks;
      if (
        projected.pendingChoice ||
        projected.randomCounter !== state.randomCounter
      )
        return unknown("preparation_continuation_required");
      if (
        JSON.stringify(projected.runner.grip) !==
          JSON.stringify(state.runner.grip) ||
        JSON.stringify(projected.corp.rd) !== JSON.stringify(state.corp.rd)
      )
        return unknown("private_information_boundary");
      let installCredits = resolve && !scorePrepare ? currentCredits : 0;
      if (!resolve || scorePrepare) {
        if (
          rule.availability === "installed" &&
          !projected.cardInstances[sourceId]!.rezzed
        ) {
          // Installing with the last action already ends the action phase.
          if (projected.timingPoint !== "corp_action.main")
            return unknown("no_current_preparation_action");
          const rez = quoteCorpRootRezCost(projected, sourceId);
          if (!rez.canPay) return unknown("source_rez_unfunded");
          if (
            costQuoteToLegalActionCosts(rez).some((c) =>
              Object.keys(c).some((k) => k !== "credits"),
            )
          )
            return unknown("additional_rez_cost_requires_current_window");
          owners.rezRoot(
            projected,
            sourceId,
            buildLegalAction(
              projected,
              "corp",
              "rez_card",
              "",
              sourceId,
              costQuoteToLegalActionCosts(rez),
              costQuotePublicPayload(rez),
            ),
          );
          if (projected.pendingChoice)
            return unknown("source_rez_continuation_required");
        }
        if (!reservedIceIds(projected, sourceId).includes(targetId)) {
          if (
            projected.phase !== "corp_action_phase" ||
            projected.corp.clicks < rule.prepareActions ||
            projected.run
          )
            return unknown("no_current_preparation_action");
          for (let i = 0; i < rule.prepareActions; i++)
            spendClick(projected, "corp");
          prepareCorpIceReserve(projected, sourceId, targetId);
        }
        const server = iceReserveInstallDestinations(
          projected,
          rule.fromZone === "hq",
        ).find((s) => s.serverId === serverId)?.server;
        if (!server) return unknown("installation_destination_lost");
        if (!canInstallCorpIceInServer(definition, server))
          return unknown("installation_restricted");
        // These resources expire before an unspecified future Runner turn.
        if (
          projected.corpTemporaryInstallRezCredits?.remaining ||
          projected.run?.corpRunTemporaryCredits?.remaining
        )
          return unknown("conditional_funds_expire");
        const price = (installCredits = Math.max(
          0,
          owners.installCost(projected, targetId, serverId) -
            rule.installDiscount,
        ));
        if (projected.corp.credits < price)
          return unknown("installation_unfunded");
        if (rule.installWindow === "start_of_owner_turn")
          owners.reserveInstall(
            projected,
            sourceId,
            targetId,
            serverId,
            structuredClone(action),
          );
        else {
          spendCorpInstallRezCredits(projected, price);
          owners.install(
            projected,
            targetId,
            serverId,
            structuredClone(action),
          );
        }
        if (projected.pendingChoice)
          return unknown("installation_continuation_required");
      }
      const beforeRezCredits = projected.corp.credits;
      const rez = quoteCorpRezCost(projected, targetId);
      if (!rez.canPay) return unknown("ice_rez_unfunded");
      if (
        costQuoteToLegalActionCosts(rez).some((c) =>
          Object.keys(c).some((k) => k !== "credits"),
        )
      )
        return unknown("additional_rez_cost_requires_current_window");
      const rezAction = buildLegalAction(
        projected,
        "corp",
        context === "resolve" ? "rez_ice" : "rez_card",
        "",
        targetId,
        costQuoteToLegalActionCosts(rez),
        costQuotePublicPayload(rez),
      );
      const payment = quoteCorpIceRezPayment(projected, rezAction);
      if (payment && corpIceRezPaymentRequiresChoice(payment))
        return unknown("ice_rez_payment_choice_required");
      owners.rezIce(projected, targetId, rezAction);
      if (
        projected.pendingChoice ||
        !projected.cardInstances[targetId]!.rezzed ||
        projected.randomCounter !== state.randomCounter
      )
        return unknown("rez_continuation_required");
      if (
        JSON.stringify(projected.runner.grip) !==
          JSON.stringify(state.runner.grip) ||
        JSON.stringify(projected.corp.rd) !== JSON.stringify(state.corp.rd)
      )
        return unknown("private_information_boundary");
      if (
        currentCredits < 0 ||
        beforeRezCredits < projected.corp.credits ||
        afterHeadCredits < projected.corp.credits ||
        JSON.stringify(projected.corp.scoreArea) !==
          JSON.stringify(state.corp.scoreArea)
      )
        return unknown("nonmonetary_or_credit_gain_rez_outcome");
      return {
        ...binding,
        complete: true,
        currentCredits,
        conditionalCredits: afterHeadCredits - projected.corp.credits,
        conditionalActions: afterHeadClicks - projected.corp.clicks,
        installCredits,
        rezCredits: beforeRezCredits - projected.corp.credits,
        before,
        after: corpBoardRunProjection(projected),
      };
    }),
  };
}
