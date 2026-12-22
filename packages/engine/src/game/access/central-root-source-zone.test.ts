import type { GameState, Side } from "@netgrid/shared";
import { describe, expect, it } from "vitest";
import {
  applyMatchActionOffer,
  buildMatchPlayerOffer,
  getPlayerView,
  hashState,
  replayEvents,
  validateGameState,
} from "../../index";
import {
  MECHANIC_SMOKE_GAMES,
  apply,
  keepOnlyCorpHqCards,
  moveCorpCardToHq,
  putCorpCardOnTopOfRd,
  putCorpRootInRemote,
  removeEverywhere,
  toRunnerTurn,
} from "../../test-fixtures/mechanic-smoke-fixtures";

const TRACE_UPGRADE = 584;

function zeroBid(state: GameState, side: Side) {
  const view = getPlayerView(state, side);
  const choice = view.pendingChoice!;
  expect(choice).toMatchObject({
    side,
    stateVersion: state.stateVersion,
    kind: "bid_amount",
    source: `trace:${state.trace!.traceId}`,
  });
  const offer = buildMatchPlayerOffer(view);
  const numberedChoice = offer.pendingChoice!;
  const action = offer.legalActions.find((a) => a.type === "resolve_choice")!;
  const option = numberedChoice.options.find((item) => item.value === 0)!;
  const submission = {
    matchId: state.matchId,
    side,
    actionId: action.actionId,
    clientKnownStateVersion: state.stateVersion,
    clientKnownMatchVersion: 1,
    idempotencyKey: `root-trace-${side}-${state.stateVersion}`,
    selectedChoices: {
      choiceId: numberedChoice.choiceId,
      selectedOptionIds: [option.id],
    },
  };
  const opponent = side === "corp" ? "runner" : "corp";
  const opponentView = getPlayerView(state, opponent);
  expect(opponentView.pendingChoice).toBeUndefined();
  expect(buildMatchPlayerOffer(opponentView).pendingChoice).toBeUndefined();
  expect(
    applyMatchActionOffer(state, { ...submission, side: opponent }).ok,
  ).toBe(false);
  const result = applyMatchActionOffer(state, submission);
  if (!result.ok) throw Error(result.error.message);
  return result.state;
}

function expectReplay(initial: GameState, final: GameState) {
  const replay = replayEvents(
    initial,
    final.eventLog.slice(initial.eventLog.length),
  );
  expect(replay.ok).toBe(true);
  expect(hashState(replay.state)).toBe(hashState(final));
}

describe("installed access source zones (SP-781, P637 D10 regression)", () => {
  it.each(["hq", "rd", "r1"] as const)(
    "executes the canonical installed trace from the %s root",
    (serverId) => {
      let state = toRunnerTurn(
        MECHANIC_SMOKE_GAMES.assetNodeEffects(`deep637-root-${serverId}`),
      );
      const id = putCorpRootInRemote(state, TRACE_UPGRADE);
      removeEverywhere(state, id);
      const server = state.corp.servers.find((s) => s.id === serverId)!;
      server.root.push(id);
      state.cardInstances[id] = {
        ...state.cardInstances[id]!,
        zone: { side: "corp", zone: "serverRoot", serverId },
        rezzed: true,
        faceup: true,
      };
      expect(validateGameState(state).ok).toBe(true);
      const initial = structuredClone(state);

      state = apply(
        state,
        "runner",
        (a) => a.type === "start_run" && a.payload?.serverId === serverId,
      );
      const beforeAccess = state;
      state = apply(state, "runner", (a) => a.type === "access_card");

      expect(state.run?.accessedCardId).toBe(id);
      expect(state.run?.attackedServerId).toBe(serverId);
      expect(state.trace).toMatchObject({
        traceLimit: 10,
        sourceDefinitionId: TRACE_UPGRADE,
        sourceCardInstanceId: id,
        status: "corp_bid",
        returnPhase: "run",
        returnTimingPoint: "access.resolve_card",
        returnActiveSide: "runner",
      });
      const consumed = state.run!.turbeauAccessTraceConsumedByServer!;
      expect(consumed).toEqual({ [serverId]: [id] });
      expect(state.runner.tags).toBe(initial.runner.tags);
      state = zeroBid(state, "corp");
      expect(state.runner.tags).toBe(initial.runner.tags);
      state = zeroBid(state, "runner");
      expect(state.runner.tags).toBe(initial.runner.tags + 1);
      expect(state.trace).toBeUndefined();
      expect(state.run?.turbeauAccessTraceConsumedByServer).toEqual(consumed);
      expect(state.run?.accessedCardId).toBe(id);
      expect(state.pendingChoice).toBeUndefined();
      expect(validateGameState(state).ok).toBe(true);
      expectReplay(initial, state);

      if (serverId === "hq") {
        // Controlled re-entry: retain only the native consumption receipt in
        // the same pre-access run. No claim that normal access offers a repeat.
        const alreadyConsumed = structuredClone(beforeAccess);
        alreadyConsumed.run!.turbeauAccessTraceConsumedByServer =
          structuredClone(consumed);
        expect(validateGameState(alreadyConsumed).ok).toBe(true);
        const repeated = apply(
          alreadyConsumed,
          "runner",
          (a) => a.type === "access_card",
        );
        expect(repeated.run?.accessedCardId).toBe(id);
        expect(repeated.trace).toBeUndefined();
        expect(repeated.pendingChoice).toBeUndefined();
        expect(repeated.runner.tags).toBe(alreadyConsumed.runner.tags);
        expect(repeated.run?.turbeauAccessTraceConsumedByServer).toEqual(
          consumed,
        );
        expectReplay(alreadyConsumed, repeated);
      }
    },
  );

  it.each(["hq", "rd"] as const)(
    "does not activate the installed-only trace from an uninstalled %s card",
    (serverId) => {
      let state = toRunnerTurn(
        MECHANIC_SMOKE_GAMES.assetNodeEffects(
          `deep637-uninstalled-${serverId}`,
        ),
      );
      const id =
        serverId === "hq"
          ? moveCorpCardToHq(state, TRACE_UPGRADE)
          : putCorpCardOnTopOfRd(state, TRACE_UPGRADE);
      if (serverId === "hq") keepOnlyCorpHqCards(state, [id]);
      expect(state.cardInstances[id]?.zone).toEqual({
        side: "corp",
        zone: serverId,
      });
      const initial = state;
      state = apply(
        state,
        "runner",
        (a) => a.type === "start_run" && a.payload?.serverId === serverId,
      );
      state = apply(state, "runner", (a) => a.type === "access_card");
      expect(state.run?.accessedCardId).toBe(id);
      expect(state.trace).toBeUndefined();
      expect(state.runner.tags).toBe(initial.runner.tags);
      expect(state.run?.turbeauAccessTraceConsumedByServer).toBeUndefined();
      expect(validateGameState(state).ok).toBe(true);
      expectReplay(initial, state);
    },
  );
});
