import {
  printedGain,
  printedPlay,
} from "../test-fixtures/printed-card.test-support";
// Registered by the native @netgrid/ai package entry point.
import { afterEach, expect, it, vi } from "vitest";
import {
  buildMatchPlayerOffer,
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
} from "../../../engine/src/index";
import * as registry from "../../../engine/src/card-implementations/registry";
import * as capabilities from "../../../engine/src/ability-engine/card-capability-binding";
import { mockOnPlayEffects } from "../../../engine/src/test-fixtures/mock-on-play-effects";
import type { CardEffectImplementation } from "../../../engine/src/ability-engine/definition-types";
import { addRezzedCorpRootForTest } from "../../../engine/src/test-fixtures/index-test-helpers";
import {
  apply,
  applyChoice,
  moveRunnerCardToGrip,
} from "../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import { buildAiDecisionInput } from "./ai-decision-input";
import { buildAiDecisionInputDto } from "../input-dto";
import { chooseAiAction } from "../index";
import { resetResidentPlanPortfolioMemory } from "../plans/resident-plan-portfolio-memory";
import { PlanResolutionFailure } from "../plans/plan-resolution-failure";
import { runnerDrawTaxLiabilityProjection } from "./runner-draw-tax-liability-score";
import { RealEngineFixtureBuilder } from "../evaluation/real-engine-fixture-builder";
import { buildActionSemanticCandidates } from "../action-semantic-candidate";
import { nextCorpTurnBufferDrawActionIds } from "../runner/defense-recovery/next-corp-turn-grip";
import {
  fixture,
  play,
  runnerDeck,
} from "../../../../tests/maintenance-window/just-a-small-favor/fixture";

afterEach(() => {
  vi.restoreAllMocks();
  resetResidentPlanPortfolioMemory();
});
const gain = (amount: number): CardEffectImplementation => ({
  kind: "gain_credits",
  recipient: "controller",
  amount,
  visibility: "public",
});
const draw = (amount = 1): CardEffectImplementation => ({
  kind: "draw_cards",
  recipient: "controller",
  amount,
  visibility: "public",
});
function effects(value: CardEffectImplementation[]) {
  mockOnPlayEffects(718, () => value);
  const original = registry.cardImplementationForDefinitionId;
  vi.spyOn(registry, "cardImplementationForDefinitionId").mockImplementation(
    (id) => {
      const card = original(id);
      if (id === 718 && card && !card.abilities)
        throw new Error("Ordered-draw fixture requires on-play abilities");
      return id !== 718 || !card
        ? card
        : {
            ...card,
            abilities: card.abilities!.map((a) =>
              a.kind === "on_play" ? { ...a, effects: value } : a,
            ),
          };
    },
  );
}
const input = (state: ReturnType<typeof fixture>["state"]) => {
  const counts = new Map<number, number>();
  for (const [id, card] of Object.entries(state.cardInstances))
    if (card.owner === "runner" && id !== state.runner.identity)
      counts.set(card.definitionId, (counts.get(card.definitionId) ?? 0) + 1);
  return buildAiDecisionInput(state, "runner", {
    difficulty: "hard",
    profileId: "small-favor",
    ownDeckSnapshot: {
      deckSnapshotId: "small-favor",
      side: "runner",
      cards: [...counts].map(([cardId, quantity]) => ({ cardId, quantity })),
    },
  });
};

