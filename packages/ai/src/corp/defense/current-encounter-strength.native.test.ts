import "../../../../../tests/maintenance-window/fort-strength-relay/strength-protection.test-support";
import { printedCard } from "../../test-fixtures/printed-card.test-support";
import { afterEach, expect, it, vi } from "vitest";

import {
  applyAction,
  buildMatchPlayerOffer,
  createGameAfterSetup,
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
} from "@netgrid/engine";
import type {
  AiDecisionInput,
  GameState,
  LegalAction,
  VisibleCorpEncounterStrengthQuote,
} from "@netgrid/shared";
import {
  ONR_V1_1_2K_CORP_DECK,
  ONR_V1_1_2K_RUNNER_DECK,
  apply,
  installRunnerProgramForTest,
  moveCorpCardToHq,
  putCorpIceOnServer,
  toRunnerTurnFromCorpMain,
} from "../../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";
import { assessCorpPaidEncounterDefense } from "./corp-paid-encounter-defense";
import { buildAiDecisionInputDto } from "../../input-dto";
import * as implementations from "../../../../engine/src/card-implementations/registry";
import { planningCardByDefinitionId } from "@netgrid/cards/planning";
import { deriveCardSpecAiHint } from "../../card-spec-ai-hint-compiler";
import { listPlanningCardsWithFacts } from "@netgrid/cards/planning";

afterEach(() => {
  resetResidentPlanPortfolioMemory();
  vi.restoreAllMocks();
});

function native(seed: string, runnerCredits = 4, sourceDefinitionId = 672) {
  const corpDeck = {
    ...ONR_V1_1_2K_CORP_DECK,
    cards: [
      { id: sourceDefinitionId, quantity: 1 },
      { id: 622, quantity: 1 },
      ...ONR_V1_1_2K_CORP_DECK.cards,
    ],
  };
  const runnerDeck = {
    ...ONR_V1_1_2K_RUNNER_DECK,
    cards: [
      { id: 248, quantity: 1 },
      ...ONR_V1_1_2K_RUNNER_DECK.cards.filter((c) => c.id !== 248),
    ],
  };
  let state = createGameAfterSetup({ seed, corpDeck, runnerDeck });
  state = apply(state, "corp", (a) => a.type === "mandatory_draw");
  state.corp.credits = 30;
  state.runner.credits = runnerCredits;
  const source = moveCorpCardToHq(state, sourceDefinitionId),
    ice = putCorpIceOnServer(state, "hq", 622),
    breaker = installRunnerProgramForTest(state, 248);
  const initial = structuredClone(state);
  state = apply(
    state,
    "corp",
    (a) =>
      a.type === "install_card" &&
      a.payload?.cardId === source &&
      a.payload.serverId === "hq",
  );
  state = apply(
    state,
    "corp",
    (a) => a.type === "rez_card" && a.source === source,
  );
  state = toRunnerTurnFromCorpMain(state);
  state = apply(
    state,
    "runner",
    (a) => a.type === "start_run" && a.payload?.serverId === "hq",
  );
  state = apply(state, "corp", (a) => a.type === "rez_ice" && a.source === ice);
  const input = (s: GameState) =>
    buildAiDecisionInput(s, "corp", {
      difficulty: "hard",
      decisionId: `${seed}:${s.stateVersion}`,
      ownDeckSnapshot: {
        deckSnapshotId: corpDeck.id,
        side: "corp",
        cards: corpDeck.cards.map((c) => ({
          cardId: c.id,
          quantity: c.quantity,
        })),
      },
    });
  return { state, source, ice, breaker, initial, input };
}
function ability(input: AiDecisionInput, source: string) {
  const action = input.legalActions.find(
    (a) => a.type === "activated_card_ability" && a.source === source,
  );
  if (!action)
    throw new Error("Native current encounter source action missing");
  return action;
}
function quote(
  input: AiDecisionInput,
  action: LegalAction,
): VisibleCorpEncounterStrengthQuote {
  const q = input.playerView.servers
    .flatMap((s) => s.ice)
    .flatMap((c) => c.currentEncounterDefenseQuotes ?? [])
    .find((q) => q.actionId === action.actionId);
  if (q?.kind !== "ice_strength" && q?.kind !== "ice_strength_protection")
    throw new Error("Native current encounter strength quote missing");
  return q;
}
function applied(state: GameState, action: LegalAction) {
  const r = applyAction(state, {
    matchId: state.matchId,
    side: action.side,
    actionId: action.actionId,
    clientKnownStateVersion: state.stateVersion,
  });
  if (!r.ok) throw new Error(r.error.message);
  return r.state;
}
function replay(initial: GameState, state: GameState) {
  const r = replayEvents(
    initial,
    state.eventLog.slice(initial.eventLog.length),
  );
  expect(r.ok).toBe(true);
  expect(r.actualFinalStateHash).toBe(hashState(state));
}
function decisionPath(input: AiDecisionInput) {
  const d = chooseAiAction(input),
    p = d.decisionDebug!.planFirstDecision!;
  expect(d.fallbackUsed).toBe(false);
  expect(d.timeoutUsed).toBe(false);
  expect(p.selectedPlan?.moduleId).toBe("corp.defend_servers");
  expect(p.route).toMatchObject({
    actionId: d.actionId,
    stateVersion: input.playerView.stateVersion,
    planInstanceId: p.selectedStep!.planInstanceId,
    stepId: p.selectedStep!.stepId,
  });
  return input.legalActions.find((a) => a.actionId === d.actionId)!;
}

