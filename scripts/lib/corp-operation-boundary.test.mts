import assert from "node:assert/strict";
import { test } from "node:test";
import {
  applyAction,
  createCorpTurnForecast,
  createGameAfterSetup,
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
  validateGameState,
} from "../../packages/engine/src/index.ts";
import {
  DEMO_DECKS,
  type AiDecisionInput,
  type GameState,
  type LegalAction,
} from "../../packages/shared/src/index.ts";
import {
  inspectOperationBoundary,
  safeOperationPrefix,
} from "./corp-operation-boundary.mts";

function apply(s: GameState, a: LegalAction) {
  const result = applyAction(s, {
    matchId: s.matchId,
    side: a.side,
    actionId: a.actionId,
    clientKnownStateVersion: a.expiresAtStateVersion,
  });
  if (!result.ok) throw Error(result.error.code);
  return result.state;
}
function testOrigin(id: number) {
  const deck = DEMO_DECKS.demo_corp_001;
  let s = createGameAfterSetup({
    seed: "corp-operation-boundary-native-fixture",
    corpDeck: {
      ...deck,
      cards: [...deck.cards.filter((c) => c.id !== id), { id, quantity: 1 }],
    },
    runnerDeck: DEMO_DECKS.demo_runner_001,
  });
  const mandatory = getLegalActions(s, "corp").find(
    (a) => a.type === "mandatory_draw",
  )!;
  s = apply(s, mandatory);
  const c = Object.values(s.cardInstances).find((x) => x.definitionId === id)!;
  s.corp.rd = s.corp.rd.filter((i) => i !== c.instanceId);
  s.corp.hq = s.corp.hq.filter((i) => i !== c.instanceId);
  s.corp.hq.push(c.instanceId);
  c.zone = { side: "corp", zone: "hq" };
  c.faceup = false;
  s.corp.credits = 8;
  assert(validateGameState(s).ok);
  return { s, source: c.instanceId };
}
function observe(s: GameState, selector: (a: LegalAction) => boolean) {
  const playerView = getPlayerView(s, "corp");
  const input = {
    side: "corp",
    playerView,
    legalActions: playerView.legalActions,
  } as AiDecisionInput;
  const action = input.legalActions.find(selector);
  assert(action);
  const version = playerView.stateVersion;
  return {
    input,
    action,
    version,
    result: safeOperationPrefix(
      input,
      { version, action },
      createCorpTurnForecast(s),
    ),
  };
}

test("same visible operation terms for two hidden orders, with separate real outcomes", () => {
  const { s, source } = testOrigin(628); // Send Backup, plain non-overloaded draw fixture.
  const swapped = structuredClone(s);
  [swapped.corp.rd[0], swapped.corp.rd[2]] = [
    swapped.corp.rd[2]!,
    swapped.corp.rd[0]!,
  ];
  assert(validateGameState(swapped).ok);
  const choose = (a: LegalAction) =>
    a.type === "play_operation" && a.source === source;
  const a = observe(s, choose),
    b = observe(swapped, choose);
  assert.deepEqual(a.input.playerView, b.input.playerView);
  assert.deepEqual(a.result, b.result);
  assert(a.result);
  assert.equal(a.result.boundary, "information_boundary");
  assert.deepEqual(a.result.required, { clicks: 1, credits: 0 });
  assert.equal(a.result.effects.offeredGrossDraw, 2);
  assert.equal(a.result.effects.handSourceConsumedByOrdinaryPlay, 1);
  assert.equal(a.result.effects.netHandAfterKnownAction, null);
  const before = hashState(s);
  const first = inspectOperationBoundary(
    s,
    a.input,
    a.action,
    0,
    "information_boundary",
  );
  assert(first);
  assert.deepEqual(first.safe, a.result);
  assert.deepEqual(first.firstConfirmedCause, {
    version: a.version,
    depth: 1,
    type: "play_operation",
    code: "information_boundary",
    signals: ["rd_count_decreased"],
  });
  assert.deepEqual(
    inspectOperationBoundary(
      swapped,
      b.input,
      b.action,
      0,
      "information_boundary",
    ),
    first,
  );
  assert.equal(hashState(s), before);
  const sa = apply(s, a.action),
    sb = apply(swapped, b.action);
  assert.notDeepEqual(sa.corp.hq, sb.corp.hq);
  for (const [before, after] of [
    [s, sa],
    [swapped, sb],
  ] as const) {
    const replay = replayEvents(
      before,
      after.eventLog.slice(before.eventLog.length),
    );
    assert(replay.ok);
    assert.equal(replay.actualFinalStateHash, hashState(after));
  }
});

test("fully predictable Accounts Receivable separates cost, gross and net", () => {
  const { s, source } = testOrigin(493);
  const start = hashState(s);
  const a = observe(
    s,
    (x) => x.type === "play_operation" && x.source === source,
  );
  assert(a.result);
  assert.equal(a.result.boundary, "first_action_projected");
  assert.equal(
    inspectOperationBoundary(s, a.input, a.action, 0, "information_boundary"),
    null,
  );
  assert.deepEqual(a.result.required, { clicks: 1, credits: 5 });
  assert.equal(a.result.effects.offeredGrossCredit, 9);
  assert.equal(a.result.effects.netCreditsAfterKnownAction, 4);
  assert.equal(a.result.effects.netHandAfterKnownAction, -1);
  const money = observe(s, (x) => x.type === "gain_credit");
  assert.equal(money.result?.version, a.result.version);
  assert.equal(money.result?.effects.netCreditsAfterKnownAction, 1);
  assert.equal(hashState(s), start);
});

test("direct basic draw crosses the boundary without a played operation or known future net", () => {
  const { s } = testOrigin(628);
  const a = observe(s, (x) => x.type === "draw_card");
  assert(a.result);
  assert.equal(a.result.boundary, "information_boundary");
  assert.equal(a.result.effects.offeredGrossDraw, 1);
  assert.equal(a.result.effects.handSourceConsumedByOrdinaryPlay, null);
  assert.equal(a.result.effects.netHandAfterKnownAction, null);
  assert.equal(
    safeOperationPrefix(a.input, { version: a.version - 1, action: a.action }),
    null,
  );
  const altered = { ...a.action, costs: [{ clicks: 0 }] };
  assert.equal(
    safeOperationPrefix(a.input, { version: a.version, action: altered }),
    null,
  );
});

test("rejects ambiguous or stale roots and never attributes a later stop to the first step", () => {
  const { s, source } = testOrigin(628);
  const a = observe(
    s,
    (x) => x.type === "play_operation" && x.source === source,
  );
  const inspect = (
    input: AiDecisionInput,
    steps = 0,
    stop = "information_boundary",
  ) => inspectOperationBoundary(s, input, a.action, steps, stop);
  assert.equal(
    inspect({ ...a.input, legalActions: [...a.input.legalActions, a.action] }),
    null,
  );
  assert.equal(inspect({ ...a.input, matchId: "other-match" }), null);
  assert.equal(
    inspect({
      ...a.input,
      playerView: { ...a.input.playerView, stateVersion: a.version - 1 },
    }),
    null,
  );
  assert.equal(inspect(a.input, 1), null);
  assert.equal(inspect(a.input, 0, "pending_resolution"), null);
});
