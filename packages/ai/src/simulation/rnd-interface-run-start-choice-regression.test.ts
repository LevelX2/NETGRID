import { currentOffer } from "../test-fixtures/current-offer.test-support";
import {
  applyAction,
  createGameAfterSetup,
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
} from "@netgrid/engine";
import type { AiDecision, DeckDefinition, GameState } from "@netgrid/shared";
import { describe, expect, it } from "vitest";
import standardDeckCatalog from "../../../../data/decks/standard-deck-catalog-1.0.0.json";
import { chooseAiAction } from "../index";
import { buildAiDecisionInput } from "../runtime/ai-decision-input";
import { buildPlanningStateIdentity } from "../plans/turn-planning-contracts";
import { resetResidentPlanPortfolioMemory } from "../plans/resident-plan-portfolio-memory";
import { planningCardFactsByDefinitionId } from "@netgrid/cards/planning";
import { PlanResolutionFailure } from "../plans/plan-resolution-failure";
import { selectedRunnerRunStartOrderChoiceOptionId } from "../runner/run-window/runner-run-start-order-choice";

const PROTOCOL = 262;
const CONFERENCE = 396;
const LENA = 717;
const BOON = 214;

describe("R&D Interface Dig run-start choice regression", () => {
  it.each([0, 37])(
    "keeps the activated run and real ordering choice on the central-pressure origin at v%i",
    (version) => {
      const fixture = runStartFixture(version);
      const initial = structuredClone(fixture.state);
      const source = chooseAiAction(fixture.input(fixture.state, true));
      expect(
        fixture
          .input(fixture.state)
          .legalActions.find((action) => action.actionId === source.actionId),
      ).toMatchObject({
        type: "activated_card_ability",
        payload: { runServerId: "rd" },
      });
      expect(source).toMatchObject({
        fallbackUsed: false,
        decisionDebug: { planKind: "runner.pressure_central" },
      });
      let state = applyDecision(fixture.state, source);
      expect(state.run?.runId).toBe(state.stateVersion);
      expect(state.pendingChoice?.source).toBe(
        `runner_run_start.order:${state.run!.runId}`,
      );
      const choiceInput = fixture.input(state);
      const choice = chooseAiAction(choiceInput);
      expect(choice).toMatchObject({
        actionId: currentOffer(choiceInput, "resolve_choice").actionId,
        selectedChoices: {
          choiceId: choiceInput.playerView.pendingChoice!.choiceId,
        },
        fallbackUsed: false,
        decisionDebug: { planKind: "runner.pressure_central" },
      });
      for (const prefix of ["plan_first_root:", "plan_first_executor:"]) {
        const origin = source.evidence?.find((fact) => fact.startsWith(prefix));
        expect(origin).toBeDefined();
        expect(choice.evidence).toContain(origin);
      }
      expect(choice.evidence).toContain(
        "plan_scheduler:window:plan_bound_runner_run_start_order_choice:none",
      );
      state = applyDecision(state, choice);
      expect(state.pendingChoice?.source).toMatch(
        /^p3_33\.private_look:successful_run:/,
      );
      expect(getPlayerView(state, "corp").pendingChoice).toBeUndefined();
      expect(state.run?.attackedServerId).toBe("rd");
      expect(
        fixture.conferenceIds.every((id) => state.runner.heap.includes(id)),
      ).toBe(true);
      const replay = replayEvents(
        initial,
        state.eventLog.slice(initial.eventLog.length),
      );
      expect(replay.ok).toBe(true);
      expect(replay.errors).toEqual([]);
      expect(hashState(replay.state)).toBe(hashState(state));
    },
  );

  it("retains the R&D run origin while two native hosted-credit sources each bank one bit", () => {
    const fixture = runStartFixture(37, LENA);
    const start = chooseAiAction(fixture.input(fixture.state, true));
    expect(start.decisionDebug?.planKind).toBe("runner.pressure_central");
    const pending = applyDecision(fixture.state, start);
    expect(pending.pendingChoice?.source).toBe(
      `runner_run_start.order:${pending.run!.runId}`,
    );
    expect(pending.pendingChoice?.options).toHaveLength(2);
    expect(
      fixture.conferenceIds.map(
        (id) => pending.cardInstances[id]?.counters?.bit ?? 0,
      ),
    ).toEqual([0, 0]);
    const input = fixture.input(pending);
    const chosen = chooseAiAction(input);
    expect(chosen.actionId).toBe(
      currentOffer(input, "resolve_choice").actionId,
    );
    expect(chosen.selectedChoices?.choiceId).toBe(
      pending.pendingChoice?.choiceId,
    );
    for (const prefix of ["plan_first_root:", "plan_first_executor:"]) {
      const expected = start.evidence?.find((fact) => fact.startsWith(prefix));
      expect(expected).toBeDefined();
      expect(chosen.evidence).toContain(expected);
    }
    const after = applyDecision(pending, chosen);
    expect(
      fixture.conferenceIds.map((id) => after.cardInstances[id]?.counters?.bit),
    ).toEqual([1, 1]);
    expect(after.runner.rig.resources).toEqual(
      expect.arrayContaining(fixture.conferenceIds),
    );
    expect(after.runner.credits).toBe(pending.runner.credits);
    expect(getPlayerView(after, "corp").pendingChoice).toBeUndefined();
    const replay = replayEvents(
      fixture.state,
      after.eventLog.slice(fixture.state.eventLog.length),
    );
    expect(replay).toMatchObject({
      ok: true,
      actualFinalStateHash: hashState(after),
    });
  });

  it.each([1, 2])(
    "resolves one independent run-start die and %i pure resource departures on the selected run",
    (resourceCount) => {
      const fixture = runStartFixture(37, CONFERENCE, true, resourceCount);
      const start = chooseAiAction(fixture.input(fixture.state, true));
      const pending = applyDecision(fixture.state, start);
      expect(pending.pendingChoice?.source).toBe(
        `runner_run_start.order:${pending.run!.runId}`,
      );
      expect(pending.pendingChoice?.options).toHaveLength(resourceCount + 1);
      const input = fixture.input(pending);
      const chosen = chooseAiAction(input);
      expect(chosen.selectedChoices?.selectedOptionIds).toEqual([
        `source_random_strength:${fixture.boonId}`,
      ]);
      const assertOrigin = (decision: AiDecision) => {
        for (const prefix of ["plan_first_root:", "plan_first_executor:"]) {
          const expected = start.evidence?.find((fact) =>
            fact.startsWith(prefix),
          );
          expect(expected).toBeDefined();
          expect(decision.evidence).toContain(expected);
        }
      };
      assertOrigin(chosen);
      let after = applyDecision(pending, chosen);
      if (resourceCount === 2) {
        expect(after.pendingChoice?.source).toBe(pending.pendingChoice?.source);
        expect(after.pendingChoice?.options).toHaveLength(2);
        const continuation = chooseAiAction(fixture.input(after));
        assertOrigin(continuation);
        expect(continuation.selectedChoices?.selectedOptionIds).toEqual([
          `source_card_implementation:${[...fixture.conferenceIds].sort()[0]}`,
        ]);
        after = applyDecision(after, continuation);
      }
      for (const id of fixture.conferenceIds)
        expect(after.runner.heap).toContain(id);
      expect(after.runner.rig.programs).toContain(fixture.boonId);
      expect(after.runner.credits).toBe(pending.runner.credits);
      expect(after.randomCounter).toBe(pending.randomCounter + 1);
      expect(
        after.run?.runStartRandomStrengthByBreaker?.[fixture.boonId!],
      ).toBeGreaterThanOrEqual(1);
      expect(
        after.run?.runStartRandomStrengthByBreaker?.[fixture.boonId!],
      ).toBeLessThanOrEqual(6);
      const replay = replayEvents(
        fixture.state,
        after.eventLog.slice(fixture.state.eventLog.length),
      );
      expect(replay).toMatchObject({
        ok: true,
        actualFinalStateHash: hashState(after),
      });
      // Synthetic contradictory projection on EACH resource independently:
      // a resource that hosts the random breaker is not an independent departure.
      for (const id of fixture.conferenceIds) {
        const invalid = structuredClone(input);
        invalid.playerView.own.rig!.find(
          (card) => card.instanceId === fixture.boonId,
        )!.hostedOn = id;
        const invalidChoice = invalid.playerView.pendingChoice!;
        expect(
          selectedRunnerRunStartOrderChoiceOptionId(
            invalid,
            currentOffer(invalid, "resolve_choice"),
            invalidChoice,
            invalidChoice.options,
          ),
        ).toBeUndefined();
      }
      // Native alternate order, solely in the same position; no whole game.
      if (
        chosen.selectionKind !== undefined &&
        chosen.selectionKind !== "direct"
      )
        throw new Error("Expected the bound direct ordering action");
      const manual = (current: GameState, selectedOptionId: string) =>
        applyDecision(current, {
          ...chosen,
          actionId: currentOffer(fixture.input(current), "resolve_choice")
            .actionId,
          selectedChoices: {
            choiceId: current.pendingChoice!.choiceId,
            selectedOptionIds: [selectedOptionId],
          },
        });
      let reverse = manual(
        pending,
        `source_card_implementation:${[...fixture.conferenceIds].sort()[0]}`,
      );
      if (resourceCount === 2)
        reverse = manual(reverse, `source_random_strength:${fixture.boonId}`);
      expect(reverse.runner.heap).toEqual(after.runner.heap);
      expect(reverse.runner.rig).toEqual(after.runner.rig);
      expect(reverse.runner.credits).toBe(after.runner.credits);
      expect(reverse.randomCounter).toBe(after.randomCounter);
      expect(reverse.run?.runStartRandomStrengthByBreaker).toEqual(
        after.run?.runStartRandomStrengthByBreaker,
      );
      expect(reverse.pendingChoice?.source).toBe(after.pendingChoice?.source);
      expect(
        replayEvents(pending, reverse.eventLog.slice(pending.eventLog.length)),
      ).toMatchObject({ ok: true, actualFinalStateHash: hashState(reverse) });
    },
  );

  it("does not claim independence for mixed sources with two pending random dice", () => {
    const fixture = runStartFixture(37, CONFERENCE, true, 1, 2);
    const start = chooseAiAction(fixture.input(fixture.state, true));
    const pending = applyDecision(fixture.state, start);
    expect(
      pending.pendingChoice?.options.filter((option) =>
        option.id.startsWith("source_random_strength:"),
      ),
    ).toHaveLength(2);
    const input = fixture.input(pending);
    const choice = input.playerView.pendingChoice!;
    expect(
      selectedRunnerRunStartOrderChoiceOptionId(
        input,
        currentOffer(input, "resolve_choice"),
        choice,
        choice.options,
      ),
    ).toBeUndefined();
    expect(() => chooseAiAction(input)).toThrow(PlanResolutionFailure);
  });

  it.each([CONFERENCE, LENA])(
    "rejects an ordering choice without the selected source event in its chain (%i)",
    (definition) => {
      const fixture = runStartFixture(0, definition);
      const source = chooseAiAction(fixture.input(fixture.state, true));
      const state = applyDecision(fixture.state, source);
      const input = fixture.input(state);
      expect(() => chooseAiAction({ ...input, eventTail: [] })).toThrowError(
        PlanResolutionFailure,
      );
    },
  );
});