it.each([
  ["gain before draw", [gain(2), draw()], 1, 0, 1, 0],
  ["gain after draw", [draw(), gain(2)], 1, 0, 0, 1],
  ["partial tax payment", [gain(2), draw()], 3, 0, 2, 1],
  ["multiple sequential gains", [gain(1), gain(2), draw()], 3, 0, 3, 0],
  [
    "gain and loss before draw",
    [
      gain(3),
      {
        kind: "lose_credits",
        recipient: "controller",
        amount: 2,
        visibility: "public",
      },
      draw(),
    ],
    2,
    0,
    1,
    1,
  ],
  ["separate draws and gains", [gain(2), draw(), gain(2), draw()], 3, 0, 4, 2],
  ["starting pool plus gain", [gain(2), draw(2)], 2, 3, 4, 0],
] as const)(
  "shares ordered native execution for %s",
  (_label, sequence, taxes, initialCredits, paid, tags) => {
    effects([...sequence] as CardEffectImplementation[]);
    const f = fixture({ drawTax: true, clicks: 1 });
    for (let n = 1; n < taxes; n++)
      addRezzedCorpRootForTest(f.state, 525, "r1", `ordered-tax-${n}`);
    f.state.runner.credits = initialCredits;
    const before = hashState(f.state);
    const actor = input(f.state);
    const action = actor.legalActions.find(
      (a) => a.type === "play_event" && a.source === f.sources[0],
    )!;
    const dto = buildAiDecisionInputDto(actor);
    const sanitized = dto.legalActions.find(
      (a) => a.actionId === action.actionId,
    )!;
    expect(sanitized.runnerDrawTaxQuote).toEqual(action.runnerDrawTaxQuote);
    const projection = runnerDrawTaxLiabilityProjection(
      { ...actor, ...dto },
      sanitized,
    );
    expect(projection).toMatchObject({
      projectedCreditsPaid: paid,
      projectedTagsAdded: tags,
    });
    expect(hashState(f.state)).toBe(before);
    let state = play(f.state, f.sources[0]!);
    let count = 0;
    while (state.pendingChoice?.presentationKey === "runner_draw_tax") {
      state = applyChoice(
        state,
        "runner",
        state.runner.credits > 0 ? "pay_credit" : "take_tag",
      );
      if (++count > 10) throw Error("Draw tax continuation did not finish");
    }
    expect(state.pendingChoice).toBeUndefined();
    expect(state.runner.tags).toBe(tags);
    expect(action.runnerDrawTaxQuote).toMatchObject({
      complete: true,
      creditsAfterResourceEffectsAndTaxes: state.runner.credits,
    });
    const replay = replayEvents(
      f.state,
      state.eventLog.slice(f.state.eventLog.length),
    );
    expect(replay.ok).toBe(true);
    expect(replay.actualFinalStateHash).toBe(hashState(state));
    for (const side of ["corp", "runner"] as const)
      expect(
        JSON.stringify(getPlayerView(state, side).publicEvents),
      ).not.toContain("runnerDrawTaxQuote");
  },
);

it("uses the actual first-Prep credit modifier before paying three taxes", () => {
  effects([gain(1), draw()]);
  const f = fixture({
    drawTax: true,
    runnerDeck: {
      ...runnerDeck,
      cards: [...runnerDeck.cards, { id: 49, quantity: 1 }],
    },
  });
  f.state.runner.credits = 1;
  RealEngineFixtureBuilder.forState(f.state).withRunnerResourceInstalled(49);
  addRezzedCorpRootForTest(f.state, 525, "r1", "bonus-tax-2");
  addRezzedCorpRootForTest(f.state, 525, "r1", "bonus-tax-3");
  const actor = input(f.state);
  const action = actor.legalActions.find(
    (a) => a.source === f.sources[0] && a.type === "play_event",
  )!;
  expect(runnerDrawTaxLiabilityProjection(actor, action)).toMatchObject({
    projectedCreditsPaid: 3,
    projectedTagsAdded: 0,
  });
  let state = play(f.state, f.sources[0]!);
  for (let n = 0; n < 3; n++)
    state = applyChoice(state, "runner", "pay_credit");
  expect(state.runner.credits).toBe(0);
  expect(state.runner.tags).toBe(0);
});

it("does not borrow the Corp's intercepted gain for a Runner draw", () => {
  effects([
    {
      kind: "gain_credits",
      recipient: "corp",
      amount: 2,
      visibility: "public",
    },
    draw(),
  ]);
  const f = fixture({ drawTax: true });
  f.state.actionEconomy = {
    ...f.state.actionEconomy,
    corpCreditForfeitDebt: { remaining: 2 },
  };
  const actor = input(f.state);
  const action = actor.legalActions.find(
    (a) => a.source === f.sources[0] && a.type === "play_event",
  )!;
  expect(runnerDrawTaxLiabilityProjection(actor, action)).toMatchObject({
    projectedCreditsPaid: 0,
    projectedTagsAdded: 1,
  });
  const after = play(f.state, f.sources[0]!);
  expect(after.corp.credits).toBe(f.state.corp.credits);
  expect(after.runner.credits).toBe(0);
});

