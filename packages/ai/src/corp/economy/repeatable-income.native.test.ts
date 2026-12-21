import {
  printedCard,
  printedRez,
} from "../../test-fixtures/printed-card.test-support";
import { afterEach, expect, it } from "vitest";
import type { DeckDefinition, GameState, LegalAction } from "@netgrid/shared";
import {
  applyAction,
  createGameAfterSetup,
  getLegalActions,
  hashState,
  replayEvents,
  validateGameState,
} from "@netgrid/engine";
import { AI_HINTS_BY_CARD } from "../../ai-hints";
import { RealEngineFixtureBuilder } from "../../evaluation/real-engine-fixture-builder";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";
import { buildAiDecisionInputDto } from "../../input-dto";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import type { AiDeckStrategyDeckSnapshot } from "../../deck-strategy-snapshot";
import { releaseAiMatchRuntime } from "../../runtime/match-runtime-memory";
import { assessCorpEconomyAssetPayback } from "./economy-asset-payback";
import fixture from "../../runner/hand-development/fixtures/wartungsfenster-test-decks.json";

const matchId = "native-repeatable-income";
afterEach(() => releaseAiMatchRuntime(matchId));
function apply(s: GameState, a: LegalAction) {
  const r = applyAction(s, {
    matchId: s.matchId,
    side: a.side,
    actionId: a.actionId,
    clientKnownStateVersion: s.stateVersion,
  });
  expect(r.ok).toBe(true);
  if (!r.ok) throw Error(r.error.code);
  return r.state;
}
function initial(id = 671, protectedFort = true, credits = 12) {
  let state = createGameAfterSetup({
    matchId,
    seed: "native-income-preparation",
    corpDeck: fixture.decks.corp as DeckDefinition,
    runnerDeck: fixture.decks.runner as DeckDefinition,
  });
  state = apply(
    state,
    getLegalActions(state, "corp").find((a) => a.type === "mandatory_draw")!,
  );
  const builder = RealEngineFixtureBuilder.forState(state)
    .withCorpCredits(credits)
    .withRunnerCredits(5)
    .withCorpHqSize(0)
    .withCorpRemoteRoot("r1", id);
  for (const card of [628, 669, 684, 627]) builder.withCorpCardInHq(card);
  if (protectedFort) builder.withRezzedCorpIceOnServer("r1", 635);
  expect(validateGameState(state).ok).toBe(true);
  return state;
}
function choose(state: GameState) {
  const input = buildAiDecisionInput(state, "corp", {
    difficulty: "hard",
    ownDeckSnapshot: fixture.snapshots.corp as AiDeckStrategyDeckSnapshot,
  });
  Object.assign(input, buildAiDecisionInputDto(input));
  expect(input.playerView.opponent).not.toHaveProperty("gripOrHq");
  const decision = chooseAiAction(input),
    action = input.legalActions.find((a) => a.actionId === decision.actionId)!;
  expect(decision).toMatchObject({ fallbackUsed: false, timeoutUsed: false });
  return { input, decision, action };
}

const incomeEffect = printedCard(671)
  .abilities!.flatMap((a) => a.effects)
  .find((e) => e.kind === "gain_credits");
if (!incomeEffect || typeof incomeEffect.amount !== "number")
  throw Error("Missing action income");
it.each([printedRez(671), 12])(
  "prepares the protected repeatable income source with %s credits through Economy",
  (credits) => {
    const state = initial(671, true, credits),
      s = choose(state);
    expect(s.action.type).toBe("rez_card");
    expect(
      s.input.playerView.servers
        .flatMap((s) => s.root)
        .find((c) => c.instanceId === s.action.source)?.definitionId,
    ).toBe(671);
    expect(s.decision.decisionDebug?.planFirstDecision).toMatchObject({
      selectedPlan: { moduleId: "corp.economy" },
      route: { actionId: s.action.actionId, stateVersion: state.stateVersion },
    });
    const next = apply(state, s.action);
    expect(next.corp.credits).toBe(credits - printedRez(671));
    expect(next.cardInstances[s.action.source]!.rezzed).toBe(true);
    const replay = replayEvents(
      state,
      next.eventLog.filter((e) => e.stateVersionAfter > state.stateVersion),
    );
    expect(replay.ok).toBe(true);
    expect(replay.actualFinalStateHash).toBe(hashState(next));
  },
);

