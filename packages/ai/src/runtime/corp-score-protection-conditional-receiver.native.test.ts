import { expect, it } from "vitest";
import {
  createGameAfterSetup,
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
  validateGameState,
} from "@netgrid/engine";
import { DEMO_DECKS, type GameState } from "@netgrid/shared";
import {
  apply,
  moveRunnerCardToGrip,
  putCorpIceOnServer,
  toRunnerTurnFromCorpMain,
  toCorpTurnFromRunnerMain,
} from "../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import { assessCorpScoreProtection } from "./corp-score-protection-assessment";

// Synthetic setup of legal installed cards and existing wear; all quote facts,
// subsequent actions and receipt costs are produced by the real Engine.
function fixture(reusable: boolean) {
  const runnerIds = [358, 1220, 713, ...(reusable ? [1322] : [])];
  let state = createGameAfterSetup({
    seed: `synthetic-conditional-receiver-${reusable}`,
    corpDeck: {
      ...DEMO_DECKS.demo_corp_001,
      cards: [
        ...DEMO_DECKS.demo_corp_001.cards,
        { id: 491, quantity: 1 },
        { id: 619, quantity: 1 },
      ],
    },
    runnerDeck: {
      ...DEMO_DECKS.demo_runner_001,
      cards: [
        ...DEMO_DECKS.demo_runner_001.cards,
        ...runnerIds.map((id) => ({ id, quantity: 1 })),
      ],
    },
  });
  state = apply(state, "corp", (a) => a.type === "mandatory_draw");
  const inner = putCorpIceOnServer(state, "hq", 491),
    outer = putCorpIceOnServer(state, "hq", 619);
  for (const id of [inner, outer]) {
    const c = state.cardInstances[id]!;
    c.rezzed = true;
    c.faceup = true;
    c.counters = { strain: 1 };
  }
  state = toRunnerTurnFromCorpMain(state);
  state.runner.credits = 60;
  const sources = new Map<number, string>();
  for (const def of runnerIds) {
    const id = moveRunnerCardToGrip(state, def);
    state = apply(
      state,
      "runner",
      (a) => a.type === "install_card" && a.source === id,
    );
    sources.set(def, id);
  }
  // New ordinary Runner turn after real installation, no extra action granted.
  state = toCorpTurnFromRunnerMain(state);
  state = toRunnerTurnFromCorpMain(state);
  if (reusable)
    state.cardInstances[sources.get(1322)!]!.counters = { strain: 5 };
  state.runner.credits = reusable ? 3 : 20;
  expect(validateGameState(state)).toEqual({ ok: true, errors: [] });
  const view = getPlayerView(state, "corp");
  const rig = view.opponent.rig!;
  const server = view.servers.find((s) => s.id === "hq")!;
  const dummy = rig.find((c) => c.definitionId === 1220)!;
  const keen = rig.find((c) => c.definitionId === 713)!;
  for (const ice of server.ice)
    expect(ice.effectiveRunQuote?.conditionalIcebreakerStrength).toMatchObject({
      sourceCardInstanceIds: [keen.instanceId],
      contributions: expect.arrayContaining([
        {
          sourceCardInstanceId: keen.instanceId,
          targetCardInstanceId: dummy.instanceId,
          amount: 2,
        },
      ]),
    });
  const input = {
    serverIce: server.ice,
    runnerRig: rig,
    runnerCredits: view.opponent.credits,
    maximumRunnerAccessSuccessProbability: { numerator: 0, denominator: 1 },
  };
  return { state, inner, outer, sources, input, dummy };
}
function advanceToEncounter(state: GameState, target: string): GameState {
  for (let i = 0; i < 6; i++) {
    if (
      state.run?.phase === "encounter_ice" &&
      state.run.encounteredIceId === target
    )
      return state;
    const side = state.activeSide;
    state = apply(state, side, (a) => a.type === "continue_run");
  }
  throw Error("fixture encounter not reached");
}
it.each([true, false])(
  "keeps authoritative conditional recipients separate from consumed path rig (%s)",
  (reusable) => {
    const f = fixture(reusable);
    const a = assessCorpScoreProtection(f.input);
    expect(a).toMatchObject({
      knowledge: "known",
      protectsScore: !reusable,
      runnerAccessSuccessProbability: {
        numerator: reusable ? 1 : 0,
        denominator: 1,
      },
    });
    if (reusable) {
      expect(a).toMatchObject({ runnerCreditsRemainingOnBestAccessPath: 0 });
      // Actual controlled native alternative: spend Dummy once on outer ICE,
      // then Prometheus only on inner ICE. Initial quote remains observational.
      let state = apply(
        f.state,
        "runner",
        (a) => a.type === "start_run" && a.payload?.serverId === "hq",
      );
      state = advanceToEncounter(state, f.outer);
      state = apply(
        state,
        "runner",
        (a) =>
          a.type === "break_subroutine" && a.source === f.sources.get(1220),
      );
      expect(state.runner.heap).toContain(f.sources.get(1220));
      expect(state.runner.credits).toBe(1);
      state = apply(state, "runner", (a) => a.type === "continue_run");
      state = advanceToEncounter(state, f.inner);
      expect(
        getLegalActions(state, "runner").some(
          (a) =>
            a.type === "break_subroutine" && a.source === f.sources.get(1220),
        ),
      ).toBe(false);
      state = apply(
        state,
        "runner",
        (a) =>
          a.type === "break_subroutine" && a.source === f.sources.get(1322),
      );
      expect(state.runner.credits).toBe(0);
      expect(state.run?.brokenSubroutineIndexes).toEqual([0]);
      state = apply(state, "runner", (a) => a.type === "continue_run");
      expect(
        replayEvents(f.state, state.eventLog.slice(f.state.eventLog.length)),
      ).toMatchObject({ ok: true, actualFinalStateHash: hashState(state) });
    }
    // Synthetic malformed public fact: a receiver truly absent from its original
    // authoritative rig must remain an error, not be silently ignored.
    expect(() =>
      assessCorpScoreProtection({
        ...f.input,
        runnerRig: f.input.runnerRig.filter(
          (c) => c.instanceId !== f.dummy.instanceId,
        ),
      }),
    ).toThrow("conditional_icebreaker_strength_receiver_missing");
  },
);
