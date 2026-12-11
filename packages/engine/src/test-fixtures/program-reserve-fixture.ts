import { DEMO_DECKS, type GameState, type ServerId } from "@netgrid/shared";
import { getLegalActions } from "../index";
import {
  apply,
  applyChoice,
  applyChoices,
  createMechanicFixtureGameAfterSetup,
  moveRunnerCardToGrip,
  toRunnerTurn,
} from "./mechanic-smoke-fixtures";
import { removeFromAllZones } from "../game/state/zone-mutation";

export function programReserveFixture(
  targetDefinitionId = 227,
  extras: Array<{ id: number; quantity: number }> = [],
  corpExtras: Array<{ id: number; quantity: number }> = [],
) {
  const quantities = new Map<number, number>();
  for (const card of [
    { id: 1221, quantity: 2 },
    { id: targetDefinitionId, quantity: 1 },
    { id: 264, quantity: 3 },
    { id: 595, quantity: 12 },
    ...extras,
  ])
    quantities.set(card.id, (quantities.get(card.id) ?? 0) + card.quantity);
  let state = toRunnerTurn(
    createMechanicFixtureGameAfterSetup({
      seed: "open-program-reserve",
      corpDeck: {
        ...DEMO_DECKS.demo_corp_001,
        cards: [...DEMO_DECKS.demo_corp_001.cards, ...corpExtras],
      },
      runnerDeck: {
        id: "reserve-test",
        name: "Reserve test",
        side: "runner",
        identity: 587,
        cards: [...quantities].map(([id, quantity]) => ({ id, quantity })),
      },
    }),
  );
  state.runner.credits = 30;
  const source = moveRunnerCardToGrip(state, 1221);
  const target = moveRunnerCardToGrip(state, targetDefinitionId);
  removeFromAllZones(state, target);
  state.runner.heap.unshift(target);
  state.cardInstances[target] = {
    ...state.cardInstances[target]!,
    faceup: true,
    rezzed: false,
    zone: { side: "runner", zone: "heap" },
  };
  return { state, source, target };
}

export function installReserveSource(state: GameState, source: string) {
  return apply(
    state,
    "runner",
    (a) => a.type === "install_card" && a.payload?.cardId === source,
  );
}

export function runToReserveChoice(
  state: GameState,
  server: Exclude<ServerId, "new_remote"> = "archives",
) {
  let next = apply(
    state,
    "runner",
    (a) => a.type === "start_run" && a.payload?.serverId === server,
  );
  for (
    let i = 0;
    i < 20 && next.run && !next.run.successful && !next.pendingChoice;
    i++
  ) {
    const a = getLegalActions(next, next.activeSide).find((a) =>
      ["continue_run", "decline_rez", "access_card"].includes(a.type),
    );
    if (!a) throw Error("reserve_fixture_run_action_missing");
    next = apply(next, next.activeSide, (x) => x.actionId === a.actionId);
  }
  return next;
}

export function finishReserveRun(state: GameState) {
  let next = state;
  for (let i = 0; i < 30 && next.run; i++) {
    if (next.pendingChoice)
      next = applyChoice(next, next.pendingChoice.side, "decline");
    else {
      const a = getLegalActions(next, next.activeSide).find((a) =>
        [
          "continue_run",
          "decline_rez",
          "access_card",
          "steal_agenda",
          "no_action",
        ].includes(a.type),
      );
      if (!a)
        throw Error(
          "reserve_fixture_finish_action_missing:" +
            getLegalActions(next, next.activeSide)
              .map((a) => a.type)
              .join(","),
        );
      next = apply(next, next.activeSide, (x) => x.actionId === a.actionId);
    }
  }
  if (next.run) throw Error("reserve_fixture_run_not_finished");
  return next;
}

export function nextRunnerTurn(state: GameState) {
  let next = apply(state, "runner", (a) => a.type === "end_turn");
  for (
    let i = 0;
    i < 50 &&
    (next.activeSide !== "runner" ||
      next.pendingChoice ||
      next.phase !== "runner_action_phase");
    i++
  ) {
    if (next.pendingChoice) {
      const selected = next.pendingChoice.options
        .filter((o) => o.selectable !== false)
        .slice(0, next.pendingChoice.minSelections)
        .map((o) => o.id);
      next = applyChoices(next, next.pendingChoice.side, selected);
    } else {
      next = apply(
        next,
        "corp",
        (a) => a.type === "mandatory_draw" || a.type === "end_turn",
      );
    }
  }
  if (next.pendingChoice?.source === "discard_phase")
    next = applyChoice(
      next,
      next.pendingChoice.side,
      next.pendingChoice.options[0]!.id,
    );
  if (next.activeSide !== "runner")
    throw Error("reserve_fixture_runner_turn_missing");
  return next;
}
