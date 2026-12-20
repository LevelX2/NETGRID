import {
  applyAction,
  createCorpTurnForecast,
  getPlayerView,
} from "@netgrid/engine";
import type { GameState, LegalAction } from "@netgrid/shared";
import { discardWindows } from "./corp-draw-income-discard";
import { corpVoluntaryDrawLeavesUnsafeMandatoryHorizon } from "../runtime/corp-draw-admission";

// Only called on a rebuilt pile AFTER the first hypothetical draw. Pick an
// ordered sequence by definition, accounting for removal of each copy.
function* packets(
  pile: Map<number, string[]>,
  count: number,
  picked: string[] = [],
  weight = 1,
): Generator<{ ids: string[]; weight: number }> {
  if (count === 0) {
    yield { ids: picked, weight };
    return;
  }
  for (const copies of pile.values()) {
    if (!copies.length) continue;
    const ways = copies.length;
    const id = copies.pop()!;
    yield* packets(pile, count - 1, [...picked, id], weight * ways);
    copies.push(id);
  }
}

const open = (reason: string) => ({ status: "open" as const, reason });

export function* incomeOutcomes(
  synthetic: GameState,
  action: LegalAction,
  draws: number,
) {
  if (
    action.type !== "play_operation" ||
    action.expiresAtStateVersion !== synthetic.stateVersion ||
    !synthetic.corp.hq.includes(action.source)
  )
    throw Error("corp_draw:income_binding");
  if (draws !== 1 && draws !== 2) {
    yield open("operation_draw_limit");
    return;
  }
  const { rd } = synthetic.corp;
  if (rd.length < draws) {
    yield open("operation_deckout");
    return;
  }
  const pile = new Map<number, string[]>();
  for (const id of rd) {
    const definition = synthetic.cardInstances[id]!.definitionId;
    const copies = pile.get(definition);
    if (copies) copies.push(id);
    else pile.set(definition, [id]);
  }
  for (const { ids, weight } of packets(pile, draws)) {
    const state = {
      ...synthetic,
      corp: {
        ...synthetic.corp,
        rd: [...ids, ...rd.filter((id) => !ids.includes(id))],
      },
    };
    // applyAction validates the bound ID again on this ordering. In particular,
    // a payment replacement or a pending choice never counts as cash received.
    const result = applyAction(
      state,
      {
        matchId: state.matchId,
        side: "corp",
        actionId: action.actionId,
        clientKnownStateVersion: action.expiresAtStateVersion,
      },
      { publicEventsMode: "latest" },
    );
    if (!result.ok)
      throw Error("corp_draw:operation_rejected:" + result.error.code);
    const after = result.state;
    if (after.pendingChoice || after.pendingCorpCreditGainReplacement) {
      yield open("pending_resolution");
      return;
    }
    if (
      after.winner ||
      after.activeSide !== "corp" ||
      after.timingPoint !== "corp_action.main" ||
      after.randomCounter !== state.randomCounter ||
      after.corp.rd.length !== rd.length - draws ||
      !ids.every((id) => after.corp.hq.includes(id)) ||
      !after.corp.rd.every((id, i) => id === state.corp.rd[i + draws])
    ) {
      yield open("operation_draw_effect");
      return;
    }
    const view = getPlayerView(after, "corp");
    if (
      !view.corpMandatoryBaseDrawQuote ||
      view.corpMandatoryGrossDrawCount === undefined ||
      corpVoluntaryDrawLeavesUnsafeMandatoryHorizon({
        remainingDeckCardsBeforeDraw: rd.length,
        netDeckConsumption: rd.length - view.own.stackOrRdCount,
        mandatoryBaseDrawCount: view.corpMandatoryBaseDrawQuote.baseCount,
        mandatoryGrossDrawCount: view.corpMandatoryGrossDrawCount,
        terminalNeedBeforeMandatoryDraw: false,
      })
    ) {
      yield open("operation_draw_horizon");
      return;
    }
    yield {
      status: "known" as const,
      weight,
      view,
      forecast: createCorpTurnForecast(after),
      discard: (retained?: string, credit?: LegalAction) =>
        discardWindows(after, retained, credit),
    };
  }
}
