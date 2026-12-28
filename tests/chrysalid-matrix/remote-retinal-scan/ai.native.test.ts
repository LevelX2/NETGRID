import { afterEach, expect, it } from "vitest";
import {
  applyAction,
  getLegalActions,
} from "../../../packages/engine/src/index";
import {
  buildAiDecisionInput,
  type AiDecisionInputWithDeckCapabilities,
} from "../../../packages/ai/src/runtime/ai-decision-input";
import { chooseAiAction } from "../../../packages/ai/src/ai-runtime-public-entrypoints";
import { resetResidentPlanPortfolioMemory } from "../../../packages/ai/src/plans/resident-plan-portfolio-memory";
import { removeFromAllZones } from "../../../packages/engine/src/game/state/zone-mutation";
import {
  moveCorpCardToHq,
  toRunnerTurnFromCorpMain,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import {
  fixture,
  main,
  accessSource,
  finishRun,
  apply,
  offer,
  assertReplay,
  corpDeck,
} from "./fixture";
import {
  DEMO_DECKS,
  type GameState,
  type Side,
} from "../../../packages/shared/src/index";

afterEach(resetResidentPlanPortfolioMemory);
function inputFor(state: GameState, side: Side) {
  const deck = side === "corp" ? corpDeck : DEMO_DECKS.demo_runner_001;
  return buildAiDecisionInput(state, side, {
    difficulty: "hard",
    decisionId: "retinal-native-" + state.stateVersion,
    ownDeckSnapshot: {
      deckSnapshotId: deck.id,
      side,
      cards: deck.cards.map((c) => ({ cardId: c.id, quantity: c.quantity })),
    },
  });
}
function decide(state: GameState, side: Side, ambushIntent = false) {
  const input = inputFor(state, side);
  if (ambushIntent)
    (input as AiDecisionInputWithDeckCapabilities).ownCorpStrategicIntent = {
      schemaVersion: "corp-strategic-intent-profile-v1",
      side: "corp",
      source: {
        deckStrategyProfile: "ai_internal_strategy_profile",
        deckCapabilities: "ai_internal",
        strategicIntentState: "strategic_intent_state_v1",
        plannerEffect: "runtime_projection",
      },
      primaryWinIntent: "corp.punish_runner",
      scorePlan: [],
      defensePlan: [],
      economyPlan: [],
      enginePlan: [],
      punishPlan: ["corp.ambush_bluff"],
      riskProfile: [],
      rejectedIntents: [],
      confidence: "high",
      evidence: ["fixture_ambush_intent"],
    };
  const original = structuredClone(input);
  const decision = chooseAiAction(input);
  expect(input).toEqual(original);
  expect(decision.fallbackUsed).toBe(false);
  expect(decision.timeoutUsed).toBe(false);
  const action = input.legalActions.find(
    (a) => a.actionId === decision.actionId,
  )!;
  expect(action).toBeDefined();
  const result = applyAction(state, {
    matchId: state.matchId,
    side,
    actionId: decision.actionId!,
    clientKnownStateVersion: state.stateVersion,
    ...(decision.selectedChoices
      ? { selectedChoices: decision.selectedChoices }
      : {}),
  });
  if (!result.ok) throw Error(JSON.stringify(result.error));
  const debug = decision.decisionDebug!.planFirstDecision!;
  expect(debug.route).toMatchObject({
    actionId: decision.actionId,
    stateVersion: state.stateVersion,
    planInstanceId: debug.selectedStep!.planInstanceId,
    stepId: debug.selectedStep!.stepId,
  });
  return { state: result.state, action, decision };
}

it.each([false, true])(
  "native Ambush compares repeated attacks with free central retention (repeat=%s)",
  (repeated) => {
    const f = main();
    let state = f.state;
    // One trap and no unrelated hand development; ordinary economy remains legal.
    for (const id of [...state.corp.hq])
      if (id !== f.source) {
        removeFromAllZones(state, id);
        state.corp.rd.push(id);
        state.cardInstances[id]!.zone = { side: "corp", zone: "rd" };
      }
    const ice = moveCorpCardToHq(state, 98);
    state = apply(
      state,
      offer(
        state,
        "corp",
        (a) =>
          a.type === "install_card" &&
          a.source === ice &&
          a.payload?.serverId === "new_remote",
      ),
    );
    state = toRunnerTurnFromCorpMain(state);
    if (repeated)
      for (let i = 0; i < 2; i++) {
        state = apply(
          state,
          offer(
            state,
            "runner",
            (a) => a.type === "start_run" && a.payload?.serverId === "r1",
          ),
        );
        state = finishRun(state);
      }
    state = apply(
      state,
      offer(state, "runner", (a) => a.type === "end_turn"),
    );
    state = apply(
      state,
      offer(state, "corp", (a) => a.type === "mandatory_draw"),
    );
    // Avoid the draw changing this bounded preparation comparison.
    for (const id of [...state.corp.hq])
      if (id !== f.source) {
        removeFromAllZones(state, id);
        state.corp.rd.push(id);
        state.cardInstances[id]!.zone = { side: "corp", zone: "rd" };
      }
    const before = structuredClone(state);
    const d = decide(state, "corp", true);
    if (repeated) {
      expect(d.action).toMatchObject({
        type: "install_card",
        source: f.source,
        payload: { serverId: "r1" },
      });
      const planning = d.decision.decisionDebug!.planFirstDecision!;
      expect(planning.selectedPlan?.moduleId).toBe("corp.ambush_and_bluff");
      expect(planning.turnPlanning?.heads).toContainEqual(
        expect.objectContaining({
          moduleId: "corp.ambush_and_bluff",
          actionId: d.action.actionId,
          witnessValid: true,
          selectedInLine: true,
        }),
      );
      expect(
        planning.turnPlanning?.consideredLines?.find(
          (line) => line.lineId === planning.turnPlanning?.selectedLine.lineId,
        )?.firstActionId,
      ).toBe(d.action.actionId);
      expect(d.state.corp.clicks).toBe(before.corp.clicks - 1);
      expect(d.state.corp.credits).toBe(before.corp.credits);
      expect(d.state.cardInstances[f.source]!.zone).toMatchObject({
        zone: "serverRoot",
        serverId: "r1",
      });
    } else {
      expect(d.action.source).not.toBe(f.source);
      expect(d.state.corp.hq).toContain(f.source);
    }
    assertReplay(before, d.state);
  },
);

it("natively declines a pointless positive-price rez and applies the current response", () => {
  const f = fixture();
  let state = apply(
    f.state,
    offer(
      f.state,
      "runner",
      (a) => a.type === "start_run" && a.payload?.serverId === f.serverId,
    ),
  );
  for (let i = 0; i < 15; i++) {
    if (
      state.timingPoint === "run.movement_rez_window" &&
      state.run?.position.kind === "server" &&
      getLegalActions(state, "corp").some(
        (a) => a.type === "rez_card" && a.source === f.source,
      )
    )
      break;
    state = apply(
      state,
      offer(state, state.activeSide, (a) =>
        ["continue_run", "decline_rez"].includes(a.type),
      ),
    );
  }
  expect(state.corp.credits).toBeGreaterThan(3);
  const before = structuredClone(state),
    d = decide(state, "corp");
  expect(d.action.type).toBe("decline_rez");
  expect(d.state.corp.credits).toBe(before.corp.credits);
  expect(d.state.cardInstances[f.source]!.rezzed).toBe(false);
  assertReplay(before, d.state);
});

it("Runner natively replans after access without offering the prohibited fort", () => {
  const f = fixture("hq", "hq");
  const state = finishRun(accessSource(f), f.source),
    before = structuredClone(state);
  const input = inputFor(state, "runner");
  expect(
    input.legalActions.some(
      (a) => a.type === "start_run" && a.payload?.serverId === "hq",
    ),
  ).toBe(false);
  const d = decide(state, "runner");
  expect(d.action.payload?.serverId).not.toBe("hq");
  assertReplay(before, d.state);
});
