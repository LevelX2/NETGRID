import { afterEach, expect, it } from "vitest";
import {
  applyAction,
  buildMatchPlayerOffer,
  createGameAfterSetup,
  CURRENT_RULES_BASELINE,
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
} from "@netgrid/engine";
import {
  installRunnerProgramForTest,
  ONR_V1_9_9_CORP_DECK,
  putCorpIceOnServer,
  putCorpRootInRemote,
  toRunnerTurn,
  ONR_V1_9_9_RUNNER_DECK,
} from "../../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import type {
  GameState,
  LegalAction,
  PlayerAction,
  Side,
} from "@netgrid/shared";
import { chooseCorpAction } from "../../index";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";

afterEach(resetResidentPlanPortfolioMemory);

function offer(
  state: GameState,
  side: Side,
  accept: (a: LegalAction) => boolean,
) {
  const found = getLegalActions(state, side).find(accept);
  if (!found)
    throw Error(`fixture missing current ${side} offer: ${state.timingPoint}`);
  return found;
}

function apply(
  state: GameState,
  action: LegalAction,
  choices?: PlayerAction["selectedChoices"],
) {
  const result = applyAction(state, {
    matchId: state.matchId,
    side: action.side,
    actionId: action.actionId,
    clientKnownStateVersion: state.stateVersion,
    idempotencyKey: `aardvark-native-${state.stateVersion}`,
    ...(choices ? { selectedChoices: choices } : {}),
  });
  if (!result.ok) throw Error(JSON.stringify(result.error));
  return result.state;
}

function fixture(alternateBreaker: boolean) {
  let state = toRunnerTurn(
    createGameAfterSetup({
      seed: "corp-defense-aardvark-native",
      baseline: CURRENT_RULES_BASELINE,
      agendaPointsToWin: 7,
      corpDeck: ONR_V1_9_9_CORP_DECK,
      runnerDeck: {
        ...ONR_V1_9_9_RUNNER_DECK,
        cards: [...ONR_V1_9_9_RUNNER_DECK.cards, { id: 243, quantity: 1 }],
      },
    }),
  );
  state.runner.credits = 20;
  state.corp.credits = 20;
  const worm = installRunnerProgramForTest(state, 286);
  const alternate = alternateBreaker
    ? installRunnerProgramForTest(state, 243)
    : undefined;
  const aardvark = putCorpRootInRemote(state, 561);
  const wall = putCorpIceOnServer(state, "r1", 491);
  state.cardInstances[wall]!.faceup = true;
  state.cardInstances[wall]!.rezzed = true;
  putCorpRootInRemote(state, 415);
  const start = structuredClone(state);
  state = apply(
    state,
    offer(
      state,
      "runner",
      (a) => a.type === "start_run" && a.payload?.serverId === "r1",
    ),
  );
  state = apply(
    state,
    offer(
      state,
      "corp",
      (a) => a.type === "decline_rez" && a.payload?.runRootRezPass !== true,
    ),
  );
  state = apply(
    state,
    offer(
      state,
      "runner",
      (a) => a.type === "pump_breaker" && a.payload?.breakerId === worm,
    ),
  );
  return { state, start, worm, aardvark, wall, alternate };
}

it.each([true, false])(
  "prepares a free Worm lock only when the active wall then stops access (alternate: %s)",
  (alternate) => {
    const { start, aardvark, worm } = fixture(alternate);
    const approach = apply(
      start,
      offer(
        start,
        "runner",
        (a) => a.type === "start_run" && a.payload?.serverId === "r1",
      ),
    );
    const input = buildAiDecisionInput(approach, "corp", {
      difficulty: "hard",
      ownDeckSnapshot: {
        deckSnapshotId: ONR_V1_9_9_CORP_DECK.id,
        side: "corp",
        cards: ONR_V1_9_9_CORP_DECK.cards.map((card) => ({
          cardId: card.id,
          quantity: card.quantity,
        })),
      },
    });
    const result = chooseCorpAction(input);
    const chosen = offer(
      approach,
      "corp",
      (a) => a.actionId === result.actionId,
    );
    expect(chosen.type === "rez_card" && chosen.source === aardvark).toBe(
      !alternate,
    );
    if (!alternate) {
      const after = apply(approach, chosen);
      expect(after.corp.credits).toBe(start.corp.credits);
      expect(after.runner.rig.programs).toContain(worm);
      expect(after.cardInstances[aardvark]!.rezzed).toBe(true);
      const replay = replayEvents(
        start,
        after.eventLog.slice(start.eventLog.length),
      );
      expect(replay.actualFinalStateHash).toBe(hashState(after));
    }
  },
);

