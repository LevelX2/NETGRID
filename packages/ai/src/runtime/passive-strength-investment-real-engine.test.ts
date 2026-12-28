import { currentStoredAiInputs } from "../evaluation/decision-checkpoints/stored-ai-input.test-support";
import { expectCurrentPlanBinding } from "../test-fixtures/current-plan-binding.test-support";
import { afterEach, describe, expect, it } from "vitest";
import {
  applyAction,
  createGameAfterSetup,
  getLegalActions,
  getPlayerView,
  hashState,
  projectVisibleIceAfterPassiveRunnerInstall,
  replayEvents,
} from "@netgrid/engine";
import {
  DEMO_DECKS,
  type DeckDefinition,
  type GameState,
} from "@netgrid/shared";
import catalog from "../../../../data/decks/standard-deck-catalog-1.0.0.json";
import { RealEngineFixtureBuilder } from "../evaluation/real-engine-fixture-builder";
import { buildAiDecisionInput } from "./ai-decision-input";
import { chooseAiAction } from "../ai-runtime-public-entrypoints";
import { buildDeckStrategyProfile } from "../deck-doctrine-strategy";
import { AI_HINTS_BY_CARD } from "../ai-hints";
import { evaluateRunnerHandDevelopment } from "../runner/hand-development/hand-development-evaluation";
import { assessPassiveStrengthInvestment } from "../runner/hand-development/passive-strength-investment";
import { assessPassiveStrengthDevelopment } from "../runner/hand-development/passive-strength-development";
import {
  buildRunnerEconomyPosture,
  evaluateRunnerRunTargets,
} from "../runner-run-target-evaluation";
import { resetResidentPlanPortfolioMemory } from "../plans/resident-plan-portfolio-memory";
import capturedInvestment from "../../../../data/scenarios/ai-decision-checkpoints/cp-clown-strength-pool-investment-g9-d324.json";
import capturedContinuation from "../../../../data/scenarios/ai-decision-checkpoints/cp-clown-p6-continuation-g6-d239-241.json";
import {
  restoreAiRuntimeCheckpoint,
  type AiRuntimeCheckpointV1,
} from "../evaluation/decision-checkpoints/runtime-checkpoint";
import type { AiDecisionInputWithDeckCapabilities } from "./ai-decision-input";

const runner = catalog.decks.find(
  (d) =>
    d.standardDeckId ===
    "standard_runner_krashkurs_clown_kreditmaschine_2026_07_11",
)!;
const corp = catalog.decks.find((d) => d.name === "Dr. Dreffs letzte Visite")!;
const clownId = 224;
const krashId = 251;
const snapshot = {
  deckSnapshotId: runner.standardDeckId,
  side: "runner" as const,
  cards: runner.cards,
};
afterEach(resetResidentPlanPortfolioMemory);

function apply(state: GameState, side: "corp" | "runner", actionId: string) {
  const result = applyAction(state, {
    matchId: state.matchId,
    side,
    actionId,
    clientKnownStateVersion: state.stateVersion,
    idempotencyKey: `strength:${state.stateVersion}:${actionId}`,
  });
  if (!result.ok) throw new Error(result.error.message);
  return result.state;
}

function fixture() {
  const deck = (d: typeof runner): DeckDefinition => ({
    id: d.standardDeckId,
    name: d.name,
    side: d.side as "runner" | "corp",
    identity: d.identityCardId,
    cards: d.cards.map((c) => ({ id: c.cardId, quantity: c.quantity })),
  });
  let state = createGameAfterSetup({
    seed: "clown-strength-investment",
    matchId: "clown-strength-investment",
    runnerDeck: deck(runner),
    corpDeck: deck(corp),
    agendaPointsToWin: 7,
  });
  state = apply(
    state,
    "corp",
    getLegalActions(state, "corp").find((a) => a.type === "mandatory_draw")!
      .actionId,
  );
  RealEngineFixtureBuilder.forState(state).withCorpHqSize(5);
  state = apply(
    state,
    "corp",
    getLegalActions(state, "corp").find((a) => a.type === "end_turn")!.actionId,
  );
  const f = RealEngineFixtureBuilder.forState(state)
    .withRunnerCredits(40)
    .withRunnerClicks(3)
    .withRunnerGripSize(0)
    .withRunnerProgramInstalled(krashId)
    .withRunnerCardInGrip(clownId)
    .withRezzedCorpIceOnServer("rd", 491)
    .withRezzedCorpIceOnServer("rd", 76);
  for (const id of [
    358,
    149,
    258,
    208,
  ])
    f.withRunnerCardInGrip(id);
  state.runner.memoryUsed = 1;
  return state;
}

