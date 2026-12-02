import { afterEach, expect, it } from "vitest";
import { AI_HINTS_BY_CARD } from "../../../packages/ai/src/ai-hints";
import { chooseRunnerAction } from "../../../packages/ai/src/index";
import { buildAiDecisionInput } from "../../../packages/ai/src/runtime/ai-decision-input";
import { resetResidentPlanPortfolioMemory } from "../../../packages/ai/src/plans/resident-plan-portfolio-memory";
import {
  visibleRunnerTraceThreat,
  visibleRunnerTraceThreatOnServer,
} from "../../../packages/ai/src/runner/visible-runner-threat";
import {
  createGameAfterSetup,
  getLegalActions,
  hashState,
  replayEvents,
} from "../../../packages/engine/src/index";
import {
  moveCorpCardToHq,
  moveRunnerCardToGrip,
  toRunnerTurnFromCorpMain,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { DEMO_DECKS, type GameState } from "../../../packages/shared/src/index";
import { apply, choose, encounter, offer, openModes } from "./fixture";

afterEach(resetResidentPlanPortfolioMemory);
function native(state: GameState) {
  const counts = new Map<number, number>();
  for (const card of Object.values(state.cardInstances).filter(
    (c) => c.owner === "runner",
  ))
    counts.set(card.definitionId, (counts.get(card.definitionId) ?? 0) + 1);
  return buildAiDecisionInput(state, "runner", {
    difficulty: "hard",
    ownDeckSnapshot: {
      deckSnapshotId: "modal-trace-readiness",
      side: "runner",
      cards: [...counts].map(([cardId, quantity]) => ({ cardId, quantity })),
    },
  });
}
/** Real installation followed by an authored already-rezzed board at a normal
 * Runner main phase. Engine supplies the current quotes and actions; the other
 * modal native tests cover the actual approach/rez lifecycle. */
function preparation(id: 658 | 659, rezzed = true) {
  let state = createGameAfterSetup({
    seed: `modal-trace-preparation-${id}-${rezzed}`,
    corpDeck: {
      ...DEMO_DECKS.demo_corp_001,
      cards: [
        ...DEMO_DECKS.demo_corp_001.cards.filter(
          (c) => ![658, 659].includes(c.id),
        ),
        { id, quantity: 1 },
      ],
    },
    runnerDeck: {
      ...DEMO_DECKS.demo_runner_001,
      cards: [
        ...DEMO_DECKS.demo_runner_001.cards.filter((c) => c.id !== 644),
        { id: 644, quantity: 1 },
      ],
    },
    traceRulesProfile: "modern_open",
  });
  state = apply(state, offer(state, "corp", "mandatory_draw"));
  state.corp.credits = 30;
  const ice = moveCorpCardToHq(state, id);
  state = apply(
    state,
    offer(
      state,
      "corp",
      "install_card",
      (a) => a.source === ice && a.payload?.serverId === "rd",
    ),
  );
  if (rezzed) {
    state.cardInstances[ice]!.rezzed = true;
    state.cardInstances[ice]!.faceup = true;
  }
  state = toRunnerTurnFromCorpMain(state);
  const transmitter = moveRunnerCardToGrip(state, 644);
  state.runner.credits = 20;
  state.runner.clicks = 4;
  return { state, ice, transmitter };
}

it("declares the possible exclusive trace in Argus' generated mechanical facts", () => {
  const hint = AI_HINTS_BY_CARD.get(658)!;
  expect(hint.effects).toContainEqual(
    expect.objectContaining({
      kind: "trace",
      target: "corp_ice.optional_trace_mode",
    }),
  );
  expect(hint.functionSignals).toContain("trace.source");
  expect(hint.functionSignals).toContain("corp_ice.trace_source");
  // These are potential-source facts, not an unconditional resolved effect.
  expect(AI_HINTS_BY_CARD.get(659)!.functionSignals).not.toContain(
    "trace.source",
  );
});

it("reads the actual quoted exclusive trace globally and on its own server", () => {
  const f = preparation(658),
    input = native(f.state),
    before = hashState(f.state);
  expect(visibleRunnerTraceThreat(input)).toBe(true);
  expect(visibleRunnerTraceThreatOnServer(input, "rd")).toBe(true);
  expect(visibleRunnerTraceThreatOnServer(input, "hq")).toBe(false);
  expect(hashState(f.state)).toBe(before);
  const card = input.playerView.servers.find((s) => s.id === "rd")!.ice[0]!;
  expect(card.effectiveRunQuote?.subroutines[0]?.type).toBe("choose_mode");
  // A complete Engine mode quote also suffices without a second static lookup.
  // This is a narrow reader input, not a fabricated whole-game AI decision.
  delete card.definitionId;
  expect(visibleRunnerTraceThreat(input)).toBe(true);
});

it.each([659, 658] as const)(
  "does not invent a current trace from nontrace or concealed ICE %s",
  (id) => {
    const f = preparation(id, id !== 658),
      input = native(f.state);
    expect(visibleRunnerTraceThreat(input)).toBe(false);
    if (id === 658) {
      const hidden = input.playerView.servers.find((s) => s.id === "rd")!
        .ice[0]!;
      expect(hidden.known).toBe(false);
      Object.defineProperty(hidden, "definitionId", {
        get() {
          throw Error("hidden_definition_read");
        },
      });
      expect(visibleRunnerTraceThreat(input)).toBe(false);
    }
  },
);

it("admits and executes funded Phantom preparation through the actual Defense owner", () => {
  const f = preparation(658),
    input = native(f.state),
    before = hashState(f.state);
  // Isolate this capability from unrelated draw/economy/rig competition.
  // Retained actions are the exact current Engine offers, with unchanged costs.
  input.legalActions = input.legalActions.filter(
    (a) =>
      a.source === f.transmitter ||
      ["gain_credit", "end_turn"].includes(a.type),
  );
  const install = input.legalActions.find(
    (a) => a.type === "install_card" && a.source === f.transmitter,
  )!;
  expect(install).toBeDefined();
  const decision = chooseRunnerAction(input),
    pf = decision.decisionDebug!.planFirstDecision!;
  expect(decision).toMatchObject({
    actionId: install.actionId,
    fallbackUsed: false,
    timeoutUsed: false,
  });
  expect(hashState(f.state)).toBe(before);
  expect(pf.selectedPlan?.moduleId).toBe("runner.defense_and_recovery");
  expect(pf.route).toMatchObject({
    actionId: install.actionId,
    stateVersion: f.state.stateVersion,
    planInstanceId: pf.selectedStep!.planInstanceId,
    stepId: pf.selectedStep!.stepId,
  });
  const after = apply(f.state, install, decision.selectedChoices);
  expect(after.runner.rig.hardware).toContain(f.transmitter);
  expect(after.runner.credits).toBe(
    f.state.runner.credits -
      install.costs.reduce((n, c) => n + (c.credits ?? 0), 0),
  );
  expect(after.runner.clicks).toBe(f.state.runner.clicks - 1);
  const replay = replayEvents(
    f.state,
    after.eventLog.slice(f.state.eventLog.length),
  );
  expect(replay.ok).toBe(true);
  expect(hashState(replay.state)).toBe(hashState(after));
});

it("retains the ongoing trace even after its actual overload disables its source", () => {
  const f = encounter(658, 8),
    state = choose(openModes(f.state), "maintenance"),
    input = native(state);
  expect(state.cardInstances[f.source]!.maintenance).toBe(true);
  expect(input.playerView.trace).toBeDefined();
  expect(visibleRunnerTraceThreat(input)).toBe(true);
  expect(visibleRunnerTraceThreatOnServer(input, "rd")).toBe(true);
});

it("does not plan a future trace from currently disabled source text", () => {
  const f = preparation(658);
  f.state.cardInstances[f.ice]!.maintenance = true;
  // Authored inactive-board countercase; no fictional repair or future rez.
  expect(native(f.state).playerView.trace).toBeUndefined();
  expect(visibleRunnerTraceThreat(native(f.state))).toBe(false);
});

it("rejects an unmodeled quoted mode family instead of assuming no trace", () => {
  const f = preparation(658),
    input = native(f.state);
  const card = input.playerView.servers.find((s) => s.id === "rd")!.ice[0]!;
  const quote = card.effectiveRunQuote!,
    mode = quote.subroutines[0]!;
  if (mode.type !== "choose_mode" || mode.modes?.length !== 2)
    throw Error("Native mode-quote prerequisite missing");
  card.effectiveRunQuote = {
    ...quote,
    subroutines: [{ ...mode, modes: mode.modes.slice(0, 1) }],
  };
  expect(() => visibleRunnerTraceThreat(input)).toThrow(
    "visible_modal_subroutine_unmodeled_family",
  );
});
