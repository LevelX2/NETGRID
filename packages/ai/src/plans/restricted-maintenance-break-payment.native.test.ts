import { expect, it } from "vitest";
import {
  applyAction,
  createGameAfterSetup,
  getLegalActions,
  hashState,
  replayEvents,
  validateGameState,
} from "@netgrid/engine";
import type { DeckDefinition, LegalAction, Side } from "@netgrid/shared";
import {
  encounterIce,
  moveRunnerCardToGrip,
  toRunnerTurnFromCorpMain,
} from "../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import { RealEngineFixtureBuilder } from "../evaluation/real-engine-fixture-builder";
import decks from "../runner/hand-development/fixtures/wartungsfenster-test-decks.json";
import type { AiDeckStrategyDeckSnapshot } from "../deck-strategy-snapshot";
import { buildAiDecisionInput } from "../runtime/ai-decision-input";
import { buildAiDecisionInputDto } from "../input-dto";
import { buildActionSemanticCandidates } from "../action-semantic-candidate";
import { buildActionCardSemanticProfilesByDefinitionId } from "../actions/action-card-semantic-profiles";
import { visibleSourceDefinitionsByInstanceId } from "../runtime/visible-source-definitions";
import { projectRunnerEncounterCashCost } from "../actions/runner-encounter-cost-projection";
import { boundCurrentStepProjection } from "./turn-projection";

/** Fresh Engine offers, including a real payment that leaves one restricted bit. */
function fixture() {
  let state = createGameAfterSetup({
    seed: "current-restricted-maintenance-price",
    runnerDeck: decks.decks.runner as DeckDefinition,
    corpDeck: decks.decks.corp as DeckDefinition,
  });
  function apply(side: Side, accepts: (a: LegalAction) => boolean) {
    const action = getLegalActions(state, side).find(accepts)!;
    expect(action).toBeDefined();
    const result = applyAction(state, {
      matchId: state.matchId,
      side,
      actionId: action.actionId,
      clientKnownStateVersion: state.stateVersion,
    });
    if (!result.ok) throw Error(result.error.message);
    expect(validateGameState(result.state).ok).toBe(true);
    state = result.state;
  }
  apply("corp", (a) => a.type === "mandatory_draw");
  RealEngineFixtureBuilder.forState(state)
    .withRunnerCredits(50)
    .withCorpCredits(50)
    .withCorpIceOnServer("hq", 654);
  state = toRunnerTurnFromCorpMain(state);
  const ids = new Map<number, string>();
  for (const id of [668, 660, 666]) {
    const source = moveRunnerCardToGrip(state, id);
    ids.set(id, source);
    apply("runner", (a) => a.type === "install_card" && a.source === source);
  }
  RealEngineFixtureBuilder.forState(state)
    .withRunnerCredits(0)
    .withRunnerClicks(4);
  const before = structuredClone(state);
  state = encounterIce(state, "hq", 654);
  apply(
    "runner",
    (a) => a.source === ids.get(666) && a.type === "activated_card_ability",
  );
  // Faultline now leaves strength 2. Spend one restricted credit pumping.
  apply(
    "runner",
    (a) => a.type === "pump_breaker" && a.source === ids.get(660),
  );
  apply(
    "runner",
    (a) =>
      a.type === "break_subroutine" &&
      a.source === ids.get(660) &&
      a.payload?.subroutineIndex === 0 &&
      !a.costs.some((c) => c.maintenanceSourceCardId),
  );
  expect(state.cardInstances[ids.get(668)!]?.counters?.bit).toBe(1);
  expect(state.runner.credits).toBe(0);
  const input = buildAiDecisionInput(state, "runner", {
    difficulty: "hard",
    ownDeckSnapshot: decks.snapshots.runner as AiDeckStrategyDeckSnapshot,
  });
  Object.assign(input, buildAiDecisionInputDto(input));
  expect(input.playerView.opponent).not.toHaveProperty("gripOrHq");
  const action = input.legalActions.find((a) =>
    a.costs.some((c) => c.maintenanceSourceCardId === ids.get(660)),
  )!;
  expect(action).toBeDefined();
  const raw = buildActionSemanticCandidates({
    legalActions: input.legalActions,
    observerSide: input.side,
    stateVersion: input.playerView.stateVersion,
    visibleSourceDefinitionsByInstanceId: visibleSourceDefinitionsByInstanceId(
      input.playerView,
    ),
    cardSemanticProfilesByDefinitionId:
      buildActionCardSemanticProfilesByDefinitionId(),
  }).find((c) => c.actionId === action.actionId)!;
  const net = projectRunnerEncounterCashCost(input, raw);
  expect(net.costProfile).toMatchObject({ creditCost: 0, hostedCreditCost: 1 });
  return { state, before, input, action, raw, net, ids };
}

