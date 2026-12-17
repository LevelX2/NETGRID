import type { GameState, LegalAction } from "@netgrid/shared";
import { cardImplementationForDefinitionId } from "../../../card-implementations/registry";
import { corpGeneralCreditAvailability } from "../../payment/corp-general-credit-availability";
import { definitionFor } from "../../state/card-server-lookup";
import { ensureCorpTurnFlags } from "../../state/turn-flags-counters";

/** Quotes the actual number of installed ICE in the Fort chosen when scoring;
 * its original count and the agenda's former Fort are not consulted. */
function eligibleQuotes(state: GameState) {
  if (
    state.activeSide !== "corp" ||
    state.timingPoint !== "corp_action.main" ||
    state.run
  )
    return [];
  const runnerTurnSerial = (state.turnSerial ?? 0) + 1;
  return state.corp.scoreArea.flatMap((id) => {
    const source = state.cardInstances[id];
    if (!source || source.fortIceStrengthPaidForTurnSerial === runnerTurnSerial)
      return [];
    const definition = definitionFor(state, id);
    const rule = cardImplementationForDefinitionId(definition.id)?.scoredAgenda;
    if (
      rule?.kind !== "choose_fort_ice_strength_bonus" ||
      rule.timing !== "paid_corp_end_of_turn_next_runner_turn"
    )
      return [];
    const fort = state.corp.servers.find(
      (entry) => entry.id === source.selectedServerId,
    );
    if (!fort || corpGeneralCreditAvailability(state) < fort.ice.length)
      return [];
    return [
      {
        id,
        fort,
        cost: fort.ice.length,
        amount: rule.amount,
        definition,
        runnerTurnSerial,
      },
    ];
  });
}

export function paidFortIceStrengthEndTurnActions(
  state: GameState,
  ordinaryEnd: LegalAction,
): LegalAction[] {
  return [
    ordinaryEnd,
    ...eligibleQuotes(state).map(
      ({ id, fort, cost, amount, definition, runnerTurnSerial }) => ({
        ...ordinaryEnd,
        actionId: `${ordinaryEnd.actionId}:fort-ice-strength:${id}:${fort.id}`,
        source: id,
        label: `${definition.title}: ${cost} Credits für +${amount} Stärke auf ${fort.label} im nächsten Runnerzug zahlen und Zug beenden`,
        costs: [{ credits: cost }],
        payload: {
          ...ordinaryEnd.payload,
          paidFortIceStrength: true,
          paidFortIceStrengthSourceDefinitionId: definition.id,
          paidFortIceStrengthServerId: fort.id,
          paidFortIceStrengthCost: cost,
          paidFortIceStrengthAmount: amount,
          paidFortIceStrengthRunnerTurnSerial: runnerTurnSerial,
        },
      }),
    ),
  ];
}

/** Returns true only if there are additional optional scored purchases in
 * the same closing window. The ordinary End action remains the decline. */
export function resolvePaidFortIceStrengthEndTurn(
  state: GameState,
  action: LegalAction,
  spend: (cost: number) => void,
): boolean {
  if (action.payload?.paidFortIceStrength !== true) {
    if (state.corpTurnFlags)
      delete state.corpTurnFlags.paidFortIceStrengthEndWindow;
    return false;
  }
  const q = eligibleQuotes(state).find(({ id }) => id === action.source);
  const p = action.payload;
  if (
    !q ||
    action.side !== "corp" ||
    action.type !== "end_turn" ||
    p.paidFortIceStrengthSourceDefinitionId !== q.definition.id ||
    p.paidFortIceStrengthServerId !== q.fort.id ||
    p.paidFortIceStrengthCost !== q.cost ||
    p.paidFortIceStrengthAmount !== q.amount ||
    p.paidFortIceStrengthRunnerTurnSerial !== q.runnerTurnSerial ||
    (action.costs[0]?.credits ?? 0) !== q.cost ||
    action.costs.some((c) => (c.clicks ?? 0) !== 0)
  )
    throw Error("paid_fort_ice_strength_end_turn_offer_changed");
  const flags = ensureCorpTurnFlags(state);
  if (q.cost > 0) spend(q.cost);
  (state.paidScoredFortIceStrength ??= []).push({
    serverId: q.fort.id,
    sourceDefinitionId: q.definition.id,
    amount: q.amount,
    turnSerial: q.runnerTurnSerial,
  });
  state.cardInstances[q.id]!.fortIceStrengthPaidForTurnSerial =
    q.runnerTurnSerial;
  p.paidFortIceStrengthResolved = true;
  if (!eligibleQuotes(state).length) {
    delete flags.paidFortIceStrengthEndWindow;
    return false;
  }
  flags.paidFortIceStrengthEndWindow = true;
  return true;
}
