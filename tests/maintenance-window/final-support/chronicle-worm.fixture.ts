import {
  toRunnerTurn,
  v199CardReleaseGame,
  ONR_V1_9_9_CORP_DECK,
  ONR_V1_9_9_RUNNER_DECK,
  installRunnerProgramForTest,
  putCorpRootInRemote,
  putCorpIceOnServer,
  apply,
  applyChoice,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import {
  createGameAfterSetup,
  CURRENT_RULES_BASELINE,
} from "../../../packages/engine/src/index";
import type { GameState } from "../../../packages/shared/src/index";

export function wormEncounter(withAlternative?: { matchId: string }) {
  let state = toRunnerTurn(
    withAlternative
      ? createGameAfterSetup({
          matchId: withAlternative.matchId,
          seed: "corp-defense-aardvark-native",
          baseline: CURRENT_RULES_BASELINE,
          agendaPointsToWin: 7,
          corpDeck: ONR_V1_9_9_CORP_DECK,
          runnerDeck: {
            ...ONR_V1_9_9_RUNNER_DECK,
            cards: [...ONR_V1_9_9_RUNNER_DECK.cards, { id: 243, quantity: 1 }],
          },
        })
      : v199CardReleaseGame("v199-aardvark"),
  );
  state.runner.credits = 20;
  state.corp.credits = 20;
  const wormId = installRunnerProgramForTest(state, 286);
  if (withAlternative) installRunnerProgramForTest(state, 243);
  const aardvarkId = putCorpRootInRemote(state, 561);
  const wallId = putCorpIceOnServer(state, "r1", 491);
  state.cardInstances[wallId] = {
    ...state.cardInstances[wallId]!,
    faceup: true,
    rezzed: true,
  };

  if (withAlternative) putCorpRootInRemote(state, 415);
  state = apply(
    state,
    "runner",
    (action) =>
      action.type === "start_run" && action.payload?.serverId === "r1",
  );
  state = apply(
    state,
    "corp",
    (action) =>
      action.type === "decline_rez" && action.payload?.runRootRezPass !== true,
  );

  return { before: state, wormId, aardvarkId, wallId };
}

export function useWorm(
  state: GameState,
  action: "pump_breaker" | "break_subroutine",
) {
  return apply(
    state,
    "runner",
    (a) =>
      a.type === action &&
      state.cardInstances[String(a.source)]?.definitionId === 286,
  );
}
export function respond(
  state: GameState,
  decision: "decline" | "rez_trash_worm",
) {
  return applyChoice(state, "corp", decision);
}