it("uses reusable encounter strength through Defense, preserving its source and binding its delayed strain", () => {
  const f = native("c21-approved-quote-boundary", 4, 624);
  const original = hashState(f.state);
  const input = f.input(f.state),
    offered = ability(input, f.source),
    q = quote(input, offered);
  expect(hashState(f.state)).toBe(original);
  expect(q).toMatchObject({
    complete: true,
    sourceCardInstanceId: f.source,
    targetIceInstanceId: f.ice,
    stateVersion: f.state.stateVersion,
    actionId: offered.actionId,
    creditCost: 0,
    sourceTrashed: false,
    encounterEndCounter: {
      counterType: "strain",
      amount: 1,
      counterEffect: {
        kind: "ice_strength",
        amountPerCounter: -1,
        minimumStrength: 0,
      },
    },
  });
  expect(assessCorpPaidEncounterDefense(input, offered)).toMatchObject({
    productive: true,
  });
  expect(
    quote(
      buildAiDecisionInputDto({ ...input, playerView: input.playerView }),
      offered,
    ),
  ).toEqual(q);
  const selected = decisionPath(input);
  expect(selected.actionId).toBe(offered.actionId);
  const nativeStrength = (state: GameState) =>
    getPlayerView(state, "corp")
      .servers.find((server) => server.id === "hq")!
      .ice.find((card) => card.instanceId === f.ice)!.effectiveRunQuote!
      .encounterStrength;
  const beforeStrength = nativeStrength(f.state);
  if (beforeStrength === undefined) throw Error("Missing encounter strength");
  let after = applied(f.state, selected);
  // Load Regulator grants +4 now, but applies its wear only at encounter end.
  expect(nativeStrength(after)).toBe(beforeStrength + 4);
  expect(after.cardInstances[f.ice]!.counters?.strain ?? 0).toBe(0);
  expect(after.corp.credits).toBe(f.state.corp.credits);
  expect(after.run?.encounterEndIceCounters).toEqual([
    expect.objectContaining({
      sourceCardInstanceId: f.source,
      targetIceId: f.ice,
      amount: 1,
      counterType: "strain",
    }),
  ]);
  expect(
    getLegalActions(after, "corp").some(
      (a) => a.source === f.source && a.type === "activated_card_ability",
    ),
  ).toBe(false);
  expect(after.corp.archives).not.toContain(f.source);
  expect(
    JSON.stringify(buildMatchPlayerOffer(getPlayerView(f.state, "corp"))),
  ).not.toContain("currentEncounterDefenseQuotes");
  expect(
    getPlayerView(f.state, "runner")
      .servers.flatMap((server) => server.ice)
      .every((card) => card.currentEncounterDefenseQuotes === undefined),
  ).toBe(true);
  for (let step = 0; after.run && step < 20; step++) {
    const pass = [
      ...getLegalActions(after, "corp"),
      ...getLegalActions(after, "runner"),
    ].find((a) => a.type === "continue_run");
    if (!pass)
      throw Error(`Missing native run continuation at ${after.timingPoint}`);
    after = applied(after, pass);
  }
  expect(after.run).toBeUndefined();
  expect(after.cardInstances[f.ice]!.counters?.strain).toBe(1);
  expect(after.corp.servers.find((s) => s.id === "hq")!.root).toContain(
    f.source,
  );
  replay(f.initial, after);
});

