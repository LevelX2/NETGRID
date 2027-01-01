import { actionCreditCost } from "../../mechanics/action-cost";
import type {
  CorpIceRezReservePreparationQuote,
  GameState,
  LegalAction,
  ServerId,
} from "@netgrid/shared";
import { cardImplementationForDefinitionId } from "../../card-implementations/registry";
import { corpIceRezCreditsAvailable } from "./corp-ice-rez-payment";
import {
  projectInstalledCorpIceRezCost,
  quoteCorpRezCost,
} from "./corp-rez-cost";
import { definitionFor } from "../state/card-server-lookup";

/** Current own-board prices and finite on-rez loading, before later-run modeling. */
export function quoteCorpIceRezReservePreparation(
  state: GameState,
  action: LegalAction,
): CorpIceRezReservePreparationQuote | undefined {
  const installing = action.type === "install_card";
  if (
    action.side !== "corp" ||
    (!installing &&
      (action.type !== "rez_card" || action.payload?.rootRez !== true))
  )
    return undefined;
  const source = state.cardInstances[action.source],
    implementation =
      source && cardImplementationForDefinitionId(source.definitionId);
  if (
    !source ||
    source.rezzed ||
    source.maintenance ||
    source.controller !== "corp" ||
    implementation?.restrictedHostedCreditSource?.availability !==
      "corp_rezzed_root"
  )
    return undefined;
  const profile = implementation.restrictedHostedCreditSource,
    effects = implementation.lifecycle?.on_rez;
  if (
    profile.counterType !== "bit" ||
    profile.usableFor.length !== 1 ||
    profile.usableFor[0] !== "rez_ice" ||
    !effects?.length ||
    effects.some(
      (e) =>
        e.kind !== "add_hosted_credits" ||
        e.target !== "source" ||
        e.visibility !== "public" ||
        !Number.isSafeInteger(e.amount) ||
        e.amount <= 0,
    )
  )
    return undefined;
  let sourceServerId: ServerId;
  if (installing) {
    if (
      source.zone.zone !== "hq" ||
      !state.corp.hq.includes(action.source) ||
      definitionFor(state, action.source).type !== "asset" ||
      typeof action.payload?.serverId !== "string" ||
      action.payload.cardId !== action.source ||
      Object.keys(implementation).some(
        (k) =>
          ![
            "cardDefinitionId",
            "lifecycle",
            "restrictedHostedCreditSource",
            "unique",
          ].includes(k),
      ) ||
      Object.keys(implementation.lifecycle ?? {}).some((k) => k !== "on_rez")
    )
      return undefined;
    sourceServerId = action.payload.serverId as ServerId;
  } else {
    const server = state.corp.servers.find((s) =>
      s.root.includes(action.source),
    );
    if (
      !server ||
      source.zone.zone !== "serverRoot" ||
      source.zone.serverId !== server.id
    )
      return undefined;
    sourceServerId = server.id;
  }
  const currentActionCredits = actionCreditCost(action);
  const subsequentRezCredits = installing
    ? quoteCorpRezCost(state, action.source).finalCredits
    : 0;
  const activationCredits = currentActionCredits + subsequentRezCredits;
  const added = effects.reduce(
      (n, e) => n + (e.kind === "add_hosted_credits" ? e.amount : 0),
      0,
    ),
    remaining = source.counters?.bit ?? 0;
  if (
    ![activationCredits, added, remaining].every(
      (n) => Number.isSafeInteger(n) && n >= 0,
    ) ||
    !Number.isSafeInteger(remaining + added)
  )
    throw new Error("corp_ice_rez_reserve_preparation_price_invalid");
  const result: CorpIceRezReservePreparationQuote = {
    schemaVersion: "corp-ice-rez-reserve-preparation-v1",
    context: installing ? "install_then_rez" : "rez",
    actionId: action.actionId,
    stateVersion: state.stateVersion,
    sourceCardInstanceId: action.source,
    sourceDefinitionId: source.definitionId,
    sourceServerId,
    currentActionCredits,
    subsequentRezCredits,
    activationCredits,
    regularCreditsBeforeActivation: state.corp.credits,
    preparationPayable: activationCredits <= state.corp.credits,
    regularCreditsAfterActivation:
      activationCredits <= state.corp.credits
        ? state.corp.credits - activationCredits
        : null,
    hostedCreditsBefore: corpIceRezCreditsAvailable(state),
    sourceHostedCreditsAfterActivation: remaining + added,
    targets: [],
    unquotedTargetCardInstanceIds: [],
  };
  for (const targetServer of state.corp.servers)
    for (const id of targetServer.ice) {
      if (state.cardInstances[id]!.rezzed) continue;
      const quote = projectInstalledCorpIceRezCost(state, id);
      if (quote?.complete !== true || quote.costKind !== "fixed") {
        result.unquotedTargetCardInstanceIds.push(id);
        continue;
      }
      result.targets.push({
        targetCardInstanceId: id,
        targetDefinitionId: state.cardInstances[id]!.definitionId,
        serverId: targetServer.id,
        rezCredits: quote.finalCredits,
        mandatoryAgendaPoints: quote.mandatoryAdditionalCosts.agendaPoints,
        creditPayableBefore:
          quote.finalCredits <= state.corp.credits + result.hostedCreditsBefore,
        creditPayableAfter:
          result.regularCreditsAfterActivation !== null &&
          quote.finalCredits <=
            result.regularCreditsAfterActivation +
              result.hostedCreditsBefore +
              result.sourceHostedCreditsAfterActivation,
      });
    }
  return result;
}
