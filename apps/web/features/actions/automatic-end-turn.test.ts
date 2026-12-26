import {
  applyMatchActionOffer,
  buildMatchPlayerOffer,
  createGameAfterSetup,
  getPlayerView,
} from "@netgrid/engine";
import { expect, it, vi } from "vitest";
import {
  apply,
  MECHANIC_SMOKE_DECKS,
  moveRunnerCardCopyToGrip,
  toRunnerTurn,
} from "../../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { aubreyFixture } from "../../../../tests/chrysalid-matrix/aubrey-apprentice-cowboy/fixture";
import { automaticEndTurnAction } from "../../app/action-board/automatic-actions";
import type { PlayerView } from "../../lib/presented-player-view";
import { submitAutomaticAction } from "./useAutomaticActions";

function automaticSubmission(
  playerView: PlayerView,
  reinforcedWindowHoldEnabled = false,
) {
  const session = { matchId: "auto-end-turn", side: "runner" as const };
  const submitAction = vi.fn(() => true);
  submitAutomaticAction(
    {
      session,
      payload: { ...session, matchVersion: 1, playerView },
      connection: "online",
      corpRunAutoPassKey: null,
      gameplaySettingsLoaded: true,
      reinforcedWindowHoldEnabled,
      autoCorpMandatoryDrawEnabled: false,
      autoEndTurnEnabled: true,
      autoDiscardEnabled: false,
      overlays: {},
      activeDiscardChoice: null,
      selectedDiscardOptionIds: [],
      submitAction,
      submitChoiceOptions: vi.fn(),
    },
    { current: null },
  );
  return submitAction;
}

it("leaves all three Chiba loans installed until the Runner chooses what to do", () => {
  const { runner, corp } = MECHANIC_SMOKE_DECKS.globalModifiers;
  let state = toRunnerTurn(
    createGameAfterSetup({
      seed: "auto-end-turn-loans",
      runnerDeck: { ...runner, cards: [{ id: 380, quantity: 45 }] },
      corpDeck: corp,
    }),
  );
  state.runner.clicks = 3;
  const credits = state.runner.credits;
  for (let i = 0; i < 3; i++) {
    const id = moveRunnerCardCopyToGrip(state, 380);
    state = apply(
      state,
      "runner",
      (a) => a.type === "install_card" && a.source === id,
    );
  }
  const native = getPlayerView(state, "runner");
  const view = buildMatchPlayerOffer(native);
  const loans = view.legalActions.filter(
    (a) =>
      a.payload?.cardImplementationLifecycleAction === "end_of_runner_turn",
  );
  expect(loans).toHaveLength(3);
  const end = view.legalActions.find(
    (a) => a.type === "end_turn" && a.source === "game_rule",
  )!;
  expect(automaticSubmission(view)).not.toHaveBeenCalled();
  expect(automaticSubmission(native)).not.toHaveBeenCalled();
  expect(
    automaticEndTurnAction(view, [end, ...loans], "runner"),
  ).toBeUndefined();
  expect(automaticEndTurnAction(view, [loans[0]!], "runner")).toBeUndefined();

  const result = applyMatchActionOffer(state, {
    matchId: state.matchId,
    side: "runner",
    actionId: end.actionId,
    clientKnownStateVersion: state.stateVersion,
    clientKnownMatchVersion: 1,
    idempotencyKey: "keep-loans",
  });
  if (!result.ok) throw Error(result.error.message);
  expect(result.state.activeSide).toBe("corp");
  expect(result.state.runner.rig.resources).toEqual(state.runner.rig.resources);
  expect(result.state.runner.credits).toBe(credits + 36);
});

it("waits for the Runner to choose Aubrey's paid runs and ends automatically when unaffordable", () => {
  const offered = (credits: number) =>
    buildMatchPlayerOffer(
      getPlayerView(aubreyFixture({ credits }).state, "runner"),
    );
  const funded = offered(2);
  expect(
    funded.legalActions.some(
      (a) => a.payload?.runnerEndRunPairAction === "begin",
    ),
  ).toBe(true);
  expect(automaticSubmission(funded)).not.toHaveBeenCalled();

  const short = offered(1);
  expect(automaticSubmission(short, true)).not.toHaveBeenCalled();
  const submit = automaticSubmission(short);
  expect(submit).toHaveBeenCalledExactlyOnceWith(
    expect.objectContaining({ type: "end_turn", source: "game_rule" }),
    { confirmationAudio: false },
  );
});
