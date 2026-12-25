import { afterEach, expect, it } from "vitest";
import { getPlayerView, hashState, replayEvents } from "@netgrid/engine";
import type { GameState } from "@netgrid/shared";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";
import { buildAiDecisionInputDto } from "../../input-dto";
import { releaseAiMatchRuntime } from "../../runtime/match-runtime-memory";
import { RealEngineFixtureBuilder } from "../../evaluation/real-engine-fixture-builder";
import { buildActionCardSemanticProfilesByDefinitionId } from "../../actions/action-card-semantic-profiles";
import { removeFromAllZones } from "../../../../engine/src/game/state/zone-mutation";
import {
  fixture,
  offer,
  apply,
  nextCorpTurn,
  mandatoryDraw,
  leasingDeck,
  LEASING,
} from "../../../../engine/src/test-fixtures/north-quay-leasing-fixture";

afterEach(() => releaseAiMatchRuntime("north-quay-native"));
it("continues to mandatory draw after two automatic payouts, including a depleted copy", () => {
  const f = fixture();
  let state = f.state;
  const second = Object.values(state.cardInstances).find(
    (c) => c.definitionId === LEASING && c.zone.zone === "rd",
  )!.instanceId;
  removeFromAllZones(state, second);
  state.corp.hq.push(second);
  state.cardInstances[second]!.zone = { side: "corp", zone: "hq" };
  state = apply(
    state,
    offer(
      state,
      "corp",
      (a) =>
        a.type === "install_card" &&
        a.source === second &&
        a.payload?.serverId === "new_remote",
    ),
  );
  state = apply(
    state,
    offer(state, "corp", (a) => a.type === "rez_card" && a.source === second),
  );
  state.cardInstances[f.source]!.counters = { bit: 1 };
  const initial = structuredClone(state);
  const pool = state.corp.credits;
  state = nextCorpTurn(state);
  expect(state.pendingChoice).toBeUndefined();
  // The actual start pays the remaining 1 + normal 3 before mandatory draw.
  expect(state.corp.credits).toBe(pool + 4);
  expect(state.corp.archives).toContain(f.source);
  expect(state.cardInstances[second]!.counters?.bit).toBe(6);
  const nextCard = state.corp.rd[0]!;
  expect(nextCard).toBeDefined();
  const beforeDraw = state;
  const draw = choose(state);
  expect(draw.action.type).toBe("mandatory_draw");
  state = apply(state, draw.action, draw.decision.selectedChoices);
  expect(state.corp.credits).toBe(pool + 4);
  expect(state.corp.hq).toContain(nextCard);
  expect(state.corp.rd).not.toContain(nextCard);
  expect(state.corp.rd.length).toBe(beforeDraw.corp.rd.length - 1);
  expect(state.corp.archives).toContain(f.source);
  expect(state.cardInstances[second]!.counters?.bit).toBe(6);
  const replay = replayEvents(initial, state.eventLog.slice(initial.eventLog.length));
  expect(replay.ok).toBe(true);
  expect(replay.actualFinalStateHash).toBe(hashState(state));
});
function choose(state: GameState) {
  const input = buildAiDecisionInput(state, "corp", {
    difficulty: "hard",
    ownDeckSnapshot: {
      deckSnapshotId: "leasing-native",
      side: "corp",
      cards: leasingDeck.cards.map((c) => ({
        cardId: c.id,
        quantity: c.quantity,
      })),
    },
  });
  Object.assign(input, buildAiDecisionInputDto(input));
  const decision = chooseAiAction(input);
  const action = input.legalActions.find(
    (a) => a.actionId === decision.actionId,
  )!;
  expect(decision).toMatchObject({ fallbackUsed: false, timeoutUsed: false });
  return { input, decision, action };
}
function economy(s: ReturnType<typeof choose>) {
  expect(s.decision.decisionDebug?.planFirstDecision).toMatchObject({
    selectedPlan: { moduleId: "corp.economy" },
    route: {
      actionId: s.action.actionId,
      stateVersion: s.input.playerView.stateVersion,
    },
  });
  expect(
    s.decision.decisionDebug?.planFirstDecision?.turnPlanning?.heads,
  ).toContainEqual(
    expect.objectContaining({
      actionId: s.action.actionId,
      witnessValid: true,
      selectedInLine: true,
    }),
  );
}
function prepared(credits = 12) {
  const f = fixture(false, false, credits);
  RealEngineFixtureBuilder.forState(f.state)
    .withRunnerCredits(0)
    .withRezzedCorpIceOnServer("hq", 449)
    .withRezzedCorpIceOnServer("rd", 490)
    .withRezzedCorpIceOnServer("r1", 491);
  return f;
}
it("chooses funded installation and rez through Economy and receives three automatic payouts", () => {
  const f = prepared();
  const before = structuredClone(f.state);
  let state = f.state;
  for (const type of ["install_card", "rez_card"]) {
    const s = choose(state);
    expect(s.action).toMatchObject({ type, source: f.source });
    economy(s);
    state = apply(state, s.action, s.decision.selectedChoices);
  }
  expect(state.cardInstances[f.source]!.counters?.bit).toBe(9);
  expect(state.corp.credits).toBe(9);
  for (let turn = 0; turn < 3; turn++) {
    const pool = state.corp.credits;
    state = nextCorpTurn(state);
    expect(state.pendingChoice).toBeUndefined();
    expect(state.corp.credits).toBe(pool + 3);
    state = mandatoryDraw(state);
  }
  expect(state.cardInstances[f.source]!.zone.zone).toBe("archives");
  const result = replayEvents(
    before,
    state.eventLog.filter((e) => e.stateVersionAfter > before.stateVersion),
  );
  expect(result.ok).toBe(true);
  expect(result.actualFinalStateHash).toBe(hashState(state));
});
it("does not finance the initial rez with future withdrawals", () => {
  const f = prepared(2),
    s = choose(f.state);
  expect(
    s.input.legalActions.some(
      (a) => a.type === "install_card" && a.source === f.source,
    ),
  ).toBe(true);
  expect(s.action.type === "install_card" && s.action.source === f.source).toBe(
    false,
  );
  apply(f.state, s.action, s.decision.selectedChoices);
});
it("bounds the automatic payout by the remaining reserve and exposes the actual income", () => {
  const profile = buildActionCardSemanticProfilesByDefinitionId()[LEASING]!;
  expect(profile.functionalEffects).toContainEqual(
    expect.objectContaining({
      timing: "start_of_turn",
      target: "economy.hosted_credit_cashout",
      amountKind: "dynamic",
      withdrawalMaximum: 3,
    }),
  );
  const f = fixture();
  f.state.cardInstances[f.source]!.counters = { bit: 1 };
  const result = nextCorpTurn(f.state);
  expect(result.pendingChoice).toBeUndefined();
  expect(result.cardInstances[f.source]!.zone.zone).toBe("archives");
  expect(
    getPlayerView(result, "corp").publicEvents.at(-1)!.publicPayload
      .resolvedEffects,
  ).toContainEqual(
    expect.objectContaining({
      kind: "take_hosted_credits",
      sourceDefinitionId: LEASING,
      amount: 1,
    }),
  );
});
