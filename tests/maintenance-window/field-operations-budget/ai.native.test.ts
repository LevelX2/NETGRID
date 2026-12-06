import { afterEach, expect, it } from "vitest";
import { chooseAiAction } from "../../../packages/ai/src/index";
import { buildAiDecisionInput } from "../../../packages/ai/src/runtime/ai-decision-input";
import {
  resetResidentPlanPortfolioMemory,
  residentPlanPortfolioSnapshot,
} from "../../../packages/ai/src/plans/resident-plan-portfolio-memory";
import { buildActionSemanticCandidates } from "../../../packages/ai/src/action-semantic-candidate";
import { buildActionCardSemanticProfilesByDefinitionId } from "../../../packages/ai/src/actions/action-card-semantic-profiles";
import { visibleSourceDefinitionsByInstanceId } from "../../../packages/ai/src/runtime/visible-source-definitions";
import { type GameState, type Side } from "../../../packages/shared/src/index";
import { quoteCorpPunishRoute } from "../../../packages/engine/src/index";
import {
  fixture,
  corpDeck,
  runnerDeck,
  modes,
  play,
  apply,
  assertReplay,
} from "./fixture";

afterEach(resetResidentPlanPortfolioMemory);
function input(state: GameState, side: Side = "corp") {
  const deck = side === "corp" ? corpDeck : runnerDeck;
  return buildAiDecisionInput(state, side, {
    difficulty: "hard",
    ownDeckSnapshot: {
      deckSnapshotId: deck.id,
      side,
      cards: deck.cards.map((c) => ({ cardId: c.id, quantity: c.quantity })),
    },
  });
}
it.each([
  { tags: 0, grip: 5, mode: "gain_credits", owner: "corp.economy" },
  { tags: 1, grip: 2, mode: "damage", owner: "corp.execute_punish_sequence" },
])(
  "natively chooses and applies $mode through $owner",
  ({ tags, grip, mode, owner }) => {
    const before = fixture({ tags, grip }),
      i = input(before);
    const decision = chooseAiAction(i, {
      quoteCorpPunishRoute: (request) => quoteCorpPunishRoute(before, request),
    });
    expect(decision.fallbackUsed || decision.timeoutUsed).toBe(false);
    const action = i.legalActions.find(
      (a) => a.actionId === decision.actionId,
    )!;
    expect(action).toMatchObject({
      type: "play_operation",
      payload: { cardImplementationEffectKind: mode },
    });
    const portfolio = residentPlanPortfolioSnapshot(i)!;
    const executor = portfolio.instances.find(
      (p) => p.instanceId === portfolio.executorInstanceId,
    )!;
    expect(executor.moduleId).toBe(owner);
    expect(portfolio.turnPlanExecutionLease?.currentBinding).toMatchObject({
      actionId: action.actionId,
      stateVersion: before.stateVersion,
    });
    const after = apply(before, action, decision.selectedChoices);
    expect(after.corp.credits).toBe(mode === "damage" ? 0 : 5);
    expect(after.winner).toBe(mode === "damage" ? "corp" : null);
    assertReplay(before, after);
  },
);
it("executes a native two-copy lethal route without rebinding income as damage", () => {
  const before = fixture({ tags: 1, credits: 4, copies: 2, grip: 5 });
  let state = before;
  for (let step = 0; step < 2; step++) {
    const i = input(state);
    const decision = chooseAiAction(i, {
      quoteCorpPunishRoute: (request) => quoteCorpPunishRoute(state, request),
    });
    expect(decision.fallbackUsed || decision.timeoutUsed).toBe(false);
    const action = i.legalActions.find(
      (a) => a.actionId === decision.actionId,
    )!;
    expect(action).toMatchObject({
      type: "play_operation",
      payload: { cardImplementationEffectKind: "damage" },
    });
    state = apply(state, action, decision.selectedChoices);
  }
  expect(state.winner).toBe("corp");
  expect(state.corp.credits).toBe(0);
  expect(state.runner.tags).toBe(1);
  assertReplay(before, state);
});
it("natively resolves a normal credit-gain replacement after the selected income", () => {
  const before = fixture({ investment: true });
  const initialInput = input(before),
    initialDecision = chooseAiAction(initialInput);
  expect(initialDecision.fallbackUsed || initialDecision.timeoutUsed).toBe(
    false,
  );
  const income = initialInput.legalActions.find(
    (a) => a.actionId === initialDecision.actionId,
  )!;
  expect(income.payload?.cardImplementationEffectKind).toBe("gain_credits");
  const pending = apply(before, income, initialDecision.selectedChoices);
  expect(pending.corp.credits).toBe(0);
  expect(pending.pendingChoice?.source).toContain(
    "investment_firm.credit_gain:",
  );
  expect(
    pending.eventLog.at(-1)!.publicPayload.creditGainReplacement?.opened
      ?.requestedCredits,
  ).toBe(5);
  const i = input(pending),
    decision = chooseAiAction(i);
  expect(decision.fallbackUsed || decision.timeoutUsed).toBe(false);
  const action = i.legalActions.find((a) => a.actionId === decision.actionId)!;
  expect(action.type).toBe("resolve_choice");
  const after = apply(pending, action, decision.selectedChoices);
  expect(after.pendingChoice).toBeUndefined();
  expect(after.pendingCorpCreditGainReplacement).toBeUndefined();
  expect(after.runner.grip).toEqual(before.runner.grip);
  expect(after.runner.tags).toBe(before.runner.tags);
  expect(after.corp.clicks).toBe(before.corp.clicks - 1);
  assertReplay(before, after);
});
it("keeps the two native candidate effects and source capabilities separate", () => {
  const state = fixture({ tags: 1 }),
    i = input(state);
  const candidates = buildActionSemanticCandidates({
    legalActions: i.legalActions,
    observerSide: "corp",
    stateVersion: state.stateVersion,
    visibleSourceDefinitionsByInstanceId: visibleSourceDefinitionsByInstanceId(
      i.playerView,
    ),
    cardSemanticProfilesByDefinitionId:
      buildActionCardSemanticProfilesByDefinitionId(),
  });
  const income = modes(state).find(
    (a) => a.payload?.cardImplementationEffectKind === "gain_credits",
  )!;
  const damage = modes(state).find(
    (a) => a.payload?.cardImplementationEffectKind === "damage",
  )!;
  const incomeCandidate = candidates.find(
    (c) => c.actionId === income.actionId,
  )!;
  const damageCandidate = candidates.find(
    (c) => c.actionId === damage.actionId,
  )!;
  expect(incomeCandidate.economyProjection).toMatchObject({
    grossLiquidCreditGain: 5,
    netLiquidCreditGain: 3,
  });
  expect(
    incomeCandidate.functionalEffects?.some((e) => e.kind === "damage"),
  ).toBe(false);
  expect(
    damageCandidate.functionalEffects?.some((e) => e.kind === "economy"),
  ).toBe(false);
});
it("natively resolves Runner damage prevention and applies every bound decision", () => {
  const before = fixture({ tags: 1, prevention: true, grip: 2 });
  let state = play(before, "damage");
  let decisions = 0;
  while (state.pendingChoice && decisions < 4) {
    const i = input(state, "runner"),
      decision = chooseAiAction(i);
    expect(decision.fallbackUsed || decision.timeoutUsed).toBe(false);
    const action = i.legalActions.find(
      (a) => a.actionId === decision.actionId,
    )!;
    expect(action.type).toBe("resolve_choice");
    state = apply(state, action, decision.selectedChoices);
    decisions++;
  }
  expect(decisions).toBeGreaterThan(0);
  expect(state.pendingChoice).toBeUndefined();
  expect(state.winner).toBeNull();
  expect(state.corp.credits).toBe(0);
  assertReplay(before, state);
});
