import { afterEach, expect, it, vi } from "vitest";
import {
  applyAction,
  createGameAfterSetup,
  getLegalActions,
  getPlayerView,
  buildMatchPlayerOffer,
  hashState,
  replayEvents,
  validateGameState,
} from "@netgrid/engine";
import type { GameState, LegalAction, DeckDefinition } from "@netgrid/shared";
import { RealEngineFixtureBuilder } from "../../evaluation/real-engine-fixture-builder";
import {
  toRunnerTurnFromCorpMain,
  moveRunnerCardCopyToGrip,
} from "../../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";
import { buildAiDecisionInputDto } from "../../input-dto";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";
import { currentRunnerInstallDiscountQuote } from "../../actions/runner-install-discount-facts";
import { evaluateRunnerHandDevelopment } from "./hand-development-evaluation";
import decks from "./fixtures/wartungsfenster-test-decks.json";
import { applyInstallDiscountEvaluations } from "./install-discount-development";
import * as economicFunctions from "./persistent-economic-functions";
afterEach(resetResidentPlanPortfolioMemory);
afterEach(() => vi.restoreAllMocks());
function apply(
  state: GameState,
  action: LegalAction,
  selectedChoices?: Record<string, unknown>,
) {
  const r = applyAction(state, {
    matchId: state.matchId,
    side: action.side,
    actionId: action.actionId,
    clientKnownStateVersion: state.stateVersion,
    ...(selectedChoices ? { selectedChoices } : {}),
  });
  if (!r.ok) throw Error(r.error.code);
  expect(validateGameState(r.state).ok).toBe(true);
  return r.state;
}
function fixture(programs = [629, 630, 631]) {
  let state = createGameAfterSetup({
    seed: "program-discount-preparation",
    runnerDeck: decks.decks.runner as DeckDefinition,
    corpDeck: decks.decks.corp as DeckDefinition,
  });
  state = apply(
    state,
    getLegalActions(state, "corp").find((a) => a.type === "mandatory_draw")!,
  );
  state = toRunnerTurnFromCorpMain(state);
  RealEngineFixtureBuilder.forState(state)
    .withRunnerCredits(20)
    .withRunnerClicks(4)
    .withRunnerGripSize(0)
    .withCorpHqSize(0)
    .withRezzedCorpIceOnServer("hq", 622)
    .withRezzedCorpIceOnServer("rd", 654)
    .withRezzedCorpIceOnServer("archives", 636);
  const source = moveRunnerCardCopyToGrip(state, 647),
    receivers = programs.map((id) => moveRunnerCardCopyToGrip(state, id));
  return { state, source, receivers };
}
function input(state: GameState) {
  const i = buildAiDecisionInput(state, "runner", {
    difficulty: "hard",
    eventTail: state.eventLog,
    ownDeckSnapshot: {
      deckSnapshotId: "program-discount-preparation",
      side: "runner",
      cards: decks.decks.runner.cards.map((c) => ({
        cardId: c.id,
        quantity: c.quantity,
      })),
    },
  });
  Object.assign(i, buildAiDecisionInputDto(i));
  return i;
}
it("chooses the amortized source in Coverage and then really installs the three useful discounted receivers", () => {
  const f = fixture(),
    before = structuredClone(f.state);
  let state = f.state;
  const offered = getLegalActions(state, "runner").find(
    (a) => a.type === "install_card" && a.source === f.source,
  )!;
  expect(
    offered.runnerInstallDiscountQuote?.complete,
    JSON.stringify({
      quote: offered.runnerInstallDiscountQuote,
      targets: offered.targetRequirements,
      choices: offered.choiceRequirements,
    }),
  ).toBe(true);
  expect(offered.runnerInstallDiscountQuote).toMatchObject({
    complete: true,
    options: expect.arrayContaining([
      expect.objectContaining({
        savedCredits: 3,
        receivers: expect.arrayContaining(
          f.receivers.map((cardId) => expect.objectContaining({ cardId })),
        ),
      }),
    ]),
  });
  expect(
    buildMatchPlayerOffer(getPlayerView(state, "runner")).legalActions.every(
      (a) => !("runnerInstallDiscountQuote" in a),
    ),
  ).toBe(true);
  for (let n = 0; n < 4; n++) {
    const i = input(state),
      beforeHash = hashState(state),
      d = chooseAiAction(i),
      a = i.legalActions.find((a) => a.actionId === d.actionId)!;
    expect(hashState(state)).toBe(beforeHash);
    expect(d.fallbackUsed || d.timeoutUsed).toBe(false);
    expect(a.type).toBe("install_card");
    if (n === 0) expect(a.source).toBe(f.source);
    else expect(f.receivers).toContain(a.source);
    const p = d.decisionDebug!.planFirstDecision!;
    expect(p.selectedPlan?.moduleId).toBe("runner.rig_and_coverage");
    expect(p.route).toMatchObject({
      actionId: a.actionId,
      stateVersion: state.stateVersion,
      stepId: p.selectedStep!.stepId,
      planInstanceId: p.selectedPlan!.instanceId,
    });
    state = apply(state, a, d.selectedChoices);
  }
  for (const source of f.receivers)
    expect(state.runner.rig.programs).toContain(source);
  expect(state.runner.rig.resources).toContain(f.source);
  const replay = replayEvents(
    before,
    state.eventLog.slice(before.eventLog.length),
  );
  expect(replay.ok).toBe(true);
  expect(replay.actualFinalStateHash).toBe(hashState(state));
});
it.each([
  "no_receivers",
  "too_few_receivers",
  "short_horizon",
  "cannot_pay_source",
  "duplicate_receivers",
])(
  "does not label the discount acute or fund unproductive setup: %s",
  (mode) => {
    const f = fixture(
      mode === "no_receivers"
        ? []
        : mode === "too_few_receivers"
          ? [629]
          : mode === "duplicate_receivers"
            ? [629, 629]
            : undefined,
    );
    if (mode === "short_horizon") f.state.runner.clicks = 2;
    if (mode === "cannot_pay_source") f.state.runner.credits = 1;
    const i = input(f.state),
      e = evaluateRunnerHandDevelopment({ input: i }).find(
        (e) => e.cardInstanceId === f.source,
      )!;
    expect(e.currentNeed).toBe("none");
    expect(e.fundingNeed).toBeUndefined();
    expect(e.installPreparation).toBeUndefined();
    if (mode === "cannot_pay_source")
      expect(e.persistentInstallEvaluation).toBeUndefined();
    else expect(e.persistentInstallEvaluation?.marginalUtilityScore).toBe(0);
    const d = chooseAiAction(i);
    expect(
      i.legalActions.find((a) => a.actionId === d.actionId)?.source,
    ).not.toBe(f.source);
  },
);