it("keeps unresolved gain replacement explicitly unknown without projected numbers", () => {
  effects([
    {
      kind: "gain_credits",
      recipient: "corp",
      amount: 2,
      visibility: "public",
    },
    draw(),
  ]);
  const f = fixture({ drawTax: true });
  addRezzedCorpRootForTest(f.state, 541, "r1", "draw-prefix-investment");
  const actor = input(f.state);
  const action = actor.legalActions.find(
    (a) => a.source === f.sources[0] && a.type === "play_event",
  )!;
  expect(action.runnerDrawTaxQuote).toMatchObject({
    complete: false,
    reason: "credit_gain_replacement",
  });
  expect(action.runnerDrawTaxQuote).not.toHaveProperty("projectedCreditsPaid");
  expect(runnerDrawTaxLiabilityProjection(actor, action)).toMatchObject({
    knowledge: "unknown",
    reason: "credit_gain_replacement",
  });
});

it("admits a self-funded multi-draw through the existing Survival hand-buffer owner", () => {
  effects([gain(2), draw(2)]);
  const f = fixture({ drawTax: true, clicks: 1 });
  const actor = input(f.state);
  const candidates = buildActionSemanticCandidates({
    legalActions: actor.legalActions,
    observerSide: "runner",
    stateVersion: f.state.stateVersion,
    visibleSourceDefinitionsByInstanceId: Object.fromEntries(
      actor.playerView.own.gripOrHq.map((c) => [c.instanceId, c.definitionId!]),
    ),
  });
  const routes = nextCorpTurnBufferDrawActionIds(
    actor,
    candidates,
    actor.playerView.own.gripOrHq.length + 1,
    new Set(),
    0,
  );
  expect(
    routes.some(
      (id) =>
        actor.legalActions.find((a) => a.actionId === id)?.source ===
        f.sources[0],
    ),
  ).toBe(true);
});

it("selects and executes the Development route and binds the real tax Choice", () => {
  const f = fixture({ drawTax: true });
  f.state.normalMaintenanceThisTurn = {
    turnSerial: f.state.turnSerial!,
    controllers: ["runner"],
  };
  f.state.runnerTurnFlags!.runnerRunLockCreditCost = 2;
  moveRunnerCardToGrip(f.state, 226);
  moveRunnerCardToGrip(f.state, 228);
  const actor = input(f.state);
  const dto = { ...actor, ...buildAiDecisionInputDto(actor) };
  const decision = chooseAiAction(dto);
  const action = dto.legalActions.find(
    (a) => a.actionId === decision.actionId,
  )!;
  expect(action.type).toBe("play_event");
  expect(f.state.cardInstances[action.source]!.definitionId).toBe(718);
  const plan = decision.decisionDebug!.planFirstDecision!;
  expect(plan.selectedPlan?.moduleId).toBe("runner.develop_board_and_hand");
  expect(plan.route).toMatchObject({
    actionId: action.actionId,
    stateVersion: f.state.stateVersion,
    planInstanceId: plan.selectedStep!.planInstanceId,
    stepId: plan.selectedStep!.stepId,
  });
  let state = apply(f.state, "runner", (a) => a.actionId === action.actionId);
  const next = input(state),
    choice = chooseAiAction(next);
  expect(choice.selectedChoices?.selectedOptionIds).toEqual(["pay_credit"]);
  state = applyChoice(state, "runner", "pay_credit");
  expect(state.runner.credits).toBe(
    f.state.runner.credits - printedPlay(718) + printedGain(718) - 1,
  );
  expect(state.runner.tags).toBe(0);
  expect(decision).toMatchObject({ fallbackUsed: false, timeoutUsed: false });
});

it.each(["state", "source", "amount", "cost", "missing"])(
  "rejects drift in the ordered draw facts (%s)",
  (drift) => {
    effects([gain(1), draw()]);
    const f = fixture({ drawTax: true });
    const actor = input(f.state);
    const action = actor.legalActions.find(
      (a) => a.source === f.sources[0] && a.type === "play_event",
    )!;
    const q = action.runnerDrawTaxQuote!;
    if (drift === "state") q.stateVersion++;
    if (drift === "source") q.sourceCardInstanceId = "foreign";
    if (drift === "cost") q.cost.credits++;
    if (drift === "amount" && q.complete) q.projectedTagsAdded++;
    if (drift === "missing")
      Reflect.deleteProperty(action, "runnerDrawTaxQuote");
    let failure: unknown;
    try {
      runnerDrawTaxLiabilityProjection(actor, action);
    } catch (error) {
      failure = error;
    }
    expect(failure).toBeInstanceOf(PlanResolutionFailure);
    expect(failure).toMatchObject({
      code: "engine_quote_contract_failed",
      context: {
        side: "runner",
        stateVersion: action.expiresAtStateVersion,
        owner: "action_semantics",
        unresolvedActionIds: [action.actionId],
      },
    });
  },
);

