import {
  createGameAfterSetup,
  getLegalActions,
} from "../../../packages/engine/src/index";
import {
  apply,
  MECHANIC_SMOKE_DECKS,
  moveRunnerCardToGrip,
  putCorpIceOnServer,
  putCorpIceCopyOnServer,
  setCardCounterForTest,
  sourceDefinition,
  mustAction,
  toRunnerTurn,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import {
  addCorpCardToHqForTest,
  continueRunAction,
  enterEncounterFromMovementWindow,
} from "../../../packages/engine/src/test-fixtures/index-test-helpers";

/** Synthetic starting layout, genuine native resolution/offer; shared by the narrow Engine, AI and Web contract proofs. */
export function nativeVirizzMultiBreak(marks: number) {
  // Synthetic initial board; all surcharge producing subroutines, payment and replay are native.
  let state = toRunnerTurn(
    createGameAfterSetup({
      seed: "native-two-virizz-multibreak",
      runnerDeck: {
        ...MECHANIC_SMOKE_DECKS.globalModifiers.runner,
        id: "native-multi-master-key",
        cards: [
          { id: 665, quantity: 1 },
          ...MECHANIC_SMOKE_DECKS.globalModifiers.runner.cards,
        ],
      },
      corpDeck: {
        ...MECHANIC_SMOKE_DECKS.globalModifiers.corp,
        id: "native-double-virizz",
        cards: [
          { id: 489, quantity: 2 },
          { id: 442, quantity: 1 },
          { id: 1128, quantity: 1 },
          ...MECHANIC_SMOKE_DECKS.globalModifiers.corp.cards,
        ],
      },
      agendaPointsToWin: 7,
    }),
  );
  state.runner.credits = 40;
  state.runner.clicks = 4;
  state.runner.memoryLimit = 4;
  state.corp.credits = 40;
  moveRunnerCardToGrip(state, 665);
  const scanner = putCorpIceOnServer(state, "rd", 442);
  const maze = putCorpIceOnServer(state, "rd", 1128);
  const first = putCorpIceOnServer(state, "rd", 489);
  const second = putCorpIceCopyOnServer(state, "rd", 489);
  if (first === second) throw Error("missing second Virizz fixture");
  state = apply(
    state,
    "runner",
    (a) => a.type === "install_card" && sourceDefinition(state, a) === 665,
  );
  const key = state.runner.rig.programs.find(
    (id) => state.cardInstances[id]!.definitionId === 665,
  )!;
  if (marks) setCardCounterForTest(state, key, "rip", marks); // synthetic starting counter, not a resolved surcharge
  addCorpCardToHqForTest(state, 1037, "countertrace-spike");
  state.traceRulesProfile = "modern_open";
  const initial = structuredClone(state);
  const replayStart = state.eventLog.length;
  state = apply(
    state,
    "runner",
    (a) => a.type === "start_run" && a.payload?.serverId === "rd",
  );
  for (const source of [second, first, maze]) {
    state = enterEncounterFromMovementWindow(state);
    state = apply(
      state,
      "corp",
      (a) => a.type === "rez_ice" && a.source === source,
    );
    state = enterEncounterFromMovementWindow(state);
    state = continueRunAction(state);
    state = continueRunAction(state);
  }
  state = enterEncounterFromMovementWindow(state);
  state = apply(
    state,
    "corp",
    (a) => a.type === "rez_ice" && a.source === scanner,
  );
  state = enterEncounterFromMovementWindow(state);
  for (
    let pumps = 0;
    pumps < 3 &&
    !getLegalActions(state, "runner").some(
      (a) => a.type === "break_subroutine" && a.subroutineIndexes?.length === 3,
    );
    pumps++
  )
    state = apply(state, "runner", (a) => a.type === "pump_breaker");
  const chosen = mustAction(
    state,
    "runner",
    (a) => a.type === "break_subroutine" && a.subroutineIndexes?.length === 3,
  );
  return { state, initial, replayStart, chosen, first, second, maze, scanner };
}