it.each(["actionId", "stateVersion", "sourceTrashed"] as const)(
  "rejects an incorrect %s on a reusable-source quote",
  (field) => {
    const f = native("c21-incomplete-drift-" + field, 4, 624);
    const input = f.input(f.state),
      offered = ability(input, f.source),
      q = quote(input, offered);
    if (field === "actionId") q.actionId += "changed";
    if (field === "stateVersion") q.stateVersion++;
    if (field === "sourceTrashed") q.sourceTrashed = true;
    expect(() => assessCorpPaidEncounterDefense(input, offered)).toThrow(
      "engine_quote_contract_failed",
    );
  },
);

it.each([624, 672])(
  "does not pay or add strain for %i when the visible break was already unaffordable",
  (definitionId) => {
    const f = native(`c21-ai-already-denied-${definitionId}`, 2, definitionId),
      input = f.input(f.state),
      offered = ability(input, f.source);
    expect(assessCorpPaidEncounterDefense(input, offered)).toMatchObject({
      productive: false,
    });
    expect(decisionPath(input).type).toBe("continue_run");
  },
);

const stops = printedCard(622).printedSubroutines!.flatMap((s, i) =>
  s.kind === "end_the_run" ? [i] : [],
);

it.each([624, 672])(
  "passes with %i when the unbroken ETR stays payable both before and after the bonus",
  (definitionId) => {
    const f = native(`c21-ai-payable-both-${definitionId}`, 20, definitionId),
      input = f.input(f.state),
      action = ability(input, f.source);
    expect(quote(input, action)).toMatchObject({
      complete: true,
      remainingEndTheRunCount: stops.length,
      beforeExchange: { runnerBreak: { canPayFromCurrentCredits: true } },
      afterExchange: { runnerBreak: { canPayFromCurrentCredits: true } },
    });
    expect(assessCorpPaidEncounterDefense(input, action)).toMatchObject({
      productive: false,
    });
    const chosen = decisionPath(input);
    expect(chosen.type).toBe("continue_run");
    const state = applied(f.state, chosen);
    expect(state.corp.credits).toBe(f.state.corp.credits);
    expect(
      state.corp.servers.find((server) => server.id === "hq")!.root,
    ).toContain(f.source);
    replay(f.initial, state);
  },
);

it.each(["missing", "wrong_amount", "unknown_effect"])(
  "rejects %s delayed-strain facts on a retained source",
  (kind) => {
    const f = native(`c21-ai-delayed-drift-${kind}`, 4, 624);
    const input = f.input(f.state),
      action = ability(input, f.source),
      q = quote(input, action);
    if (!q.complete || !q.encounterEndCounter)
      throw Error("Complete retained-source quote required");
    if (kind === "missing") q.encounterEndCounter = null;
    else if (kind === "wrong_amount") q.encounterEndCounter.amount++;
    else if (kind === "unknown_effect")
      Object.assign(q.encounterEndCounter.counterEffect, {
        futureEffect: true,
      });
    expect(() => assessCorpPaidEncounterDefense(input, action)).toThrow(
      "engine_quote_contract_failed",
    );
  },
);

it("keeps a reusable source idle once every ETR is already broken", () => {
  const f = native("c21-ai-no-remaining-etr", 4, 624);
  expect(stops.length).toBeGreaterThan(0);
  f.state.run!.brokenSubroutineIndexes = [...stops];
  const initial = structuredClone(f.state);
  const input = f.input(f.state),
    offered = ability(input, f.source);
  expect(quote(input, offered)).toMatchObject({
    complete: true,
    remainingEndTheRunCount: 0,
    beforeExchange: null,
    afterExchange: null,
  });
  const selected = decisionPath(input);
  expect(selected.type).toBe("continue_run");
  const after = applied(f.state, selected);
  expect(after.run?.encounterEndIceCounters).toBeUndefined();
  replay(initial, after);
});

