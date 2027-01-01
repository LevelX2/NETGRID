import { actionCreditCost } from "../../mechanics/action-cost";
import type { GameState, LegalAction } from "@netgrid/shared";
import { cardImplementationForDefinitionId } from "../../card-implementations/registry";
import { hostedCreditAdditionAmount } from "../../ability-engine/hosted-credit-amount";
import { placeCorpRoot } from "../install/corp-root-placement";
import { removeFromAllZones } from "../state/zone-mutation";
import { spendCredits } from "../state/economy-mutation";
import { quoteCorpRootRezCost } from "../payment/corp-rez-cost";

/** Conditional source income only. No future loss or unchanged defensive path is claimed. */
export function withHostedCreditReservePreparation(
  state: GameState,
  action: LegalAction,
): LegalAction {
  const id = action.source,
    source = state.cardInstances[id];
  const impl = source && cardImplementationForDefinitionId(source.definitionId);
  const start = impl?.lifecycle?.start_of_corp_turn;
  const payout = start?.[0]?.effects[0];
  const load = impl?.abilities?.find(
    (a) =>
      a.kind === "activated" &&
      a.effects.some(
        (e) =>
          e.kind === "add_hosted_credits" &&
          e.perControllerCredits !== undefined,
      ),
  );
  if (!source || !start?.[0]?.chooseHostedCreditAmount || !load) return action;
  const effect = load.effects[0];
  const phase =
    action.type === "install_card"
      ? "install"
      : action.type === "rez_card"
        ? "rez"
        : undefined;
  if (!phase) return action;
  const binding = {
    reserveQuoteComplete: false,
    reserveQuoteActionId: action.actionId,
    reserveQuoteStateVersion: state.stateVersion,
    reserveQuoteSourceDefinitionId: source.definitionId,
    reserveQuotePhase: phase,
    reserveQuoteAssumption:
      "install_and_rez_then_one_load_without_intervening_effect",
  };
  const unknown = (): LegalAction => ({
    ...action,
    payload: { ...action.payload, ...binding },
  });
  if (
    load.kind !== "activated" ||
    load.timing !== "corp_main" ||
    load.condition ||
    load.costs.length !== 1 ||
    load.costs[0]?.kind !== "action" ||
    load.costs[0].amount !== 1 ||
    load.effects.length !== 1 ||
    effect?.kind !== "add_hosted_credits" ||
    payout?.kind !== "take_hosted_credits" ||
    payout.amount === undefined ||
    Object.keys(impl ?? {}).some(
      (key) =>
        ![
          "cardDefinitionId",
          "characteristics",
          "installCapabilities",
          "creditLossRecovery",
          "lifecycle",
          "abilities",
        ].includes(key),
    ) ||
    start.length !== 1 ||
    start[0].effects.length !== 1 ||
    (impl?.lifecycle?.on_install?.length ?? 0) > 0 ||
    (impl?.lifecycle?.on_rez?.length ?? 0) > 0 ||
    (impl?.selfRezAdditionalCosts?.length ?? 0) > 0 ||
    impl?.installCapabilities?.some((c) => c.kind === "rez_on_install") ||
    source.maintenance ||
    state.corpTemporaryInstallRezCredits ||
    state.run ||
    state.trace ||
    (state.purgeableRunnerVirusCounters?.corp?.doom ?? 0) > 0
  )
    return unknown();
  const projected = {
    ...structuredClone({ ...state, eventLog: [] }),
    eventLog: state.eventLog,
  };
  let installCredits = 0;
  if (phase === "install") {
    const server = projected.corp.servers.find(
      (s) => s.id === action.payload?.serverId,
    );
    if (
      !server ||
      action.payload?.placement !== "root" ||
      source.zone.zone !== "hq" ||
      !state.corp.hq.includes(id) ||
      action.payload?.replacedRootCardId ||
      action.payload?.regionReplacementWarning ||
      action.costs.some((cost) =>
        Object.keys(cost).some((key) => key !== "credits" && key !== "clicks"),
      )
    )
      return unknown();
    installCredits = actionCreditCost(action);
    if (installCredits > projected.corp.credits) return unknown();
    spendCredits(projected, "corp", installCredits);
    removeFromAllZones(projected, id);
    placeCorpRoot(projected, id, server, false);
  }
  const quote = quoteCorpRootRezCost(projected, id);
  if (
    !quote.canPay ||
    quote.publicPayload.agendaPointCost ||
    quote.costs.some((cost) =>
      Object.keys(cost).some((key) => key !== "credits"),
    ) ||
    quote.modifiers.some(
      (m) => m.kind === "alternate_payment" || m.kind === "restricted_credit",
    )
  )
    return unknown();
  spendCredits(projected, "corp", quote.finalCredits);
  const instance = projected.cardInstances[id]!;
  if (instance.zone.zone !== "serverRoot") return unknown();
  return {
    ...action,
    payload: {
      ...action.payload,
      ...binding,
      reserveQuoteComplete: true,
      reserveQuoteServerId: instance.zone.serverId,
      reserveQuoteSetupCredits: installCredits + quote.finalCredits,
      reserveQuotePoolAfterSetup: projected.corp.credits,
      reserveQuoteLoadAmount: hostedCreditAdditionAmount(
        effect,
        projected.corp.credits,
      ),
      reserveQuoteStoredCredits: instance.counters?.bit ?? 0,
      reserveQuotePayoutCap: payout.amount,
    },
  };
}