function runStartFixture(
  version: number,
  definition = CONFERENCE,
  mixed = false,
  mixedResourceCount = 1,
  mixedBoonCount = 1,
) {
  resetResidentPlanPortfolioMemory();
  const runnerDeck = standardDeck("standard_runner_rnd_interface_dig");
  // A two-source ordering choice is the contract under test, not a guarantee
  // that global full-game policy will install these cards before an action cap.
  runnerDeck.cards = [
    ...runnerDeck.cards.filter(
      (card) => card.id !== definition && (!mixed || card.id !== BOON),
    ),
    { id: definition, quantity: mixed ? mixedResourceCount : 2 },
    ...(mixed ? [{ id: BOON, quantity: mixedBoonCount }] : []),
  ];
  let state = createGameAfterSetup({
    matchId: `rd-protocol-order-${version}`,
    seed: "rd-protocol-order",
    runnerDeck,
    corpDeck: standardDeck("standard_corp_cheap_bag_tricks"),
  });
  const protocol = Object.values(state.cardInstances).find(
    (card) => card.definitionId === PROTOCOL,
  );
  if (!protocol) throw new Error("Missing R&D Protocol fixture card");
  const conferences = Object.values(state.cardInstances).filter(
    (card) => card.definitionId === definition,
  );
  expect(conferences).toHaveLength(mixed ? mixedResourceCount : 2);
  const boons = mixed
    ? Object.values(state.cardInstances).filter(
        (card) => card.definitionId === BOON,
      )
    : [];
  expect(boons).toHaveLength(mixed ? mixedBoonCount : 0);
  state.activeSide = "runner";
  state.phase = "runner_action_phase";
  state.timingPoint = "runner_action.main";
  state.stateVersion = version;
  state.runner.clicks = 4;
  state.runner.credits = 10;
  state.runner.rig.programs = [
    protocol.instanceId,
    ...boons.map((card) => card.instanceId),
  ];
  state.runner.rig.resources = conferences.map((card) => card.instanceId);
  state.runner.memoryUsed =
    planningCardFactsByDefinitionId(PROTOCOL)!.memoryCost! +
    boons.length * planningCardFactsByDefinitionId(BOON)!.memoryCost!;
  delete state.pendingChoice;
  for (const card of [protocol, ...conferences, ...boons]) {
    state.runner.grip = state.runner.grip.filter(
      (id) => id !== card.instanceId,
    );
    state.runner.stack = state.runner.stack.filter(
      (id) => id !== card.instanceId,
    );
    card.zone = { side: "runner", zone: "rig" };
    card.faceup = true;
    card.rezzed = false;
  }
  // Stage the non-urgent run after each installed conference has paid twice.
  // The first payout alone can still defer the run while its value is low.
  state.activeSide = "corp";
  state.phase = "corp_action_phase";
  state.timingPoint = "corp_action.main";
  state.corp.clicks = 0;
  const payoutCounts = new Map(conferences.map((card) => [card.instanceId, 0]));
  const runWindowReady = () =>
    state.activeSide === "runner" &&
    state.pendingChoice === undefined &&
    (definition !== CONFERENCE ||
      conferences.every((card) => payoutCounts.get(card.instanceId)! >= 2));
  for (let step = 0; step < 20 && !runWindowReady(); step++) {
    const side = state.pendingChoice?.side ?? state.activeSide;
    const actions = getLegalActions(state, side);
    const action = state.pendingChoice
      ? actions.find((candidate) => candidate.type === "resolve_choice")
      : (actions.find((candidate) => candidate.type === "mandatory_draw") ??
        actions.find((candidate) => candidate.type === "end_turn"));
    if (!action)
      throw new Error("Missing Engine action while realizing fixture economy");
    const result = applyAction(state, {
      matchId: state.matchId,
      side,
      actionId: action.actionId,
      clientKnownStateVersion: state.stateVersion,
      idempotencyKey: `conference-payout:${step}`,
      ...(state.pendingChoice
        ? {
            selectedChoices: {
              choiceId: state.pendingChoice.choiceId,
              selectedOptionIds: [state.pendingChoice.options[0]!.id],
            },
          }
        : {}),
    });
    if (!result.ok) throw new Error(result.error.message);
    // Count each actual conference payout using its owner's event view.
    // The global public receipt names installations, not physical card IDs.
    const receipt = getPlayerView(result.state, "runner").publicEvents.at(-1);
    expect(receipt?.stateVersionAfter).toBe(result.state.stateVersion);
    const effects = receipt?.publicPayload.resolvedEffects;
    if (Array.isArray(effects)) {
      for (const effect of effects) {
        const source = effect?.sourceCardInstanceId;
        if (
          typeof source === "string" &&
          effect.kind === "gain_credits" &&
          effect.reason === "start_of_turn" &&
          payoutCounts.has(source)
        ) {
          payoutCounts.set(source, payoutCounts.get(source)! + 1);
        }
      }
    }
    state = result.state;
  }
  expect(runWindowReady()).toBe(true);
  const input = (current: GameState, sourceOnly = false) => {
    const full = buildAiDecisionInput(current, "runner", {
      decisionId: `${state.matchId}:${current.stateVersion}`,
      profileId: "rd-protocol-order",
      ownDeckSnapshot: {
        side: "runner",
        deckSnapshotId: "rd-protocol-order",
        cards: runnerDeck.cards.map((card) => ({
          cardId: card.id,
          quantity: card.quantity,
        })),
      },
    });
    if (!sourceOnly) return full;
    const sourceActions = full.legalActions.filter(
      (action) =>
        action.type === "activated_card_ability" &&
        action.source === protocol.instanceId &&
        action.payload?.runServerId === "rd",
    );
    expect(sourceActions).toHaveLength(1);
    // Keep the basic R&D route as planning context, but require that the AI
    // actually selects the evaluated Protocol producer, not that basic action.
    const legalActions = [
      ...sourceActions,
      ...full.legalActions.filter(
        (action) =>
          action.type === "start_run" && action.payload?.serverId === "rd",
      ),
    ];
    return {
      ...full,
      legalActions,
      planningStateIdentity: buildPlanningStateIdentity({
        ...full,
        legalActions,
      }),
    };
  };
  return {
    state,
    input,
    conferenceIds: conferences.map((card) => card.instanceId),
    boonId: boons[0]?.instanceId,
  };
}

function applyDecision(state: GameState, decision: AiDecision): GameState {
  const result = applyAction(state, {
    matchId: state.matchId,
    side: "runner",
    actionId: decision.actionId!,
    ...(decision.selectedChoices
      ? { selectedChoices: decision.selectedChoices }
      : {}),
    clientKnownStateVersion: state.stateVersion,
    idempotencyKey: `${state.matchId}:${state.stateVersion}`,
  });
  if (!result.ok) throw new Error(result.error.message);
  return result.state;
}

function standardDeck(id: string): DeckDefinition {
  const deck = standardDeckCatalog.decks.find(
    (candidate) => candidate.standardDeckId === id,
  );
  if (!deck) throw new Error(`Missing standard deck ${id}`);
  return {
    id,
    name: deck.name,
    side: deck.side as "runner" | "corp",
    identity: deck.identityCardId,
    cards: deck.cards.map((card) => ({
      id: card.cardId,
      quantity: card.quantity,
    })),
  };
}