function assess(state: GameState) {
  const input = buildAiDecisionInput(state, "runner", {
    difficulty: "hard",
    decisionId: `strength:${state.stateVersion}`,
    profileId: "strength-investment",
    ownDeckSnapshot: snapshot,
  });
  const evaluation = evaluateRunnerHandDevelopment({ input }).find(
    (e) => e.definitionId === clownId,
  )!;
  const targets = evaluateRunnerRunTargets({ input });
  const investment = assessPassiveStrengthInvestment(
    input,
    evaluation,
    targets,
    buildRunnerEconomyPosture({ input }),
  );
  return { input, evaluation, targets, investment };
}

function expectClownInstall(input: AiDecisionInputWithDeckCapabilities) {
  const decision = chooseAiAction(input);
  const { root, executor, action, plan } = expectCurrentPlanBinding(
    input,
    decision,
    {
      root: "runner.develop_board_and_hand",
      target: { kind: "card", id: String(clownId) },
    },
  );
  expect(root.instanceId).toBe(executor.instanceId);
  expect(plan.selectedPlan?.moduleId).toBe("runner.develop_board_and_hand");
  expect(plan.executionOrigin?.leafPlanInstanceId).toBe(plan.selectedPlan?.instanceId);
  const card = input.playerView.own.gripOrHq.find((c) => c.instanceId === action.source)!;
  expect(card.definitionId).toBe(clownId);
  expect(action).toMatchObject({
    type: "install_card",
    costs: [{ clicks: 1, credits: 4 }],
    payload: { cardId: card.instanceId },
  });
  expect(action.payload?.runnerProgramTrashBeforeInstall).not.toBe(true);
  expect(root.moduleState).toMatchObject({
    signal: {
      definitionId: clownId,
      purposeCode: "amortize_passive_ice_strength_reduction",
      actionIds: [action.actionId],
    },
  });
  return { action, root };
}

