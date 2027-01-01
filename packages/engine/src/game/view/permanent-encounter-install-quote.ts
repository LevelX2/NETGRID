import { actionCreditCost } from "../../mechanics/action-cost";
import {
  CORP_FORT_RUN_REZ_SUPPORT_KIND,
  readCorpSuccessfulRunInterventionSource,
  type GameState,
  type ChoiceRequest,
  type ChoiceOption,
  type LegalAction,
} from "@netgrid/shared";
import { engineCardByDefinitionId } from "@netgrid/cards/engine";
import { getLegalActions } from "../legal-actions";
import {
  installationQuotePrivateBoundaryCrossed,
  projectLegalActionTransitionForQuote,
} from "../action-quote-projection";
import { successfulRunServerId } from "../run/run-server-identities";
import { hasUnprovenInstalledRunnerVisibility } from "./post-install-rez-background";
import { visibleCorpCard } from "./card-view";
import { visibleCorpIceRezResourceExchangeQuote } from "./visible-rez-resource-exchange-quote";

/** Exact actor-private, immediate install/rez branch. Never predicts access,
 * a new draw or concealed installed Runner effects. No whole-fort future quote. */
export function permanentEncounterInstallQuote(
  state: GameState,
  choice: ChoiceRequest,
  option: ChoiceOption,
  actions: readonly LegalAction[],
): string | undefined {
  const b = readCorpSuccessfulRunInterventionSource(choice.source);
  if (b?.kind !== CORP_FORT_RUN_REZ_SUPPORT_KIND || option.id === "decline")
    return;
  const source = state.cardInstances[b.sourceCardInstanceId];
  const action = actions.find(
    (a) =>
      a.type === "resolve_choice" &&
      a.choiceRequirements?.some(
        (r) =>
          r.choiceId === choice.choiceId && r.optionIds?.includes(option.id),
      ),
  );
  const cardId = typeof option.value === "string" ? option.value : undefined;
  const card = cardId && state.cardInstances[cardId];
  const installCredits = option.metadata?.creditCost;
  if (
    !action ||
    choice.side !== "corp" ||
    choice.stateVersion !== state.stateVersion ||
    b.stateVersion !== state.stateVersion ||
    choice.sourceCardInstanceId !== b.sourceCardInstanceId ||
    source?.definitionId !== choice.sourceCardDefinitionId ||
    !source?.rezzed ||
    source.owner !== "corp" ||
    source.controller !== "corp" ||
    !engineCardByDefinitionId(source.definitionId)?.engine.fortRunWindows?.some(
      (w) => w.kind === b.kind,
    ) ||
    !state.run ||
    state.run.position.kind !== "server" ||
    successfulRunServerId(state.run) !== b.serverId ||
    !state.corp.servers
      .find((s) => s.id === b.serverId)
      ?.root.includes(source.instanceId) ||
    !cardId ||
    !card ||
    !state.corp.hq.includes(cardId) ||
    card.owner !== "corp" ||
    card.controller !== "corp" ||
    engineCardByDefinitionId(card.definitionId)?.cardType !== "ice" ||
    option.selectable === false ||
    option.metadata?.targetServerId !== b.serverId ||
    !Number.isSafeInteger(installCredits) ||
    installCredits! < 0 ||
    installCredits! > state.corp.credits
  )
    throw Error("permanent_encounter_install_quote_binding_invalid");
  const binding = {
    stateVersion: state.stateVersion,
    runId: state.run.runId,
    choiceId: choice.choiceId,
    actionId: action.actionId,
    optionId: option.id,
    sourceCardId: source.instanceId,
    serverId: b.serverId,
    cardId,
    definitionId: card.definitionId,
    installCredits,
    iceInstallIndex: 0,
  };
  const unknown = (reason: string) =>
    JSON.stringify({ ...binding, status: "unknown", reason });
  if (hasUnprovenInstalledRunnerVisibility(state))
    return unknown("hidden_background_source");
  const installed = projectLegalActionTransitionForQuote(state, action, {
    choiceId: choice.choiceId,
    selectedOptionIds: [option.id],
  }).state;
  if (
    installationQuotePrivateBoundaryCrossed(state, installed, cardId) ||
    installed.pendingChoice ||
    installed.corp.credits !== state.corp.credits - installCredits! ||
    installed.corp.servers.find((s) => s.id === b.serverId)?.ice[0] !==
      cardId ||
    installed.run?.runId !== state.run.runId ||
    installed.run.approachedIceId !== cardId
  )
    return unknown("install_continuation_boundary");
  const rezOffers = getLegalActions(installed, "corp").filter(
    (a) => a.type === "rez_ice" && a.source === cardId,
  );
  if (rezOffers.length !== 1) return unknown("no_unique_payable_rez");
  const rez = rezOffers[0]!;
  if (rez.payload?.variableRezKind !== undefined)
    return unknown("variable_rez_branch");
  // Existing rez exchange knows precisely which installed ICE is approached.
  const exchange = visibleCorpIceRezResourceExchangeQuote(
    installed,
    cardId,
    visibleCorpCard(installed, cardId, "corp", "ice"),
  );
  if (!exchange?.complete)
    return unknown(exchange?.reason ?? "rez_exchange_unavailable");
  const rezzed = projectLegalActionTransitionForQuote(installed, rez).state;
  const rezCredits = actionCreditCost(rez);
  if (
    installationQuotePrivateBoundaryCrossed(installed, rezzed, cardId) ||
    rezzed.pendingChoice ||
    !rezzed.cardInstances[cardId]?.rezzed ||
    rezzed.run?.runId !== state.run.runId ||
    rezzed.run.position.kind !== "ice" ||
    rezzed.run.position.serverId !== b.serverId ||
    rezzed.run.position.iceIndex !== 0 ||
    (rezzed.run.approachedIceId !== cardId &&
      rezzed.run.encounteredIceId !== cardId) ||
    !Number.isSafeInteger(rezCredits) ||
    rezCredits < 0 ||
    rezzed.corp.credits !== installed.corp.credits - rezCredits ||
    rezzed.corp.clicks !== installed.corp.clicks ||
    rezzed.corp.scoreArea.join() !== installed.corp.scoreArea.join()
  )
    return unknown("rez_continuation_boundary");
  return JSON.stringify({
    ...binding,
    rezCredits,
    status:
      exchange.runnerBreakUnavailable ||
      exchange.runnerBreak?.canPayFromCurrentCredits === false
        ? "stops"
        : "breakable",
    ...(exchange.runnerBreak
      ? {
          runnerNormalCredits: exchange.runnerBreak.normalCreditsRequired,
          runnerRunCredits: exchange.runnerBreak.nonNormalRunCreditsApplied,
        }
      : {}),
  });
}