it.each([
  "action",
  "source",
  "target",
  "fort",
  "run",
  "version",
  "cost",
  "negative_cost",
  "after_credits",
  "payment",
  "unknown_nested",
  "missing",
])("fails closed on %s quote drift", (kind) => {
  const f = native(`c21-ai-drift-${kind}`),
    input = f.input(f.state),
    action = ability(input, f.source),
    q = quote(input, action);
  if (!q.complete) throw new Error("Native complete quote required");
  if (kind === "action") q.actionId += "changed";
  if (kind === "source") q.sourceCardInstanceId = f.ice;
  if (kind === "target") q.targetIceInstanceId = f.source;
  if (kind === "fort") q.sourceServerId = "rd";
  if (kind === "run") q.runId++;
  if (kind === "version") q.stateVersion++;
  if (kind === "cost") q.creditCost++;
  if (kind === "negative_cost")
    action.costs = [{ credits: -1 }, { credits: 2 }];
  if (kind === "after_credits") q.corpCreditsAfter++;
  if (
    kind === "payment" &&
    q.afterExchange?.complete &&
    q.afterExchange.runnerBreak
  )
    q.afterExchange.runnerBreak.requiredCredits++;
  if (
    kind === "unknown_nested" &&
    q.afterExchange?.complete &&
    q.afterExchange.runnerBreak
  )
    Object.assign(q.afterExchange.runnerBreak, { futurePayment: true });
  if (kind === "missing")
    input.playerView.servers
      .flatMap((s) => s.ice)
      .find((c) => c.instanceId === f.ice)!.currentEncounterDefenseQuotes = [];
  expect(() => assessCorpPaidEncounterDefense(input, action)).toThrow(
    "engine_quote_contract_failed",
  );
});

it.each([
  "before_strength",
  "after_strength",
  "unknown_run_field",
  "unknown_subroutine_field",
  "invalid_subroutine_amount",
  "unknown_trace_field",
  "invalid_conditional_cost",
  "invalid_modifier_source",
])("rejects deep runfact drift %s in both DTO and Consumer", (kind) => {
  const f = native(`c21-ai-deep-${kind}`),
    input = f.input(f.state),
    action = ability(input, f.source),
    q = quote(input, action);
  if (!q.complete) throw new Error("Native complete quote required");
  if (kind === "before_strength")
    Object.assign(q.before, { encounterStrength: "invalid" });
  if (kind === "after_strength")
    Object.assign(q.after, { encounterStrength: "invalid" });
  if (kind === "unknown_run_field")
    Object.assign(q.after, { unknownFutureField: true });
  if (kind === "unknown_subroutine_field")
    Object.assign(q.after.subroutines[0]!, { unknownFutureField: true });
  if (kind === "invalid_subroutine_amount")
    Object.assign(q.after.subroutines[0]!, { amount: "invalid" });
  if (kind === "unknown_trace_field")
    Object.assign(q.after.subroutines[0]!, {
      traceSuccessEffect: { type: "none", unknownFutureField: true },
    });
  if (kind === "invalid_conditional_cost")
    Object.assign(q.after, {
      conditionalEncounterEffects: [
        { kind: "corp_paid_add_end_the_run_subroutine", creditCost: "invalid" },
      ],
    });
  if (kind === "invalid_modifier_source")
    Object.assign(q.after, {
      breakSubroutineCostSourceDefinitionIds: ["invalid"],
    });
  expect(() => assessCorpPaidEncounterDefense(input, action)).toThrow(
    "engine_quote_contract_failed",
  );
  expect(() =>
    buildAiDecisionInputDto({ ...input, playerView: input.playerView }),
  ).toThrow("invalid_current_encounter_strength_quote");
});

it("rejects malformed packets in the DTO rather than silently dropping them", () => {
  const f = native("c21-ai-dto-closed"),
    input = f.input(f.state),
    action = ability(input, f.source),
    q = quote(input, action);
  Object.assign(q, { unknownFutureField: true });
  expect(() =>
    buildAiDecisionInputDto({ ...input, playerView: input.playerView }),
  ).toThrow("invalid_current_encounter_strength_quote");
});

