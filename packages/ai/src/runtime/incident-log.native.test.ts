import { afterEach, expect, it } from "vitest";
import { applyAction, quoteCorpPunishRoute } from "../../../engine/src/index";
import { buildAiDecisionInput } from "./ai-decision-input";
import { chooseAiAction } from "../ai-runtime-public-entrypoints";
import {
  resetResidentPlanPortfolioMemory,
  residentPlanPortfolioSnapshot,
} from "../plans/resident-plan-portfolio-memory";
import { selectedOptionalTrace } from "../corp/punish/optional-trace";
import {
  ready,
  play,
  corpDeck,
  assertReplay,
  choose,
} from "../../../../tests/maintenance-window/incident-log/fixture";
import {
  moveCorpCardToHq,
  removeEverywhere,
} from "../../../engine/src/test-fixtures/mechanic-smoke-fixtures";

afterEach(resetResidentPlanPortfolioMemory);
it.each([false, true] as const)(
  "natively plays the income operation with strained ICE = %s without previous run",
  (strained) => {
    const initial = ready("none", "modern_open", strained).state;
    for (const id of [...initial.corp.hq]) {
      if (initial.cardInstances[id]!.definitionId === 728) continue;
      removeEverywhere(initial, id);
      initial.corp.rd.push(id);
      initial.cardInstances[id]!.zone = { side: "corp", zone: "rd" };
    }
    const input = buildAiDecisionInput(initial, "corp", {
      difficulty: "hard",
      decisionId: "incident-log-play-" + strained,
      ownDeckSnapshot: {
        deckSnapshotId: corpDeck.id,
        side: "corp",
        cards: corpDeck.cards.map((c) => ({
          cardId: c.id,
          quantity: c.quantity,
        })),
      },
    });
    const decision = chooseAiAction(input);
    const action = input.legalActions.find(
      (a) => a.actionId === decision.actionId,
    )!;
    expect(decision.fallbackUsed).toBe(false);
    expect(action.type).toBe("play_operation");
    expect(initial.cardInstances[action.source]?.definitionId).toBe(728);
    const result = applyAction(initial, {
      matchId: initial.matchId,
      side: "corp",
      actionId: decision.actionId!,
      clientKnownStateVersion: initial.stateVersion,
    });
    if (!result.ok) throw Error(JSON.stringify(result.error));
    expect(result.state.corp.credits).toBe(3);
    expect(result.state.pendingChoice?.source).toBe(
      strained ? "card_effect.optional_trace" : undefined,
    );
    assertReplay(initial, result.state);
  },
);

it.each([0, 20])(
  "natively resolves the optional trace against %i Runner credits through Punish",
  (credits) => {
    const initial = ready().state;
    initial.runner.credits = credits;
    let state = play(initial);
    const input = buildAiDecisionInput(state, "corp", {
      difficulty: "hard",
      decisionId: "incident-log-choice-" + credits,
      ownDeckSnapshot: {
        deckSnapshotId: corpDeck.id,
        side: "corp",
        cards: corpDeck.cards.map((c) => ({
          cardId: c.id,
          quantity: c.quantity,
        })),
      },
    });
    const unchanged = structuredClone(input);
    const decision = chooseAiAction(input);
    expect(input).toEqual(unchanged);
    expect(decision.fallbackUsed).toBe(false);
    expect(decision.timeoutUsed).toBe(false);
    expect(decision.selectedChoices).toMatchObject({
      choiceId: state.pendingChoice!.choiceId,
      selectedOptionIds: [credits === 0 ? "trace" : "decline"],
    });
    const debug = decision.decisionDebug!.planFirstDecision!;
    const portfolio = residentPlanPortfolioSnapshot(input)!;
    expect(
      portfolio.instances.find(
        (p) => p.instanceId === debug.leafExecutorInstanceId,
      )?.moduleId,
    ).toBe("corp.punish_campaign");
    expect(portfolio.turnPlanExecutionLease?.currentBinding.actionId).toBe(
      decision.actionId,
    );
    expect(
      selectedOptionalTrace(input, input.legalActions[0]!, portfolio),
    ).toEqual([credits === 0 ? "trace" : "decline"]);
    expect(debug.selectedStep.planInstanceId).toBe(
      debug.leafExecutorInstanceId,
    );
    const action = input.legalActions.find(
      (a) => a.actionId === decision.actionId,
    )!;
    expect(action.type).toBe("resolve_choice");
    expect(() => selectedOptionalTrace(input, action)).toThrow();
    const result = applyAction(state, {
      matchId: state.matchId,
      side: "corp",
      actionId: decision.actionId!,
      clientKnownStateVersion: state.stateVersion,
      selectedChoices: decision.selectedChoices!,
    });
    if (!result.ok) throw Error(JSON.stringify(result.error));
    state = result.state;
    if (credits === 0) {
      const ownDeckSnapshot = input.ownDeckSnapshot;
      if (!ownDeckSnapshot)
        throw Error("Current optional trace fixture has no deck snapshot.");
      const bidInput = buildAiDecisionInput(state, "corp", {
        difficulty: "hard",
        decisionId: "incident-log-bid",
        ownDeckSnapshot,
      });
      const bid = chooseAiAction(bidInput);
      expect(bid.fallbackUsed).toBe(false);
      const paid = applyAction(state, {
        matchId: state.matchId,
        side: "corp",
        actionId: bid.actionId!,
        clientKnownStateVersion: state.stateVersion,
        selectedChoices: bid.selectedChoices!,
      });
      if (!paid.ok) throw Error(JSON.stringify(paid.error));
      state = choose(paid.state, "bid_0");
      expect(state.runner.tags).toBe(1);
    } else {
      expect(state.trace).toBeUndefined();
      expect(state.runner.tags).toBe(0);
    }
    expect(state.corp.credits).toBe(3);
    assertReplay(initial, state);
  },
);