describe("canonical passive strength investment", () => {
  it.each([
    ["classic_blind", false],
    ["modern_open", true],
  ] as const)(
    "quotes Clown against the actual %s Rex rules",
    (traceRulesProfile, admitted) => {
      const rex = 476;
      const datacomb = 76;
      const runnerDeck: DeckDefinition = {
        ...DEMO_DECKS.demo_runner_001,
        cards: [
          { id: clownId, quantity: 2 },
          { id: krashId, quantity: 12 },
        ],
      };
      const corpDeck: DeckDefinition = {
        ...DEMO_DECKS.demo_corp_001,
        cards: [
          ...DEMO_DECKS.demo_corp_001.cards,
          { id: rex, quantity: 1 },
          { id: datacomb, quantity: 1 },
        ],
      };
      let state = createGameAfterSetup({
        seed: "review-seven-passive",
        runnerDeck,
        corpDeck,
        traceRulesProfile,
      });
      state = apply(
        state,
        "corp",
        getLegalActions(state, "corp").find(
          (action) => action.type === "mandatory_draw",
        )!.actionId,
      );
      RealEngineFixtureBuilder.forState(state).withCorpHqSize(5);
      state = apply(
        state,
        "corp",
        getLegalActions(state, "corp").find(
          (action) => action.type === "end_turn",
        )!.actionId,
      );
      RealEngineFixtureBuilder.forState(state)
        .withRunnerGripSize(0)
        .withRunnerCardInGrip(clownId)
        .withRunnerProgramInstalled(krashId)
        .withRunnerCredits(20)
        .withRunnerClicks(4)
        .withCorpCredits(3)
        .withRezzedCorpIceOnServer("rd", datacomb)
        .withRezzedCorpIceOnServer("rd", rex);
      state.runner.memoryUsed = 1;
      const input = buildAiDecisionInput(state, "runner", {
        ownDeckSnapshot: {
          deckSnapshotId: runnerDeck.id,
          side: "runner",
          cards: runnerDeck.cards.map(({ id, quantity }) => ({
            cardId: id,
            quantity,
          })),
        },
      });
      const clown = input.playerView.own.gripOrHq.find(
        (card) => card.definitionId === clownId,
      )!;
      const offer = input.legalActions.find(
        (action) =>
          action.type === "install_card" && action.source === clown.instanceId,
      )!;
      const development = (position: typeof input) =>
        assessPassiveStrengthDevelopment(
          position,
          clownId,
          clown.memoryCost!,
          offer.costs.reduce((sum, cost) => sum + (cost.credits ?? 0), 0),
          offer.costs.reduce((sum, cost) => sum + (cost.clicks ?? 0), 0),
          0,
          input.playerView.own.rig!,
        );
      expect(offer.expiresAtStateVersion).toBe(state.stateVersion);
      expect(input.playerView.traceRulesProfile).toBe(traceRulesProfile);
      expect(development(input)?.admitted === true).toBe(admitted);
      const missing = structuredClone(input);
      delete missing.playerView.traceRulesProfile;
      expect(() => development(missing)).toThrow(
        "invalid_player_view_card_projection",
      );
    },
  );

  function continuationCheckpoints() {
    return (
      currentStoredAiInputs(capturedContinuation) as unknown as {
        checkpoints: Array<{
          decisionIndex: number;
          input: AiDecisionInputWithDeckCapabilities;
          runtime?: AiRuntimeCheckpointV1;
        }>;
      }
    ).checkpoints;
  }

  it("uses the currently admitted central surplus probe before a speculative draw at D239", () => {
    const first = continuationCheckpoints().find(
      (point) => point.decisionIndex === 239,
    )!;
    restoreAiRuntimeCheckpoint(
      first.input,
      first.input.ownDeckSnapshot!.deckSnapshotId,
      first.runtime!,
    );
    const original = JSON.stringify(first.input);
    const { action, plan } = expectCurrentPlanBinding(
      first.input,
      chooseAiAction(first.input),
      { root: "runner.pressure_central", target: { kind: "server", id: "rd" } },
    );
    expect(action).toMatchObject({
      type: "start_run",
      source: "basic_action",
      costs: [{ clicks: 1 }],
      payload: { serverId: "rd" },
    });
    expect(plan.selectedPlan?.evidenceCodes).toContain(
      "runner_central_surplus_probe",
    );
    expect(
      first.input.playerView.own.gripOrHq.some(
        (card) => card.definitionId === clownId,
      ),
    ).toBe(false);
    expect(JSON.stringify(first.input)).toBe(original);
  });

  it("installs Clown from the captured post-draw position without another credit action at D240", () => {
    const checkpoints = continuationCheckpoints();
    const first = checkpoints.find((point) => point.decisionIndex === 239)!;
    const next = checkpoints.find((point) => point.decisionIndex === 240)!;
    const { input } = next;
    // D240 is the recorded result of a draw, not the result of the current
    // D239 chooser (which now admits a central surplus probe). The capture
    // stores runtime only before that draw: restore that actual commitment,
    // then revalidate against its observed post-draw input, without splicing
    // in the different route selected by today's D239 chooser.
    restoreAiRuntimeCheckpoint(
      first.input,
      first.input.ownDeckSnapshot!.deckSnapshotId,
      first.runtime!,
    );
    expect(input.matchId).toBe(first.input.matchId);
    expect(input.playerView.stateVersion).toBe(
      first.input.playerView.stateVersion + 1,
    );
    const before = first.input.playerView.own;
    const after = input.playerView.own;
    expect(after.clicks).toBe(before.clicks - 1);
    expect(after.credits).toBe(before.credits);
    expect(after.gripOrHq).toHaveLength(before.gripOrHq.length + 1);
    const { action } = expectClownInstall(input);
    expect(
      before.gripOrHq.some((card) => card.instanceId === action.source),
    ).toBe(false);
  });
  it("selects the real G9 D324 investment that funds the cheaper HQ path", () => {
    const capture = currentStoredAiInputs(capturedInvestment) as unknown as {
      input: AiDecisionInputWithDeckCapabilities;
      runtime: AiRuntimeCheckpointV1;
    };
    const { input, runtime } = capture;
    restoreAiRuntimeCheckpoint(
      input,
      input.ownDeckSnapshot!.deckSnapshotId,
      runtime,
    );
    const { action, root } = expectClownInstall(input);
    const hq = input.legalActions.find(
      (offer) => offer.type === "start_run" && offer.source === "basic_action" &&
        offer.payload?.serverId === "hq",
    )!;
    expect(hq.expiresAtStateVersion).toBe(input.playerView.stateVersion);
    expect(root.moduleState).toMatchObject({
      signal: {
        evidenceCodes: expect.arrayContaining([
          `runner_passive_strength_route:${hq.actionId}`,
          `runner_passive_strength_install:${action.actionId}`,
          "runner_passive_strength_before_liquid_cost:22",
          "runner_passive_strength_after_liquid_cost:16",
          "runner_passive_strength_current_saving:6",
          "runner_passive_strength_protected_liquid_reserve:10",
        ]),
      },
    });
  });
  it.each([15, 16])(
    "checks the post-install liquid reserve at %i credits with a real renewing pool",
    (credits) => {
      const state = fixture();
      RealEngineFixtureBuilder.forState(state)
        .withRunnerCredits(credits)
        .withRunnerProgramInstalled(283);
      const source = Object.values(state.cardInstances).find(
        (c) =>
          c.definitionId === 283 &&
          c.zone.zone === "rig",
      )!;
      source.counters = { bit: 2 };
      state.runner.memoryUsed = 2;
      const { input, evaluation, investment } = assess(state);
      expect(investment?.admitted).toBe(credits === 16);
      if (credits === 16) {
        const decision = chooseAiAction(input);
        expect(decision.actionId).toBe(evaluation.legalActionId);
        const next = apply(state, "runner", decision.actionId!);
        expect(next.runner.credits).toBe(12);
        expect(next.cardInstances[source.instanceId]!.counters?.bit).toBe(2);
      }
    },
  );

  it("admits Streetware with its real install and rematerializes its actual bank build", () => {
    let state = fixture();
    state.runner.credits = 5;
    const input = assess(state).input;
    const source = input.playerView.own.gripOrHq.find(
      (c) => c.definitionId === 208,
    )!;
    const decision = chooseAiAction(input);
    expect(decision.decisionDebug?.planFirstDecision?.portfolio).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          moduleId: "runner.credit_bank",
          phase: "install",
          viability: "ready",
        }),
      ]),
    );
    const install = input.legalActions.find(
      (a) => a.type === "install_card" && a.source === source.instanceId,
    )!;
    state = apply(state, "runner", install.actionId);
    const afterInput = buildAiDecisionInput(state, "runner", {
      difficulty: "hard",
      decisionId: "bank-after-install",
      profileId: "strength-investment",
      ownDeckSnapshot: snapshot,
    });
    const build = afterInput.legalActions.find(
      (a) =>
        a.source === source.instanceId &&
        a.payload?.cardImplementationAddsHostedCredits === true,
    )!;
    expect(build).toBeDefined();
    const afterDecision = chooseAiAction(afterInput);
    expect(afterDecision.decisionDebug?.planFirstDecision?.portfolio).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          moduleId: "runner.credit_bank",
          phase: "build",
          viability: "ready",
        }),
      ]),
    );
    state = apply(state, "runner", build.actionId);
    expect(state.cardInstances[source.instanceId]!.counters?.bit).toBe(3);
    expect(state.runner.credits).toBe(4);
  });

  it("prices compatible recurring credits and rejects a saving already absorbed by the pool", () => {
    const state = fixture();
    RealEngineFixtureBuilder.forState(state)
      .withRunnerProgramInstalled(223)
      .withRunnerProgramInstalled(283);
    state.runner.memoryUsed = 3;
    for (const id of state.runner.rig.programs) {
      const card = state.cardInstances[id]!;
      if (card.definitionId === 223) card.counters = { bit: 3 };
      if (card.definitionId === 283)
        card.counters = { bit: 2 };
    }
    expect(assess(state).investment?.admitted).toBe(true);
    RealEngineFixtureBuilder.forState(state).withCorpCardInHq(
      76,
    );
    expect(assess(state).investment?.admitted).toBe(false);
    // Spent pools do not disappear from the next-turn economic comparison.
    for (const id of state.runner.rig.programs)
      state.cardInstances[id]!.counters = { bit: 0 };
    const exhausted = assess(state);
    expect(exhausted.investment?.admitted).toBe(false);
    expect(
      exhausted.input.playerView.own.rig!.find(
        (c) => c.definitionId === 223,
      )!.counterDisplays,
    ).toContainEqual(
      expect.objectContaining({
        amount: 0,
        creditPool: expect.objectContaining({ capacity: 3 }),
      }),
    );
  });

  it("values an unrevealed board as a conditional option, never a known saving", () => {
    const state = fixture();
    for (const id of state.corp.servers.find((s) => s.id === "rd")!.ice) {
      state.cardInstances[id]!.rezzed = false;
      state.cardInstances[id]!.faceup = false;
    }
    const { investment } = assess(state);
    expect(investment).toMatchObject({ admitted: true, priorityClass: "P5" });
    expect(investment!.evidenceCodes).toContain(
      "runner_passive_strength_unrevealed_board_option_value",
    );
    expect(
      investment!.evidenceCodes.some(
        (e) => e.includes("saving_per_run:") || e.includes("current_saving:"),
      ),
    ).toBe(false);
    const changed = structuredClone(state);
    changed.runner.stack.reverse();
    changed.corp.rd.reverse();
    for (const id of changed.corp.servers.find((s) => s.id === "rd")!.ice)
      changed.cardInstances[id]!.definitionId = 491;
    expect(assess(changed).investment).toEqual(investment);
  });
  it("connects real hints, coverage and the Clown engine without mocked roles", () => {
    const profile = buildDeckStrategyProfile(snapshot);
    expect(
      AI_HINTS_BY_CARD.get(krashId)?.breakerProfile?.emergencyCoverage,
    ).not.toBe(true);
    expect(profile.runnerProfile?.coverageProfile.universal.count).toBe(3);
    expect(profile.primaryStrategies).toContain("runner.rig_first");
    expect(
      profile.runnerEngineDoctrine?.providers.find((p) => p.cardId === clownId)
        ?.supportCapabilities,
    ).toContain("runner.coverage.breaker");
    const dropp = buildDeckStrategyProfile({
      ...snapshot,
      cards: [{ cardId: 231, quantity: 3 }],
    });
    expect(dropp.runnerProfile?.coverageProfile.universal.count).toBe(0);
    expect(
      AI_HINTS_BY_CARD.get(231)?.breakerProfile?.sideEffects,
    ).toContain("ends_run_after_use");
  });

  it("quotes the marginal reduction exactly as the real Engine install", () => {
    const state = fixture(),
      { input, evaluation } = assess(state);
    const ice = input.playerView.servers.find((s) => s.id === "rd")!.ice;
    const predicted = ice.map(
      (c) =>
        projectVisibleIceAfterPassiveRunnerInstall(clownId, c)!
          .effectiveRunQuote!.encounterStrength,
    );
    const next = apply(state, "runner", evaluation.legalActionId!);
    expect(
      getPlayerView(next, "runner")
        .servers.find((s) => s.id === "rd")!
        .ice.map((c) => c.effectiveRunQuote!.encounterStrength),
    ).toEqual(predicted);
    expect(state.runner.credits).toBe(40);
    expect(ice.map((card) => card.definitionId)).toEqual(expect.arrayContaining([491, 76]));
    for (const card of ice) {
      expect(
        projectVisibleIceAfterPassiveRunnerInstall(clownId, { ...card, known: false }),
      ).toBeUndefined();
      expect(
        projectVisibleIceAfterPassiveRunnerInstall(krashId, card),
      ).toBeUndefined();
    }
  });

  it("stacks a second installation only once against the existing encounter quote", () => {
    let state = fixture();
    state = apply(state, "runner", assess(state).evaluation.legalActionId!);
    // Move another copy; the generic fixture helper would return the first
    // installed Clown to the grip and falsely test a first installation again.
    const secondId = state.runner.stack.find(
      (id) => state.cardInstances[id]!.definitionId === clownId,
    )!;
    state.runner.stack = state.runner.stack.filter((id) => id !== secondId);
    state.runner.grip.push(secondId);
    state.cardInstances[secondId]!.zone = { side: "runner", zone: "grip" };
    const { input, evaluation } = assess(state);
    const before = input.playerView.servers.find((s) => s.id === "rd")!.ice;
    const predicted = before.map(
      (c) =>
        projectVisibleIceAfterPassiveRunnerInstall(clownId, c)!
          .effectiveRunQuote!.encounterStrength,
    );
    const decision = chooseAiAction(input);
    expect(decision.actionId).toBe(evaluation.legalActionId);
    expect(
      decision.decisionDebug?.planFirstDecision?.selectedPlan?.moduleId,
    ).toBe("runner.develop_board_and_hand");
    const next = apply(state, "runner", decision.actionId!);
    expect(
      next.runner.rig.programs.filter(
        (id) => next.cardInstances[id]!.definitionId === clownId,
      ),
    ).toHaveLength(2);
    expect(
      getPlayerView(next, "runner")
        .servers.find((s) => s.id === "rd")!
        .ice.map((c) => c.effectiveRunQuote!.encounterStrength),
    ).toEqual(predicted);
    expect(predicted).toEqual(
      before.map((c) =>
        Math.max(0, c.effectiveRunQuote!.encounterStrength! - 1),
      ),
    );
  });

  it("derives other strength support and Corp hand capacity from their real mechanics", () => {
    for (const id of [149, 258])
      expect(AI_HINTS_BY_CARD.get(id)?.roles).toContain("icebreaker_support");
    for (const id of [
      534,
      417,
    ])
      expect(
        AI_HINTS_BY_CARD.get(id)?.effects?.find(
          (e) => e.kind === "hand_size_modifier",
        )?.scope,
      ).toBe("corp");
  });

  it("admits and selects an amortizing installation through the development plan", () => {
    const { input, evaluation, investment } = assess(fixture());
    expect(investment?.admitted).toBe(true);
    const decision = chooseAiAction(input);
    expect(decision.actionId).toBe(evaluation.legalActionId);
    expect(decision.fallbackUsed).toBe(false);
    const plan = decision.decisionDebug?.planFirstDecision;
    expect(plan?.lane).toBe("plan");
    expect(plan?.selectedStep.planInstanceId).toBe(plan?.leafExecutorInstanceId);
    expect(plan?.route).toMatchObject({
      actionId: evaluation.legalActionId,
      stateVersion: input.playerView.stateVersion,
      planInstanceId: plan?.leafExecutorInstanceId,
      stepId: plan?.selectedStep.stepId,
    });
    expect(plan?.portfolio.find((instance) =>
      instance.instanceId === plan.executionOrigin?.leafPlanInstanceId,
    )?.moduleId).toBe("runner.develop_board_and_hand");
  });

  it.each(["poor", "no_mu", "matchpoint", "zero_strength"])(
    "defers %s instead of forcing the named deck card",
    (condition) => {
      const state = fixture();
      if (condition === "poor") state.runner.credits = 4;
      if (condition === "no_mu") state.runner.memoryUsed = 4;
      if (condition === "matchpoint") state.agendaPointsToWin = 2;
      if (condition === "zero_strength")
        for (const id of state.corp.servers.find((s) => s.id === "rd")!.ice)
          state.cardInstances[id]!.strengthModifier = -20;
      const { investment, input, evaluation } = assess(state);
      expect(investment?.admitted).toBe(false);
      if (evaluation.legalActionId)
        expect(chooseAiAction(input).actionId).not.toBe(
          evaluation.legalActionId,
        );
    },
  );

  it("admits preparatory strength support while reserving the hand breaker's credits and MU", () => {
    const state = fixture();
    RealEngineFixtureBuilder.forState(state).withRunnerCardInGrip(krashId);
    state.runner.memoryUsed = 0;
    const { input, investment } = assess(state);
    expect(investment).toMatchObject({ admitted: true, priorityClass: "P5" });
    expect(investment!.evidenceCodes).toContain(
      "runner_passive_strength_consumer_location:hand",
    );
    const decision = chooseAiAction(input);
    expect(decision.decisionDebug?.planFirstDecision?.portfolio).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          moduleId: "runner.develop_board_and_hand",
          viability: "ready",
        }),
      ]),
    );
    state.runner.memoryUsed = input.playerView.own.memoryLimit! - 1;
    expect(assess(state).investment?.admitted).toBe(false);
    state.runner.memoryUsed = 0;
    state.runner.credits = 6;
    expect(assess(state).investment?.admitted).toBe(false);
  });

  it("uses the last click for future savings and applies the exact owned installation", () => {
    const state = fixture();
    state.runner.clicks = 1;
    const { input, evaluation, investment } = assess(state);
    expect(investment).toMatchObject({ admitted: true, priorityClass: "P4" });
    const decision = chooseAiAction(input);
    expect(decision.actionId).toBe(evaluation.legalActionId);
    const pf = decision.decisionDebug!.planFirstDecision!;
    expect(pf.selectedPlan?.moduleId).toBe("runner.develop_board_and_hand");
    expect(pf.route?.actionId).toBe(decision.actionId);
    expect(pf.executionOrigin?.leafPlanInstanceId).toBe(pf.leafExecutorInstanceId);
    const next = apply(state, "runner", decision.actionId!);
    expect(next.runner.rig.programs).toContain(evaluation.cardInstanceId);
    expect(next.runner.credits).toBe(36);
    expect(next.runner.clicks).toBe(0);
  });

  it("uses only remaining own-deck composition for a future breaker and rejects an exhausted consumer", () => {
    const state = fixture();
    const f = RealEngineFixtureBuilder.forState(state);
    f.withRunnerCardInGrip(krashId)
      .withRunnerGripSize(0)
      .withRunnerCardInGrip(clownId);
    state.runner.memoryUsed = 0;
    const breakers = state.runner.stack.filter(
      (id) => state.cardInstances[id]!.definitionId === krashId,
    );
    const others = state.runner.stack.filter((id) => !breakers.includes(id));
    const kept = new Set([...breakers, ...others.slice(0, 3)]);
    for (const id of state.runner.stack.filter((id) => !kept.has(id))) {
      state.runner.heap.push(id);
      state.cardInstances[id]!.zone = { side: "runner", zone: "heap" };
    }
    state.runner.stack = state.runner.stack.filter((id) => kept.has(id));
    const before = assess(state).investment;
    expect(before).toMatchObject({ admitted: true, priorityClass: "P5" });
    expect(before!.evidenceCodes).toContain(
      "runner_passive_strength_consumer_location:deck",
    );
    state.runner.stack.reverse();
    expect(assess(state).investment).toEqual(before);
    for (const id of breakers) {
      state.runner.stack = state.runner.stack.filter((entry) => entry !== id);
      state.runner.heap.push(id);
      state.cardInstances[id]!.zone = { side: "runner", zone: "heap" };
    }
    expect(assess(state).investment?.admitted).toBe(false);
  });

  it.each([false, true])(
    "builds two Clowns in one runtime and checks the third against spare memory (%s)",
    (extraMemory) => {
      let state = fixture();
      if (extraMemory) {
        state.runner.clicks = 4;
        const memoryCard = getPlayerView(state, "runner").own.gripOrHq.find(
          (c) => c.definitionId === 358,
        )!;
        const install = getLegalActions(state, "runner").find(
          (a) =>
            a.type === "install_card" && a.source === memoryCard.instanceId,
        )!;
        state = apply(state, "runner", install.actionId);
      }
      const copies = state.runner.stack.filter(
        (id) => state.cardInstances[id]!.definitionId === clownId,
      );
      for (const id of copies) {
        state.runner.stack = state.runner.stack.filter((entry) => entry !== id);
        state.runner.grip.push(id);
        state.cardInstances[id]!.zone = { side: "runner", zone: "grip" };
      }
      const initial = structuredClone(state);
      const eventStart = state.eventLog.length;
      for (const installedCount of [1, 2]) {
        const { input } = assess(state);
        const decision = chooseAiAction(input);
        const action = input.legalActions.find(
          (a) => a.actionId === decision.actionId,
        )!;
        expect(action.type).toBe("install_card");
        expect(
          input.playerView.own.gripOrHq.find(
            (c) => c.instanceId === action.source,
          )?.definitionId,
        ).toBe(clownId);
        expect(
          decision.decisionDebug?.planFirstDecision?.selectedPlan?.moduleId,
        ).toBe("runner.develop_board_and_hand");
        state = apply(state, "runner", action.actionId);
        expect(
          state.runner.rig.programs.filter(
            (id) => state.cardInstances[id]!.definitionId === clownId,
          ),
        ).toHaveLength(installedCount);
      }
      const third = assess(state);
      expect(third.investment?.admitted).toBe(true);
      const decision = chooseAiAction(third.input);
      if (extraMemory) {
        expect(decision.decisionDebug?.planFirstDecision?.portfolio).toEqual(
          expect.arrayContaining([
            expect.objectContaining({
              moduleId: "runner.develop_board_and_hand",
              target: { kind: "card", id: String(clownId) },
              viability: "ready",
            }),
          ]),
        );
      } else {
        expect(third.evaluation.deferReason).toBe("missing_mu");
        expect(decision.actionId).not.toBe(third.evaluation.legalActionId);
      }
      expect(decision.fallbackUsed).toBe(false);
      const replay = replayEvents(initial, state.eventLog.slice(eventStart));
      expect(replay.ok).toBe(true);
      expect(hashState(replay.state)).toBe(hashState(state));
    },
  );

  it.each([
    [251, "runner.rig_and_coverage"],
    [
      197,
      "runner.develop_board_and_hand",
    ],
    [223, "runner.recurring_economy"],
    [283, "runner.recurring_economy"],
    [192, "runner.recurring_economy"],
    [208, "runner.credit_bank"],
  ] as const)("binds canonical core card %s to its existing owner", (cardId, owner) => {
    const state = fixture();
    const f = RealEngineFixtureBuilder.forState(state)
      .withRunnerGripSize(0)
      .withRunnerCardInGrip(cardId!);
    if (cardId === 197 || cardId === krashId) {
      f.withRunnerCardInGrip(krashId);
      state.runner.memoryUsed = 0;
    }
    if (cardId === 208)
      state.runner.credits = 5;
    const input = buildAiDecisionInput(state, "runner", {
      difficulty: "hard",
      profileId: "core-card-audit",
      ownDeckSnapshot: snapshot,
    });
    const decision = chooseAiAction(input);
    const pf = decision.decisionDebug!.planFirstDecision!;
    const ownPlans = pf.portfolio.filter((p) => p.moduleId === owner);
    if (cardId === krashId) {
      expect(pf.selectedPlan?.moduleId).toBe(owner);
      const action = input.legalActions.find(
        (a) => a.actionId === decision.actionId,
      )!;
      expect(action.type).toBe("install_card");
      expect(
        input.playerView.own.gripOrHq.find(
          (c) => c.instanceId === action.source,
        )?.definitionId,
      ).toBe(krashId);
      expect(
        apply(state, "runner", action.actionId).runner.rig.programs,
      ).toContain(action.source);
    } else {
      const targetId =
        owner === "runner.credit_bank" || owner === "runner.recurring_economy"
          ? input.playerView.own.gripOrHq.find(
              (c) => c.definitionId === cardId,
            )!.instanceId
          : String(cardId);
      expect(ownPlans).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            target: expect.objectContaining({ id: targetId }),
          }),
        ]),
      );
      if (
        owner === "runner.develop_board_and_hand" ||
        owner === "runner.credit_bank"
      ) {
        expect(
          ownPlans.some(
            (p) => p.target?.id === targetId && p.viability === "ready",
          ),
        ).toBe(true);
      }
    }
  });
});
