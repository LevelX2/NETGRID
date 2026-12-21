import type { GameState, PlayerAction, Side } from "@netgrid/shared";
import { expect, it } from "vitest";
import {
  applyAction,
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
  validateGameState,
} from "../index";
import { addCorpCardToHqForTest } from "../test-fixtures/index-test-helpers";
import {
  boltHole,
  prepareHiddenScore,
  scoreWithHidden,
} from "../../../../tests/cards/negotiated-exchange/score-interrupt-fixture";

const vault = 1003;
const operationDefinition = 502;
const pick = (
  state: GameState,
  side: Side,
  selectedOptionIds: string[],
): PlayerAction => {
  const action = getLegalActions(state, side).find(
    (a) => a.type === "resolve_choice",
  );
  const choice = state.pendingChoice;
  if (!action || !choice) throw Error(`Missing choice for ${side}`);
  return {
    matchId: state.matchId,
    actionId: action.actionId,
    side,
    clientKnownStateVersion: state.stateVersion,
    selectedChoices: { choiceId: choice.choiceId, selectedOptionIds },
  };
};
function apply(state: GameState, action: PlayerAction): GameState {
  const result = applyAction(state, action);
  if (!result.ok) throw Error(`${result.error.code}: ${result.error.message}`);
  expect(result.state.stateVersion).toBe(state.stateVersion + 1);
  expect(validateGameState(result.state).ok).toBe(true);
  return result.state;
}
function rejects(state: GameState, action: PlayerAction) {
  const hash = hashState(state);
  expect(applyAction(state, action).ok).toBe(false);
  expect(hashState(state)).toBe(hash);
}

function fixture(delayed: boolean) {
  const { state, agenda } = prepareHiddenScore(
    boltHole,
    vault,
    delayed ? 6 : 5,
  );
  state.cardInstances[agenda]!.advancementCounters = 5;
  const operation = addCorpCardToHqForTest(
    state,
    operationDefinition,
    "vault-operation",
  );
  return { state, agenda, operation };
}

it.each([false, true])(
  "binds the Vault bonus to one score and one choice (Runner pass: %s)",
  (delayed) => {
    const { state, agenda, operation } = fixture(delayed);
    const score = scoreWithHidden(state, agenda);
    const scoreVersion = state.stateVersion + 1;
    expect(score.cardInstances[agenda]?.scoredAtStateVersion).toBe(
      scoreVersion,
    );
    let hosting = score;
    if (delayed) {
      expect(score.pendingChoice?.options.map((o) => o.id)).toEqual(["pass"]);
      expect(getPlayerView(score, "corp").pendingChoice).toBeUndefined();
      const pass = pick(score, "runner", ["pass"]);
      rejects(score, { ...pass, clientKnownStateVersion: state.stateVersion });
      hosting = apply(score, pass);
      rejects(hosting, pass);
      rejects(hosting, {
        ...pass,
        clientKnownStateVersion: hosting.stateVersion,
      });
    }
    expect(hosting.pendingChoice).toMatchObject({
      source: "scored_agenda.host_operations",
      sourceCardInstanceId: agenda,
      side: "corp",
      stateVersion: scoreVersion + Number(delayed),
      scoredAgendaHostOperations: {
        scoreVersion,
        agendaId: agenda,
        maximum: 1,
      },
    });
    expect(getPlayerView(hosting, "runner").pendingChoice).toBeUndefined();
    expect(
      JSON.stringify(
        getPlayerView(hosting, "runner").publicEvents.at(-1)?.publicPayload,
      ),
    ).not.toContain(operation);
    const host = pick(hosting, "corp", [`host:${operation}`]);
    const wrongVersion = structuredClone(hosting);
    wrongVersion.pendingChoice!.scoredAgendaHostOperations!.scoreVersion -= 1;
    rejects(wrongVersion, host);

    const done = apply(hosting, host);
    expect(done.cardInstances[operation]).toMatchObject({
      faceup: false,
      hostedOn: agenda,
      scoredAgendaHostedOperation: true,
      zone: { zone: "set_aside", visibilitySide: "corp" },
    });
    expect(done.corp.hq).not.toContain(operation);
    expect(done.pendingChoice).toBeUndefined();
    for (const side of ["corp", "runner"] as const) {
      expect(
        getPlayerView(done, side).publicEvents.at(-1)?.publicPayload,
      ).toMatchObject({
        scoredAgendaHostedOperationStage: "stored",
        scoredAgendaHostedOperationHostDefinitionId: vault,
        scoredAgendaHostedOperationCount: 1,
        scoredAgendaHostedOperationDefinitionIds: String(operationDefinition),
      });
    }
    rejects(done, host);
    const replay = replayEvents(
      state,
      done.eventLog.slice(state.eventLog.length),
    );
    expect(replay.ok && hashState(replay.state)).toBe(hashState(done));
  },
);

it("rejects a Runner response rebound to another copy or to the wrong score version", () => {
  const { state, agenda } = fixture(true);
  const unrelated = addCorpCardToHqForTest(state, vault, "other-vault");
  state.corp.hq = state.corp.hq.filter((id) => id !== unrelated);
  state.corp.scoreArea.push(unrelated);
  Object.assign(state.cardInstances[unrelated]!, {
    zone: { side: "corp", zone: "scoreArea" },
    faceup: true,
    rezzed: true,
    scoredAtStateVersion: state.stateVersion + 1,
  });
  const score = scoreWithHidden(state, agenda);
  const pass = pick(score, "runner", ["pass"]);
  const foreign = structuredClone(score);
  foreign.pendingChoice!.scoredAgendaRunnerResponse!.agendaBefore.instanceId =
    unrelated;
  rejects(foreign, pass);
  const wrongVersion = structuredClone(score);
  wrongVersion.cardInstances[agenda]!.scoredAtStateVersion =
    score.stateVersion - 1;
  rejects(wrongVersion, pass);
});

it("accepts the deferred pass on a winning score without prolonging the terminal game", () => {
  const { state, agenda } = fixture(true);
  state.corpBonusAgendaPoints = state.agendaPointsToWin - 2;
  const score = scoreWithHidden(state, agenda);
  expect(score.winner ?? null).toBeNull();
  const done = apply(score, pick(score, "runner", ["pass"]));
  expect(done).toMatchObject({
    winner: "corp",
    gameEndReason: "agenda_points",
  });
  expect(done.pendingChoice).toBeUndefined();
  expect(done.cardInstances[agenda]?.scoredAtStateVersion).toBe(
    score.stateVersion,
  );
  const replay = replayEvents(
    state,
    done.eventLog.slice(state.eventLog.length),
  );
  expect(replay.ok && hashState(replay.state)).toBe(hashState(done));
});