it.each(["modern_open", "classic_blind", "classic_blind_corp_ties"] as const)(
  "keeps the damage card and executes the income/optional-Trace/damage route in %s",
  (profile) => {
    const initial = ready("aborted", profile).state;
    initial.corp.credits = 2;
    initial.runner.credits = 0;
    for (const id of initial.runner.grip.splice(2)) {
      initial.runner.stack.push(id);
      initial.cardInstances[id]!.zone = { side: "runner", zone: "stack" };
    }
    const damage = moveCorpCardToHq(initial, 727);
    let kept = false;
    for (const id of [...initial.corp.hq]) {
      if (id === damage) continue;
      if (!kept && initial.cardInstances[id]!.definitionId === 728) {
        kept = true;
        continue;
      }
      removeEverywhere(initial, id);
      initial.corp.rd.push(id);
      initial.cardInstances[id]!.zone = { side: "corp", zone: "rd" };
    }
    let state = initial;
    const heads: Array<{ definition: number | undefined; effect: unknown }> =
      [];
    for (let step = 0; !state.winner && step < 10; step++) {
      if (state.activeSide === "runner") {
        state = choose(state, "bid_0");
        continue;
      }
      const input = buildAiDecisionInput(state, "corp", {
        difficulty: "hard",
        ownDeckSnapshot: {
          deckSnapshotId: corpDeck.id,
          side: "corp",
          cards: corpDeck.cards.map((c) => ({
            cardId: c.id,
            quantity: c.quantity,
          })),
        },
      });
      const decision = chooseAiAction(input, {
        quoteCorpPunishRoute: (request) => quoteCorpPunishRoute(state, request),
      });
      expect(decision.fallbackUsed || decision.timeoutUsed).toBe(false);
      const action = input.legalActions.find(
        (a) => a.actionId === decision.actionId,
      )!;
      if (action.type === "play_operation")
        heads.push({
          definition: state.cardInstances[action.source]?.definitionId,
          effect: action.payload?.cardImplementationEffectKind,
        });
      if (step === 0) {
        expect(state.cardInstances[action.source]?.definitionId).toBe(728);
        expect(
          decision.decisionDebug?.planFirstDecision?.selectedPlan?.moduleId,
        ).toBe("corp.execute_punish_sequence");
      }
      if (state.pendingChoice?.source === "card_effect.optional_trace")
        expect(decision.selectedChoices?.selectedOptionIds).toEqual(["trace"]);
      const result = applyAction(state, {
        matchId: state.matchId,
        side: "corp",
        actionId: action.actionId,
        clientKnownStateVersion: state.stateVersion,
        ...(decision.selectedChoices
          ? { selectedChoices: decision.selectedChoices }
          : {}),
      });
      if (!result.ok) throw Error(JSON.stringify(result.error));
      state = result.state;
    }
    expect(heads).toEqual([
      { definition: 728, effect: undefined },
      { definition: 727, effect: "damage" },
    ]);
    expect(state.winner).toBe("corp");
    expect(state.corp.credits).toBe(profile === "classic_blind" ? 1 : 2);
    assertReplay(initial, state);
  },
);

it("plays the zero-cost source before funding the later lethal route", () => {
  const initial = ready("aborted").state;
  initial.corp.credits = 0;
  initial.runner.credits = 0;
  for (const id of initial.runner.grip.splice(2)) {
    initial.runner.stack.push(id);
    initial.cardInstances[id]!.zone = { side: "runner", zone: "stack" };
  }
  const damage = moveCorpCardToHq(initial, 727);
  let kept = false;
  for (const id of [...initial.corp.hq]) {
    if (id === damage) continue;
    if (!kept && initial.cardInstances[id]!.definitionId === 728) {
      kept = true;
      continue;
    }
    removeEverywhere(initial, id);
    initial.corp.rd.push(id);
    initial.cardInstances[id]!.zone = { side: "corp", zone: "rd" };
  }
  let state = initial;
  for (let n = 0; !state.winner && n < 12; n++) {
    if (state.activeSide === "runner") {
      state = choose(state, "bid_0");
      continue;
    }
    const input = buildAiDecisionInput(state, "corp", {
      difficulty: "hard",
      ownDeckSnapshot: {
        deckSnapshotId: corpDeck.id,
        side: "corp",
        cards: corpDeck.cards.map((c) => ({
          cardId: c.id,
          quantity: c.quantity,
        })),
      },
    });
    const decision = chooseAiAction(input, {
      quoteCorpPunishRoute: (r) => quoteCorpPunishRoute(state, r),
    });
    const action = input.legalActions.find(
      (a) => a.actionId === decision.actionId,
    )!;
    if (n === 0) {
      expect(action.type).toBe("play_operation");
      expect(initial.cardInstances[action.source]?.definitionId).toBe(728);
    }
    const result = applyAction(state, {
      matchId: state.matchId,
      side: "corp",
      actionId: action.actionId,
      clientKnownStateVersion: state.stateVersion,
      ...(decision.selectedChoices
        ? { selectedChoices: decision.selectedChoices }
        : {}),
    });
    if (!result.ok) throw Error(JSON.stringify(result.error));
    state = result.state;
  }
  expect(state.winner).toBe("corp");
  assertReplay(initial, state);
});