it("keeps hidden installed identities outside the counterfactual quote", () => {
  const f = native("c21-ai-hidden-scope");
  const hidden = structuredClone(f.state);
  hidden.cardInstances[f.breaker]!.faceup = false;
  const first = f.input(hidden),
    firstAction = ability(first, f.source);
  const one = quote(first, firstAction);
  expect(one).toMatchObject({
    complete: false,
    reason: "installed_runner_visibility_unproven",
  });
  expect(one).not.toHaveProperty("after");
  hidden.cardInstances[f.breaker]!.definitionId = 249;
  const second = f.input(hidden);
  expect(quote(second, ability(second, f.source))).toEqual(one);
  expect(assessCorpPaidEncounterDefense(first, firstAction)).toMatchObject({
    productive: false,
  });
  expect(
    getPlayerView(f.state, "runner")
      .servers.flatMap((s) => s.ice)
      .every((c) => c.currentEncounterDefenseQuotes === undefined),
  ).toBe(true);
});

it.each(["top_level", "nested_effect"])(
  "does not certify an unknown %s source field",
  (kind) => {
    const f = native(`c21-ai-source-shape-${kind}`),
      lookup = implementations.cardImplementationForDefinitionId;
    vi.spyOn(
      implementations,
      "cardImplementationForDefinitionId",
    ).mockImplementation((id) => {
      const value = lookup(id);
      if (id !== 672 || !value) return value;
      return kind === "top_level"
        ? Object.assign({}, value, { unknownFutureMechanism: true })
        : {
            ...value,
            abilities: value.abilities!.map((ability) => ({
              ...ability,
              effects: ability.effects.map((effect) =>
                Object.assign({}, effect, { unknownFutureAmount: true }),
              ),
            })),
          };
    });
    const input = f.input(f.state),
      action = ability(input, f.source);
    expect(quote(input, action)).toMatchObject({
      complete: false,
      reason: "source_cost_or_lifecycle_projection_required",
    });
    expect(assessCorpPaidEncounterDefense(input, action)).toMatchObject({
      productive: false,
    });
  },
);

it("derives finite encounter semantics from the generic effect without claiming a future turn pulse", () => {
  const entry = listPlanningCardsWithFacts().find(
    (entry) => entry.facts.id === 624,
  )!;
  expect(planningCardByDefinitionId(624)).toBeDefined();
  const hint = deriveCardSpecAiHint(entry);
  expect(hint.actionCapabilitySemantics).toContainEqual(
    expect.objectContaining({
      capabilityKey: "boost_current_encounter_ice_strength",
      effects: expect.arrayContaining([
        expect.objectContaining({
          kind: "global_modifier",
          timing: "during_ice_encounter",
          amount: 4,
          finite: true,
        }),
      ]),
    }),
  );
  expect(hint.functionSignals).not.toContain("risk.self_trash");
  expect(hint.actionCapabilitySemantics).toContainEqual(
    expect.objectContaining({ capabilityKey: "remove_local_ice_strain" }),
  );
  expect(hint.effects).toContainEqual(
    expect.objectContaining({
      kind: "persistent_counter_effect",
      amountKind: "dynamic",
    }),
  );
});

it("accepts permuted before-fact keys without changing values, ownership or the applied action", () => {
  const f = native("c21-ai-permuted-runfacts"),
    input = f.input(f.state),
    action = ability(input, f.source),
    q = quote(input, action);
  if (!q.complete) throw new Error("Native complete quote required");
  const reverse = <T extends object>(value: T): T =>
    Object.fromEntries(Object.entries(value).reverse()) as T;
  const original = JSON.stringify(q.before);
  q.before = {
    ...reverse(q.before),
    subroutines: q.before.subroutines.map(reverse),
  };
  expect(JSON.stringify(q.before)).not.toBe(original);
  expect(assessCorpPaidEncounterDefense(input, action)).toMatchObject({
    productive: false,
  });
  const selected = decisionPath(input);
  expect(selected.type).toBe("continue_run");
  replay(f.initial, applied(f.state, selected));
});