it("keeps ordered planning details out of the numbered player offer", () => {
  const f = fixture({ drawTax: true });
  const offer = buildMatchPlayerOffer(getPlayerView(f.state, "runner"));
  expect(JSON.stringify(offer)).not.toContain("runnerDrawTaxQuote");
});

it("uses the same ordered quote for the existing activated credit/draw source", () => {
  const f = fixture({
    drawTax: true,
    runnerDeck: {
      ...runnerDeck,
      cards: [...runnerDeck.cards, { id: 391, quantity: 1 }],
    },
  });
  RealEngineFixtureBuilder.forState(f.state).withRunnerResourceInstalled(391);
  const actor = input(f.state);
  const action = actor.legalActions.find(
    (a) =>
      a.type === "activated_card_ability" &&
      f.state.cardInstances[a.source]!.definitionId === 391,
  )!;
  expect(action.runnerDrawTaxQuote).toMatchObject({
    complete: true,
    projectedCreditsPaid: 1,
    projectedTagsAdded: 0,
  });
  expect(runnerDrawTaxLiabilityProjection(actor, action)).toMatchObject({
    projectedCreditsPaid: 1,
    projectedTagsAdded: 0,
  });
  let state = apply(f.state, "runner", (a) => a.actionId === action.actionId);
  state = applyChoice(state, "runner", "pay_credit");
  expect(state.runner.credits).toBe(0);
  expect(state.runner.tags).toBe(0);
  expect(state.runner.clicks).toBe(f.state.runner.clicks - 1);
});

it("resumes an activated draw's original paid capability exactly once", () => {
  const bindings = capabilities.activatedAbilityBindingsForDefinition;
  const bound = capabilities.activatedAbilityBindingForLegalAction;
  const sequence = [draw(), gain(2)];
  vi.spyOn(
    capabilities,
    "activatedAbilityBindingsForDefinition",
  ).mockImplementation((definition, sources) =>
    bindings(definition, sources).map((b) =>
      definition.id === 391
        ? { ...b, ability: { ...b.ability, effects: sequence } }
        : b,
    ),
  );
  vi.spyOn(
    capabilities,
    "activatedAbilityBindingForLegalAction",
  ).mockImplementation((definition, action, sources) => {
    const b = bound(definition, action, sources);
    return definition.id === 391
      ? { ...b, ability: { ...b.ability, effects: sequence } }
      : b;
  });
  const persisted = capabilities.activatedAbilityBindingForPersistedIdentity;
  vi.spyOn(
    capabilities,
    "activatedAbilityBindingForPersistedIdentity",
  ).mockImplementation((definition, identity, sources) => {
    const b = persisted(definition, identity, sources);
    return definition.id === 391
      ? { ...b, ability: { ...b.ability, effects: sequence } }
      : b;
  });
  const f = fixture({
    drawTax: true,
    runnerDeck: {
      ...runnerDeck,
      cards: [...runnerDeck.cards, { id: 391, quantity: 1 }],
    },
  });
  RealEngineFixtureBuilder.forState(f.state).withRunnerResourceInstalled(391);
  const action = getLegalActions(f.state, "runner").find(
    (a) =>
      a.type === "activated_card_ability" &&
      f.state.cardInstances[a.source]!.definitionId === 391,
  )!;
  let state = apply(f.state, "runner", (a) => a.actionId === action.actionId);
  expect(state.runner.credits).toBe(0);
  expect(state.pendingCardEffectDrawContinuation).toMatchObject({
    kind: "card_effect_activated",
    sourceCardId: action.source,
    sourceAbilityId: action.abilityRef!.sourceAbilityId,
    drawEffectIndex: 0,
    nextEffectIndex: 1,
  });
  state = applyChoice(state, "runner", "take_tag");
  expect(state.pendingCardEffectDrawContinuation).toBeUndefined();
  expect(state.runner.credits).toBe(2);
  expect(state.runner.tags).toBe(1);
  expect(state.runner.clicks).toBe(f.state.runner.clicks - 1);
  const replay = replayEvents(
    f.state,
    state.eventLog.slice(f.state.eventLog.length),
  );
  expect(replay.ok).toBe(true);
  expect(replay.actualFinalStateHash).toBe(hashState(state));
});