it.each(["missing", "version", "source", "price", "receiver", "null_receiver"])(
  "rejects broken current discount preparation bindings: %s",
  (mode) => {
    const f = fixture(),
      i = input(f.state),
      action = structuredClone(
        i.legalActions.find(
          (a) => a.type === "install_card" && a.source === f.source,
        )!,
      );
    const q = action.runnerInstallDiscountQuote!;
    expect(q.complete).toBe(true);
    if (!q.complete) throw Error("Expected complete quote");
    if (mode === "missing") delete action.runnerInstallDiscountQuote;
    if (mode === "version") q.stateVersion++;
    if (mode === "source") q.sourceCardInstanceId = "foreign";
    if (mode === "price") q.options[0]!.savedCredits++;
    if (mode === "receiver") q.options[0]!.receivers[0]!.cardId = "foreign";
    if (mode === "null_receiver")
      (q.options[0]!.receivers as unknown[])[0] = null;
    expect(() => currentRunnerInstallDiscountQuote(i, action)).toThrow(
      /engine_quote_contract_failed/,
    );
  },
);

it("keeps an independently established function need when a mixed source has no useful discount prefix", () => {
  const f = fixture([]),
    i = input(f.state),
    e = evaluateRunnerHandDevelopment({ input: i }).find(
      (e) => e.cardInstanceId === f.source,
    )!;
  const existing = { ...e, currentNeed: "useful_now" as const, priority: 250 };
  // Isolated function-composition model; this does not assert extra native income for 647.
  vi.spyOn(economicFunctions, "onlyInstallDiscountFunction").mockReturnValue(
    false,
  );
  expect(applyInstallDiscountEvaluations(i, [existing])).toEqual([existing]);
});