it.each([true, false])(
  "binds the private paid Worm interruption through Defense (alternate breaker: %s)",
  (alternateBreaker) => {
    const { state, start, worm, aardvark, wall, alternate } =
      fixture(alternateBreaker);
    const shouldRez = !alternateBreaker;
    const view = getPlayerView(state, "corp");
    const q = view.pendingChoice!.options.find(
      (o) => o.id === "rez_trash_worm",
    )!.corpAardvarkInterceptionQuote!;
    const wormRef = state.cardInstances[worm]!.publicInstallation;
    expect(wormRef).toBeDefined();
    expect(wormRef).not.toBe(worm);
    expect(
      view.opponent.rig?.find((card) => card.instanceId === wormRef),
    ).toMatchObject({ definitionId: 286 });
    expect(q).toMatchObject({
      stateVersion: state.stateVersion,
      runId: state.run!.runId,
      serverId: "r1",
      sourceId: aardvark,
      iceId: wall,
      breakerId: wormRef,
      payableWithCredits: true,
      interruptsStopBreak: shouldRez,
      rezCredits: 0,
    });
    // The suspended Worm pump cost 3; that is not Aardvark's price.
    expect(state.runner.credits).toBe(17);
    expect(
      buildMatchPlayerOffer(view).pendingChoice!.options[0],
    ).not.toHaveProperty("corpAardvarkInterceptionQuote");
    expect(getPlayerView(state, "runner").pendingChoice).toBeUndefined();
    const input = buildAiDecisionInput(state, "corp", {
      difficulty: "hard",
      eventTail: state.eventLog,
      ownDeckSnapshot: {
        deckSnapshotId: ONR_V1_9_9_CORP_DECK.id,
        side: "corp",
        cards: ONR_V1_9_9_CORP_DECK.cards.map((card) => ({
          cardId: card.id,
          quantity: card.quantity,
        })),
      },
    });
    const d = chooseCorpAction(input);
    const pf = d.decisionDebug?.planFirstDecision;
    expect(pf?.selectedPlan?.moduleId).toBe("corp.defend_servers");
    expect(pf?.route).toMatchObject({
      actionId: q.actionId,
      planInstanceId: pf?.selectedStep?.planInstanceId,
      stepId: pf?.selectedStep?.stepId,
      stateVersion: state.stateVersion,
    });
    expect(d.actionId).toBe(q.actionId);
    expect(d.selectedChoices).toMatchObject({
      choiceId: q.choiceId,
      selectedOptionIds: [shouldRez ? "rez_trash_worm" : "decline"],
    });
    const resolved = apply(
      state,
      offer(state, "corp", (a) => a.actionId === q.actionId),
      d.selectedChoices,
    );
    expect(resolved.cardInstances[aardvark]!.rezzed).toBe(shouldRez);
    expect(resolved.runner.heap.includes(worm)).toBe(shouldRez);
    expect(resolved.runner.credits).toBe(state.runner.credits);
    expect(resolved.corp.credits).toBe(
      state.corp.credits - (shouldRez ? q.rezCredits : 0),
    );
    const continuation = getLegalActions(resolved, "runner");
    if (alternate)
      expect(
        continuation.some(
          (a) =>
            a.type === "break_subroutine" && a.payload?.breakerId === alternate,
        ),
      ).toBe(true);
    expect(
      continuation.some(
        (a) => a.type === "break_subroutine" && a.payload?.breakerId === worm,
      ),
    ).toBe(!shouldRez);
    const replay = replayEvents(
      start,
      resolved.eventLog.slice(start.eventLog.length),
    );
    expect(replay.ok).toBe(true);
    expect(hashState(replay.state)).toBe(hashState(resolved));
  },
);