it("certifies the current net cash price and ends projection at the real continuation", () => {
  const f = fixture(),
    before = JSON.stringify({ input: f.input, candidate: f.net });
  expect(boundCurrentStepProjection(f.input, f.net)).toEqual({
    liquidCreditCost: 0,
    boundaryKind: "engine_continuation",
  });
  expect(JSON.stringify({ input: f.input, candidate: f.net })).toBe(before);
});

it("really spends the bit, overloads the source, breaks the offered subroutine and replays", () => {
  const f = fixture();
  const result = applyAction(f.state, {
    matchId: f.state.matchId,
    side: "runner",
    actionId: f.action.actionId,
    clientKnownStateVersion: f.state.stateVersion,
  });
  if (!result.ok) throw Error(result.error.message);
  expect(validateGameState(result.state).ok).toBe(true);
  expect(result.state.runner.credits).toBe(0);
  expect(result.state.cardInstances[f.ids.get(668)!]).toBeDefined();
  expect(
    result.state.cardInstances[f.ids.get(668)!]?.counters?.bit,
  ).toBeUndefined();
  expect(result.state.cardInstances[f.ids.get(660)!]?.maintenance).toBe(true);
  expect(result.state.run?.brokenSubroutineIndexes).toEqual([0, 1]);
  expect(
    getLegalActions(result.state, "runner").some(
      (a) =>
        a.source === f.ids.get(660) &&
        ["pump_breaker", "break_subroutine"].includes(a.type),
    ),
  ).toBe(false);
  const replay = replayEvents(
    f.before,
    result.state.eventLog.filter(
      (e) => e.stateVersionAfter > f.before.stateVersion,
    ),
  );
  expect(replay.ok).toBe(true);
  expect(replay.actualFinalStateHash).toBe(hashState(result.state));
});

it("does not certify an unnormalized gross profile as this current cash payment", () => {
  const f = fixture();
  expect(boundCurrentStepProjection(f.input, f.raw)).toBeUndefined();
});

it.each(["empty_pool", "cash", "hosted", "stale"] as const)(
  "rejects a stale or contradictory current split: %s",
  (kind) => {
    const f = fixture(),
      input = structuredClone(f.input),
      candidate = structuredClone(f.net);
    if (kind === "empty_pool") {
      const pool = input.playerView.own.rig!.find(
        (c) => c.instanceId === f.ids.get(668),
      )!;
      const currentPool = pool.counterDisplays!.find((d) =>
        d.creditPool?.uses?.includes("using_icebreaker_during_run"),
      )!;
      expect(currentPool).toBeDefined();
      Reflect.set(currentPool, "amount", 0);
      Reflect.deleteProperty(pool.counters!, "bit");
    }
    if (kind === "cash") candidate.costProfile.creditCost = 1;
    if (kind === "hosted") candidate.costProfile.hostedCreditCost = 2;
    if (kind === "stale") input.playerView.stateVersion++;
    expect(boundCurrentStepProjection(input, candidate)).toBeUndefined();
  },
);