it("declines an underfunded or loss-making preparation with only two actions", () => {
  for (const [protectedFort, credits] of [
    [true, 2],
    [false, 12],
  ] as const) {
    releaseAiMatchRuntime(matchId);
    const state = initial(671, protectedFort, credits);
    if (!protectedFort) state.corp.clicks = 2;
    const s = choose(state);
    expect(s.action.type).not.toBe("rez_card");
  }
});

it("repays an exposed permanent source within the same idle turn and keeps it active", () => {
  const before = initial(671, false, 12);
  let state = before;
  const source = choose(state);
  expect(source.action.type).toBe("rez_card");
  state = apply(state, source.action);
  for (let n = 0; n < 3; n++) {
    const payout = choose(state);
    expect(payout.action).toMatchObject({
      type: "activated_card_ability",
      source: source.action.source,
    });
    state = apply(state, payout.action);
  }
  expect(state.corp.credits).toBe(
    before.corp.credits - printedRez(671) + 3 * incomeEffect.amount,
  );
  expect(state.corp.clicks).toBe(0);
  expect(state.cardInstances[source.action.source]!.rezzed).toBe(true);
  expect(
    replayEvents(before, state.eventLog.slice(before.eventLog.length))
      .actualFinalStateHash,
  ).toBe(hashState(state));
});

it("uses the real credit ability after the preparatory rez", () => {
  let state = initial(671, true, printedRez(671)),
    s = choose(state);
  state = apply(state, s.action);
  // A concrete funded receiver distinguishes use from an urgent unrelated draw.
  const builder = RealEngineFixtureBuilder.forState(state)
    .withCorpHqSize(0)
    .withRunnerCredits(0)
    .withRezzedCorpIceOnServer("hq", 636)
    .withRezzedCorpIceOnServer("rd", 654)
    .withCorpRemoteRoot("r2", 638, 3)
    .withRezzedCorpIceOnServer("r2", 622)
    .withRezzedCorpIceOnServer("r2", 642);
  for (const id of [628, 669, 684, 637]) builder.withCorpCardInHq(id);
  const payoutBefore = structuredClone(state);
  const payout = choose(state);
  expect(payout.action).toMatchObject({
    type: "activated_card_ability",
    source: s.action.source,
  });
  expect(
    payout.decision.decisionDebug?.planFirstDecision?.selectedPlan?.moduleId,
  ).toBe("corp.economy");
  const cash = state.corp.credits,
    clicks = state.corp.clicks;
  state = apply(state, payout.action);
  expect(state.corp.credits).toBe(cash + incomeEffect.amount);
  expect(state.corp.clicks).toBe(clicks - 1);
  const replay = replayEvents(
    payoutBefore,
    state.eventLog.filter(
      (e) => e.stateVersionAfter > payoutBefore.stateVersion,
    ),
  );
  expect(replay.ok).toBe(true);
  expect(replay.actualFinalStateHash).toBe(hashState(state));
});

it("projects action income over quoted capacity without inventing a finite pool or immediate cash", () => {
  const s = choose(initial()),
    payback = assessCorpEconomyAssetPayback({
      input: s.input,
      serverId: "r1",
      cadence: "repeatable_action_income",
      baselineHorizonTurns: 3,
      finitePoolCredits: 0,
      payoutCreditsPerExecution: 2,
      payoutActionCost: 1,
      setupCreditCost: 3,
      setupActionCost: 0,
    })!;
  expect(payback).toMatchObject({
    projectedPayoutExecutions: 9,
    projectedCredits: 18,
    projectedOpportunityCostCredits: 9,
    projectedNetCredits: 6,
  });
  expect(payback.projectedExhaustion).toBeUndefined();
});

it("retains the actual automatic income fact while declining an unprofitable short payback", () => {
  const hint = AI_HINTS_BY_CARD.get(637)!;
  expect(hint.planRoles).toContain("remote_asset_economy");
  expect(hint.quality?.strategyCovered).toBe(true);
  expect(hint.effects).toEqual(
    expect.arrayContaining([
      expect.objectContaining({
        kind: "start_of_turn_economy",
        scope: "corp",
        timing: "start_of_turn",
        amount: 1,
        repeatable: true,
      }),
    ]),
  );
  const s = choose(initial(637, true, 12));
  expect(s.action.type).not.toBe("rez_card");
  const payback = assessCorpEconomyAssetPayback({
    input: s.input,
    serverId: "r1",
    cadence: "automatic_start_of_turn",
    baselineHorizonTurns: 3,
    finitePoolCredits: 0,
    payoutCreditsPerExecution: 1,
    payoutActionCost: 0,
    setupCreditCost: 4,
    setupActionCost: 0,
  });
  expect(payback?.projectedNetCredits).toBe(-1);
});
