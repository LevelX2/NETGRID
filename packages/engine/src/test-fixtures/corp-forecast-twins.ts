import { DEMO_DECKS, type GameState, type ActionType } from "@netgrid/shared";
import { createGameAfterSetup, getLegalActions } from "../index";
import { apply, applyChoice } from "./mechanic-smoke-fixtures";

export function forecastStep(
  s: GameState,
  type: ActionType,
  def?: number,
  fort?: string,
) {
  return apply(
    s,
    s.activeSide,
    (a) =>
      a.type === type &&
      (def === undefined || s.cardInstances[a.source]?.definitionId === def) &&
      (fort === undefined || a.payload?.serverId === fort),
  );
}

// The same initial grip contains both hidden resources. The only difference
// between the two games is which one the Runner chooses to install.
export function forecastTwins(
  asset: 545 | 1007 = 545,
  operation: 514 | 727 | 499 = 514,
) {
  const initial = createGameAfterSetup({
    seed: "lion-legal-7",
    matchId: "lion-forecast",
    rulesFormatId: "unlimited",
    agendaPointsToWin: 7,
    corpDeck: {
      ...DEMO_DECKS.demo_corp_001,
      cards: [667, asset, 518, operation].map((id) => ({
        id,
        quantity: id === 667 ? 18 : 9,
      })),
    },
    runnerDeck: {
      ...DEMO_DECKS.demo_runner_001,
      cards: [
        { id: 190, quantity: 22 },
        { id: 198, quantity: 23 },
      ],
    },
  });
  initial.reinforcedWindowHold = { runner: true };
  let s = forecastStep(initial, "mandatory_draw");
  s = forecastStep(s, "install_card", asset, "new_remote");
  if (asset === 545) s = forecastStep(s, "rez_card", asset);
  s = forecastStep(s, "install_card", 667, "new_remote");
  s = forecastStep(forecastStep(s, "gain_credit"), "end_turn");
  function branch(id?: number) {
    let b =
      id === undefined
        ? forecastStep(s, "gain_credit")
        : forecastStep(s, "install_card", id);
    b = forecastStep(b, "start_run", undefined, "r2");
    for (let i = 0; b.run && i < 12; i++) {
      const next = getLegalActions(b, b.activeSide).find((a) =>
        [
          "steal_agenda",
          "access_card",
          "continue_run",
          "decline_rez",
          "pass",
        ].includes(a.type),
      );
      if (!next) throw Error("run stalled");
      b = forecastStep(b, next.type);
    }
    b = forecastStep(forecastStep(b, "end_turn"), "end_turn");
    b = forecastStep(b, "mandatory_draw");
    if (!b.runnerTurnFlags?.stoleAgendaLastTurn)
      throw Error("missing agenda theft");
    return forecastStep(b, "gain_credit");
  }
  function stages(id: number) {
    const before = branch(id);
    const waiting = forecastStep(before, "play_operation", 518);
    let passed = applyChoice(waiting, "runner", "pass");
    if (asset === 1007) passed = forecastStep(passed, "rez_card", asset);
    const final = forecastStep(passed, "gain_credit");
    return { before, waiting, passed, final };
  }
  return { initial, left: stages(190), right: stages(198), control: branch() };
}

// Controlled public counter at the next Runner start, before any tag this turn.
export function traceTagAtTurnExit(state: GameState) {
  const copy = structuredClone(state);
  copy.cardInstances[copy.runner.identity]!.counters = { trace_tag_counter: 1 };
  return copy;
}
