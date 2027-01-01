import { getLegalActions } from "../index";
import type { GameState, LegalAction } from "@netgrid/shared";
import {
  apply,
  applyChoice,
  applyChoices,
  putCorpRootInRemote,
  moveRunnerCardToGrip,
  toRunnerTurnFromCorpMain,
  agendaPoints,
} from "./mechanic-smoke-fixtures";
import {
  reserveTradeFixture,
  installMarket,
  prepareTrade,
  nextTradeTurn,
} from "./reserve-trade-fixture";

export const arasakaInstall = (id: string) => (a: LegalAction) =>
  a.type === "install_card" && a.source === id;

export function stealArasakaAgendaPoint(state: GameState) {
  let s = apply(
    state,
    "runner",
    (a) => a.type === "start_run" && a.payload?.serverId === "r1",
  );
  for (let n = 0; n < 20 && s.run; n++) {
    const actions = getLegalActions(s, s.activeSide);
    const action =
      actions.find((a) => a.type === "steal_agenda") ??
      actions.find((a) =>
        ["decline_rez", "continue_run", "access_card"].includes(a.type),
      );
    if (!action)
      throw Error("arasaka_fixture_run_step_missing:" + s.timingPoint);
    s = apply(s, s.activeSide, (a) => a.actionId === action.actionId);
  }
  if (s.run || agendaPoints(s, "runner") < 1)
    throw Error("arasaka_fixture_agenda_not_stolen");
  return s;
}

/** Prepared hand/remote only; the point is always obtained by a genuine run. */
export function arasakaReserveFixture(
  withPoint = true,
  targetDefinitionId = 331,
  extras: Array<{ id: number; quantity: number }> = [],
) {
  const f = reserveTradeFixture(targetDefinitionId, extras);
  f.state.runner.clicks = 12;
  f.state.runner.credits = 40;
  putCorpRootInRemote(f.state, 588);
  const initial = structuredClone(f.state);
  const scored = withPoint ? stealArasakaAgendaPoint(initial) : initial;
  const hand = getLegalActions(scored, "runner").find(arasakaInstall(f.target));
  const market = installMarket(scored, f.source);
  const prepared = prepareTrade(market, f.source, f.target);
  const choice = nextTradeTurn(prepared);
  const option = choice.pendingChoice?.options.find(
    (o) => !!o.runnerInstallAction,
  );
  const installed = option
    ? applyChoice(choice, "runner", option.id)
    : undefined;
  const sold = applyChoice(choice, "runner", "sell");
  return {
    ...f,
    initial,
    scored,
    hand,
    market,
    prepared,
    choice,
    option,
    installed,
    sold,
  };
}

/** Real hand-limit discard, actual top of Heap and native Sev offer. */
export function arasakaHeapFixture(withPoint = true) {
  const f = reserveTradeFixture(331, [{ id: 1300, quantity: 1 }]);
  f.state.runner.clicks = 12;
  f.state.runner.credits = 40;
  const sev = moveRunnerCardToGrip(f.state, 1300);
  putCorpRootInRemote(f.state, 588);
  const initial = structuredClone(f.state);
  const scored = withPoint ? stealArasakaAgendaPoint(initial) : initial;
  let state = apply(scored, "runner", arasakaInstall(sev));
  for (let n = 0; n < 5 && state.runner.grip.length <= 5; n++)
    state = apply(state, "runner", (a) => a.type === "draw_card");
  state = apply(state, "runner", (a) => a.type === "end_turn");
  const discard = state.pendingChoice!;
  if (discard.source !== "discard_phase")
    throw Error("arasaka_fixture_discard_missing");
  const target = discard.options.find(
    (o) =>
      o.value === f.target || o.id === f.target || o.id === `card_${f.target}`,
  )!;
  const rest = discard.options
    .filter((o) => o.id !== target.id)
    .slice(0, discard.minSelections - 1);
  state = applyChoices(state, "runner", [...rest.map((o) => o.id), target.id]);
  if (state.runner.heap.at(-1) !== f.target)
    throw Error("arasaka_fixture_heap_top_missing");
  state = apply(state, "corp", (a) => a.type === "mandatory_draw");
  const before = toRunnerTurnFromCorpMain(state);
  const offer = getLegalActions(before, "runner").find(
    arasakaInstall(f.target),
  );
  const installed = offer
    ? apply(before, "runner", (a) => a.actionId === offer.actionId)
    : undefined;
  return { ...f, sev, initial, scored, before, offer, installed };
}
